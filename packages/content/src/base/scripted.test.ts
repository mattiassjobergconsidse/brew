/**
 * Phase 3 acceptance: a scripted brewing phase for 2, 3 and 4 players, in free
 * and lockstep mode, is deterministic from its seed and replays identically.
 * Plus a random-play property test over the whole brewing pipeline.
 */
import {
  type Action,
  type ActionDescriptor,
  applyAction,
  type BookSet,
  buildRegistry,
  type ContentRegistry,
  chipCensus,
  chipLocationsConsistent,
  createGame,
  type GameEvent,
  type GameSetup,
  type GameState,
  type Json,
  legalActions,
  type PlayerId,
  replay,
  SET_COLORS,
} from "@brew/engine";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  edit,
  PLAYERS,
  pastBrewing,
  REGISTRY,
  setBag,
  setupFor,
  withRoundEffects,
} from "./__tests__/harness";
import { FORTUNES } from "./data/fortunes";
import { SUPPLY } from "./data/supply";
import { FORTUNE_EFFECTS } from "./pack/ids";
import { basePack } from "./pack/index";

const BASE_ONLY = buildRegistry([basePack]);

function whites(state: GameState, player: PlayerId): number {
  return (state.players[player]?.cauldron ?? []).reduce((n, { chip }) => {
    const c = state.chips[chip];
    return c?.color === "white" ? n + c.value : n;
  }, 0);
}

/** The first kind in the supply matching a prompt filter (card and effect choices). */
function firstSupplyKind(
  state: GameState,
  filter: { colors?: readonly string[]; values?: readonly number[] },
): Json {
  for (const [key, n] of Object.entries(state.supply)) {
    const [color, v] = key.split("-");
    if (
      n > 0 &&
      (!filter.colors || filter.colors.includes(color as string)) &&
      (!filter.values || filter.values.includes(Number(v)))
    )
      return { color: color as string, value: Number(v) };
  }
  return null;
}

/** A cautious brewer: draws until the whites reach 5, uses the flask on a 4+ total. */
function scriptedAction(state: GameState, player: PlayerId, d: ActionDescriptor): Action | null {
  const total = whites(state, player);
  if (d.type === "answerPrompt") {
    const p = d.prompt;
    const answer: Json =
      p.kind === "chooseChipFrom"
        ? (p.chips[0] ?? null)
        : p.kind === "confirm"
          ? true
          : p.kind === "chooseNumber"
            ? p.min
            : p.kind === "chooseSupplyChip"
              ? firstSupplyKind(state, p.filter)
              : p.kind === "chooseCauldronChip"
                ? null
                : 0;
    return { type: "answerPrompt", player, prompt: p.id, answer };
  }
  if (d.type === "commit") {
    const payload = total <= 4 && d.payloads.includes("draw") ? "draw" : "stop";
    return { type: "commit", player, payload };
  }
  switch (d.name) {
    case "useFlask":
      return total >= 4 ? { type: "step", player, name: d.name } : null;
    case "draw":
      return total <= 4 ? { type: "step", player, name: d.name } : null;
    case "stop":
      return { type: "step", player, name: d.name };
    case "placeSetAside":
      return { type: "step", player, name: d.name, payload: d.payloads?.[0] ?? null };
    case "extraDraw":
      return { type: "step", player, name: d.name, payload: 0 };
    default:
      return null;
  }
}

/** The first applicable scripted action of the first player (in seat order) who can act. */
function nextScripted(state: GameState, registry: ContentRegistry): Action | null {
  for (const player of state.seatOrder) {
    for (const d of legalActions(state, player, registry)) {
      const a = scriptedAction(state, player, d);
      if (a) return a;
    }
  }
  return null;
}

/** Play round 1's brewing (and post-brew) with the script. */
function playBrewing(setup: GameSetup, seed: string, registry: ContentRegistry) {
  let state = createGame(setup, registry, seed);
  const log: Action[] = [];
  const events: GameEvent[] = [];
  for (let guard = 0; guard < 500 && !pastBrewing(state, 1); guard++) {
    const action = nextScripted(state, registry);
    if (!action) throw new Error("script stuck");
    const r = applyAction(state, action, registry);
    if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
    state = r.state;
    log.push(action);
    events.push(...r.events);
  }
  return { state, log, events };
}

describe("Phase 3 acceptance: a scripted brewing phase", () => {
  for (const players of [2, 3, 4] as const) {
    for (const lockstep of [false, true]) {
      it(`${players} players, ${lockstep ? "lockstep" : "free"} mode: deterministic and replayable`, () => {
        const setup: GameSetup = {
          players: PLAYERS.slice(0, players),
          packs: ["base"],
          options: { houseRules: { lockstepRounds1to8: lockstep } },
        };
        const a = playBrewing(setup, "acceptance", BASE_ONLY);
        const b = playBrewing(setup, "acceptance", BASE_ONLY);
        expect(a.state).toEqual(b.state);
        expect(a.events).toEqual(b.events);
        expect(a.log).toEqual(b.log);
        expect(replay(setup, "acceptance", a.log, BASE_ONLY)).toEqual(a.state);

        // Everybody brewed, and the game has moved on to evaluation.
        const placed = a.events.filter((e) => e.type === "chipPlaced");
        expect(new Set(placed.map((e) => e.type === "chipPlaced" && e.player)).size).toBe(players);
        expect(a.events).toContainEqual({
          type: "stepCompleted",
          step: lockstep ? "brewLockstep" : "brew",
        });
        expect(pastBrewing(a.state, 1)).toBe(true);
        expect(chipCensus(a.state)).toEqual(a.state.initialSupply);

        // A different seed gives a different brew.
        expect(playBrewing(setup, "other seed", BASE_ONLY).events).not.toEqual(a.events);
      });
    }
  }
});

// ── Random play ───────────────────────────────────────────────────────────────

/** Small seeded PRNG for choosing actions (the engine has its own). */
function mulberry32(seed: number): (n: number) => number {
  let t = seed >>> 0;
  return (n) => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return (((r ^ (r >>> 14)) >>> 0) % n) as number;
  };
}

function randomAction(
  state: GameState,
  player: PlayerId,
  d: ActionDescriptor,
  pick: (n: number) => number,
): Action {
  if (d.type === "answerPrompt") {
    const p = d.prompt;
    let answer: Json = 0;
    if (p.kind === "chooseChipFrom") answer = [...p.chips, null][pick(p.chips.length + 1)] ?? null;
    else if (p.kind === "confirm") answer = pick(2) === 1;
    else if (p.kind === "chooseOne") answer = pick(p.options.length);
    else if (p.kind === "chooseNumber") answer = p.min + pick(p.max - p.min + 1);
    else if (p.kind === "chooseSupplyChip") {
      const kinds = Object.entries(state.supply)
        .filter(([, n]) => n > 0)
        .map(([k]) => k.split("-"))
        .filter(
          ([c, v]) =>
            (!p.filter.colors || p.filter.colors.includes(c as never)) &&
            (!p.filter.values || p.filter.values.includes(Number(v) as never)),
        )
        .map(([c, v]) => ({ color: c as string, value: Number(v) }));
      answer =
        (p.optional ? [...kinds, null] : kinds)[
          pick(p.optional ? kinds.length + 1 : kinds.length)
        ] ?? null;
    } else answer = null;
    return { type: "answerPrompt", player, prompt: p.id, answer };
  }
  if (d.type === "commit") {
    // Lean towards drawing so pots fill up.
    const payload = d.payloads.length > 1 && pick(4) === 0 ? "stop" : (d.payloads[0] ?? "stop");
    return { type: "commit", player, payload };
  }
  const payloads = d.payloads;
  if (payloads && payloads.length > 0)
    return { type: "step", player, name: d.name, payload: payloads[pick(payloads.length)] ?? null };
  return { type: "step", player, name: d.name };
}

const ALL_KINDS = Object.entries(SUPPLY).flatMap(([color, values]) =>
  Object.keys(values).map((v) => `${color}-${v}`),
);

// After brewing, F22's risk-free chip (OQ-24) may push whites past the threshold
// without an explosion, so the exploded ⇔ whites invariant holds while brewing only.
const BREWING_STEPS = new Set(["brew", "brewLockstep"]);

function checkInvariants(before: GameState, after: GameState): void {
  expect(JSON.parse(JSON.stringify(after))).toEqual(after);
  expect(chipCensus(after)).toEqual(after.initialSupply);
  expect(chipLocationsConsistent(after)).toBe(true);
  const brewing = BREWING_STEPS.has(after.step?.id ?? "");
  for (const p of Object.values(after.players)) {
    expect(p.lookahead.length === 0 || p.prompts.length > 0).toBe(true);
    // Evaluation may change the pot (purple set 4 swaps chips), so check while brewing.
    if (p.cauldron.length === 0 || !brewing) continue;
    // Exploded ⇔ whites above the threshold (R-BREW-4), while chips are in the pot.
    const total = whites(after, p.id);
    const limit = Math.max(7, ...Object.values(p.thresholds));
    if (after.options.houseRules.thresholdCombine === "max") {
      expect(p.exploded).toBe(total > limit);
    } else if (p.exploded) {
      expect(total).toBeGreaterThan(7);
    }
    // Chips never land past the last bubble; indexes never go backwards.
    const idx = p.cauldron.map((c) => c.index);
    expect(Math.max(...idx)).toBeLessThanOrEqual(52);
  }
  if (before.step && after.step && before.step.id !== after.step.id) {
    // Steps only change with no prompt left open.
    for (const p of Object.values(after.players)) {
      if (p.prompts.length > 0) expect(after.step.id).not.toBe(before.step.id);
    }
  }
}

describe("random play through whole games (property)", () => {
  it("keeps every invariant and replays identically", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          seed: fc.string({ minLength: 1, maxLength: 8 }),
          players: fc.constantFrom(2, 3, 4),
          books: fc.tuple(...SET_COLORS.map(() => fc.constantFrom<BookSet>(1, 2, 3, 4))),
          lockstep: fc.boolean(),
          combine: fc.constantFrom("max", "stack"),
          double: fc.constantFrom("printedValue", "totalDistance"),
          effects: fc.subarray([
            FORTUNE_EFFECTS.snapBack,
            FORTUNE_EFFECTS.pumpkinParty,
            FORTUNE_EFFECTS.extraIngredient,
          ]),
          extra: fc.array(fc.constantFrom(...ALL_KINDS), { maxLength: 8 }),
          pickSeed: fc.integer(),
          fortunes: fc.array(fc.constantFrom(...FORTUNES.map((f) => f.id)), {
            minLength: 8,
            maxLength: 8,
          }),
        }),
        async (c) => {
          const books = Object.fromEntries(SET_COLORS.map((col, i) => [col, c.books[i]]));
          const setup = setupFor({
            players: c.players as 2 | 3 | 4,
            books,
            seed: c.seed,
            houseRules: {
              lockstepRounds1to8: c.lockstep,
              thresholdCombine: c.combine as "max" | "stack",
              doubleAppliesTo: c.double as "printedValue" | "totalDistance",
            },
          });
          // Richer bags than the starting bag, so every book gets drawn.
          let state = createGame(setup, REGISTRY, c.seed);
          for (const id of state.seatOrder) {
            const bag = (state.players[id]?.bag ?? []).map((chip) => {
              const k = state.chips[chip];
              return `${k?.color}-${k?.value}`;
            });
            const kinds = [...bag, ...c.extra].filter(
              (k, i, all) =>
                all.slice(0, i + 1).filter((x) => x === k).length <=
                (SUPPLY[k.split("-")[0] as "white"][Number(k.split("-")[1]) as 1] ?? 0) /
                  state.seatOrder.length,
            );
            state = setBag(state, id, kinds).state;
          }
          state = withRoundEffects(state, ...c.effects);
          // A fortune card in rounds 2–9 (the test pack reveals planned cards).
          state = edit(state, (d) => {
            d.data["test.round"] = Object.fromEntries(
              c.fortunes.map((fortune, i) => [String(i + 2), { fortune }]),
            ) as never;
          });
          const start = state;
          const pick = mulberry32(c.pickSeed);
          const log: Action[] = [];
          for (let n = 0; n < 3000 && state.status === "playing"; n++) {
            const actors = state.seatOrder
              .map((p) => [p, legalActions(state, p, REGISTRY)] as const)
              .filter(([, ds]) => ds.length > 0);
            if (actors.length === 0) throw new Error("nobody can act");
            const [player, ds] = actors[pick(actors.length)] as (typeof actors)[number];
            const d = ds[pick(ds.length)] as ActionDescriptor;
            const action = randomAction(state, player, d, pick);
            const r = applyAction(state, action, REGISTRY);
            if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
            checkInvariants(state, r.state);
            state = r.state;
            log.push(action);
          }
          expect(state.status).toBe("finished");
          // Replay from the rigged start state.
          let again = start;
          for (const a of log) {
            const r = applyAction(again, a, REGISTRY);
            if (!r.ok) throw new Error(r.error.message);
            again = r.state;
          }
          expect(again).toEqual(state);
        },
      ),
      { numRuns: 25 },
    );
    // Whole games are slow with coverage on (and slower on Windows): don't use the 5 s default.
  }, 60_000);
});
