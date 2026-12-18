/**
 * Junk actions for fuzzing `applyAction`: random players, types, names,
 * prompt IDs and payloads, plus outright malformed values (non-objects,
 * undefined, NaN, class instances, deep nesting). Some are legal by chance.
 * The engine must answer each with a result, never throw.
 */
import { ACTION } from "@brew/content";
import type { Action, GameState, Rng } from "@brew/engine";

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[rng.int(items.length)] as T;
}

function deep(n: number): unknown {
  let v: unknown = 1;
  for (let i = 0; i < n; i++) v = [v];
  return v;
}

/** Odd values, JSON and not. */
function junkValue(rng: Rng, state: GameState): unknown {
  const chips = Object.keys(state.chips);
  const values: unknown[] = [
    null,
    true,
    false,
    0,
    -1,
    1,
    2,
    3,
    5,
    1.5,
    999,
    -0,
    "",
    "draw",
    "stop",
    "continue",
    "__proto__",
    "constructor",
    chips.length > 0 ? pick(rng, chips) : "c1",
    { color: "blue", value: 2 },
    { color: "orange", value: 1 },
    { color: "white", value: 1 },
    { color: "__proto__", value: 1 },
    { color: "constructor", value: 1 },
    { color: "blue" },
    { value: 4 },
    [],
    [{ color: "orange", value: 1 }],
    [
      { color: "blue", value: 1 },
      { color: "blue", value: 1 },
    ],
    [
      { color: "green", value: 1 },
      { color: "red", value: 1 },
      { color: "yellow", value: 1 },
    ],
    [null],
    [{}],
    { a: { b: { c: 1 } } },
    deep(20),
    undefined,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    () => 1,
    new Map(),
    Object.create(null),
  ];
  return pick(rng, values);
}

/** One junk action. About one in eight isn't even an object. */
export function junkAction(rng: Rng, state: GameState): Action {
  if (rng.int(8) === 0) return pick(rng, [null, 5, "draw", [], undefined, {}]) as Action;
  const prompts = Object.values(state.players).flatMap((p) => p.prompts.map((q) => q.id));
  const player = pick(rng, [
    ...state.seatOrder,
    ...state.seatOrder,
    "nobody",
    "__proto__",
    "constructor",
    "",
    7,
  ]);
  const type = pick(rng, ["answerPrompt", "step", "commit", "answerPrompt", "step", "bogus", 3]);
  const action: {
    type: unknown;
    player: unknown;
    prompt?: unknown;
    answer?: unknown;
    name?: unknown;
    payload?: unknown;
  } = { type, player };
  if (type === "answerPrompt") {
    action.prompt = pick(rng, [...prompts, ...prompts, "p0", "__proto__", 12]);
    action.answer = junkValue(rng, state);
  } else {
    action.name = pick(rng, [...Object.values(ACTION), "toString", "__proto__", "x", null]);
    if (rng.int(3) > 0) action.payload = junkValue(rng, state);
  }
  return action as unknown as Action;
}
