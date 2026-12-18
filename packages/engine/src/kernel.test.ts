import { produce } from "immer";
import { describe, expect, it } from "vitest";
import { miniBrew, SETUP_2P } from "./__tests__/miniBrew";
import { applyAction, chipCensus, createGame } from "./engine";
import type { HouseRules } from "./houseRules";
import { Kernel } from "./kernel";
import { buildRegistry } from "./registry";
import type { GameEvent, GameSetup, GameState } from "./types";

const REG = buildRegistry([miniBrew]);

function game(options: GameSetup["options"] = {}, seed = "k"): GameState {
  return createGame({ ...SETUP_2P, options }, REG, seed);
}

/** Run `fn` against a kernel over a draft of `state`; return the new state and events. */
function mutate(
  state: GameState,
  fn: (k: Kernel) => void,
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const next = produce(state, (draft) => {
    fn(new Kernel(draft, REG, events));
  });
  return { state: next, events };
}

const rules = (h: Partial<HouseRules>) => ({ houseRules: h });

describe("rubies", () => {
  it("gains and spends, with events", () => {
    const { state, events } = mutate(game(), (k) => {
      const ann = k.player("ann");
      expect(ann.gainRubies(3)).toBe(3);
      expect(ann.spendRubies(2)).toBe(true);
      expect(ann.spendRubies(5)).toBe(false);
      expect(ann.spendRubies(0)).toBe(true);
    });
    expect(state.players["ann"]?.rubies).toBe(1);
    expect(
      events.filter((e) => e.type === "rubiesChanged").map((e) => "delta" in e && e.delta),
    ).toEqual([3, -2]);
  });

  it("house rule rubySupply caps rubies held by all players together", () => {
    const { state } = mutate(game(rules({ rubySupply: 4 })), (k) => {
      expect(k.player("ann").gainRubies(3)).toBe(3);
      expect(k.player("bo").gainRubies(3)).toBe(1);
      expect(k.player("bo").gainRubies(1)).toBe(0);
    });
    expect(state.players["bo"]?.rubies).toBe(1);
  });
});

describe("VP, flask and data", () => {
  it("ignores non-positive VP and only emits real flask changes", () => {
    const { state, events } = mutate(game(), (k) => {
      const ann = k.player("ann");
      ann.gainVP(0);
      ann.gainVP(-2);
      ann.gainVP(3);
      ann.setFlask(true);
      ann.setFlask(false);
      ann.setData("witch", "used");
      k.setData("deck", ["F1"]);
      expect(ann.getData("witch")).toBe("used");
      expect(k.getData("deck")).toEqual(["F1"]);
    });
    expect(state.players["ann"]?.score).toBe(3);
    expect(events.map((e) => e.type)).toEqual(["vpGained", "flaskChanged"]);
  });
});

describe("droplet and test tubes (R-VAR-TUBE)", () => {
  it("standard side: moves the cauldron droplet, capped at the last bubble", () => {
    const { state } = mutate(game(), (k) => {
      k.player("ann").moveDroplet(2);
      k.player("bo").moveDroplet(999);
      k.player("bo").moveDroplet(1);
      k.player("ann").moveDroplet(0);
    });
    expect(state.players["ann"]?.droplet).toBe(2);
    expect(state.players["bo"]?.droplet).toBe(REG.board.trackLastIndex);
  });

  it("test-tube side: asks which droplet, then moves the chosen one", () => {
    const s0 = game({ boardSide: "testTubes" });
    const { state } = mutate(s0, (k) => k.player("ann").moveDroplet(2));
    const prompt = state.players["ann"]?.prompts[0];
    expect(prompt).toMatchObject({
      kind: "chooseOne",
      options: ["cauldron", "tubes"],
      owner: { kind: "system" },
    });
    if (!prompt) throw new Error("no prompt");

    const toTubes = applyAction(
      state,
      { type: "answerPrompt", player: "ann", prompt: prompt.id, answer: 1 },
      REG,
    );
    if (!toTubes.ok) throw new Error(toTubes.error.message);
    expect(toTubes.state.players["ann"]?.tube).toBe(2);
    // Tube 1 = 1 ruby, tube 2 = 1 VP.
    expect(toTubes.state.players["ann"]?.rubies).toBe(1);
    expect(toTubes.state.players["ann"]?.score).toBe(1);

    const toCauldron = applyAction(
      state,
      { type: "answerPrompt", player: "ann", prompt: prompt.id, answer: 0 },
      REG,
    );
    if (!toCauldron.ok) throw new Error(toCauldron.error.message);
    expect(toCauldron.state.players["ann"]?.droplet).toBe(2);
    expect(toCauldron.state.players["ann"]?.tube).toBe(0);
  });

  it("tube chip bonuses ignore book availability by default (OQ-8)", () => {
    // Green is only available from round 2 in mini brew; tube 3 gives a green chip.
    const { state } = mutate(game({ boardSide: "testTubes" }), (k) =>
      k.player("ann").advanceTube(3),
    );
    expect(Object.values(state.chips).filter((c) => c.color === "green")).toHaveLength(1);
    const strict = mutate(
      game({ boardSide: "testTubes", houseRules: { tubeChipsIgnoreBookAvailability: false } }),
      (k) => k.player("ann").advanceTube(3),
    ).state;
    expect(Object.values(strict.chips).filter((c) => c.color === "green")).toHaveLength(0);
  });

  it("tubeOverflow: 'stop' loses extra steps, 'overflowToCauldron' moves the droplet", () => {
    const stop = mutate(game(), (k) => k.player("ann").advanceTube(7)).state;
    expect(stop.players["ann"]?.tube).toBe(4);
    expect(stop.players["ann"]?.droplet).toBe(0);
    const overflow = mutate(game(rules({ tubeOverflow: "overflowToCauldron" })), (k) =>
      k.player("ann").advanceTube(7),
    ).state;
    expect(overflow.players["ann"]?.tube).toBe(4);
    expect(overflow.players["ann"]?.droplet).toBe(3);
  });

  it("applies every reward kind", () => {
    const { state } = mutate(game(), (k) => {
      const ann = k.player("ann");
      ann.applyReward({ kind: "vp", amount: 2 });
      ann.applyReward({ kind: "ruby", amount: 1 });
      ann.applyReward({ kind: "droplet", steps: 1 });
      ann.applyReward({ kind: "chip", color: "orange", value: 1 });
    });
    expect(state.players["ann"]).toMatchObject({ score: 2, rubies: 1, droplet: 1 });
    expect(state.players["ann"]?.bag).toHaveLength(7);
  });
});

describe("chips and the supply", () => {
  it("gainChip takes from the supply; returns null when empty or unavailable", () => {
    const { state } = mutate(game(), (k) => {
      const ann = k.player("ann");
      expect(ann.gainChip("green", 1)).toBeNull(); // green not available in round 1
      expect(ann.gainChip("green", 1, { ignoreAvailability: true })).not.toBeNull();
      expect(ann.gainChip("purple", 1, { ignoreAvailability: true })).toBeNull(); // none in supply
      expect(k.supplyCount("purple", 1)).toBe(0);
    });
    expect(state.supply["green-1"]).toBe(9);
  });

  it("gainsRequireBookInPlay=false allows any colour", () => {
    mutate(game(rules({ gainsRequireBookInPlay: false })), (k) => {
      expect(k.colorAvailable("green")).toBe(true);
    });
  });

  it("keeps the bag sorted by chip id (c2 before c10)", () => {
    const { state } = mutate(game(), (k) => {
      for (let i = 0; i < 6; i++) k.player("ann").gainChip("white", 1);
    });
    const bag = state.players["ann"]?.bag ?? [];
    expect([...bag].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))).toEqual(bag);
  });

  it("returnChipToSupply follows house rule returnedChipsGoTo", () => {
    const back = mutate(game(), (k) =>
      k.player("ann").returnChipToSupply(k.state.players["ann"]?.bag[0] as string),
    ).state;
    expect(back.supply["white-1"]).toBe(15);
    const removed = mutate(game(rules({ returnedChipsGoTo: "removed" })), (k) =>
      k.player("ann").returnChipToSupply(k.state.players["ann"]?.bag[0] as string),
    ).state;
    expect(removed.supply["white-1"]).toBe(14);
    expect(removed.removed["white-1"]).toBe(1);
    for (const s of [back, removed]) expect(chipCensus(s)).toEqual(s.initialSupply);
  });

  it("moves chips between bag, look-ahead, set-aside and cauldron", () => {
    const { state, events } = mutate(game(), (k) => {
      const ann = k.player("ann");
      const drawn = ann.drawChip() as string;
      expect(k.state.players["ann"]?.lookahead).toEqual([drawn]);
      ann.setAside(drawn);
      ann.placeChip(drawn);
      ann.returnPlacedChipsToBag();
      expect(() => ann.returnChipToBag("c999")).toThrow();
    });
    expect(state.players["ann"]?.bag).toHaveLength(6);
    expect(events.map((e) => e.type)).toEqual(
      expect.arrayContaining(["chipDrawn", "chipSetAside", "chipPlaced", "chipReturnedToBag"]),
    );
  });

  it("drawChip returns null from an empty bag", () => {
    mutate(game(), (k) => {
      const ann = k.player("ann");
      for (let i = 0; i < 6; i++) ann.drawChip();
      expect(ann.drawChip()).toBeNull();
      expect(ann.drawAndPlace()).toBeNull();
    });
  });
});

describe("placement (distance pipeline)", () => {
  const firstOf = (k: Kernel, color: string) =>
    k.state.players["ann"]?.bag.find((id) => k.state.chips[id]?.color === color) as string;

  it("places value steps after the last chip, starting from the droplet or rat stone", () => {
    mutate(game(), (k) => {
      const ann = k.player("ann");
      ann.moveDroplet(2);
      expect(ann.placeChip(firstOf(k, "white")).index).toBe(3);
      expect(ann.placeChip(firstOf(k, "white")).index).toBe(4);
      ann.returnPlacedChipsToBag();
      ann.setRatStone(5);
      expect(ann.lastPosition()).toBe(5);
      expect(ann.placeChip(firstOf(k, "white")).index).toBe(6);
    });
  });

  it("applies modifyPlacement hooks from active effects (orange +1)", () => {
    mutate(game(), (k) => {
      expect(k.player("ann").placeChip(firstOf(k, "orange")).index).toBe(2);
    });
  });

  it("caps at the last bubble", () => {
    mutate(game(), (k) => {
      const ann = k.player("ann");
      ann.moveDroplet(19);
      const white2 = k.state.players["ann"]?.bag.find(
        (id) => k.state.chips[id]?.value === 2,
      ) as string;
      expect(ann.placeChip(white2).index).toBe(20);
    });
  });

  it("multiplyNextDistance doubles only the next chip (OQ-16 printedValue: value×2 + extras)", () => {
    mutate(game(), (k) => {
      const ann = k.player("ann");
      ann.multiplyNextDistance(2);
      expect(ann.placeChip(firstOf(k, "orange")).index).toBe(3); // 1×2 + 1
      expect(ann.placeChip(firstOf(k, "white")).index).toBe(4); // back to normal
    });
  });

  it("OQ-16 totalDistance doubles value + extras", () => {
    mutate(game(rules({ doubleAppliesTo: "totalDistance" })), (k) => {
      const ann = k.player("ann");
      k.runHook("start", "ann"); // the doubleNext test effect isn't active: nothing happens
      expect(k.state.players["ann"]?.nextDistanceMultiplier).toBe(1);
      ann.multiplyNextDistance(2);
      expect(ann.placeChip(firstOf(k, "orange")).index).toBe(4); // (1 + 1) × 2
    });
  });

  it("named hooks run on round effects", () => {
    mutate(game(), (k) => {
      k.addRoundEffect("doubleNext");
      k.addRoundEffect("doubleNext");
      expect(k.state.roundEffects).toEqual(["doubleNext"]);
      k.runHook("start", "ann");
      expect(k.state.players["ann"]?.nextDistanceMultiplier).toBe(2);
      expect(() => k.addRoundEffect("nope")).toThrow();
      expect(() => k.activateEffect("nope")).toThrow();
    });
  });
});

describe("explosion threshold (R-BREW-4, OQ-10)", () => {
  it("defaults to 7; 'max' takes the highest setting; changes emit events", () => {
    const { events } = mutate(game(), (k) => {
      const ann = k.player("ann");
      expect(ann.threshold()).toBe(7);
      ann.setThreshold("yellow-3", 8);
      ann.setThreshold("F13", 9);
      ann.setThreshold("yellow-3", 9);
      expect(ann.threshold()).toBe(9);
    });
    expect(events.filter((e) => e.type === "thresholdChanged")).toHaveLength(2);
  });

  it("'stack' adds the raises together", () => {
    mutate(game(rules({ thresholdCombine: "stack" })), (k) => {
      const ann = k.player("ann");
      ann.setThreshold("yellow-3", 8);
      ann.setThreshold("F13", 9);
      expect(ann.threshold()).toBe(10);
    });
  });

  it("counts only white chips toward the total", () => {
    mutate(game(), (k) => {
      const ann = k.player("ann");
      for (const id of [...(k.state.players["ann"]?.bag ?? [])]) ann.placeChip(id);
      expect(ann.whiteTotal()).toBe(5); // 3×1 + 1×2
    });
  });
});

describe("game API", () => {
  it("exposes seats and rejects unknown ids", () => {
    mutate(game(), (k) => {
      expect(k.turnOrder()).toEqual(["ann", "bo"]);
      expect(k.leftOf("ann")).toBe("bo");
      expect(k.rightOf("ann")).toBe("bo");
      expect(() => k.player("zed")).toThrow();
      expect(() => k.chip("c999")).toThrow();
      expect(k.options.boardSide).toBe("standard");
    });
  });

  it("round-scoped fields reset at the start of each round", () => {
    let s = mutate(game(), (k) => {
      k.player("ann").setThreshold("F13", 9);
      k.player("ann").setRatStone(3);
      k.addRoundEffect("doubleNext");
    }).state;
    for (const a of [
      { type: "commit", player: "ann", payload: "stop" },
      { type: "commit", player: "bo", payload: "stop" },
      { type: "step", player: "ann", name: "claim" },
      { type: "step", player: "bo", name: "claim" },
    ] as const) {
      const r = applyAction(s, a, REG);
      if (!r.ok) throw new Error(r.error.message);
      s = r.state;
    }
    expect(s.round).toBe(2);
    expect(s.players["ann"]).toMatchObject({
      thresholds: {},
      ratStone: null,
      stopped: false,
      exploded: false,
    });
    expect(s.roundEffects).toEqual([]);
  });
});
