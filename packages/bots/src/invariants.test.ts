/**
 * The invariant checker must catch real corruption: each test plants one
 * defect in an otherwise valid transition and expects exactly that report.
 */
import { DATA } from "@brew/content";
import { applyAction, createGame, type GameEvent, type GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { checkTransition, jsonProblem } from "./invariants";
import { baseRegistry, gameConfig, runGame } from "./sim";

const REG = baseRegistry();

/** A finished game's log, to rebuild states at any point. */
const run = runGame(gameConfig("inv", 0, { playerCounts: [3], bots: ["heuristic"] }), {
  checkInvariants: false,
});

function stateAt(test: (s: GameState) => boolean): {
  before: GameState;
  after: GameState;
  events: GameEvent[];
} {
  let state = createGame(run.config.setup, REG, run.config.seed);
  for (const action of run.log) {
    const r = applyAction(state, action, REG);
    if (!r.ok) throw new Error(r.error.message);
    if (test(r.state)) return { before: state, after: r.state, events: [...r.events] };
    state = r.state;
  }
  throw new Error("no such state");
}

const edit = (s: GameState, fn: (d: GameState) => void): GameState => {
  const copy = JSON.parse(JSON.stringify(s)) as GameState;
  fn(copy);
  return copy;
};

const brewing = stateAt(
  (s) =>
    (s.step?.id === "brew" || s.step?.id === "brewLockstep") &&
    Object.values(s.players).some((p) => p.cauldron.length >= 3),
);
const evaluating = stateAt((s) => s.step?.id === "scoreAndShop" && s.round === 2);
const [A] = run.config.setup.players.map((p) => p.id) as [string];

function violations(t: { before: GameState; after: GameState; events: GameEvent[] }) {
  return checkTransition(t.before, t.after, t.events, REG);
}

describe("checkTransition", () => {
  it("passes real transitions", () => {
    expect(violations(brewing)).toEqual([]);
    expect(violations(evaluating)).toEqual([]);
  });

  const cases: [string, () => string[], RegExp][] = [
    [
      "a chip vanishing",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            const p = d.players[A];
            if (p) p.bag.pop();
          }),
        }),
      /chip conservation/,
    ],
    [
      "a chip in two places",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            const p = d.players[A];
            if (p) p.setAside.push(p.bag[0] as string);
            d.supply["orange-1"] = (d.supply["orange-1"] ?? 0) - 1;
          }),
        }),
      /chip locations/,
    ],
    [
      "a gain without an event",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            d.chips["c9999"] = { color: "orange", value: 1 };
            d.players[A]?.bag.push("c9999");
            d.supply["orange-1"] = (d.supply["orange-1"] ?? 0) - 1;
          }),
        }),
      /chip count changed by 1, events say 0/,
    ],
    [
      "a score going down",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            const p = d.players[A];
            if (p) p.score = (evaluating.before.players[A]?.score ?? 0) - 1;
          }),
        }),
      /score went down/,
    ],
    [
      "negative rubies",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            const p = d.players[A];
            if (p) p.rubies = -1;
          }),
        }),
      /negative rubies/,
    ],
    [
      "a droplet off the track",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            const p = d.players[A];
            if (p) p.droplet = 999;
          }),
        }),
      /droplet off the track/,
    ],
    [
      "a test-tube droplet off the tubes",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            const p = d.players[A];
            if (p) p.tube = 99;
          }),
        }),
      /tube droplet off the tubes/,
    ],
    [
      "a non-JSON value",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            const p = d.players[A];
            if (p) p.data["oops"] = Number.NaN;
          }),
        }),
      /JSON round trip: state\.players\.a\.data\.oops/,
    ],
    [
      "an explosion below the threshold",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            for (const p of Object.values(d.players))
              if (p.cauldron.length >= 3) {
                p.exploded = true;
                p.cauldron = p.cauldron.filter((c) => d.chips[c.chip]?.color !== "white");
                p.bag.push(
                  ...(brewing.after.players[p.id]?.cauldron ?? [])
                    .filter((c) => d.chips[c.chip]?.color === "white")
                    .map((c) => c.chip),
                );
              }
          }),
        }),
      /exploded with whites/,
    ],
    [
      "whites over the threshold without an explosion",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            const p = Object.values(d.players).find((q) => q.cauldron.length >= 3);
            if (!p) return;
            p.exploded = false;
            p.thresholds = {};
            d.roundEffects = [];
            for (const c of p.cauldron) d.chips[c.chip] = { color: "white", value: 3 };
          }),
        }),
      /not exploded/,
    ],
    [
      "a draw after stopping",
      () => {
        const id = brewing.events.find((e) => e.type === "chipPlaced")?.player as string;
        return violations({
          ...brewing,
          before: edit(brewing.before, (d) => {
            const p = d.players[id];
            if (p) p.stopped = true;
          }),
        });
      },
      /drew after stopping/,
    ],
    [
      "a step prompt outliving its step",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            d.players[A]?.prompts.push({
              id: "p999",
              kind: "confirm",
              owner: { kind: "step", step: "scoreAndShop" },
              topic: "x",
              data: null,
            });
          }),
        }),
      /open prompt of step scoreAndShop during brew/,
    ],
    [
      "look-ahead chips without a prompt",
      () =>
        violations({
          ...brewing,
          after: edit(brewing.after, (d) => {
            const p = d.players[A];
            if (p) p.lookahead.push(p.bag.pop() as string);
          }),
        }),
      /look-ahead chips with no prompt/,
    ],
    [
      "a scoring position that isn't the last chip",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            const p = d.players[A];
            const s = p?.data[DATA.scoring] as { last: number } | undefined;
            if (p && s) p.data[DATA.scoring] = { ...s, last: s.last - 1 };
          }),
        }),
      /beyond the scoring position/,
    ],
    [
      "a round going backwards",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            d.round = 1;
          }),
        }),
      /round went backwards/,
    ],
    [
      "a game finishing early",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            d.status = "finished";
          }),
        }),
      /finished in round 2 of 9/,
    ],
    [
      "a chip off the track",
      () =>
        violations({
          ...evaluating,
          after: edit(evaluating.after, (d) => {
            const p = d.players[A];
            const c = p?.cauldron[0];
            if (p && c) p.cauldron[0] = { ...c, index: 500 };
          }),
        }),
      /off the track at 500/,
    ],
  ];
  for (const [what, check, expected] of cases) {
    it(`catches ${what}`, () => {
      const found = check();
      expect(
        found.some((v) => expected.test(v)),
        found.join("\n"),
      ).toBe(true);
    });
  }
});

describe("jsonProblem", () => {
  it("finds the first non-JSON value by path", () => {
    expect(jsonProblem({ a: [1, "x", null, true, { b: {} }] })).toBeNull();
    expect(jsonProblem(Object.create(null))).toBeNull();
    expect(jsonProblem({ a: [1, undefined] })).toBe("state.a[1]");
    expect(jsonProblem({ a: { b: Number.POSITIVE_INFINITY } })).toBe("state.a.b");
    expect(jsonProblem({ a: -0 })).toBe("state.a");
    expect(jsonProblem({ a: new Map() })).toBe("state.a");
    expect(jsonProblem(() => 1)).toBe("state");
  });
});
