import { buildRegistry } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { newGame } from "./__tests__/harness";
import { COLOR_AVAILABLE_FROM } from "./data/books";
import { STARTING_BAG, SUPPLY } from "./data/supply";
import { LAST_BUBBLE_INDEX } from "./data/track";
import { TUBES } from "./data/tubes";
import { BASE_SUPPLY, basePack } from "./pack/index";

function bagCounts(state: ReturnType<typeof newGame>, player: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of state.players[player]?.bag ?? []) {
    const c = state.chips[id];
    const key = `${c?.color}-${c?.value}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

describe("base pack setup (R-SETUP)", () => {
  it("builds a valid registry with the board, supply and pipeline", () => {
    const reg = buildRegistry([basePack]);
    expect(reg.board.trackLastIndex).toBe(LAST_BUBBLE_INDEX);
    expect(reg.board.tubes).toEqual(TUBES);
    expect(reg.rounds).toBe(9);
    expect([reg.minPlayers, reg.maxPlayers]).toEqual([2, 4]);
    expect(Object.values(reg.supply).reduce((a, b) => a + b, 0)).toBe(216);
    expect(reg.pipeline.map((s) => s.id)).toEqual([
      "lamp",
      "fortune",
      "rats",
      "brew",
      "brewLockstep",
      "extraIngredientEarly",
      "redDecisions",
      "extraIngredient",
      "explosionGift",
      "evalStart",
      "bonusDie",
      "chipEffects",
      "rubyBubble",
      "scoreAndShop",
      "spendRubies",
      "roundEnd",
      "gameEnd",
    ]);
  });

  it("R-COMP-2: the supply matches the data table", () => {
    for (const [color, values] of Object.entries(SUPPLY)) {
      for (const [value, count] of Object.entries(values)) {
        expect(BASE_SUPPLY[`${color}-${value}` as keyof typeof BASE_SUPPLY]).toBe(count);
      }
    }
  });

  it("R-SETUP-5: each player's bag holds the 9 starting chips, taken from the supply", () => {
    const s = newGame({ players: 4 });
    const expected = Object.fromEntries(
      STARTING_BAG.map((c) => [`${c.color}-${c.value}`, c.count]),
    );
    for (const id of s.seatOrder) {
      expect(bagCounts(s, id)).toEqual(expected);
      expect(s.players[id]?.bag).toHaveLength(9);
    }
    for (const { color, value, count } of STARTING_BAG) {
      expect(s.supply[`${color}-${value}`]).toBe((SUPPLY[color][value] ?? 0) - 4 * count);
    }
  });

  it("R-SETUP-4: droplet on 0, full flask, no rat stone, score 0, 1 ruby", () => {
    const s = newGame({ players: 3 });
    for (const id of s.seatOrder) {
      expect(s.players[id]).toMatchObject({
        droplet: 0,
        flaskFull: true,
        ratStone: null,
        score: 0,
        rubies: 1,
      });
    }
  });

  it("R-SETUP-2: orange, the black side by player count and the chosen sets are in play", () => {
    expect(newGame({ players: 2 }).activeEffects).toEqual([
      "base-brew",
      "orange",
      "black-2p",
      "green-1",
      "blue-1",
      "red-1",
      "yellow-1",
      "purple-1",
    ]);
    const s = newGame({ players: 3, books: { green: 3, blue: 2, red: 4, yellow: 2, purple: 4 } });
    expect(s.activeEffects).toEqual([
      "base-brew",
      "orange",
      "black-34p",
      "green-3",
      "blue-2",
      "red-4",
      "yellow-2",
      "purple-4",
    ]);
  });

  it("R-SETUP-2: yellow is held back until round 2 and purple until round 3", () => {
    expect(basePack.colorAvailableFrom).toEqual(COLOR_AVAILABLE_FROM);
    expect(COLOR_AVAILABLE_FROM.yellow).toBe(2);
    expect(COLOR_AVAILABLE_FROM.purple).toBe(3);
  });

  it("R-SETUP-6 / R-ROUND: round 1 starts with brewing in seat order (no rats in round 1)", () => {
    const s = newGame({ players: 4 });
    expect(s.round).toBe(1);
    expect(s.seatOrder).toEqual(["ann", "bo", "cy", "di"]);
    expect(s.startPlayer).toBe("ann");
    expect(s.step?.id).toBe("brew");
    expect(s.step?.involved).toEqual(["ann", "bo", "cy", "di"]);
  });
});
