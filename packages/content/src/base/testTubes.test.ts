import type { GameState } from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  answer,
  brewChips,
  edit,
  newGame,
  playUntil,
  stepAction,
  stopAll,
} from "./__tests__/harness";
import { TUBES } from "./data/tubes";

/** Round 2 (yellow in play), test-tube side, Ann's tube droplet on `tube`, in step F. */
function atRubies(tube: number): GameState {
  const s = edit(newGame({ boardSide: "testTubes" }), (d) => {
    d.round = 3; // yellow and purple in play
    const ann = d.players["ann"];
    if (ann) [ann.tube, ann.rubies] = [tube, 6];
  });
  return playUntil(
    stopAll(s).state,
    (t) => t.step?.id === "spendRubies" && actionNames(t, "ann").includes("buyDroplet"),
  ).state;
}

describe("test-tube side (R-VAR-TUBE)", () => {
  it("R-VAR-TUBE-1: the tube droplet starts on tube 0", () => {
    expect(newGame({ boardSide: "testTubes" }).players["ann"]?.tube).toBe(0);
  });

  it("R-VAR-TUBE-2: every droplet move asks which droplet; the cauldron one works as usual", () => {
    let s = atRubies(0);
    const droplet = s.players["ann"]?.droplet ?? 0;
    s = act(s, stepAction("ann", "buyDroplet")).state;
    expect(s.players["ann"]?.prompts[0]).toMatchObject({
      topic: "droplet/target",
      options: ["cauldron", "tubes"],
    });
    s = answer(s, "ann", 0).state;
    expect(s.players["ann"]).toMatchObject({ droplet: droplet + 1, tube: 0 });
  });

  it.each(TUBES.map((reward, i) => [i, reward] as const).slice(1))(
    "R-VAR-TUBE-3: reaching tube %i gives %j at once",
    (tube, reward) => {
      const s = atRubies(tube - 1);
      const { state, events } = answer(act(s, stepAction("ann", "buyDroplet")).state, "ann", 1);
      expect(state.players["ann"]?.tube).toBe(tube);
      if (!reward) return;
      const mine = events.filter((e) => "player" in e && e.player === "ann");
      if (reward.kind === "vp")
        expect(mine).toContainEqual({ type: "vpGained", player: "ann", amount: reward.amount });
      if (reward.kind === "ruby")
        expect(mine).toContainEqual({ type: "rubiesChanged", player: "ann", delta: reward.amount });
      if (reward.kind === "chip")
        expect(mine).toContainEqual(
          expect.objectContaining({ type: "chipGained", color: reward.color, value: reward.value }),
        );
    },
  );

  it("R-VAR-TUBE-4: explosions work as on the standard side", () => {
    const s = brewChips(newGame({ boardSide: "testTubes" }), "ann", [
      "white-3",
      "white-3",
      "white-2",
    ]);
    expect(s.players["ann"]?.exploded).toBe(true);
  });
});
