import { buildRegistry, createGame } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { PLAYERS } from "./__tests__/harness";
import { basePack } from "./pack/index";
import { BOOK_PRESETS, booksFor } from "./pack/presets";

const REG = buildRegistry([basePack]);
const setup = (players: 2 | 3 | 4, books: Parameters<typeof booksFor>[1] & object) => ({
  players: PLAYERS.slice(0, players),
  packs: ["base"],
  options: { books },
});

describe("book presets (R-SETUP-2)", () => {
  it("first game is all set 1; sets 2–4 put every colour on that set", () => {
    expect(BOOK_PRESETS.firstGame).toEqual({ green: 1, blue: 1, red: 1, yellow: 1, purple: 1 });
    expect(new Set(Object.values(BOOK_PRESETS.set3))).toEqual(new Set([3]));
  });

  it("custom: a preset with per-colour changes", () => {
    expect(booksFor("set2", { blue: 4 })).toEqual({
      green: 2,
      blue: 4,
      red: 2,
      yellow: 2,
      purple: 2,
    });
  });

  it.each(["firstGame", "set2", "set3", "set4"] as const)(
    "%s starts a game with those books and the black side for the player count",
    (preset) => {
      const set = BOOK_PRESETS[preset].green;
      const two = createGame(setup(2, BOOK_PRESETS[preset]), REG, "p");
      expect(two.activeEffects).toEqual(
        expect.arrayContaining([`green-${set}`, `purple-${set}`, "black-2p"]),
      );
      const four = createGame(setup(4, BOOK_PRESETS[preset]), REG, "p");
      expect(four.activeEffects).toContain("black-34p");
    },
  );

  it("invalid sets are rejected when the game is created", () => {
    expect(() => createGame(setup(2, { green: 7 as never }), REG, "p")).toThrow(RangeError);
  });
});
