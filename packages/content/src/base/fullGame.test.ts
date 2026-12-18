/**
 * Phase 4 acceptance: a full base game is playable end to end through the
 * engine API, for 2, 3 and 4 players, on the standard and test-tube board
 * sides. A simple scripted strategy plays every decision via `legalActions`.
 */
import {
  type Action,
  type ActionDescriptor,
  applyAction,
  buildRegistry,
  chipCensus,
  chipLocationsConsistent,
  createGame,
  type GameEvent,
  type GameSetup,
  type GameState,
  type Json,
  legalActions,
  type PlayerId,
  type Prompt,
  replay,
} from "@brew/engine";
import { describe, expect, it } from "vitest";
import { PLAYERS } from "./__tests__/harness";
import { GAME_DATA } from "./pack/ids";
import { basePack } from "./pack/index";

const REG = buildRegistry([basePack]);

function whites(state: GameState, player: PlayerId): number {
  return (state.players[player]?.cauldron ?? []).reduce((n, { chip }) => {
    const c = state.chips[chip];
    return c?.color === "white" ? n + c.value : n;
  }, 0);
}

/** The first chip kind in the supply that the prompt's filter allows. */
function supplyPick(state: GameState, p: Prompt & { kind: "chooseSupplyChip" }): Json {
  for (const [key, count] of Object.entries(state.supply)) {
    const [color, v] = key.split("-");
    const value = Number(v);
    if (
      count > 0 &&
      (!p.filter.colors || p.filter.colors.includes(color as never)) &&
      (!p.filter.values || p.filter.values.includes(value as never))
    )
      return { color: color as string, value };
  }
  return null;
}

/** A sensible answer: take what's offered, the top tier, the most. */
function promptAnswer(state: GameState, player: PlayerId, p: Prompt): Json {
  switch (p.kind) {
    case "chooseChipFrom":
      return p.chips[0] ?? null;
    case "confirm":
      return true;
    case "chooseOne":
      return p.options.length - 1;
    case "chooseNumber":
      return p.max;
    case "chooseCauldronChip": {
      const match = state.players[player]?.cauldron.find(({ chip }) => {
        const c = state.chips[chip];
        return (
          c &&
          (!p.filter.colors || p.filter.colors.includes(c.color)) &&
          (!p.filter.values || p.filter.values.includes(c.value))
        );
      });
      return match?.chip ?? null;
    }
    case "chooseSupplyChip":
      return supplyPick(state, p);
  }
}

/** Value of a purchase: more and bigger chips first. */
const purchaseScore = (p: Json) =>
  (p as { value: number }[]).reduce((n, c) => n + c.value * 10 + 1, 0);

function strategy(state: GameState, player: PlayerId, ds: ActionDescriptor[]): Action | null {
  const head = ds[0];
  if (head?.type === "answerPrompt")
    return {
      type: "answerPrompt",
      player,
      prompt: head.prompt.id,
      answer: promptAnswer(state, player, head.prompt),
    };
  const total = whites(state, player);
  // Every other seat brews boldly, so pots explode and the D-or-E choice gets played.
  const limit = state.seatOrder.indexOf(player) % 2 === 0 ? 6 : 4;
  const step = (name: string, payload?: Json): Action =>
    payload === undefined
      ? { type: "step", player, name }
      : { type: "step", player, name, payload };
  const has = (name: string) => ds.find((d) => d.type === "step" && d.name === name);
  const commit = ds.find((d) => d.type === "commit");

  if (has("useFlask") && total >= limit) return step("useFlask");
  if (commit?.type === "commit")
    return {
      type: "commit",
      player,
      payload: total <= limit && commit.payloads.includes("draw") ? "draw" : "stop",
    };
  if (has("draw") && total <= limit) return step("draw");
  if (has("stop")) return step("stop");
  const place = has("placeSetAside");
  if (place?.type === "step") return step("placeSetAside", place.payloads?.[0] ?? null);
  if (has("extraDraw")) return step("extraDraw", 2);
  if (has("chooseShop")) return step("chooseShop");
  const buy = has("buy");
  if (buy?.type === "step") {
    const best = [...(buy.payloads ?? [[]])].sort((a, b) => purchaseScore(b) - purchaseScore(a))[0];
    return step("buy", best ?? []);
  }
  if (has("buyDroplet")) return step("buyDroplet");
  if (has("doneRubies")) return step("doneRubies");
  return null;
}

function playGame(setup: GameSetup, seed: string) {
  let state = createGame(setup, REG, seed);
  const log: Action[] = [];
  const events: GameEvent[] = [];
  for (let n = 0; n < 20_000 && state.status === "playing"; n++) {
    let action: Action | null = null;
    for (const player of state.seatOrder) {
      action = strategy(state, player, legalActions(state, player, REG));
      if (action) break;
    }
    if (!action) throw new Error(`stuck in round ${state.round}, step ${state.step?.id}`);
    const r = applyAction(state, action, REG);
    if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
    expect(chipCensus(r.state)).toEqual(r.state.initialSupply);
    state = r.state;
    log.push(action);
    events.push(...r.events);
  }
  return { state, log, events };
}

describe("Phase 4 acceptance: full games through the engine API", () => {
  for (const players of [2, 3, 4] as const) {
    for (const boardSide of ["standard", "testTubes"] as const) {
      it(`${players} players, ${boardSide} side: plays 9 rounds to a ranked finish`, () => {
        const setup: GameSetup = {
          players: PLAYERS.slice(0, players),
          packs: ["base"],
          options: { boardSide, books: { green: 2, blue: 3, red: 1, yellow: 2, purple: 1 } },
        };
        const game = playGame(setup, `full-${players}-${boardSide}`);
        const { state, events, log } = game;

        expect(state.status).toBe("finished");
        expect(state.round).toBe(9);
        expect(events.filter((e) => e.type === "roundStarted")).toHaveLength(8); // rounds 2–9
        expect(events.at(-1)).toEqual({ type: "gameFinished" });
        expect(chipLocationsConsistent(state)).toBe(true);

        // Every player scored, bought chips and ended with a place.
        const result = state.data[GAME_DATA.result] as {
          player: string;
          score: number;
          place: number;
        }[];
        expect(result).toHaveLength(players);
        expect(result.map((r) => r.player).sort()).toEqual([...state.seatOrder].sort());
        for (const r of result) {
          expect(r.score).toBe(state.players[r.player]?.score);
          expect(r.score).toBeGreaterThan(0);
        }
        expect([...result].sort((a, b) => b.score - a.score)[0]?.place).toBe(1);
        const bought = events.filter(
          (e) => e.type === "stepStarted" && e.step === "scoreAndShop",
        ).length;
        expect(bought).toBe(9);
        expect(events.some((e) => e.type === "potExploded")).toBe(true);
        if (boardSide === "testTubes") {
          expect(Object.values(state.players).some((p) => p.tube > 0)).toBe(true);
        }

        // Deterministic and replayable.
        expect(replay(setup, `full-${players}-${boardSide}`, log, REG)).toEqual(state);
        expect(playGame(setup, `full-${players}-${boardSide}`).events).toEqual(events);
      }, 30_000);
    }
  }
});
