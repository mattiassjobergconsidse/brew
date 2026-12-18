import type { BookSet, GameState, SetColor } from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  answer,
  cauldron,
  draw,
  edit,
  newGame,
  rigDraws,
  setBag,
  stepAction,
} from "./__tests__/harness";
import { TOPIC } from "./pack/ids";
import { blue2Data, brewData } from "./pack/playerData";

type Books = Partial<Record<SetColor, BookSet>>;

/** A 2-player game with these books, Ann's droplet at `droplet` and this bag. */
function game(books: Books, kinds: string[], droplet = 0, houseRules = {}) {
  const base = edit(newGame({ books, houseRules }), (d) => {
    const ann = d.players["ann"];
    if (ann) ann.droplet = droplet;
  });
  return setBag(base, "ann", kinds);
}

/** Draw these chips in order (each a top-level draw). */
function drawAll(state: GameState, ids: string[]): GameState {
  let s = state;
  for (const id of ids) s = draw(s, "ann", id).state;
  return s;
}

const playerApi = (state: GameState) => ({
  getData: (key: string) => state.players["ann"]?.data[key],
  setData: () => {},
});

// ── Blue ──────────────────────────────────────────────────────────────────────

describe("blue set 1 (R-BOOK-BLUE-1)", () => {
  it("the rulebook example (Lukas: blue 2 shows a white 3 and a red 1; he places the red)", () => {
    const { state, ids } = game({ blue: 1 }, ["blue-2", "white-3", "red-1"]);
    const [blue, white, red] = ids as [string, string, string];
    let s = rigDraws(state, [
      { player: "ann", chip: blue },
      { player: "ann", chip: white },
      { player: "ann", chip: red },
    ]);
    s = act(s, stepAction("ann", "draw")).state;
    const prompt = s.players["ann"]?.prompts[0];
    expect(prompt).toMatchObject({
      kind: "chooseChipFrom",
      topic: TOPIC.blue1Choose,
      optional: true,
    });
    expect(prompt?.kind === "chooseChipFrom" && [...prompt.chips].sort()).toEqual(
      [white, red].sort(),
    );
    expect(actionNames(s, "ann")).toEqual([`prompt:${TOPIC.blue1Choose}`]);
    s = answer(s, "ann", red).state;
    expect(cauldron(s, "ann")).toEqual([
      ["blue-2", 2],
      ["red-1", 3],
    ]);
    expect(s.players["ann"]?.bag).toEqual([white]);
    expect(s.players["ann"]?.lookahead).toEqual([]);
  });

  it("may decline: everything goes back", () => {
    const { state, ids } = game({ blue: 1 }, ["blue-2", "white-3", "red-1"]);
    let s = rigDraws(
      state,
      ids.map((chip) => ({ player: "ann", chip })),
    );
    s = act(s, stepAction("ann", "draw")).state;
    s = answer(s, "ann", null).state;
    expect(cauldron(s, "ann")).toEqual([["blue-2", 2]]);
    expect(s.players["ann"]?.bag).toHaveLength(2);
  });

  it("draws as many as the value, or what's left", () => {
    const { state, ids } = game({ blue: 1 }, ["blue-4", "white-1"]);
    let s = rigDraws(
      state,
      ids.map((chip) => ({ player: "ann", chip })),
    );
    s = act(s, stepAction("ann", "draw")).state;
    const prompt = s.players["ann"]?.prompts[0];
    expect(prompt?.kind === "chooseChipFrom" && prompt.chips).toEqual([ids[1]]);
  });

  it("with an empty bag there is nothing to look at", () => {
    const { state, ids } = game({ blue: 1 }, ["blue-1"]);
    const s = draw(state, "ann", ids[0] as string).state;
    expect(s.players["ann"]?.prompts).toEqual([]);
  });

  it("the chosen chip's own effect triggers (a blue looks again)", () => {
    const { state, ids } = game({ blue: 1 }, ["blue-1", "blue-1", "orange-1"]);
    const [b1, b2, o] = ids as [string, string, string];
    let s = rigDraws(state, [
      { player: "ann", chip: b1 },
      { player: "ann", chip: b2 },
      { player: "ann", chip: o },
    ]);
    s = act(s, stepAction("ann", "draw")).state;
    s = answer(s, "ann", b2).state;
    expect(s.players["ann"]?.prompts[0]).toMatchObject({ topic: TOPIC.blue1Choose });
    s = answer(s, "ann", o).state;
    expect(cauldron(s, "ann")).toEqual([
      ["blue-1", 1],
      ["blue-1", 2],
      ["orange-1", 3],
    ]);
  });

  it("with red set 2, a chosen red is set aside", () => {
    const { state, ids } = game({ blue: 1, red: 2 }, ["blue-1", "red-2"]);
    let s = rigDraws(
      state,
      ids.map((chip) => ({ player: "ann", chip })),
    );
    s = act(s, stepAction("ann", "draw")).state;
    s = answer(s, "ann", ids[1]).state;
    expect(cauldron(s, "ann")).toEqual([["blue-1", 1]]);
    expect(s.players["ann"]?.setAside).toEqual([ids[1]]);
  });

  it("a chosen white can explode the pot, and then can't be saved", () => {
    const { state, ids } = game({ blue: 1 }, ["white-3", "white-3", "blue-1", "white-2"]);
    let s = drawAll(state, ids.slice(0, 2));
    s = rigDraws(s, [
      { player: "ann", chip: ids[2] as string },
      { player: "ann", chip: ids[3] as string },
    ]);
    s = act(s, stepAction("ann", "draw")).state;
    s = answer(s, "ann", ids[3]).state;
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(actionNames(s, "ann")).toEqual([]);
  });

  it("OQ-17: the flask may save a white placed from the look-ahead (house rule flaskOnLookaheadChips)", () => {
    for (const allowed of [true, false]) {
      const { state, ids } = game({ blue: 1 }, ["blue-1", "white-1"], 0, {
        flaskOnLookaheadChips: allowed,
      });
      let s = rigDraws(
        state,
        ids.map((chip) => ({ player: "ann", chip })),
      );
      s = act(s, stepAction("ann", "draw")).state;
      s = answer(s, "ann", ids[1]).state;
      expect(cauldron(s, "ann")).toEqual([
        ["blue-1", 1],
        ["white-1", 2],
      ]);
      expect(actionNames(s, "ann").includes("useFlask")).toBe(allowed);
      expect(brewData(playerApi(s) as never).lookaheadPlacement).toBe(false);
    }
  });
});

describe("blue set 2 (R-BOOK-BLUE-2)", () => {
  function explodeAfter(kinds: string[]): GameState {
    const { state, ids } = game({ blue: 2 }, kinds);
    return drawAll(state, ids);
  }
  const isProtected = (s: GameState) => blue2Data(playerApi(s) as never).protected;

  it("an explosion while placing one of the next 1/2/4 chips is protected", () => {
    // Blue 2: the 2nd chip after it is still covered…
    const second = explodeAfter(["white-3", "blue-2", "white-3", "white-2"]);
    expect(second.players["ann"]?.exploded).toBe(true);
    expect(isProtected(second)).toBe(true);
    // …the 3rd isn't.
    const third = explodeAfter(["blue-2", "white-3", "white-3", "white-2"]);
    expect(third.players["ann"]?.exploded).toBe(true);
    expect(isProtected(third)).toBe(false);
    // Blue 1 covers just the next chip.
    const next = explodeAfter(["white-3", "white-3", "blue-1", "white-2"]);
    expect(isProtected(next)).toBe(true);
  });

  it("the protection ends after that many chips", () => {
    const s = explodeAfter(["white-3", "white-3", "blue-1", "orange-1", "white-2"]);
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(isProtected(s)).toBe(false);
  });

  it("rulebook case: a 4 right after a 2 covers only the next 4 chips", () => {
    const inside = explodeAfter(["blue-2", "blue-4", "white-3", "white-3", "white-1", "white-1"]);
    expect(inside.players["ann"]?.exploded).toBe(true);
    expect(isProtected(inside)).toBe(true);
    const outside = explodeAfter([
      "blue-2",
      "blue-4",
      "orange-1",
      "white-3",
      "white-3",
      "white-1",
      "white-1",
    ]);
    expect(outside.players["ann"]?.exploded).toBe(true);
    expect(isProtected(outside)).toBe(false);
  });

  it("rulebook case: a 2 right after a 4 covers only the next 3 chips", () => {
    const inside = explodeAfter(["blue-4", "blue-2", "white-3", "white-3", "white-2"]);
    expect(isProtected(inside)).toBe(true);
    const outside = explodeAfter(["blue-4", "blue-2", "white-3", "white-3", "orange-1", "white-2"]);
    expect(outside.players["ann"]?.exploded).toBe(true);
    expect(isProtected(outside)).toBe(false);
  });
});

describe("blue sets 3 and 4 (R-BOOK-BLUE-3/4)", () => {
  it("blue 3: landing on a ruby bubble gains a ruby, whatever the value", () => {
    const { state, ids } = game({ blue: 3 }, ["blue-1"], 4);
    const s = drawAll(state, ids);
    expect(cauldron(s, "ann")).toEqual([["blue-1", 5]]);
    expect(s.players["ann"]?.rubies).toBe(2);
    const miss = drawAll(
      ...(Object.values(game({ blue: 3 }, ["blue-2"], 4)) as [GameState, string[]]),
    );
    expect(miss.players["ann"]?.rubies).toBe(1);
  });

  it("blue 4: landing on a ruby bubble gains VP equal to the value", () => {
    const hit = game({ blue: 4 }, ["blue-2"], 3);
    expect(drawAll(hit.state, hit.ids).players["ann"]?.score).toBe(2);
    const four = game({ blue: 4 }, ["blue-4"], 5);
    expect(drawAll(four.state, four.ids).players["ann"]?.score).toBe(4);
    const miss = game({ blue: 4 }, ["blue-2"], 4);
    expect(drawAll(miss.state, miss.ids).players["ann"]?.score).toBe(0);
  });
});

// ── Red ───────────────────────────────────────────────────────────────────────

describe("red set 1 (R-BOOK-RED-1)", () => {
  it.each([
    [0, 1],
    [1, 2],
    [2, 2],
    [3, 3],
    [4, 3],
  ])("with %i orange(s) in the pot a red 1 moves %i", (oranges, distance) => {
    const kinds = [...Array.from({ length: oranges }, () => "orange-1"), "red-1"];
    const { state, ids } = game({ red: 1 }, kinds);
    const s = drawAll(state, ids);
    expect(cauldron(s, "ann").at(-1)).toEqual(["red-1", oranges + distance]);
  });
});

describe("red set 2 (R-BOOK-RED-2) while brewing", () => {
  it("a drawn red goes beside the cauldron instead of in it", () => {
    const { state, ids } = game({ red: 2 }, ["white-1", "red-4"]);
    const s = drawAll(state, ids);
    expect(cauldron(s, "ann")).toEqual([["white-1", 1]]);
    expect(s.players["ann"]?.setAside).toEqual([ids[1]]);
    expect(actionNames(s, "ann")).toContain("returnSetAside");
  });

  it("set-aside chips may go back to the bag at any time", () => {
    const { state, ids } = game({ red: 2 }, ["red-1"]);
    let s = drawAll(state, ids);
    s = act(s, stepAction("ann", "returnSetAside", ids[0])).state;
    expect(s.players["ann"]?.setAside).toEqual([]);
    expect(s.players["ann"]?.bag).toEqual([ids[0]]);
  });
});

describe("red set 3 (R-BOOK-RED-3)", () => {
  it("right after a white, a red moves extra steps equal to that white's value", () => {
    const { state, ids } = game({ red: 3 }, ["white-3", "red-1"]);
    expect(cauldron(drawAll(state, ids), "ann")).toEqual([
      ["white-3", 3],
      ["red-1", 7],
    ]);
  });

  it("no extra after a coloured chip", () => {
    const { state, ids } = game({ red: 3 }, ["white-3", "orange-1", "red-2"]);
    expect(cauldron(drawAll(state, ids), "ann").at(-1)).toEqual(["red-2", 6]);
  });
});

describe("red set 4 (R-BOOK-RED-4)", () => {
  it("with a red in the pot, white 1s move 2 (white 2/3 unchanged; values unchanged for explosion)", () => {
    const { state, ids } = game({ red: 4 }, ["white-1", "red-1", "white-1", "white-2", "white-1"]);
    const s = drawAll(state, ids);
    expect(cauldron(s, "ann")).toEqual([
      ["white-1", 1],
      ["red-1", 2],
      ["white-1", 4],
      ["white-2", 6],
      ["white-1", 8],
    ]);
    expect(s.players["ann"]?.exploded).toBe(false);
  });
});

// ── Yellow ────────────────────────────────────────────────────────────────────

describe("yellow set 1 (R-BOOK-YELLOW-1)", () => {
  it("directly after a white, may return that white; its bubble stays empty", () => {
    const { state, ids } = game({ yellow: 1 }, ["white-2", "yellow-1"]);
    let s = drawAll(state, ids);
    expect(s.players["ann"]?.prompts[0]).toMatchObject({
      kind: "confirm",
      topic: TOPIC.yellow1ReturnWhite,
    });
    s = answer(s, "ann", true).state;
    expect(cauldron(s, "ann")).toEqual([["yellow-1", 3]]);
    expect(s.players["ann"]?.bag).toEqual([ids[0]]);
  });

  it("declining keeps the white", () => {
    const { state, ids } = game({ yellow: 1 }, ["white-2", "yellow-1"]);
    const s = answer(drawAll(state, ids), "ann", false).state;
    expect(cauldron(s, "ann")).toHaveLength(2);
  });

  it("no offer after a coloured chip, or when a red was set aside in between", () => {
    const a = game({ yellow: 1 }, ["white-2", "orange-1", "yellow-1"]);
    expect(drawAll(a.state, a.ids).players["ann"]?.prompts).toEqual([]);
    const b = game({ yellow: 1, red: 2 }, ["white-2", "red-1", "yellow-1"]);
    expect(drawAll(b.state, b.ids).players["ann"]?.prompts).toEqual([]);
  });
});

describe("yellow set 2 (R-BOOK-YELLOW-2)", () => {
  it("the next chip moves double", () => {
    const { state, ids } = game({ yellow: 2 }, ["yellow-1", "white-2", "white-1"]);
    expect(cauldron(drawAll(state, ids), "ann")).toEqual([
      ["yellow-1", 1],
      ["white-2", 5],
      ["white-1", 6],
    ]);
  });

  it("OQ-16: a red set aside by red set 2 doesn't use up the doubling", () => {
    const { state, ids } = game({ yellow: 2, red: 2 }, ["yellow-1", "red-1", "orange-1"]);
    expect(cauldron(drawAll(state, ids), "ann")).toEqual([
      ["yellow-1", 1],
      ["orange-1", 3],
    ]);
  });

  it("OQ-16: house rule doubleAppliesTo decides whether bonuses are doubled", () => {
    const kinds = ["orange-1", "yellow-1", "red-1"];
    const printed = game({ yellow: 2, red: 1 }, kinds, 0, { doubleAppliesTo: "printedValue" });
    expect(cauldron(drawAll(printed.state, printed.ids), "ann").at(-1)).toEqual(["red-1", 5]);
    const total = game({ yellow: 2, red: 1 }, kinds, 0, { doubleAppliesTo: "totalDistance" });
    expect(cauldron(drawAll(total.state, total.ids), "ann").at(-1)).toEqual(["red-1", 6]);
  });
});

describe("yellow set 3 (R-BOOK-YELLOW-3)", () => {
  it("the threshold is 8 from the first yellow and 9 from the third", () => {
    const one = game({ yellow: 3 }, ["yellow-1", "white-3", "white-3", "white-2"]);
    expect(drawAll(one.state, one.ids).players["ann"]?.exploded).toBe(false);
    const oneMore = game({ yellow: 3 }, ["yellow-1", "white-3", "white-3", "white-3"]);
    expect(drawAll(oneMore.state, oneMore.ids).players["ann"]?.exploded).toBe(true);
    const three = game({ yellow: 3 }, [
      "yellow-1",
      "yellow-1",
      "yellow-1",
      "white-3",
      "white-3",
      "white-3",
    ]);
    const s = drawAll(three.state, three.ids);
    expect(s.players["ann"]?.exploded).toBe(false);
    expect(s.players["ann"]?.thresholds).toEqual({ "yellow-3": 9 });
  });

  it("OQ-10: with F13 the highest threshold applies, or they stack (house rule thresholdCombine)", () => {
    const kinds = ["yellow-1", "white-3", "white-3", "white-3", "white-1"];
    const withF13 = (rules: object) => {
      const g = game({ yellow: 3 }, kinds, 0, rules);
      return {
        ids: g.ids,
        state: edit(g.state, (d) => {
          const ann = d.players["ann"];
          if (ann) ann.thresholds["F13-life-of-luxury"] = 9;
        }),
      };
    };
    const max = withF13({ thresholdCombine: "max" });
    expect(drawAll(max.state, max.ids).players["ann"]?.exploded).toBe(true); // 10 > 9
    const stack = withF13({ thresholdCombine: "stack" });
    expect(drawAll(stack.state, stack.ids).players["ann"]?.exploded).toBe(false); // 10 ≤ 7+1+2
  });
});

describe("yellow set 4 (R-BOOK-YELLOW-4)", () => {
  it("the 1st, 2nd and 3rd yellow move +1, +2, +3; later ones nothing extra", () => {
    const { state, ids } = game({ yellow: 4 }, ["yellow-1", "yellow-1", "yellow-1", "yellow-1"]);
    expect(cauldron(drawAll(state, ids), "ann").map(([, i]) => i)).toEqual([2, 5, 9, 10]);
  });
});
