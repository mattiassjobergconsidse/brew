import { describe, expect, it } from "vitest";
import { miniBrew, miniExtra, SETUP_2P, SETUP_3P } from "./__tests__/miniBrew";
import {
  type ActionResult,
  applyAction,
  chipCensus,
  chipLocationsConsistent,
  createGame,
  createGameWithEvents,
  legalActions,
  replay,
} from "./engine";
import { buildRegistry, type ContentPack, RegistryError } from "./registry";
import type { Action, GameState } from "./types";
import { viewFor } from "./view";

const REG = buildRegistry([miniBrew]);
const REG3 = buildRegistry([miniBrew, miniExtra]);

function ok(result: ActionResult): Extract<ActionResult, { ok: true }> {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result;
}

function run(state: GameState, actions: Action[], reg = REG): GameState {
  return actions.reduce((s, a) => ok(applyAction(s, a, reg)).state, state);
}

const commit = (player: string, payload: "draw" | "stop"): Action => ({
  type: "commit",
  player,
  payload,
});

/** Answer open prompts (always option 0) until none remain. */
function answerAll(state: GameState, reg = REG): GameState {
  let s = state;
  for (;;) {
    const entry = Object.values(s.players).find((p) => p.prompts.length > 0);
    if (!entry) return s;
    const prompt = entry.prompts[0];
    if (!prompt) return s;
    s = ok(
      applyAction(s, { type: "answerPrompt", player: entry.id, prompt: prompt.id, answer: 0 }, reg),
    ).state;
  }
}

describe("buildRegistry", () => {
  const board = { trackLastIndex: 5 };
  it("orders steps by `order` and applies patches", () => {
    expect(REG3.pipeline.map((s) => s.id)).toEqual(["prep", "brew", "bonus", "score", "cleanup"]);
  });

  it.each<[string, ContentPack[]]>([
    ["duplicate pack", [{ id: "a", board }, { id: "a" }]],
    ["missing requirement", [{ id: "a", board, requires: ["b"] }]],
    ["duplicate effect", [{ id: "a", board, effects: [{ id: "e" }, { id: "e" }] }]],
    [
      "duplicate step",
      [
        {
          id: "a",
          board,
          steps: [
            { id: "s", order: 1, kind: "auto" },
            { id: "s", order: 2, kind: "auto" },
          ],
        },
      ],
    ],
    [
      "shared order",
      [
        {
          id: "a",
          board,
          steps: [
            { id: "s", order: 1, kind: "auto" },
            { id: "t", order: 1, kind: "auto" },
          ],
        },
      ],
    ],
    [
      "patch of unknown step",
      [
        {
          id: "a",
          board,
          stepPatches: [{ kind: "replace", id: "x", step: { id: "x", order: 1, kind: "auto" } }],
        },
      ],
    ],
    [
      "patch changing id",
      [
        {
          id: "a",
          board,
          steps: [{ id: "s", order: 1, kind: "auto" }],
          stepPatches: [{ kind: "replace", id: "s", step: { id: "t", order: 1, kind: "auto" } }],
        },
      ],
    ],
    ["no board", [{ id: "a" }]],
    [
      "two boards",
      [
        { id: "a", board },
        { id: "b", board },
      ],
    ],
    ["negative supply", [{ id: "a", board, supply: { "white-1": -1 } }]],
  ])("rejects %s", (_name, packs) => {
    expect(() => buildRegistry(packs)).toThrow(RegistryError);
  });

  it("can replace a step", () => {
    const reg = buildRegistry([
      miniBrew,
      {
        id: "r",
        stepPatches: [
          { kind: "replace", id: "prep", step: { id: "prep", order: 10, kind: "auto" } },
        ],
      },
    ]);
    expect(reg.pipeline.find((s) => s.id === "prep")?.enter).toBeUndefined();
  });

  it("defaults to 9 rounds and 2–4 players", () => {
    const reg = buildRegistry([{ id: "a", board }]);
    expect([reg.rounds, reg.minPlayers, reg.maxPlayers]).toEqual([9, 2, 4]);
  });
});

describe("createGame", () => {
  it("runs setup hooks and auto steps, then waits in the first interactive step", () => {
    const { state, events } = createGameWithEvents(SETUP_2P, REG, "seed-1");
    expect(state.round).toBe(1);
    expect(state.step?.id).toBe("brew");
    expect(state.players["ann"]?.bag).toHaveLength(6);
    expect(state.supply["white-1"]).toBe(20 - 6);
    expect(state.activeEffects).toEqual(["blueChoice", "orangeBoost"]);
    expect(events.map((e) => e.type)).toEqual(
      expect.arrayContaining(["gameStarted", "roundStarted", "stepStarted", "stepCompleted"]),
    );
    expect(events.find((e) => e.type === "custom")).toMatchObject({ name: "prep", data: 1 });
  });

  it("fills option defaults", () => {
    const s = createGame(SETUP_2P, REG, "x");
    expect(s.options.boardSide).toBe("standard");
    expect(s.options.books).toEqual({ green: 1, blue: 1, red: 1, yellow: 1, purple: 1 });
    expect(s.options.houseRules.showBagContents).toBe(true);
  });

  it("picks the start player with the seeded RNG when none is given", () => {
    const a = createGame(SETUP_3P, REG3, "s1");
    const b = createGame(SETUP_3P, REG3, "s1");
    expect(a.startPlayer).toBe(b.startPlayer);
    const starters = new Set(
      Array.from({ length: 30 }, (_, i) => createGame(SETUP_3P, REG3, `s${i}`).startPlayer),
    );
    expect(starters.size).toBeGreaterThan(1);
  });

  it.each([
    ["too few players", { ...SETUP_2P, players: SETUP_2P.players.slice(0, 1) }],
    ["duplicate ids", { ...SETUP_2P, players: [SETUP_2P.players[0], SETUP_2P.players[0]] }],
    [
      "duplicate colours",
      { ...SETUP_2P, players: [SETUP_2P.players[0], { id: "x", name: "X", color: "yellow" }] },
    ],
    ["unknown start player", { ...SETUP_2P, startPlayer: "zed" }],
    ["packs not matching the registry", { ...SETUP_2P, packs: ["other"] }],
  ])("rejects %s", (_name, setup) => {
    expect(() => createGame(setup as never, REG, "x")).toThrow(RangeError);
  });

  it("never mutates its result later (state is frozen)", () => {
    const s = createGame(SETUP_2P, REG, "x");
    expect(Object.isFrozen(s)).toBe(true);
  });
});

describe("lockstep steps", () => {
  it("waits for every active player, then resolves all draws together", () => {
    const s0 = createGame(SETUP_2P, REG, "lock");
    const s1 = ok(applyAction(s0, commit("ann", "draw"), REG));
    expect(s1.events.filter((e) => e.type === "chipDrawn")).toHaveLength(0);
    expect(s1.state.step?.players["ann"]?.commit).toBe("draw");
    const s2 = ok(applyAction(s1.state, commit("bo", "draw"), REG));
    expect(
      s2.events.filter((e) => e.type === "chipDrawn").map((e) => "player" in e && e.player),
    ).toEqual(["ann", "bo"]);
    expect(s2.state.step?.tick).toBe(1);
  });

  it("hides what was committed: views only say who committed", () => {
    const s = ok(applyAction(createGame(SETUP_2P, REG, "lock"), commit("ann", "stop"), REG)).state;
    const v = viewFor(s, "bo", REG);
    expect(v.step?.committed).toEqual(["ann"]);
    expect(JSON.stringify(v.step)).not.toContain('"stop"');
    expect(JSON.stringify(v.players)).not.toContain('"stop"');
  });

  it("rejects invalid or repeated commits", () => {
    const s0 = createGame(SETUP_2P, REG, "lock");
    const bad = applyAction(s0, { type: "commit", player: "ann", payload: "fly" }, REG);
    expect(bad.ok ? null : bad.error.code).toBe("INVALID_PAYLOAD");
    const s1 = ok(applyAction(s0, commit("ann", "draw"), REG)).state;
    const again = applyAction(s1, commit("ann", "stop"), REG);
    expect(again.ok ? null : again.error.code).toBe("ACTION_NOT_ALLOWED");
    const stepAction = applyAction(s1, { type: "step", player: "bo", name: "draw" }, REG);
    expect(stepAction.ok ? null : stepAction.error.code).toBe("ACTION_NOT_ALLOWED");
  });

  it("is deterministic for a seed and varies across seeds", () => {
    const play = (seed: string) =>
      run(createGame(SETUP_2P, REG, seed), [commit("ann", "draw"), commit("bo", "draw")]);
    const firstDraw = (s: GameState) => s.players["ann"]?.cauldron[0]?.chip;
    expect(firstDraw(play("same"))).toBe(firstDraw(play("same")));
    const draws = new Set(
      Array.from({ length: 20 }, (_, i) => {
        const s = play(`seed${i}`);
        const c = s.players["ann"]?.cauldron[0]?.chip ?? "";
        return s.chips[c]?.color;
      }),
    );
    expect(draws.size).toBeGreaterThan(1);
  });
});

describe("prompts", () => {
  /** Draw until a blue chip raises its prompt. */
  function untilPrompt(seed: string): GameState {
    let s = createGame(SETUP_2P, REG, seed);
    for (let i = 0; i < 20; i++) {
      if (s.players["ann"]?.prompts.length) return s;
      if (s.step?.id !== "brew" || s.step.players["ann"]?.done) return s;
      s = run(s, [commit("ann", "draw")]);
      if (
        !s.step?.players["bo"]?.done &&
        s.step?.players["bo"]?.commit === null &&
        !s.players["ann"]?.prompts.length
      ) {
        s = run(s, [commit("bo", "stop")]);
      }
    }
    return s;
  }

  const withPrompt = Array.from({ length: 40 }, (_, i) => untilPrompt(`p${i}`)).find(
    (s) => s.players["ann"]?.prompts.length,
  );

  it("raises a prompt from an effect and blocks other actions until answered", () => {
    expect(withPrompt).toBeDefined();
    const s = withPrompt as GameState;
    const prompt = s.players["ann"]?.prompts[0];
    expect(prompt).toMatchObject({
      kind: "chooseOne",
      topic: "blue/reward",
      owner: { kind: "effect", effect: "blueChoice" },
    });
    expect(legalActions(s, "ann", REG)).toEqual([{ type: "answerPrompt", prompt }]);
    const blocked = applyAction(s, commit("ann", "draw"), REG);
    expect(blocked.ok ? null : blocked.error.code).toBe("PROMPT_PENDING");
  });

  it("validates the answer and routes it to the effect's resolve()", () => {
    const s = withPrompt as GameState;
    const prompt = s.players["ann"]?.prompts[0];
    if (!prompt) throw new Error("no prompt");
    const wrong = applyAction(
      s,
      { type: "answerPrompt", player: "ann", prompt: prompt.id, answer: 5 },
      REG,
    );
    expect(wrong.ok ? null : wrong.error.code).toBe("INVALID_ANSWER");
    const missing = applyAction(
      s,
      { type: "answerPrompt", player: "ann", prompt: "p999", answer: 0 },
      REG,
    );
    expect(missing.ok ? null : missing.error.code).toBe("NO_SUCH_PROMPT");
    const before = s.players["ann"]?.rubies ?? 0;
    const r = ok(
      applyAction(s, { type: "answerPrompt", player: "ann", prompt: prompt.id, answer: 0 }, REG),
    );
    expect(r.state.players["ann"]?.rubies).toBe(before + 1);
    expect(r.events.map((e) => e.type)).toEqual(
      expect.arrayContaining(["promptAnswered", "rubiesChanged"]),
    );
  });

  it("shows prompts only to their owner", () => {
    const s = withPrompt as GameState;
    expect(viewFor(s, "ann", REG).you?.prompts).toHaveLength(1);
    expect(viewFor(s, "bo", REG).you?.prompts).toHaveLength(0);
    expect(viewFor(s, "bo", REG).players.find((p) => p.id === "ann")?.hasOpenPrompt).toBe(true);
  });
});

describe("sequential steps, inserted steps and round flow", () => {
  /** Everyone stops at once, reaching the next step. */
  const stopAll = (s: GameState, ids: string[]) =>
    run(
      s,
      ids.map((id) => commit(id, "stop")),
      REG3,
    );

  it("runs an inserted simultaneous step, then the wrapped sequential step in turn order", () => {
    const s0 = createGame({ ...SETUP_3P, startPlayer: "bo" }, REG3, "seq");
    const s1 = stopAll(s0, ["ann", "bo", "cy"]);
    expect(s1.step?.id).toBe("bonus");
    const s2 = run(
      s1,
      ["ann", "bo", "cy"].map((p) => ({ type: "step", player: p, name: "pass" }) as Action),
      REG3,
    );
    expect(s2.step?.id).toBe("score");
    // Turn order starts with the start player (bo), then clockwise: cy, ann.
    expect(viewFor(s2, "ann", REG3).step?.turn).toBe("bo");
    const early = applyAction(s2, { type: "step", player: "ann", name: "claim" }, REG3);
    expect(early.ok ? null : early.error.code).toBe("NOT_YOUR_TURN");
    expect(legalActions(s2, "ann", REG3)).toEqual([]);
    expect(legalActions(s2, "bo", REG3)).toEqual([{ type: "step", name: "claim" }]);
    const r = ok(applyAction(s2, { type: "step", player: "bo", name: "claim" }, REG3));
    expect(viewFor(r.state, "ann", REG3).step?.turn).toBe("cy");
  });

  it("emits the wrap's extra event when the wrapped step starts", () => {
    const s0 = createGame(SETUP_3P, REG3, "wrap");
    const s1 = stopAll(s0, s0.seatOrder as string[]);
    const ids = s1.seatOrder as string[];
    const s2 = run(
      s1,
      ids.slice(0, 2).map((p) => ({ type: "step", player: p, name: "pass" }) as Action),
      REG3,
    );
    const last = ok(
      applyAction(s2, { type: "step", player: ids[2] as string, name: "pass" }, REG3),
    );
    expect(last.state.step?.id).toBe("score");
    expect(last.events).toContainEqual({ type: "custom", name: "scoreWrapped" });
    const order = last.events.map((e) => (e.type === "custom" ? e.name : e.type));
    expect(order.indexOf("scoreWrapped")).toBeGreaterThan(order.indexOf("stepStarted"));
  });

  it("rotates the start player each round and finishes after the last round", () => {
    let s = createGame(SETUP_2P, REG, "rounds");
    const starters: string[] = [];
    while (s.status === "playing") {
      starters.push(s.startPlayer);
      s = run(s, [commit("ann", "stop"), commit("bo", "stop")]);
      for (const id of [s.startPlayer, s.startPlayer === "ann" ? "bo" : "ann"]) {
        s = run(s, [{ type: "step", player: id, name: "claim" }]);
      }
    }
    expect(starters).toEqual(["ann", "bo", "ann"]);
    expect(s.round).toBe(3);
    const after = applyAction(s, commit("ann", "draw"), REG);
    expect(after.ok ? null : after.error.code).toBe("GAME_FINISHED");
    expect(legalActions(s, "ann", REG)).toEqual([]);
  });

  it("rejects unknown players", () => {
    const r = applyAction(createGame(SETUP_2P, REG, "x"), commit("zed", "draw"), REG);
    expect(r.ok ? null : r.error.code).toBe("UNKNOWN_PLAYER");
  });
});

describe("replay and invariants on a full scripted game", () => {
  function scripted(seed: string): { log: Action[]; state: GameState } {
    let s = createGame(SETUP_2P, REG, seed);
    const log: Action[] = [];
    const act = (a: Action) => {
      log.push(a);
      s = ok(applyAction(s, a, REG)).state;
    };
    while (s.status === "playing") {
      const before = s;
      for (const id of s.seatOrder) {
        const p = s.players[id];
        const prompt = p?.prompts[0];
        if (prompt) {
          act({ type: "answerPrompt", player: id, prompt: prompt.id, answer: 1 });
          continue;
        }
        const legal = legalActions(s, id, REG)[0];
        if (!legal) continue;
        if (legal.type === "commit")
          act(commit(id, (p?.cauldron.length ?? 0) < 4 ? "draw" : "stop"));
        else if (legal.type === "step") act({ type: "step", player: id, name: legal.name });
      }
      if (s === before) throw new Error("stuck");
    }
    return { log, state: s };
  }

  it("replay reproduces the exact state", () => {
    const { log, state } = scripted("full-game");
    expect(log.length).toBeGreaterThan(6);
    expect(replay(SETUP_2P, "full-game", log, REG)).toEqual(state);
  });

  it("replay throws on an invalid log", () => {
    expect(() =>
      replay(SETUP_2P, "x", [{ type: "step", player: "ann", name: "nope" }], REG),
    ).toThrow(/replay failed at action 0/);
  });

  it("conserves every chip and keeps locations consistent", () => {
    const { state } = scripted("census");
    expect(chipCensus(state)).toEqual(state.initialSupply);
    expect(chipLocationsConsistent(state)).toBe(true);
  });

  it("answerAll helper drains prompts", () => {
    const s = answerAll(createGame(SETUP_2P, REG, "drain"));
    expect(Object.values(s.players).every((p) => p.prompts.length === 0)).toBe(true);
  });
});
