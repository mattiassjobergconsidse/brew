import {
  type GameEvent,
  type GameState,
  type HouseRules,
  legalActions,
  seedRng,
} from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  answer,
  brewChips,
  edit,
  finishRound,
  newGame,
  playUntil,
  REGISTRY,
  reject,
  stepAction,
  stopAll,
  withRoundEffects,
} from "./__tests__/harness";
import { BONUS_DIE_FACES } from "./data/bonusDie";
import { scoringSpace } from "./data/track";
import { FORTUNE_EFFECTS, GAME_DATA, TOPIC } from "./pack/ids";

type Opts = Parameters<typeof newGame>[0];

/** A game where each player's droplet starts at the given position. */
function game(opts: Opts = {}, droplets: Record<string, number> = {}): GameState {
  return edit(newGame(opts), (d) => {
    for (const [id, pos] of Object.entries(droplets)) {
      const p = d.players[id];
      if (p) p.droplet = pos;
    }
  });
}

/** Events emitted between a step's start and its completion. */
function inStep(events: readonly GameEvent[], step: string): GameEvent[] {
  const start = events.findIndex((e) => e.type === "stepStarted" && e.step === step);
  if (start < 0) return [];
  const end = events.findIndex(
    (e, i) => i > start && e.type === "stepCompleted" && e.step === step,
  );
  return events.slice(start, end < 0 ? undefined : end + 1);
}

const rollers = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "custom" && e.name === "bonusDieRolled" ? [e.player] : []));

const scoring = (s: GameState, id: string) =>
  s.players[id]?.data["scoring"] as { last: number; start: number; mustChoose: boolean };

/** Play on until `player` may act in the given step. */
function untilTurn(state: GameState, step: string, player: string): GameState {
  return playUntil(
    state,
    (s) => s.step?.id === step && actionNames(s, player).some((n) => !n.startsWith("prompt:")),
  ).state;
}

// ── R-ROUND-LAMP ──────────────────────────────────────────────────────────────

describe("lamps (R-ROUND-LAMP)", () => {
  it("round 6: everyone adds a white 1 to their bag", () => {
    const r5 = edit(newGame(), (d) => {
      d.round = 5;
    });
    const before = r5.players["ann"]?.bag.length ?? 0;
    const r6 = finishRound(r5);
    expect(r6.round).toBe(6);
    expect(r6.players["ann"]?.bag.length).toBe(before + 1);
    expect(r6.players["bo"]?.bag.length).toBe(before + 1);
  });

  it("rounds 2 and 3 announce the yellow and purple books", () => {
    const r2 = playUntil(newGame(), (s) => s.round === 2);
    expect(r2.events).toContainEqual({
      type: "custom",
      name: "lamp",
      data: { kind: "bookEntersPlay", color: "yellow" },
    });
  });
});

// ── R-EVAL-0 ──────────────────────────────────────────────────────────────────

describe("scoring position (R-EVAL-0)", () => {
  it("is fixed from the last chip when evaluation starts", () => {
    const s = stopAll(brewChips(game(), "ann", ["white-2", "orange-1"])).state;
    expect(scoring(s, "ann")).toEqual({ last: 3, start: 0, mustChoose: false });
  });

  it("OQ-26: an empty pot scores from the bubble after its start position", () => {
    const s = stopAll(game({}, { bo: 4 })).state;
    expect(scoring(s, "bo")).toMatchObject({ last: 4, start: 4 });
  });

  it("an exploded pot must choose D or E, unless blue set 2 protected it", () => {
    const s = stopAll(brewChips(game(), "ann", ["white-3", "white-3", "white-2"])).state;
    expect(scoring(s, "ann").mustChoose).toBe(true);
    const p = stopAll(
      brewChips(game({ books: { blue: 2 } }), "ann", ["white-3", "white-3", "blue-1", "white-2"]),
    ).state;
    expect(p.players["ann"]?.exploded).toBe(true);
    expect(scoring(p, "ann").mustChoose).toBe(false);
  });
});

// ── R-EVAL-A ──────────────────────────────────────────────────────────────────

describe("bonus die (R-EVAL-A)", () => {
  it("the furthest unexploded pot rolls", () => {
    let s = brewChips(game(), "ann", ["orange-1"]);
    s = brewChips(s, "bo", ["orange-1", "orange-1"]);
    expect(rollers(stopAll(s).events)).toEqual(["bo"]);
  });

  it("exploded pots never roll, however far they got", () => {
    let s = brewChips(game(), "ann", ["orange-1"]);
    s = brewChips(s, "bo", ["white-3", "white-3", "white-2"]);
    expect(rollers(stopAll(s).events)).toEqual(["ann"]);
    const all = brewChips(game(), "ann", ["white-3", "white-3", "white-2"]);
    expect(
      rollers(stopAll(brewChips(all, "bo", ["white-3", "white-2", "white-3"])).events),
    ).toEqual([]);
  });

  it("on a tie every tied player rolls (house rule bonusDieTieBreak: allRoll)", () => {
    let s = brewChips(game(), "ann", ["orange-1"]);
    s = brewChips(s, "bo", ["orange-1"]);
    expect(rollers(stopAll(s).events)).toEqual(["ann", "bo"]);
  });

  it("closestStartRolls: on a tie only the pot that started nearest the centre rolls", () => {
    const rules: Partial<HouseRules> = { bonusDieTieBreak: "closestStartRolls" };
    let s = brewChips(game({ houseRules: rules }, { bo: 1 }), "ann", ["orange-1", "white-2"]);
    s = brewChips(s, "bo", ["white-2"]);
    expect(rollers(stopAll(s).events)).toEqual(["ann"]);
  });

  it("everyone who reaches the ladle without exploding rolls", () => {
    const rules: Partial<HouseRules> = { bonusDieTieBreak: "closestStartRolls" };
    let s = brewChips(game({ houseRules: rules }, { ann: 51, bo: 52 }), "ann", ["orange-1"]);
    s = brewChips(s, "bo", ["white-1"]);
    expect(scoringSpace(52).kind).toBe("ladle");
    expect(rollers(stopAll(s).events)).toEqual(["ann", "bo"]);
  });

  it("F15: rollers roll twice", () => {
    let s = brewChips(withRoundEffects(game(), FORTUNE_EFFECTS.doubleLuck), "ann", ["orange-1"]);
    s = brewChips(s, "bo", ["white-1"]);
    expect(rollers(stopAll(s).events)).toEqual(["ann", "ann", "bo", "bo"]);
  });

  it("each face gives its reward", () => {
    // Different seeds land on different faces; check the reward follows the face.
    const seen = new Set<number>();
    for (let i = 0; i < 40 && seen.size < 6; i++) {
      // Rigged draws pin the RNG, so reseed it before evaluation.
      const s = edit(brewChips(game(), "ann", ["orange-1"]), (d) => {
        d.rng = seedRng(`die-${i}`);
      });
      const events = inStep(stopAll(s).events, "bonusDie");
      const roll = events.find((e) => e.type === "custom" && e.name === "bonusDieRolled");
      const face = (roll?.type === "custom" && (roll.data as { face: number }).face) as number;
      seen.add(face);
      const reward = BONUS_DIE_FACES[face];
      const expected = {
        vp: "vpGained",
        ruby: "rubiesChanged",
        droplet: "dropletMoved",
        chip: "chipGained",
      }[reward?.kind ?? "vp"];
      expect(events.some((e) => e.type === expected && "player" in e && e.player === "ann")).toBe(
        true,
      );
    }
    expect(seen.size).toBe(6);
  });
});

// ── R-EVAL-B: black ───────────────────────────────────────────────────────────

describe("black (R-BOOK-BLACK-2P / 34P)", () => {
  const effectsOf = (events: readonly GameEvent[], player: string) =>
    inStep(events, "chipEffects")
      .filter((e) => "player" in e && e.player === player)
      .map((e) => e.type);

  it("2 players: more black chips → droplet and a ruby; fewer → nothing", () => {
    const s = brewChips(game(), "ann", ["black-1"]);
    const { events } = stopAll(s);
    expect(effectsOf(events, "ann")).toEqual(["dropletMoved", "rubiesChanged"]);
    expect(effectsOf(events, "bo")).toEqual([]);
  });

  it("2 players: equal counts → droplet (OQ-25: 0 = 0 counts unless blackTieRequiresChip)", () => {
    expect(effectsOf(stopAll(game()).events, "ann")).toEqual(["dropletMoved"]);
    const strict = stopAll(game({ houseRules: { blackTieRequiresChip: true } })).events;
    expect(effectsOf(strict, "ann")).toEqual([]);
    let s = brewChips(game({ houseRules: { blackTieRequiresChip: true } }), "ann", ["black-1"]);
    s = brewChips(s, "bo", ["black-1"]);
    expect(effectsOf(stopAll(s).events, "bo")).toEqual(["dropletMoved"]);
  });

  it("3–4 players: more than one neighbour → droplet; more than both → droplet and a ruby", () => {
    let s = brewChips(game({ players: 3 }), "ann", ["black-1", "black-1"]);
    s = brewChips(s, "bo", ["black-1"]);
    const { events } = stopAll(s);
    expect(effectsOf(events, "ann")).toEqual(["dropletMoved", "rubiesChanged"]);
    expect(effectsOf(events, "bo")).toEqual(["dropletMoved"]); // more than Cy, fewer than Ann
    expect(effectsOf(events, "cy")).toEqual([]);
  });
});

// ── R-EVAL-B: green ───────────────────────────────────────────────────────────

describe("green (R-BOOK-GREEN-1..4)", () => {
  const rubiesInB = (events: readonly GameEvent[]) =>
    inStep(events, "chipEffects").reduce(
      (n, e) => (e.type === "rubiesChanged" && e.player === "ann" ? n + e.delta : n),
      0,
    );

  it("green 1: a ruby per green among the last two chips only", () => {
    const two = stopAll(brewChips(game(), "ann", ["orange-1", "green-1", "green-2"])).events;
    expect(rubiesInB(two)).toBe(2);
    const deep = stopAll(brewChips(game(), "ann", ["green-1", "orange-1", "orange-1"])).events;
    expect(rubiesInB(deep)).toBe(0);
  });

  it("green 2: green 1 → an orange; green 2 → blue or red (a choice)", () => {
    const s = stopAll(brewChips(game({ books: { green: 2 } }), "ann", ["green-1", "green-2"]));
    expect(inStep(s.events, "chipEffects")).toContainEqual(
      expect.objectContaining({ type: "chipGained", player: "ann", color: "orange", value: 1 }),
    );
    const prompt = s.state.players["ann"]?.prompts[0];
    expect(prompt).toMatchObject({ topic: TOPIC.green2Pick, options: ["blue", "red"] });
    const { events } = answer(s.state, "ann", 1);
    expect(events).toContainEqual(
      expect.objectContaining({ type: "chipGained", player: "ann", color: "red", value: 1 }),
    );
  });

  it("green 2: green 4 → yellow or purple, only once those books are in play (OQ-3)", () => {
    const r1 = stopAll(brewChips(game({ books: { green: 2 } }), "ann", ["green-4"]));
    expect(r1.state.players["ann"]?.prompts).toEqual([]);
    const r2 = edit(game({ books: { green: 2 } }), (d) => {
      d.round = 2;
    });
    const s = stopAll(brewChips(r2, "ann", ["green-4"]));
    // Only yellow is in play in round 2, so it is given without asking.
    expect(inStep(s.events, "chipEffects")).toContainEqual(
      expect.objectContaining({ type: "chipGained", player: "ann", color: "yellow", value: 1 }),
    );
  });

  it("green 3: whites exactly 7 → the last chip moves by the green total (OQ-1, OQ-11)", () => {
    const kinds = ["white-3", "white-3", "white-1", "green-2", "green-4"];
    const s = stopAll(brewChips(game({ books: { green: 3 } }), "ann", kinds));
    expect(inStep(s.events, "chipEffects")).toContainEqual(
      expect.objectContaining({ type: "chipMoved", player: "ann", from: 13, to: 19 }),
    );
    expect(scoring(s.state, "ann").last).toBe(19);
    const fixed = stopAll(
      brewChips(
        game({ books: { green: 3 }, houseRules: { green3MovesScoringSpace: false } }),
        "ann",
        kinds,
      ),
    );
    expect(scoring(fixed.state, "ann").last).toBe(13);
    const six = stopAll(
      brewChips(game({ books: { green: 3 } }), "ann", ["white-3", "white-3", "green-2"]),
    );
    expect(inStep(six.events, "chipEffects").some((e) => e.type === "chipMoved")).toBe(false);
  });

  it("green 4: per green among the last two, may pay a ruby to move the droplet", () => {
    const start = edit(game({ books: { green: 4 } }), (d) => {
      const ann = d.players["ann"];
      if (ann) ann.rubies = 5;
    });
    const s = stopAll(brewChips(start, "ann", ["green-1", "green-1"])).state;
    const prompt = s.players["ann"]?.prompts[0];
    expect(prompt).toMatchObject({ topic: TOPIC.green4Pay, kind: "chooseNumber", min: 0, max: 2 });
    const rubies = s.players["ann"]?.rubies ?? 0;
    const droplet = s.players["ann"]?.droplet ?? 0;
    const after = answer(s, "ann", 2).state;
    expect(after.players["ann"]?.rubies).toBe(rubies - 2);
    expect(after.players["ann"]?.droplet).toBe(droplet + 2);
  });
});

// ── R-EVAL-B: purple ──────────────────────────────────────────────────────────

describe("purple (R-BOOK-PURPLE-1..4)", () => {
  const vpInB = (events: readonly GameEvent[]) =>
    inStep(events, "chipEffects").reduce(
      (n, e) => (e.type === "vpGained" && e.player === "ann" ? n + e.amount : n),
      0,
    );

  it("purple 1: 1 → 1 VP; 2 → a choice of tiers; 3+ → up to 2 VP and a droplet", () => {
    expect(vpInB(stopAll(brewChips(game(), "ann", ["purple-1"])).events)).toBe(1);
    const two = stopAll(brewChips(game(), "ann", ["purple-1", "purple-1"])).state;
    expect(two.players["ann"]?.prompts[0]).toMatchObject({
      topic: TOPIC.purple1Tier,
      options: [1, 2],
    });
    const { events } = answer(two, "ann", 1);
    expect(events.filter((e) => e.type === "vpGained" || e.type === "rubiesChanged")).toEqual([
      { type: "vpGained", player: "ann", amount: 1 },
      { type: "rubiesChanged", player: "ann", delta: 1 },
    ]);
    const three = stopAll(
      brewChips(game(), "ann", ["purple-1", "purple-1", "purple-1", "purple-1"]),
    );
    const top = answer(three.state, "ann", 2).events;
    expect(top).toContainEqual({ type: "vpGained", player: "ann", amount: 2 });
    expect(top.some((e) => e.type === "dropletMoved")).toBe(true);
  });

  it("purple 2: return 1/2/3 purples to the supply for one bundle", () => {
    const r3 = edit(game({ books: { purple: 2 } }), (d) => {
      d.round = 3;
    });
    const s = stopAll(brewChips(r3, "ann", ["purple-1", "purple-1", "purple-1", "purple-1"])).state;
    expect(s.players["ann"]?.prompts[0]).toMatchObject({
      topic: TOPIC.purple2Exchange,
      options: [0, 1, 2, 3],
    });
    const supply = s.supply["purple-1"] ?? 0;
    const { state, events } = answer(s, "ann", 3);
    expect(state.supply["purple-1"]).toBe(supply + 3);
    expect(state.players["ann"]?.cauldron).toHaveLength(1);
    expect(events).toContainEqual(
      expect.objectContaining({ type: "chipGained", color: "yellow", value: 4 }),
    );
    expect(events).toContainEqual({ type: "vpGained", player: "ann", amount: 6 });
    const two = answer(s, "ann", 2).events;
    expect(two.filter((e) => e.type === "chipGained").map((e) => "color" in e && e.color)).toEqual([
      "green",
      "blue",
    ]);
    expect(answer(s, "ann", 0).state.players["ann"]?.cauldron).toHaveLength(4);
  });

  it("purple 3: each purple scores by its bubble's printed number", () => {
    // Droplet 8: purples land on 9 (prints 9 → 0) and 10 (prints 10 → 1).
    const low = stopAll(
      brewChips(game({ books: { purple: 3 } }, { ann: 8 }), "ann", ["purple-1", "purple-1"]),
    );
    expect(vpInB(low.events)).toBe(1);
    // Droplet 44: a purple on 45 (prints 30 → 3).
    const high = stopAll(
      brewChips(game({ books: { purple: 3 } }, { ann: 44 }), "ann", ["purple-1"]),
    );
    expect(vpInB(high.events)).toBe(3);
  });

  it("purple 4: upgrade one chip by tier; only tiers with a chip to upgrade are offered", () => {
    const one = stopAll(
      brewChips(game({ books: { purple: 4 } }), "ann", ["purple-1", "red-1"]),
    ).state;
    expect(one.players["ann"]?.prompts[0]).toMatchObject({
      topic: TOPIC.purple4Tier,
      options: [0, 1],
    });
    let s = answer(one, "ann", 1).state;
    expect(s.players["ann"]?.prompts[0]).toMatchObject({
      topic: TOPIC.purple4Chip,
      kind: "chooseCauldronChip",
      filter: { values: [1], colors: ["red"] },
    });
    const red = s.players["ann"]?.cauldron[1]?.chip as string;
    const { state, events } = answer(s, "ann", red);
    s = state;
    expect(events).toContainEqual(
      expect.objectContaining({ type: "chipReturnedToSupply", color: "red", value: 1 }),
    );
    const gained = events.find((e) => e.type === "chipGained");
    expect(gained).toMatchObject({ color: "red", value: 2 });
    expect(s.players["ann"]?.bag).toContain(gained?.type === "chipGained" && gained.chip);

    const three = stopAll(
      brewChips(game({ books: { purple: 4 } }), "ann", [
        "purple-1",
        "purple-1",
        "purple-1",
        "green-2",
      ]),
    ).state;
    expect(three.players["ann"]?.prompts[0]).toMatchObject({ options: [0, 2] });
  });
});

// ── R-EVAL-C ──────────────────────────────────────────────────────────────────

describe("ruby bubble (R-EVAL-C, F19, F20)", () => {
  const inC = (events: readonly GameEvent[]) =>
    inStep(events, "rubyBubble").filter((e) => "player" in e && e.player === "ann");

  it("a scoring bubble with a ruby gives a ruby, exploded or not", () => {
    expect(inC(stopAll(brewChips(game(), "ann", ["white-2", "white-2"])).events)).toEqual([
      { type: "rubiesChanged", player: "ann", delta: 1 },
    ]);
    expect(inC(stopAll(brewChips(game(), "ann", ["white-2", "white-3"])).events)).toEqual([]);
    const exploded = stopAll(brewChips(game(), "ann", ["white-3", "white-3", "white-2"]));
    expect(exploded.state.players["ann"]?.exploded).toBe(true);
    expect(inC(exploded.events)).toEqual([{ type: "rubiesChanged", player: "ann", delta: 1 }]);
  });

  it("F19 adds a ruby; F20 adds 2 VP even when exploded", () => {
    const glitter = withRoundEffects(game(), FORTUNE_EFFECTS.glitter);
    expect(inC(stopAll(brewChips(glitter, "ann", ["white-2", "white-2"])).events)).toEqual([
      { type: "rubiesChanged", player: "ann", delta: 2 },
    ]);
    const streak = withRoundEffects(game(), FORTUNE_EFFECTS.luckyStreak);
    expect(
      inC(stopAll(brewChips(streak, "ann", ["white-3", "white-3", "white-2"])).events),
    ).toEqual([
      { type: "rubiesChanged", player: "ann", delta: 1 },
      { type: "vpGained", player: "ann", amount: 2 },
    ]);
  });
});

// ── R-EVAL-D / E / DE ─────────────────────────────────────────────────────────

describe("VP and shop (R-EVAL-D, R-EVAL-E, R-EVAL-DE)", () => {
  // Ann's pot: last chip on 6, scoring bubble 7 = 7 coins, 1 VP.
  const potOf7 = () => brewChips(game(), "ann", ["white-3", "white-3"]);

  it("D: VP from the scoring bubble, then E: buy in turn order", () => {
    const before = potOf7().players["ann"]?.score ?? 0;
    const s = untilTurn(stopAll(potOf7()).state, "scoreAndShop", "ann");
    expect(actionNames(s, "ann")).toEqual(["buy"]);
    expect(actionNames(s, "bo")).toEqual([]);
    const gainedInEval = (s.players["ann"]?.score ?? 0) - before;
    expect(gainedInEval).toBeGreaterThanOrEqual(1);
    const { state, events } = act(
      s,
      stepAction("ann", "buy", [
        { color: "orange", value: 1 },
        { color: "green", value: 1 },
      ]),
    );
    expect(
      events.filter((e) => e.type === "chipGained").map((e) => "color" in e && e.color),
    ).toEqual(["orange", "green"]);
    expect(actionNames(state, "bo")).toEqual(["buy"]);
  });

  it("E: at most 2 chips, of different colours, affordable, in play and in the supply", () => {
    const s = untilTurn(stopAll(potOf7()).state, "scoreAndShop", "ann");
    const buy = (chips: unknown) => reject(s, stepAction("ann", "buy", chips));
    expect(
      buy([
        { color: "orange", value: 1 },
        { color: "orange", value: 1 },
      ]),
    ).toBe("INVALID_PAYLOAD");
    expect(buy([{ color: "black", value: 1 }])).toBe("INVALID_PAYLOAD"); // 10 > 7 coins
    expect(buy([{ color: "yellow", value: 1 }])).toBe("INVALID_PAYLOAD"); // not before round 2
    expect(buy([{ color: "white", value: 1 }])).toBe("INVALID_PAYLOAD"); // whites aren't sold
    expect(buy([{ color: "green", value: 3 }])).toBe("INVALID_PAYLOAD"); // no such chip
    expect(buy([1, 2, 3])).toBe("INVALID_PAYLOAD");
    expect(buy("orange")).toBe("INVALID_PAYLOAD");
    expect(buy([{ color: "orange" }])).toBe("INVALID_PAYLOAD");
    // Buying nothing is fine; leftover coins are lost.
    const none = act(s, stepAction("ann", "buy", []));
    expect(none.events.some((e) => e.type === "chipGained")).toBe(false);
    expect(actionNames(none.state, "ann")).toEqual([]);
  });

  it("E: the offered purchases are exactly the affordable ones", () => {
    const s = untilTurn(stopAll(potOf7()).state, "scoreAndShop", "ann");
    const buy = legalActions(s, "ann", REGISTRY).find((d) => d.type === "step" && d.name === "buy");
    const offered = buy?.type === "step" ? buy.payloads : [];
    // 7 coins with set-1 books in round 1: orange 3, green 4, blue 5, red 6; one pair fits.
    expect(offered).toEqual([
      [],
      [{ color: "orange", value: 1 }],
      [
        { color: "orange", value: 1 },
        { color: "green", value: 1 },
      ],
      [{ color: "green", value: 1 }],
      [{ color: "blue", value: 1 }],
      [{ color: "red", value: 1 }],
    ]);
  });

  it("DE: an exploded pot gets D or E, not both", () => {
    const exploded = () =>
      stopAll(brewChips(game(), "ann", ["white-3", "white-3", "white-2"])).state;
    const s = untilTurn(exploded(), "scoreAndShop", "ann");
    expect(actionNames(s, "ann")).toEqual(["chooseVP", "chooseShop"]);
    const score = s.players["ann"]?.score ?? 0;
    // Bubble 9: 9 coins, 1 VP.
    const vp = act(s, stepAction("ann", "chooseVP")).state;
    expect(vp.players["ann"]?.score).toBe(score + 1);
    expect(actionNames(vp, "ann")).toEqual([]);
    const shop = act(s, stepAction("ann", "chooseShop")).state;
    expect(shop.players["ann"]?.score).toBe(score);
    expect(actionNames(shop, "ann")).toEqual(["buy"]);
    expect(reject(shop, stepAction("ann", "chooseVP"))).toBe("ACTION_NOT_ALLOWED");
  });

  it("DE: blue set 2 protection gives both", () => {
    const s = untilTurn(
      stopAll(
        brewChips(game({ books: { blue: 2 } }), "ann", ["white-3", "white-3", "blue-1", "white-2"]),
      ).state,
      "scoreAndShop",
      "ann",
    );
    expect(actionNames(s, "ann")).toEqual(["buy"]);
  });
});

// ── R-EVAL-F ──────────────────────────────────────────────────────────────────

describe("spending rubies (R-EVAL-F)", () => {
  function atF(opts: Opts = {}, flaskFull = true) {
    const s = edit(game(opts), (d) => {
      for (const p of Object.values(d.players)) {
        p.rubies = 5;
        p.flaskFull = flaskFull;
      }
    });
    return untilTurn(stopAll(s).state, "spendRubies", "ann");
  }

  it("2 rubies move the droplet (permanently) or refill the flask, as often as affordable", () => {
    let s = atF({}, false);
    const rubies = s.players["ann"]?.rubies ?? 0;
    const droplet = s.players["ann"]?.droplet ?? 0;
    expect(actionNames(s, "ann")).toEqual(["buyDroplet", "refillFlask", "doneRubies"]);
    s = act(s, stepAction("ann", "buyDroplet")).state;
    s = act(s, stepAction("ann", "refillFlask")).state;
    expect(s.players["ann"]).toMatchObject({
      rubies: rubies - 4,
      droplet: droplet + 1,
      flaskFull: true,
    });
    expect(reject(s, stepAction("ann", "refillFlask"))).toBe("ACTION_NOT_ALLOWED");
    expect(reject(s, stepAction("ann", "dance"))).toBe("ACTION_NOT_ALLOWED");
  });

  it("with fewer than 2 rubies there is nothing to do", () => {
    const s = untilTurn(
      stopAll(
        edit(game(), (d) => {
          for (const p of Object.values(d.players)) p.rubies = 7;
        }),
      ).state,
      "spendRubies",
      "ann",
    );
    let t = s;
    for (let i = 0; i < 10 && actionNames(t, "ann").includes("buyDroplet"); i++)
      t = act(t, stepAction("ann", "buyDroplet")).state;
    expect(actionNames(t, "ann")).toEqual([]);
    expect(t.players["ann"]?.rubies).toBeLessThan(2);
  });

  it("R-VAR-TUBE-2: on the test-tube side the player picks which droplet moves", () => {
    let s = atF({ boardSide: "testTubes" });
    // Bonus-die and black-book droplet moves may already have asked; answer those first.
    s = playUntil(
      s,
      (t) => t.step?.id === "spendRubies" && !t.players["ann"]?.prompts.length,
    ).state;
    s = act(s, stepAction("ann", "buyDroplet")).state;
    expect(s.players["ann"]?.prompts[0]).toMatchObject({ topic: "droplet/target" });
    const rubies = s.players["ann"]?.rubies ?? 0;
    s = answer(s, "ann", 1).state;
    expect(s.players["ann"]?.tube).toBe(1);
    expect(s.players["ann"]?.rubies).toBe(rubies + 1); // tube 1's bonus
  });
});

// ── Round end and game end ────────────────────────────────────────────────────

describe("round end (F14, F16)", () => {
  it("F14: whites exactly 7 → droplet 1; F16: every flask refills", () => {
    let s = withRoundEffects(game(), FORTUNE_EFFECTS.perfectBalance, FORTUNE_EFFECTS.magicPotion);
    s = brewChips(s, "ann", ["white-3", "white-3", "white-1"]);
    s = act(s, stepAction("ann", "useFlask")).state;
    s = brewChips(s, "ann", ["white-1"]);
    expect(s.players["ann"]?.flaskFull).toBe(false);
    const { events, state } = playUntil(stopAll(s).state, (t) => t.round === 2);
    const atEnd = inStep(events, "roundEnd");
    expect(atEnd).toContainEqual(expect.objectContaining({ type: "dropletMoved", player: "ann" }));
    expect(atEnd).not.toContainEqual(
      expect.objectContaining({ type: "dropletMoved", player: "bo" }),
    );
    expect(state.players["ann"]?.flaskFull).toBe(true);
  });
});

describe("the final round and game end (R-EVAL-ROUND9, R-END)", () => {
  const finalRound = (opts: Opts = {}) =>
    edit(game(opts), (d) => {
      d.round = 9;
      for (const p of Object.values(d.players)) p.rubies = 5;
    });

  it("E buys VP at 5 coins each; there is no ingredient shop (OQ-7 default)", () => {
    // Last chip on 10 → bubble 11: 11 coins, 2 VP.
    const s = brewChips(finalRound(), "ann", ["white-3", "white-3", "green-4"]);
    const { events } = playUntil(stopAll(s).state, (t) => t.status === "finished");
    const vp = inStep(events, "scoreAndShop").filter(
      (e) => e.type === "vpGained" && e.player === "ann",
    );
    expect(vp.map((e) => e.type === "vpGained" && e.amount)).toEqual([2, 2]);
  });

  it("R-END-2: rubies become VP at 2 each; the game finishes with a ranking", () => {
    const { state, events } = playUntil(
      stopAll(finalRound()).state,
      (t) => t.status === "finished",
    );
    expect(inStep(events, "gameEnd")).toContainEqual({
      type: "vpGained",
      player: "ann",
      amount: 2,
    });
    expect(state.players["ann"]?.rubies).toBeLessThan(2);
    expect(state.status).toBe("finished");
    expect(events).toContainEqual({ type: "gameFinished" });
    const result = state.data[GAME_DATA.result] as { player: string; place: number }[];
    expect(result.map((r) => r.player).sort()).toEqual(["ann", "bo"]);
    expect(result[0]?.place).toBe(1);
  });

  it("R-END-3: a score tie goes to the furthest last-round pot; a full tie is shared", () => {
    // Both pots explode (no bonus die) and both take the bubble's VP; no rubies to convert.
    const ending = (scores: [number, number], boDroplet: number) => {
      let s = edit(finalRound(), (d) => {
        const [ann, bo] = [d.players["ann"], d.players["bo"]];
        if (ann && bo) {
          [ann.score, bo.score] = scores;
          ann.rubies = 0;
          bo.rubies = 0;
          bo.droplet = boDroplet;
        }
      });
      s = brewChips(s, "ann", ["white-3", "white-3", "white-2"]);
      s = brewChips(s, "bo", ["white-3", "white-3", "white-2"]);
      const done = playUntil(stopAll(s).state, (t) => t.status === "finished").state;
      return done.data[GAME_DATA.result] as { player: string; score: number; place: number }[];
    };
    // Ann: last chip 8 → bubble 9 (1 VP, a ruby → 1 ruby, not enough for VP).
    // Bo (droplet 2): last chip 10 → bubble 11 (2 VP). 10+1 = 9+2: Bo got further.
    expect(ending([10, 9], 2)).toEqual([
      { player: "bo", score: 11, place: 1 },
      { player: "ann", score: 11, place: 2 },
    ]);
    // Same pots, same scores: a shared win.
    expect(ending([10, 10], 0)).toEqual([
      { player: "ann", score: 11, place: 1 },
      { player: "bo", score: 11, place: 1 },
    ]);
  });

  it("DE in the final round: an exploded pot gets the bubble's VP or the coin VP", () => {
    const s = brewChips(finalRound(), "ann", ["white-3", "white-3", "white-2"]);
    const t = untilTurn(stopAll(s).state, "scoreAndShop", "ann");
    expect(actionNames(t, "ann")).toEqual(["chooseVP", "chooseShop"]);
    const { events } = act(t, stepAction("ann", "chooseShop"));
    // Bubble 9: 9 coins → 1 VP, and not the bubble's own VP as well.
    const end = events.findIndex((e) => e.type === "stepCompleted" && e.step === "scoreAndShop");
    const before = end < 0 ? events : events.slice(0, end);
    expect(before.filter((e) => e.type === "vpGained" && e.player === "ann")).toEqual([
      { type: "vpGained", player: "ann", amount: 1 },
    ]);
  });

  it("finalRoundShop vpAndIngredients: buy chips or take coins as VP", () => {
    const s = untilTurn(
      stopAll(
        brewChips(finalRound({ houseRules: { finalRoundShop: "vpAndIngredients" } }), "ann", [
          "white-3",
          "white-3",
          "green-4",
        ]),
      ).state,
      "scoreAndShop",
      "ann",
    );
    expect(actionNames(s, "ann")).toEqual(["buy", "coinsToVP"]);
    const score = s.players["ann"]?.score ?? 0;
    expect(act(s, stepAction("ann", "coinsToVP")).state.players["ann"]?.score).toBe(score + 2);
  });

  it("in the final round there is no ruby-spending step", () => {
    const { events } = playUntil(stopAll(finalRound()).state, (t) => t.status === "finished");
    expect(events.some((e) => e.type === "stepStarted" && e.step === "spendRubies")).toBe(false);
  });
});
