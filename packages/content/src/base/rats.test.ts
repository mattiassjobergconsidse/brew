import type { GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { act, cauldron, draw, edit, finishRound, newGame, setBag } from "./__tests__/harness";
import { DATA, FORTUNE_EFFECTS } from "./pack/ids";

/** A 4-player game in round 1 with these scores, then on to round 2. */
function round2(scores: number[], next: Parameters<typeof finishRound>[1] = {}): GameState {
  const s = edit(newGame({ players: 4 }), (d) => {
    d.seatOrder.forEach((id, i) => {
      const p = d.players[id];
      if (p) p.score = scores[i] ?? 0;
    });
  });
  return finishRound(s, next);
}

describe("rats (R-RAT)", () => {
  it("R-RAT-1/3: the rulebook example (16, 17, 19, 20 → 2, 1, 0 tails and the leader)", () => {
    const s = round2([16, 17, 19, 20]);
    expect(s.round).toBe(2);
    expect(s.step?.id).toBe("brew");
    const tails = s.seatOrder.map((id) => s.players[id]?.data[DATA.ratTails]);
    expect(tails).toEqual([2, 1, 0, 0]);
  });

  it("R-RAT-2: the rat stone goes that many bubbles past the droplet", () => {
    let s = edit(newGame({ players: 4 }), (d) => {
      const scores = [16, 17, 19, 20];
      d.seatOrder.forEach((id, i) => {
        const p = d.players[id];
        if (p) {
          p.score = scores[i] ?? 0;
          p.droplet = 3;
        }
      });
    });
    s = finishRound(s);
    expect(s.seatOrder.map((id) => s.players[id]?.ratStone)).toEqual([5, 4, null, null]);
  });

  it("R-RAT-2: the first chip counts from the rat stone, later chips from the previous chip", () => {
    let s = round2([16, 17, 19, 20]);
    const bag = setBag(s, "ann", ["white-1", "white-2"]);
    s = draw(bag.state, "ann", bag.ids[0] as string).state;
    s = draw(s, "ann", bag.ids[1] as string).state;
    expect(cauldron(s, "ann")).toEqual([
      ["white-1", 3],
      ["white-2", 5],
    ]);
  });

  it("R-RAT-1: there are no rats in round 1, and the rat stones are cleared at round start", () => {
    const s = newGame({ players: 4 });
    expect(s.seatOrder.map((id) => s.players[id]?.ratStone)).toEqual([null, null, null, null]);
    const r2 = round2([0, 0, 0, 20]);
    expect(r2.seatOrder.map((id) => r2.players[id]?.ratStone)).toEqual([8, 8, 8, null]);
    // Everyone level by round 3: last round's stones are gone.
    const level = edit(r2, (d) => {
      for (const p of Object.values(d.players)) p.score = 20;
    });
    const r3 = finishRound(level);
    expect(r3.seatOrder.map((id) => r3.players[id]?.ratStone)).toEqual([null, null, null, null]);
  });

  it("R-RAT-1: tied leaders get no rats", () => {
    const s = round2([10, 20, 20, 5]);
    expect(s.seatOrder.map((id) => s.players[id]?.data[DATA.ratTails])).toEqual([5, 0, 0, 6]);
  });

  it("F03: rat tails count double", () => {
    const s = round2([16, 17, 19, 20], { effects: [FORTUNE_EFFECTS.ratInvasion] });
    expect(s.seatOrder.map((id) => s.players[id]?.data[DATA.ratTails])).toEqual([4, 2, 0, 0]);
    expect(s.players["ann"]?.ratStone).toBe(4);
  });

  it("F07 hook: forgone rat tails don't move the rat stone", () => {
    const s = round2([16, 17, 19, 20], { forgo: { ann: 1, bo: 3 } });
    expect(s.seatOrder.map((id) => s.players[id]?.data[DATA.ratTails])).toEqual([1, 0, 0, 0]);
    expect(s.seatOrder.map((id) => s.players[id]?.ratStone)).toEqual([1, null, null, null]);
    expect(s.players["ann"]?.data[DATA.ratTailsForgone]).toBe(0);
  });

  it("emits ratStonePlaced for each player with tails", () => {
    const s = edit(newGame({ players: 2 }), (d) => {
      const bo = d.players["bo"];
      if (bo) bo.score = 5;
    });
    // Ann's last stop ends round 1 and starts round 2, so its events include the rats.
    const stopped = act(s, { type: "step", player: "bo", name: "stop" }).state;
    const { events } = act(stopped, { type: "step", player: "ann", name: "stop" });
    expect(events).toContainEqual({
      type: "custom",
      name: "ratStonePlaced",
      player: "ann",
      data: { tails: 2, position: 2 },
    });
  });
});
