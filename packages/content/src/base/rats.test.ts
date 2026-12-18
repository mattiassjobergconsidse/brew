import type { GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  cauldron,
  draw,
  edit,
  finishRound,
  newGame,
  playRound,
  type RoundPlan,
  setBag,
} from "./__tests__/harness";
import { DATA, FORTUNE_EFFECTS } from "./pack/ids";

const SEATS = ["ann", "bo", "cy", "di"];

/** A 4-player game moved on to round 2, where scores are set before the rats. */
function round2(scores: number[], plan: RoundPlan = {}): GameState {
  return finishRound(newGame({ players: 4 }), {
    ...plan,
    scores: Object.fromEntries(SEATS.map((id, i) => [id, scores[i] ?? 0])),
  });
}

const tailsOf = (s: GameState) => s.seatOrder.map((id) => s.players[id]?.data[DATA.ratTails]);
const stonesOf = (s: GameState) => s.seatOrder.map((id) => s.players[id]?.ratStone);

describe("rats (R-RAT)", () => {
  it("R-RAT-1/3: the rulebook example (16, 17, 19, 20 → 2, 1, 0 tails and the leader)", () => {
    const s = round2([16, 17, 19, 20]);
    expect(s.round).toBe(2);
    expect(s.step?.id).toBe("brew");
    expect(tailsOf(s)).toEqual([2, 1, 0, 0]);
  });

  it("R-RAT-2: the rat stone goes that many bubbles past the droplet", () => {
    const s = round2([16, 17, 19, 20], { droplets: { ann: 3, bo: 3, cy: 3, di: 3 } });
    expect(s.seatOrder.map((id) => s.players[id]?.droplet)).toEqual([3, 3, 3, 3]);
    expect(stonesOf(s)).toEqual([5, 4, null, null]);
  });

  it("R-RAT-2: the first chip counts from the rat stone, later chips from the previous chip", () => {
    let s = round2([16, 17, 19, 20], { droplets: { ann: 1 } });
    const bag = setBag(s, "ann", ["white-1", "white-2"]);
    s = draw(bag.state, "ann", bag.ids[0] as string).state;
    s = draw(s, "ann", bag.ids[1] as string).state;
    expect(cauldron(s, "ann")).toEqual([
      ["white-1", 4],
      ["white-2", 6],
    ]);
  });

  it("R-RAT-1: there are no rats in round 1, and the rat stones are cleared at round start", () => {
    const s = newGame({ players: 4 });
    expect(stonesOf(s)).toEqual([null, null, null, null]);
    const r2 = round2([10, 10, 10, 30], { droplets: { ann: 2, bo: 2, cy: 2, di: 2 } });
    expect(stonesOf(r2)).toEqual([12, 12, 12, null]);
    // Everyone level by round 3: last round's stones are gone.
    const r3 = finishRound(r2, { scores: { ann: 40, bo: 40, cy: 40, di: 40 } });
    expect(stonesOf(r3)).toEqual([null, null, null, null]);
  });

  it("R-RAT-1: tied leaders get no rats", () => {
    expect(tailsOf(round2([10, 20, 20, 5]))).toEqual([5, 0, 0, 6]);
  });

  it("F03: rat tails count double", () => {
    const s = round2([16, 17, 19, 20], {
      effects: [FORTUNE_EFFECTS.ratInvasion],
      droplets: { ann: 1 },
    });
    expect(tailsOf(s)).toEqual([4, 2, 0, 0]);
    expect(s.players["ann"]?.ratStone).toBe(5);
  });

  it("F07 hook: forgone rat tails don't move the rat stone", () => {
    const s = round2([16, 17, 19, 20], { forgo: { ann: 1, bo: 3 }, droplets: { ann: 1 } });
    expect(tailsOf(s)).toEqual([1, 0, 0, 0]);
    expect(stonesOf(s)).toEqual([2, null, null, null]);
    expect(s.players["ann"]?.data[DATA.ratTailsForgone]).toBe(0);
  });

  it("emits ratStonePlaced for each player with tails", () => {
    const { events } = playRound(newGame({ players: 2 }), {
      scores: { ann: 10, bo: 15 },
      droplets: { ann: 1, bo: 1 },
    });
    expect(events).toContainEqual({
      type: "custom",
      name: "ratStonePlaced",
      player: "ann",
      data: { tails: 3, position: 4 },
    });
  });
});

describe("test harness", () => {
  it("edit leaves the original state alone", () => {
    const s = newGame();
    edit(s, (d) => {
      d.round = 5;
    });
    expect(s.round).toBe(1);
  });
});
