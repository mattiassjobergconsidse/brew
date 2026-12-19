import {
  buildRegistry,
  createGame,
  type GameEvent,
  type GameState,
  type HouseRules,
  viewFor,
} from "@brew/engine";
import { describe, expect, it } from "vitest";
import { BASE_PACK_ID } from "../packId";
import {
  act,
  actionNames,
  answer,
  brewChips,
  edit,
  newGame,
  PLAYERS,
  playRound,
  type RoundPlan,
  reject,
  stepAction,
  stopAll,
} from "./__tests__/harness";
import { FORTUNES, type FortuneId } from "./data/fortunes";
import { FORTUNE_HANDLER_IDS } from "./pack/fortune";
import { DATA, FORTUNE_EFFECTS, GAME_DATA, TOPIC } from "./pack/ids";
import { basePack } from "./pack/index";

/** Round 2 of a 2-player game with this card (and plan) at its start. */
function withCard(
  fortune: FortuneId,
  plan: RoundPlan = {},
  opts: {
    houseRules?: Partial<HouseRules>;
    players?: 2 | 3 | 4;
    books?: Parameters<typeof newGame>[0] extends infer O
      ? O extends { books?: infer B }
        ? B
        : never
      : never;
    round1?: (s: GameState) => GameState;
  } = {},
): { state: GameState; events: readonly GameEvent[] } {
  const start = newGame({
    ...(opts.houseRules ? { houseRules: opts.houseRules } : {}),
    ...(opts.players ? { players: opts.players } : {}),
    ...(opts.books ? { books: opts.books } : {}),
  });
  return playRound(opts.round1 ? opts.round1(start) : start, { ...plan, fortune });
}

const kinds = (s: GameState, player: string, area: "bag" | "lookahead" = "bag") =>
  (s.players[player]?.[area] ?? [])
    .map((id) => `${s.chips[id]?.color}-${s.chips[id]?.value}`)
    .sort();

const promptOf = (s: GameState, player: string) => s.players[player]?.prompts[0];

/** The game waits in the fortune step until every card prompt is answered. */
const atFortune = (s: GameState) => s.step?.id === "fortune";

// ── The deck ──────────────────────────────────────────────────────────────────

describe("the fortune deck (R-SETUP-1, R-FORT)", () => {
  it("every card has a handler", () => {
    expect([...FORTUNE_HANDLER_IDS].sort()).toEqual(FORTUNES.map((c) => c.id).sort());
  });

  it("setup shuffles all 24 cards; each round reveals the next one", () => {
    const reg = buildRegistry([basePack]);
    const setup = { players: PLAYERS.slice(0, 2), packs: ["base"] };
    const a = createGame(setup, reg, "deck-a");
    const deck = a.data[GAME_DATA.fortune] as { deck: string[]; next: number };
    expect([...deck.deck].sort()).toEqual(FORTUNES.map((c) => c.id).sort());
    // Round 1's card is already revealed.
    expect(deck.next).toBe(1);
    expect(a.data[GAME_DATA.fortuneCurrent]).toBe(deck.deck[0]);
    // Another seed, another order.
    const b = createGame(setup, reg, "deck-b");
    expect((b.data[GAME_DATA.fortune] as { deck: string[] }).deck).not.toEqual(deck.deck);
  });

  it("blue cards (and F03) are active for their round only", () => {
    for (const card of Object.values(FORTUNE_EFFECTS)) {
      const { state, events } = withCard(card as FortuneId);
      expect(events).toContainEqual({ type: "custom", name: "fortuneRevealed", data: card });
      expect(state.roundEffects).toEqual([card]);
      const next = playRound(state).state;
      expect(next.roundEffects).toEqual([]);
    }
  });
});

// ── Purple cards ──────────────────────────────────────────────────────────────

describe("F01 lucky deal", () => {
  it("draw 4; may swap one for the next value of its colour; the rest go back", () => {
    const { state } = withCard("F01-lucky-deal", {
      bags: { ann: ["white-1", "green-1", "orange-1", "red-2"] },
    });
    expect(atFortune(state)).toBe(true);
    const prompt = promptOf(state, "ann");
    expect(prompt).toMatchObject({ kind: "chooseChipFrom", optional: true });
    const offered = prompt?.kind === "chooseChipFrom" ? prompt.chips : [];
    expect(offered.map((c) => `${state.chips[c]?.color}-${state.chips[c]?.value}`).sort()).toEqual([
      "green-1",
      "red-2",
    ]);
    const red2 = offered.find((c) => state.chips[c]?.color === "red") as string;
    const after = answer(state, "ann", red2).state;
    expect(kinds(after, "ann")).toEqual(["green-1", "orange-1", "red-4", "white-1"]);
    expect(after.players["ann"]?.lookahead).toEqual([]);
  });

  it("declining keeps the chips as they were", () => {
    const { state } = withCard("F01-lucky-deal", { bags: { ann: ["green-1", "orange-1"] } });
    expect(kinds(answer(state, "ann", null).state, "ann")).toEqual(["green-1", "orange-1"]);
  });

  it("nothing to upgrade → a green 1", () => {
    const { state } = withCard("F01-lucky-deal", {
      bags: { ann: ["white-1", "orange-1", "black-1", "white-3"], bo: ["green-1"] },
    });
    expect(promptOf(state, "ann")).toBeUndefined();
    expect(kinds(state, "ann")).toEqual(["black-1", "green-1", "orange-1", "white-1", "white-3"]);
  });

  it("OQ-20: whites can be upgraded only with house rule fortuneUpgradeWhites", () => {
    const off = withCard("F01-lucky-deal", { bags: { ann: ["white-1"], bo: ["green-1"] } });
    expect(promptOf(off.state, "ann")).toBeUndefined();
    const on = withCard(
      "F01-lucky-deal",
      { bags: { ann: ["white-1"], bo: ["green-1"] } },
      { houseRules: { fortuneUpgradeWhites: true } },
    );
    const prompt = promptOf(on.state, "ann");
    expect(prompt?.kind === "chooseChipFrom" && prompt.chips).toHaveLength(1);
    const after = answer(
      on.state,
      "ann",
      prompt?.kind === "chooseChipFrom" ? prompt.chips[0] : null,
    );
    expect(kinds(after.state, "ann")).toEqual(["white-2"]);
  });
});

describe("F02 choose carefully", () => {
  it("before purple is in play: droplet +2 without asking", () => {
    const { state } = withCard("F02-choose-carefully", { droplets: { ann: 0, bo: 0 } });
    expect(promptOf(state, "ann")).toBeUndefined();
    expect(state.players["ann"]?.droplet).toBeGreaterThanOrEqual(2);
  });

  it("from round 3: droplet +2 or a purple chip", () => {
    const { state } = withCard(
      "F02-choose-carefully",
      {},
      {
        round1: (s) =>
          edit(s, (d) => {
            d.round = 2;
          }),
      },
    );
    expect(state.round).toBe(3);
    expect(promptOf(state, "ann")).toMatchObject({
      kind: "chooseOne",
      options: ["droplet", "purple"],
    });
    const after = answer(state, "ann", 1).state;
    expect(kinds(after, "ann")).toContain("purple-1");
  });
});

describe("F04 charity", () => {
  /** Ruby gains while the card resolves (between its reveal and the rats step). */
  const cardGains = (events: readonly GameEvent[]) => {
    const from = events.findIndex((e) => e.type === "custom" && e.name === "fortuneRevealed");
    const to = events.findIndex(
      (e, i) => i > from && e.type === "stepCompleted" && e.step === "fortune",
    );
    return events
      .slice(from, to)
      .flatMap((e) => (e.type === "rubiesChanged" ? [[e.player, e.delta]] : []));
  };
  it("the player with the fewest rubies gains one", () => {
    const { events } = withCard("F04-charity", { rubies: { ann: 0, bo: 9 } });
    expect(cardGains(events)).toEqual([["ann", 1]]);
  });

  it("tied players all gain one", () => {
    const { events } = withCard("F04-charity", { rubies: { ann: 5, bo: 5 } });
    expect(cardGains(events).sort()).toEqual([
      ["ann", 1],
      ["bo", 1],
    ]);
  });
});

describe("F05 rats' blessing", () => {
  it("1 VP per rat tail received, or any value-4 chip", () => {
    const { state } = withCard("F05-rats-blessing", { scores: { ann: 10, bo: 15 } });
    expect(promptOf(state, "ann")).toMatchObject({ options: ["chip", "vp"] });
    const vp = answer(state, "ann", 1).state;
    expect(vp.players["ann"]?.score).toBe(13); // 3 tails between 10 and 15
    const chip = answer(state, "ann", 0).state;
    expect(promptOf(chip, "ann")).toMatchObject({
      kind: "chooseSupplyChip",
      filter: { values: [4] },
    });
    const got = answer(chip, "ann", { color: "green", value: 4 }).state;
    expect(kinds(got, "ann")).toContain("green-4");
  });
});

describe("F06 hard choice", () => {
  it("a black chip, any value-2 chip, or 3 rubies", () => {
    const { state } = withCard("F06-hard-choice");
    expect(promptOf(state, "ann")).toMatchObject({ options: ["black", "chip", "rubies"] });
    const rubies = state.players["ann"]?.rubies ?? 0;
    expect(answer(state, "ann", 2).state.players["ann"]?.rubies).toBe(rubies + 3);
    expect(kinds(answer(state, "ann", 0).state, "ann")).toContain("black-1");
    const two = answer(state, "ann", 1).state;
    expect(kinds(answer(two, "ann", { color: "blue", value: 2 }).state, "ann")).toContain("blue-2");
    // Only offered kinds are accepted.
    expect(
      reject(two, {
        type: "answerPrompt",
        player: "ann",
        prompt: promptOf(two, "ann")?.id as string,
        answer: { color: "blue", value: 4 },
      }),
    ).toBe("INVALID_ANSWER");
  });
});

describe("F07 good start", () => {
  it("give up 1–3 rat tails for as many rubies; the rat stone moves less", () => {
    const { state } = withCard("F07-good-start", {
      scores: { ann: 10, bo: 15 },
      droplets: { ann: 1 },
    });
    expect(promptOf(state, "ann")).toMatchObject({ kind: "chooseNumber", min: 0, max: 3 });
    expect(promptOf(state, "bo")).toBeUndefined(); // the leader has no tails
    const rubies = state.players["ann"]?.rubies ?? 0;
    const after = answer(state, "ann", 2).state;
    expect(after.players["ann"]?.rubies).toBe(rubies + 2);
    expect(after.players["ann"]?.data[DATA.ratTails]).toBe(1);
    expect(after.players["ann"]?.ratStone).toBe((after.players["ann"]?.droplet ?? 0) + 1);
  });

  it("0 keeps the rat stone as normal", () => {
    const { state } = withCard("F07-good-start", { scores: { ann: 10, bo: 15 } });
    expect(answer(state, "ann", 0).state.players["ann"]?.data[DATA.ratTails]).toBe(3);
  });
});

describe("F09 least gets most", () => {
  it("everyone draws 5; the lowest total gets a blue 2, everyone else a ruby", () => {
    const { state, events } = withCard("F09-least-gets-most", {
      bags: { ann: ["white-1", "white-1"], bo: ["white-3", "green-4"] },
    });
    expect(events).toContainEqual({
      type: "custom",
      name: "fortuneDrawTotal",
      player: "ann",
      data: 2,
    });
    expect(kinds(state, "ann")).toEqual(["blue-2", "white-1", "white-1"]);
    expect(kinds(state, "bo")).toEqual(["green-4", "white-3"]);
    expect(events).toContainEqual({ type: "rubiesChanged", player: "bo", delta: 1 });
  });
});

describe("F10 pot fills", () => {
  it("every droplet moves 1", () => {
    const { events } = withCard("F10-pot-fills");
    const moved = events
      .filter((e) => e.type === "dropletMoved")
      .map((e) => "player" in e && e.player);
    expect(moved).toEqual(expect.arrayContaining(["ann", "bo"]));
  });
});

describe("F17 roll the die", () => {
  it("every player rolls the bonus die once", () => {
    const { state, events } = withCard("F17-roll-the-die");
    const i = events.findIndex((e) => e.type === "custom" && e.name === "fortuneRevealed");
    const rolls = events
      .slice(i)
      .filter((e) => e.type === "custom" && e.name === "bonusDieRolled")
      .map((e) => (e.type === "custom" ? e.player : null));
    // In turn order: Bo starts round 2.
    expect(state.startPlayer).toBe("bo");
    expect(rolls.slice(0, 2)).toEqual(["bo", "ann"]);
  });
});

describe("F18 in good time", () => {
  it("4 VP, or remove a white 1 from the bag", () => {
    const { state } = withCard("F18-in-good-time", { bags: { ann: ["white-1", "white-2"] } });
    expect(promptOf(state, "ann")).toMatchObject({ options: ["vp", "removeWhite"] });
    expect(kinds(answer(state, "ann", 1).state, "ann")).toEqual(["white-2"]);
    const score = state.players["ann"]?.score ?? 0;
    expect(answer(state, "ann", 0).state.players["ann"]?.score).toBe(score + 4);
  });

  it("without a white 1 in the bag: 4 VP without asking", () => {
    const { events } = withCard("F18-in-good-time", { bags: { ann: ["white-2"] } });
    expect(events).toContainEqual({ type: "vpGained", player: "ann", amount: 4 });
  });
});

describe("F21 beginner's bonus", () => {
  it("the fewest VP gains a green 1", () => {
    const { state } = withCard("F21-beginners-bonus", {
      scores: { ann: 5, bo: 10 },
      bags: { ann: [], bo: [] },
    });
    expect(kinds(state, "ann")).toEqual(["green-1"]);
    expect(kinds(state, "bo")).toEqual([]);
  });

  it("OQ-15: ties — all tied gain (default), or nobody (fortuneTiesAllGain off)", () => {
    const plan = { scores: { ann: 10, bo: 10 }, bags: { ann: [], bo: [] } };
    const all = withCard("F21-beginners-bonus", plan).state;
    expect([kinds(all, "ann"), kinds(all, "bo")]).toEqual([["green-1"], ["green-1"]]);
    const none = withCard("F21-beginners-bonus", plan, {
      houseRules: { fortuneTiesAllGain: false },
    }).state;
    expect([kinds(none, "ann"), kinds(none, "bo")]).toEqual([[], []]);
  });
});

describe("F24 fair trade", () => {
  it("may pay 1 ruby for any value-1 chip except purple or black", () => {
    const { state } = withCard("F24-fair-trade");
    const prompt = promptOf(state, "ann");
    expect(prompt).toMatchObject({ kind: "chooseSupplyChip", optional: true });
    const colors = prompt?.kind === "chooseSupplyChip" ? prompt.filter.colors : [];
    expect(colors).not.toContain("purple");
    expect(colors).not.toContain("black");
    const rubies = state.players["ann"]?.rubies ?? 0;
    const after = answer(state, "ann", { color: "orange", value: 1 }).state;
    expect(after.players["ann"]?.rubies).toBe(rubies - 1);
    expect(answer(state, "ann", null).state.players["ann"]?.rubies).toBe(rubies);
  });

  it("no rubies, no offer", () => {
    const { state } = withCard(
      "F24-fair-trade",
      {},
      {
        round1: (s) =>
          edit(s, (d) => {
            for (const p of Object.values(d.players)) p.rubies = 0;
          }),
      },
    );
    // Round 1's ruby bubble may still give one; only players at 0 get no prompt.
    for (const id of state.seatOrder) {
      if ((state.players[id]?.rubies ?? 0) === 0) expect(promptOf(state, id)).toBeUndefined();
    }
  });
});

// ── Blue cards with their own code ────────────────────────────────────────────

describe("F08 second chance (OQ-14)", () => {
  const r2 = (houseRules: Partial<HouseRules> = {}) =>
    withCard("F08-second-chance", {}, { houseRules }).state;

  it("after 5 placed chips: continue or start over", () => {
    let s = brewChips(r2(), "ann", ["orange-1", "green-1", "white-1", "orange-1", "green-1"]);
    expect(promptOf(s, "ann")).toMatchObject({
      topic: TOPIC.secondChanceDecide,
      options: ["continue", "restart"],
    });
    expect(s.players["ann"]?.cauldron).toHaveLength(5);
    s = answer(s, "ann", 1).state;
    expect(s.players["ann"]?.cauldron).toEqual([]);
    expect(s.players["ann"]?.bag).toHaveLength(5);
    // Only once.
    s = brewChips(s, "ann", ["orange-1", "green-1", "white-1", "orange-1", "green-1"]);
    expect(promptOf(s, "ann")).toBeUndefined();
  });

  it("the first 5 chips can't explode, even over the limit (OQ-30); continuing then explodes on the next chip", () => {
    let s = brewChips(r2(), "ann", ["white-3", "white-3", "white-2", "orange-1", "orange-1"]);
    expect(s.players["ann"]?.exploded).toBe(false);
    expect(promptOf(s, "ann")).toMatchObject({ topic: TOPIC.secondChanceDecide });
    s = answer(s, "ann", 0).state;
    expect(s.players["ann"]?.exploded).toBe(false);
    s = brewChips(s, "ann", ["orange-1"]);
    expect(s.players["ann"]?.exploded).toBe(true);
  });

  it("over the limit in the first 5, a player may also stop or start over", () => {
    const s = brewChips(r2(), "ann", ["white-3", "white-3", "white-2"]);
    expect(promptOf(s, "ann")).toBeUndefined(); // the choice comes after the 5th chip
    const stopped = act(s, stepAction("ann", "stop")).state;
    expect(stopped.players["ann"]?.exploded).toBe(false);
    const five = brewChips(s, "ann", ["orange-1", "orange-1"]);
    expect(answer(five, "ann", 1).state.players["ann"]?.cauldron).toEqual([]);
  });

  it("house rule secondChanceFirstFiveSafe off: normal explosions in the first 5", () => {
    const s = brewChips(r2({ secondChanceFirstFiveSafe: false }), "ann", [
      "white-3",
      "white-3",
      "white-2",
    ]);
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(promptOf(s, "ann")).toBeUndefined();
  });

  it("starting over keeps the flask and set-aside chips; continuing ends the protection", () => {
    let s = brewChips(r2(), "ann", ["orange-1", "orange-1", "orange-1", "orange-1", "orange-1"]);
    s = answer(s, "ann", 0).state;
    s = brewChips(s, "ann", ["white-3", "white-3", "white-2"]);
    expect(s.players["ann"]?.exploded).toBe(true);
  });
});

describe("F08 second chance: interactions", () => {
  it("starting over resets yellow set 3's threshold", () => {
    let s = withCard("F08-second-chance", {}, { books: { yellow: 3 } }).state;
    s = brewChips(s, "ann", ["yellow-1", "orange-1", "orange-1", "orange-1", "orange-1"]);
    expect(s.players["ann"]?.thresholds["yellow-3"]).toBe(8);
    s = answer(s, "ann", 1).state;
    expect(s.players["ann"]?.thresholds["yellow-3"]).toBe(7);
  });
});

describe("any-chip choices", () => {
  it("never offer white chips (OQ-29: whites aren't in the supply piles)", () => {
    const two = answer(withCard("F06-hard-choice").state, "ann", 1).state;
    const p2 = promptOf(two, "ann");
    expect(p2?.kind === "chooseSupplyChip" && p2.filter.colors).not.toContain("white");
    const one = promptOf(withCard("F24-fair-trade").state, "ann");
    expect(one?.kind === "chooseSupplyChip" && one.filter.colors).not.toContain("white");
  });

  it("with only one possible kind, it is given without asking", () => {
    const { state } = withCard(
      "F06-hard-choice",
      {},
      {
        round1: (g) =>
          edit(g, (d) => {
            for (const key of Object.keys(d.supply))
              if (key.endsWith("-2") && key !== "red-2") d.supply[key] = 0;
          }),
      },
    );
    const after = answer(state, "ann", 1).state;
    expect(promptOf(after, "ann")).toBeUndefined();
    expect(kinds(after, "ann")).toContain("red-2");
  });
});

describe("F23 explosion gift", () => {
  it("each explosion gives the exploder's left neighbour any value-2 chip, after brewing", () => {
    // Three players, so left (Bo) and right (Cy) differ.
    let s = withCard("F23-explosion-gift", {}, { players: 3 }).state;
    s = brewChips(s, "ann", ["white-3", "white-3", "white-2"]);
    expect(promptOf(s, "bo")).toBeUndefined(); // not while Bo is still brewing
    s = stopAll(s).state;
    expect(s.step?.id).toBe("explosionGift");
    expect(promptOf(s, "bo")).toMatchObject({ kind: "chooseSupplyChip", filter: { values: [2] } });
    expect(promptOf(s, "cy")).toBeUndefined();
    const after = answer(s, "bo", { color: "red", value: 2 }).state;
    expect(kinds(after, "bo")).toContain("red-2");
    expect(after.data[GAME_DATA.explosionGift]).toEqual([]);
  });

  it("no explosion, no chip", () => {
    const s = stopAll(withCard("F23-explosion-gift").state).state;
    expect(s.step?.id).not.toBe("explosionGift");
  });
});

describe("cards and actions", () => {
  it("card prompts block other actions until answered", () => {
    const { state } = withCard("F06-hard-choice");
    expect(actionNames(state, "ann")).toEqual([
      `prompt:${TOPIC.fortune("F06-hard-choice", "choice")}`,
    ]);
    expect(reject(state, stepAction("ann", "draw"))).toBe("PROMPT_PENDING");
    const after = answer(answer(state, "ann", 2).state, "bo", 2).state;
    expect(after.step?.id).toBe("brew");
  });
});

describe("public view data (Phase 10)", () => {
  it("shows the fortune card on the table and each player's explosion threshold", () => {
    const reg = buildRegistry([basePack]);
    const { state } = withCard("F10-pot-fills");
    const view = viewFor(state, "ann", reg);
    expect(view.packs[BASE_PACK_ID]).toMatchObject({ fortune: "F10-pot-fills" });
    expect(view.players.map((p) => p.threshold)).toEqual([7, 7]);
    // The deck itself stays hidden.
    expect(JSON.stringify(view)).not.toContain("deck");
  });

  it("the threshold follows round effects (F13: 9)", () => {
    const { state } = withCard("F13-life-of-luxury");
    const view = viewFor(state, "bo", buildRegistry([basePack]));
    expect(view.players.map((p) => p.threshold)).toEqual([9, 9]);
  });
});
