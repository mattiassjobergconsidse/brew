/**
 * Phase 6 engine hardening: brewing arithmetic helpers, malformed-action
 * rejection (actions may come off the network), prototype-key player IDs,
 * the chip-record cache and the bulk "pot back to the bag" move.
 */
import { produce } from "immer";
import { describe, expect, it } from "vitest";
import { miniBrew, SETUP_2P } from "./__tests__/miniBrew";
import { combineThresholds, explosionThreshold, whiteTotal } from "./brewMath";
import { applyAction, createGame, isJsonValue, legalActions } from "./engine";
import { Kernel } from "./kernel";
import { buildRegistry } from "./registry";
import type { Action, GameEvent, GameState } from "./types";

const REG = buildRegistry([miniBrew]);
const game = (options = {}) => createGame({ ...SETUP_2P, options }, REG, "h");

function mutate(state: GameState, fn: (k: Kernel) => void) {
  const events: GameEvent[] = [];
  const next = produce(state, (draft) => fn(new Kernel(draft, REG, events)));
  return { state: next, events };
}

describe("brewing arithmetic", () => {
  it("combines threshold settings by the house rule", () => {
    expect(combineThresholds({}, "max")).toBe(7);
    expect(combineThresholds({}, "stack")).toBe(7);
    expect(combineThresholds({ y: 8, f: 9 }, "max")).toBe(9);
    expect(combineThresholds({ y: 8, f: 9 }, "stack")).toBe(10);
    // A setting below 7 never lowers the threshold.
    expect(combineThresholds({ y: 6 }, "max")).toBe(7);
    expect(combineThresholds({ y: 6, f: 8 }, "stack")).toBe(8);
  });

  it("reads white totals and thresholds from plain state, like the kernel", () => {
    const { state } = mutate(game(), (k) => {
      const ann = k.player("ann");
      for (const [color, value] of [
        ["white", 2],
        ["white", 1],
        ["white", 2],
        ["orange", 1],
      ] as const) {
        const id = ann.gainChip(color, value, { ignoreAvailability: true }) as string;
        ann.placeChip(id);
      }
      ann.setThreshold("x", 9);
    });
    expect(whiteTotal(state, "ann")).toBe(5);
    expect(whiteTotal(state, "bob")).toBe(0);
    expect(explosionThreshold(state, "ann")).toBe(9);
    expect(explosionThreshold(state, "bob")).toBe(7);
    // Unknown players: neutral values, no throw.
    expect(whiteTotal(state, "nobody")).toBe(0);
    expect(explosionThreshold(state, "nobody")).toBe(7);
  });
});

describe("isJsonValue", () => {
  it("accepts plain JSON", () => {
    for (const v of [null, true, 0, -3.5, "", "x", [], [1, [2]], {}, { a: { b: [null] } }]) {
      expect(isJsonValue(v)).toBe(true);
    }
    expect(isJsonValue(Object.create(null))).toBe(true);
  });

  it("rejects everything else", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 12; i++) deep = [deep];
    for (const v of [
      undefined,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      () => 1,
      Symbol("s"),
      10n,
      new Map(),
      new Set([1]),
      [undefined],
      { a: undefined },
      deep,
    ]) {
      expect(isJsonValue(v)).toBe(false);
    }
  });
});

describe("malformed actions are rejected, never thrown", () => {
  const state = game();
  const bad: [string, unknown][] = [
    ["null", null],
    ["a number", 5],
    ["a string", "draw"],
    ["an array", []],
    ["no player", { type: "step", name: "x" }],
    ["a numeric player", { type: "step", player: 1, name: "x" }],
    ["an unknown type", { type: "bogus", player: "ann" }],
    ["a missing type", { player: "ann" }],
    [
      "a prompt id that isn't a string",
      { type: "answerPrompt", player: "ann", prompt: 1, answer: 0 },
    ],
    ["an undefined answer", { type: "answerPrompt", player: "ann", prompt: "p1" }],
    ["a NaN answer", { type: "answerPrompt", player: "ann", prompt: "p1", answer: Number.NaN }],
    ["a function payload", { type: "step", player: "ann", name: "x", payload: () => 1 }],
    ["a Map payload", { type: "step", player: "ann", name: "x", payload: new Map() }],
    ["a step name that isn't a string", { type: "step", player: "ann", name: null }],
    ["an undefined commit", { type: "commit", player: "ann" }],
    ["an Infinity commit", { type: "commit", player: "ann", payload: Number.POSITIVE_INFINITY }],
  ];
  for (const [what, action] of bad) {
    it(`${what} → MALFORMED_ACTION`, () => {
      const r = applyAction(state, action as Action, REG);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe("MALFORMED_ACTION");
    });
  }

  it("a step action without a payload is well-formed", () => {
    const r = applyAction(state, { type: "step", player: "ann", name: "nope" }, REG);
    expect(r.ok || r.error.code).not.toBe("MALFORMED_ACTION");
  });

  it("checks the shape before anything else, even in a finished game", () => {
    const finished = { ...state, status: "finished" as const };
    const r = applyAction(finished, null as unknown as Action, REG);
    expect(!r.ok && r.error.code).toBe("MALFORMED_ACTION");
  });
});

describe("prototype keys are not players", () => {
  for (const id of ["__proto__", "constructor", "toString", "hasOwnProperty"]) {
    it(`"${id}" is an unknown player`, () => {
      const state = game();
      const r = applyAction(state, { type: "commit", player: id, payload: "draw" }, REG);
      expect(!r.ok && r.error.code).toBe("UNKNOWN_PLAYER");
      expect(legalActions(state, id, REG)).toEqual([]);
    });
  }
});

describe("chip records", () => {
  it("reads chips created earlier in the same action and forgets returned ones", () => {
    mutate(game(), (k) => {
      const ann = k.player("ann");
      const id = ann.gainChip("orange", 1, { ignoreAvailability: true }) as string;
      expect(k.chip(id)).toEqual({ id, color: "orange", value: 1 });
      expect(k.chip(id)).toBe(k.chip(id)); // cached
      ann.returnChipToSupply(id);
      expect(() => k.chip(id)).toThrow(/unknown chip/);
    });
  });

  it("reads chips from an earlier action, and never a prototype key", () => {
    let id = "";
    const { state } = mutate(game(), (k) => {
      id = k.player("ann").gainChip("blue", 1, { ignoreAvailability: true }) as string;
    });
    mutate(state, (k) => {
      expect(k.chip(id)).toEqual({ id, color: "blue", value: 1 });
      expect(() => k.chip("constructor")).toThrow(/unknown chip/);
      k.player("ann").returnChipToSupply(id);
      expect(() => k.chip(id)).toThrow(/unknown chip/);
    });
    // Read-only kernels (legalActions) work over plain frozen state too.
    expect(new Kernel(state, REG, []).chip(id).value).toBe(1);
  });
});

describe("returnPlacedChipsToBag", () => {
  it("moves the pot and look-ahead back in one go: sorted bag, one event per chip", () => {
    const { state: placed } = mutate(game(), (k) => {
      const ann = k.player("ann");
      for (let i = 0; i < 3; i++) ann.drawAndPlace();
      ann.drawChip();
    });
    const ann = placed.players["ann"];
    const moving = [...(ann?.cauldron.map((c) => c.chip) ?? []), ...(ann?.lookahead ?? [])];
    expect(moving).toHaveLength(4);
    const { state, events } = mutate(placed, (k) => k.player("ann").returnPlacedChipsToBag());
    const after = state.players["ann"];
    expect(after?.cauldron).toEqual([]);
    expect(after?.lookahead).toEqual([]);
    expect(after?.bag).toEqual(
      [...(ann?.bag ?? []), ...moving].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))),
    );
    expect(events).toEqual(
      moving.map((chip) => ({ type: "chipReturnedToBag", player: "ann", chip })),
    );
    // An empty pot: nothing happens.
    expect(mutate(state, (k) => k.player("ann").returnPlacedChipsToBag()).events).toEqual([]);
  });
});
