/**
 * Engine features added in Phases 3 and 4 (ENGINE_API_VERSION 2): the explosion check
 * in placement, named hooks it calls, `placeDrawnChip`, `runHook` on step
 * contexts, the step `sync` hook, and lockstep side actions and tick resolution.
 */
import { produce } from "immer";
import { describe, expect, it } from "vitest";
import { brewStep, miniBrew, SETUP_2P } from "./__tests__/miniBrew";
import { applyAction, createGame, legalActions } from "./engine";
import { Kernel } from "./kernel";
import { buildRegistry, type ContentPack, type StepDef } from "./registry";
import type { GameEvent, GameState, Json } from "./types";

/** Records named-hook calls in game data so tests can see them. */
const hookSpy = {
  id: "hookSpy",
  hooks: {
    potExploded(
      ctx: {
        game: { getData(k: string): Json | undefined; setData(k: string, v: Json): void };
        id: string;
      },
      arg?: Json,
    ) {
      const log = (ctx.game.getData("log") ?? []) as Json[];
      ctx.game.setData("log", [...log, ["potExploded", ctx.id, arg ?? null]]);
    },
    chipSettled(
      ctx: {
        game: { getData(k: string): Json | undefined; setData(k: string, v: Json): void };
        id: string;
      },
      arg?: Json,
    ) {
      const log = (ctx.game.getData("log") ?? []) as Json[];
      ctx.game.setData("log", [...log, ["chipSettled", ctx.id, arg ?? null]]);
    },
    ping(ctx: { game: { setData(k: string, v: Json): void }; id: string }, arg?: Json) {
      ctx.game.setData("ping", [ctx.id, arg ?? null]);
    },
  },
};

const spyPack: ContentPack = {
  id: "spy",
  requires: ["mini"],
  effects: [hookSpy],
  setup(ctx) {
    ctx.activateEffect("hookSpy");
  },
};

const REG = buildRegistry([miniBrew, spyPack]);
const SETUP = { ...SETUP_2P, packs: ["mini", "spy"] };

function mutate(
  state: GameState,
  fn: (k: Kernel) => void,
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const next = produce(state, (draft) => {
    fn(new Kernel(draft, REG, events));
  });
  return { state: next, events };
}

/** Put chips of these kinds into Ann's bag (replacing it), via the kernel. */
function annBag(state: GameState, kinds: [string, 1 | 2][]): { state: GameState; ids: string[] } {
  const ids: string[] = [];
  const next = mutate(state, (k) => {
    const ann = k.player("ann");
    for (const id of [...ann.state.bag]) ann.returnChipToSupply(id);
    for (const [color, value] of kinds) ids.push(ann.gainChip(color as "white", value) as string);
  }).state;
  return { state: next, ids };
}

describe("explosion check in placement (R-BREW-4)", () => {
  it("sets exploded, emits potExploded and runs the potExploded and chipSettled hooks", () => {
    const { state: start, ids: chips } = annBag(createGame(SETUP, REG, "x"), [
      ["white", 2],
      ["white", 2],
      ["white", 2],
      ["white", 2],
    ]);
    const { state, events } = mutate(start, (k) => {
      const ann = k.player("ann");
      for (const id of chips) ann.placeChip(id);
    });
    const exploded = events.filter((e) => e.type === "potExploded");
    expect(exploded).toEqual([
      { type: "potExploded", player: "ann", chip: chips[3], whiteTotal: 8, threshold: 7 },
    ]);
    expect(state.players["ann"]?.exploded).toBe(true);
    expect(state.data["log"]).toEqual([
      ["chipSettled", "ann", chips[0]],
      ["chipSettled", "ann", chips[1]],
      ["chipSettled", "ann", chips[2]],
      ["potExploded", "ann", chips[3]],
      ["chipSettled", "ann", chips[3]],
    ]);
  });

  it("only explodes once, and respects raised thresholds", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [
      ["white", 2],
      ["white", 2],
      ["white", 2],
      ["white", 2],
      ["white", 1],
    ]);
    const { events } = mutate(start, (k) => {
      const ann = k.player("ann");
      ann.setThreshold("test", 8);
      for (const id of ids) ann.placeChip(id);
    });
    expect(events.filter((e) => e.type === "potExploded")).toHaveLength(1);
    expect(events.find((e) => e.type === "potExploded")).toMatchObject({
      whiteTotal: 9,
      threshold: 8,
    });
  });
});

describe("placeChip with noExplosion", () => {
  it("skips the explosion check for that chip only", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [
      ["white", 2],
      ["white", 2],
      ["white", 2],
      ["white", 2],
      ["white", 1],
    ]);
    const { state, events } = mutate(start, (k) => {
      const ann = k.player("ann");
      for (const id of ids.slice(0, 3)) ann.placeChip(id);
      ann.placeChip(ids[3] as string, { noExplosion: true }); // whites 8: no explosion
      expect(ann.state.exploded).toBe(false);
      ann.placeChip(ids[4] as string); // whites 9: the normal check fires
    });
    expect(state.players["ann"]?.exploded).toBe(true);
    expect(events.filter((e) => e.type === "potExploded")).toHaveLength(1);
  });
});

describe("placeDrawnChip", () => {
  it("places a look-ahead chip after running on-draw hooks", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [["orange", 1]]);
    const { state } = mutate(start, (k) => {
      const ann = k.player("ann");
      const id = ann.drawChip() as string;
      expect(ann.placeDrawnChip(id)).toEqual({ chip: ids[0], index: 2 }); // orangeBoost +1
    });
    expect(state.players["ann"]?.lookahead).toEqual([]);
  });

  it("refuses chips that aren't in the look-ahead area", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [["orange", 1]]);
    expect(() =>
      mutate(start, (k) => {
        k.player("ann").placeDrawnChip(ids[0] as string);
      }),
    ).toThrow(/look-ahead/);
  });
});

describe("step contexts: runHook", () => {
  it("calls a named hook on every active effect for one player", () => {
    const { state } = mutate(createGame(SETUP, REG, "x"), (k) => {
      k.stepContext().runHook("ping", "bo", 7);
    });
    expect(state.data["ping"]).toEqual(["bo", 7]);
  });
});

// ── Lockstep side actions, sync and tick resolution ───────────────────────────

/** Mini brew's lockstep step plus a side action and a sync hook. */
const syncedBrew: StepDef = {
  ...brewStep,
  actions: (ctx, player) =>
    ctx.player(player).state.bag.length > 0 ? [{ type: "step", name: "peek" }] : [],
  onAction(ctx, player, name) {
    if (name !== "peek") throw new Error("unexpected");
    ctx.player(player).setData("peeked", true);
  },
  sync(ctx) {
    for (const id of ctx.step.involved) {
      if (!ctx.isDone(id) && ctx.player(id).getData("quit") === true) ctx.markDone(id);
    }
  },
};
const syncPack: ContentPack = {
  id: "sync",
  requires: ["mini"],
  stepPatches: [{ kind: "replace", id: "brew", step: syncedBrew }],
  effects: [
    {
      id: "quitter",
      afterPlace(ctx, chip) {
        if (chip.color === "blue") ctx.prompt({ kind: "confirm" }, "quit?");
      },
      resolve(ctx, _prompt, answer) {
        if (answer === true) ctx.setData("quit", true);
      },
    },
  ],
  setup(ctx) {
    ctx.activateEffect("quitter");
  },
};
const SYNC_REG = buildRegistry([miniBrew, syncPack]);
const SYNC_SETUP = { ...SETUP_2P, packs: ["mini", "sync"] };

function apply(state: GameState, action: Parameters<typeof applyAction>[1]): GameState {
  const r = applyAction(state, action, SYNC_REG);
  if (!r.ok) throw new Error(`${r.error.code} ${r.error.message}`);
  return r.state;
}

describe("lockstep side actions", () => {
  it("are offered and allowed before committing, refused after", () => {
    let s = createGame(SYNC_SETUP, SYNC_REG, "x");
    expect(
      legalActions(s, "ann", SYNC_REG).map((d) => (d.type === "step" ? d.name : d.type)),
    ).toEqual(["commit", "peek"]);
    s = apply(s, { type: "step", player: "ann", name: "peek" });
    expect(s.players["ann"]?.data["peeked"]).toBe(true);
    s = apply(s, { type: "commit", player: "ann", payload: "draw" });
    expect(legalActions(s, "ann", SYNC_REG)).toEqual([]);
    const r = applyAction(s, { type: "step", player: "ann", name: "peek" }, SYNC_REG);
    expect(r.ok === false && r.error.code).toBe("ACTION_NOT_ALLOWED");
  });
});

describe("sync and tick resolution", () => {
  it("resolves the tick as soon as everyone still waiting has committed, even without a new commit", () => {
    // Find a seed where Ann's first draw is her blue chip (prompting) and Bo's isn't.
    let s: GameState | undefined;
    for (let i = 0; i < 200 && !s; i++) {
      let t = createGame(SYNC_SETUP, SYNC_REG, `sync-${i}`);
      t = apply(apply(t, { type: "commit", player: "ann", payload: "draw" }), {
        type: "commit",
        player: "bo",
        payload: "draw",
      });
      const topics = t.players["ann"]?.prompts.map((p) => p.topic);
      if (topics?.includes("quit?") && t.players["bo"]?.prompts.length === 0) s = t;
    }
    if (!s) throw new Error("no suitable seed");
    // Bo commits; Ann has a prompt open, so the tick waits.
    s = apply(s, { type: "commit", player: "bo", payload: "draw" });
    expect(s.step?.tick).toBe(1);
    // Mini brew's own blue prompt comes first.
    const reward = s.players["ann"]?.prompts[0];
    expect(reward?.topic).toBe("blue/reward");
    s = apply(s, { type: "answerPrompt", player: "ann", prompt: reward?.id as string, answer: 0 });
    expect(s.step?.tick).toBe(1);
    // Ann quits via the next prompt; sync marks her done; the tick resolves for Bo at once.
    const prompt = s.players["ann"]?.prompts[0]?.id as string;
    s = apply(s, { type: "answerPrompt", player: "ann", prompt, answer: true });
    expect(s.step?.players["ann"]?.done).toBe(true);
    expect(s.step?.tick).toBe(2);
    expect(s.players["bo"]?.cauldron).toHaveLength(2);
  });
});

describe("moveCauldronChip (Phase 4)", () => {
  it("moves a placed chip forward, capped at the last bubble, with an event", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [["white", 1]]);
    const { state, events } = mutate(start, (k) => {
      const ann = k.player("ann");
      ann.placeChip(ids[0] as string);
      ann.moveCauldronChip(ids[0] as string, 5);
      ann.moveCauldronChip(ids[0] as string, 100);
      ann.moveCauldronChip(ids[0] as string, 3); // already at the end: no event
    });
    expect(state.players["ann"]?.cauldron).toEqual([{ chip: ids[0], index: 20 }]);
    expect(events.filter((e) => e.type === "chipMoved")).toEqual([
      { type: "chipMoved", player: "ann", chip: ids[0], from: 1, to: 6 },
      { type: "chipMoved", player: "ann", chip: ids[0], from: 6, to: 20 },
    ]);
  });

  it("refuses chips that aren't in the cauldron", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [["white", 1]]);
    expect(() =>
      mutate(start, (k) => {
        k.player("ann").moveCauldronChip(ids[0] as string, 1);
      }),
    ).toThrow(/cauldron/);
  });
});

describe("setup validation: book sets (Phase 5)", () => {
  it("accepts sets 1–4 and rejects anything else", () => {
    expect(() =>
      createGame({ ...SETUP, options: { books: { green: 4, purple: 2 } } }, REG, "x"),
    ).not.toThrow();
    expect(() =>
      createGame({ ...SETUP, options: { books: { green: 5 as never } } }, REG, "x"),
    ).toThrow(/set 1, 2, 3 or 4/);
    expect(() =>
      createGame({ ...SETUP, options: { books: { orange: 1 } as never } }, REG, "x"),
    ).toThrow(/no set choice/);
  });
});

describe("placeChip with skipChipEffects", () => {
  it("runs no placement modifiers and no after-place effects for that chip", () => {
    const { state: start, ids } = annBag(createGame(SETUP, REG, "x"), [
      ["orange", 1],
      ["blue", 1],
    ]);
    const { state } = mutate(start, (k) => {
      const ann = k.player("ann");
      // Mini brew's orangeBoost adds 1 and its blue chips ask a question.
      ann.placeChip(ids[0] as string, { skipChipEffects: true });
      ann.placeChip(ids[1] as string, { skipChipEffects: true });
    });
    expect(state.players["ann"]?.cauldron).toEqual([
      { chip: ids[0], index: 1 },
      { chip: ids[1], index: 2 },
    ]);
    expect(state.players["ann"]?.prompts).toEqual([]);
  });
});
