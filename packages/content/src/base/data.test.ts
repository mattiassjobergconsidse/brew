import { CHIP_COLORS, SET_COLORS } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { BONUS_DIE_FACES } from "./data/bonusDie";
import { BOOKS, blackBookFor, COLOR_AVAILABLE_FROM, setBook } from "./data/books";
import { LAMPS } from "./data/lamps";
import { STARTING_BAG, STARTING_RUBIES, SUPPLY, valuesOf } from "./data/supply";
import { LADLE, LAST_BUBBLE_INDEX, scoringSpace, TRACK, TRACK_RINGS } from "./data/track";
import { LAST_TUBE_INDEX, TUBES } from "./data/tubes";

describe("R-TRACK / R-BREW-END: scoring space", () => {
  it("is the bubble right after the last chip", () => {
    expect(scoringSpace(0)).toMatchObject({ kind: "bubble", index: 1, coins: 1, vp: 0 });
    expect(scoringSpace(8)).toMatchObject({
      kind: "bubble",
      index: 9,
      coins: 9,
      vp: 1,
      ruby: true,
    });
  });

  it("is the ladle when the last chip is on the last bubble", () => {
    expect(scoringSpace(LAST_BUBBLE_INDEX)).toEqual({ kind: "ladle", ...LADLE });
    expect(scoringSpace(LAST_BUBBLE_INDEX + 5).kind).toBe("ladle");
  });

  it("rejects invalid indices", () => {
    expect(() => scoringSpace(-1)).toThrow(RangeError);
    expect(() => scoringSpace(1.5)).toThrow(RangeError);
  });

  it("coins never decrease and VP never decrease along the track", () => {
    for (let i = 1; i < TRACK.length; i++) {
      const prev = TRACK[i - 1];
      const cur = TRACK[i];
      expect(cur?.coins).toBeGreaterThanOrEqual(prev?.coins ?? 0);
      expect(cur?.vp).toBeGreaterThanOrEqual(prev?.vp ?? 0);
    }
  });

  it("where two bubbles share a printed number, only the second has a ruby", () => {
    for (let i = 1; i < TRACK.length; i++) {
      const prev = TRACK[i - 1];
      const cur = TRACK[i];
      if (prev && cur && prev.coins === cur.coins) expect(prev.ruby).toBe(false);
    }
  });

  it("rings cover every bubble exactly once", () => {
    const covered = TRACK_RINGS.flatMap(([a, b]) =>
      Array.from({ length: b - a + 1 }, (_, k) => a + k),
    );
    expect(covered).toEqual(TRACK.map((t) => t.index));
  });
});

describe("R-SETUP: starting bag and rubies", () => {
  it("R-SETUP-5: 9 chips (4×w1, 2×w2, 1×w3, orange 1, green 1)", () => {
    expect(STARTING_BAG.reduce((n, c) => n + c.count, 0)).toBe(9);
    expect(
      STARTING_BAG.filter((c) => c.color === "white").reduce((n, c) => n + c.value * c.count, 0),
    ).toBe(11);
  });

  it("R-SETUP-4: 1 ruby each", () => {
    expect(STARTING_RUBIES).toBe(1);
  });

  it("the supply can fill 4 starting bags", () => {
    for (const { color, value, count } of STARTING_BAG) {
      expect(SUPPLY[color][value] ?? 0).toBeGreaterThanOrEqual(count * 4);
    }
  });
});

describe("R-BOOK: recipe books", () => {
  it("has 4 sets for each set colour, plus orange and both black sides", () => {
    for (const color of SET_COLORS) {
      expect(BOOKS.filter((b) => b.color === color).map((b) => b.set)).toEqual([1, 2, 3, 4]);
    }
    expect(BOOKS).toHaveLength(SET_COLORS.length * 4 + 3);
  });

  it("prices exist exactly for the values a colour comes in", () => {
    for (const book of BOOKS) {
      expect(Object.keys(book.prices).map(Number)).toEqual(valuesOf(book.color));
    }
  });

  it("every chip colour except white has a book", () => {
    const withBook = new Set(BOOKS.map((b) => b.color));
    expect(CHIP_COLORS.filter((c) => !withBook.has(c as never))).toEqual(["white"]);
  });

  it("blue, red and yellow act on placement; green, purple and black at evaluation", () => {
    for (const b of BOOKS) {
      const expected =
        b.color === "orange"
          ? "none"
          : ["blue", "red", "yellow"].includes(b.color)
            ? "placement"
            : "evaluation";
      expect(b.timing, b.id).toBe(expected);
    }
  });

  it("R-SETUP-2: black side depends on player count", () => {
    expect(blackBookFor(2).id).toBe("black-2p");
    expect(blackBookFor(3).id).toBe("black-34p");
    expect(blackBookFor(4).id).toBe("black-34p");
  });

  it("owner decisions: blue set 4 = 5/10/20 (OQ-19), green set 3 = 6/11/21 (OQ-1)", () => {
    expect(setBook("blue", 4).prices).toEqual({ 1: 5, 2: 10, 4: 20 });
    expect(setBook("green", 3).prices).toEqual({ 1: 6, 2: 11, 4: 21 });
  });

  it("R-ROUND-LAMP: yellow from round 2, purple from round 3", () => {
    expect(COLOR_AVAILABLE_FROM.yellow).toBe(2);
    expect(COLOR_AVAILABLE_FROM.purple).toBe(3);
    expect(LAMPS[2]).toEqual([{ kind: "bookEntersPlay", color: "yellow" }]);
    expect(LAMPS[3]).toEqual([{ kind: "bookEntersPlay", color: "purple" }]);
  });
});

describe("R-ROUND-LAMP: lamps", () => {
  it("round 6 adds a white 1, round 9 is the final round, others are empty", () => {
    expect(LAMPS[6]).toEqual([{ kind: "everyoneGainsChip", color: "white", value: 1 }]);
    expect(LAMPS[9]).toEqual([{ kind: "finalRound" }]);
    for (const r of [1, 4, 5, 7, 8] as const) expect(LAMPS[r]).toEqual([]);
  });
});

describe("R-EVAL-A: bonus die", () => {
  it("has 6 faces with 1 VP twice", () => {
    expect(BONUS_DIE_FACES).toHaveLength(6);
    expect(BONUS_DIE_FACES.filter((f) => f.kind === "vp" && f.amount === 1)).toHaveLength(2);
    expect(BONUS_DIE_FACES).toContainEqual({ kind: "chip", color: "orange", value: 1 });
  });
});

describe("R-VAR-TUBE: test tubes", () => {
  it("has 13 tubes, the first being the empty start", () => {
    expect(TUBES).toHaveLength(13);
    expect(TUBES[0]).toBeNull();
    expect(LAST_TUBE_INDEX).toBe(12);
  });
});
