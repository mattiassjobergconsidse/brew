/**
 * Phase 5: every house-rule key, tested with its default **and** its
 * alternative value against the base pack. The guard at the top fails if a key
 * is added without cases here.
 */
import {
  DEFAULT_HOUSE_RULES,
  type GameEvent,
  type GameState,
  HOUSE_RULE_KEYS,
  type HouseRuleKey,
  type HouseRules,
  viewFor,
} from "@brew/engine";
import { describe, expect, it } from "vitest";
import {
  act,
  actionNames,
  answer,
  brewChips,
  edit,
  newGame,
  playRound,
  playUntil,
  REGISTRY,
  rigDraws,
  setBag,
  stepAction,
  stopAll,
} from "./__tests__/harness";
import { TOPIC } from "./pack/ids";

type Opts = Parameters<typeof newGame>[0];
type Rules = Partial<HouseRules>;

const game = (opts: Opts, f: (d: GameState) => void = () => {}) => edit(newGame(opts), f);

/** Ann's first prompt in step B (or undefined). */
const bPrompt = (s: GameState) =>
  s.step?.id === "chipEffects" ? s.players["ann"]?.prompts[0] : undefined;

function inStep(events: readonly GameEvent[], step: string): GameEvent[] {
  const start = events.findIndex((e) => e.type === "stepStarted" && e.step === step);
  if (start < 0) return [];
  const end = events.findIndex(
    (e, i) => i > start && e.type === "stepCompleted" && e.step === step,
  );
  return events.slice(start, end < 0 ? undefined : end + 1);
}

/** Play on until Ann may act in `step`, answering everything else plainly. */
const untilAnn = (s: GameState, step: string) =>
  playUntil(
    s,
    (t) => t.status === "finished" || (t.step?.id === step && actionNames(t, "ann").length > 0),
  ).state;

// Each case returns what the rule decides, so default and alternative can be compared.
const CASES: Record<
  HouseRuleKey,
  { run: (rules: Rules) => unknown; default: unknown; alternative: [Rules, unknown] }
> = {
  gainsRequireBookInPlay: {
    // Green set 2 with a green 4 in round 1: yellow/purple aren't in play yet.
    run: (rules) =>
      bPrompt(
        stopAll(brewChips(game({ books: { green: 2 }, houseRules: rules }), "ann", ["green-4"]))
          .state,
      )?.topic ?? "none",
    default: "none",
    alternative: [{ gainsRequireBookInPlay: false }, TOPIC.green2Pick],
  },
  returnedChipsGoTo: {
    // Purple set 2 returns purples: to the supply, or out of the game.
    run: (rules) => {
      const s = stopAll(
        brewChips(
          game({ books: { purple: 2 }, houseRules: rules }, (d) => {
            d.round = 3;
          }),
          "ann",
          ["purple-1"],
        ),
      ).state;
      const after = answer(s, "ann", 1).state;
      return [
        after.supply["purple-1"] === (s.supply["purple-1"] ?? 0) + 1,
        after.removed["purple-1"] ?? 0,
      ];
    },
    default: [true, 0],
    alternative: [{ returnedChipsGoTo: "removed" }, [false, 1]],
  },
  rubySupply: {
    // A ruby bubble (last chip on 4 → bubble 5): unlimited, or capped at the 2 rubies already out.
    run: (rules) =>
      inStep(
        stopAll(brewChips(game({ houseRules: rules }), "ann", ["white-2", "white-2"])).events,
        "rubyBubble",
      ).length > 2,
    default: true,
    alternative: [{ rubySupply: 2 }, false],
  },
  finalRoundShop: {
    run: (rules) =>
      actionNames(
        untilAnn(
          stopAll(
            brewChips(
              game({ houseRules: rules }, (d) => {
                d.round = 9;
              }),
              "ann",
              ["white-3", "white-3", "green-4"],
            ),
          ).state,
          "scoreAndShop",
        ),
        "ann",
      ),
    default: [],
    alternative: [{ finalRoundShop: "vpAndIngredients" }, ["buy", "coinsToVP"]],
  },
  tubeOverflow: {
    // Test-tube side, droplet already on the last tube; buy a droplet step and pick the tubes.
    run: (rules) => {
      let s = game({ boardSide: "testTubes", houseRules: rules }, (d) => {
        const ann = d.players["ann"];
        if (ann) [ann.tube, ann.rubies] = [12, 6];
      });
      s = untilAnn(stopAll(s).state, "spendRubies");
      const droplet = s.players["ann"]?.droplet ?? 0;
      s = answer(act(s, stepAction("ann", "buyDroplet")).state, "ann", 1).state;
      return [s.players["ann"]?.tube, (s.players["ann"]?.droplet ?? 0) - droplet];
    },
    default: [12, 0],
    alternative: [{ tubeOverflow: "overflowToCauldron" }, [12, 1]],
  },
  tubeChipsIgnoreBookAvailability: {
    // Tube 11 gives a yellow 4, even in round 1 (default), or only once yellow is in play.
    run: (rules) => {
      let s = game({ boardSide: "testTubes", houseRules: rules }, (d) => {
        const ann = d.players["ann"];
        if (ann) [ann.tube, ann.rubies] = [10, 6];
      });
      s = untilAnn(stopAll(s).state, "spendRubies");
      const { events } = answer(act(s, stepAction("ann", "buyDroplet")).state, "ann", 1);
      return events.some((e) => e.type === "chipGained" && e.color === "yellow");
    },
    default: true,
    alternative: [{ tubeChipsIgnoreBookAvailability: false }, false],
  },
  showBagContents: {
    run: (rules) => viewFor(newGame({ houseRules: rules }), "ann", REGISTRY).you?.bag ?? null,
    default: { "green-1": 1, "orange-1": 1, "white-1": 4, "white-2": 2, "white-3": 1 },
    alternative: [{ showBagContents: false }, null],
  },
  thresholdCombine: {
    // Yellow set 3 (8) and a raise to 9: the highest (9), or stacked (10). Whites total 10.
    run: (rules) =>
      brewChips(
        game({ books: { yellow: 3 }, houseRules: rules }, (d) => {
          const ann = d.players["ann"];
          if (ann) ann.thresholds["F13-life-of-luxury"] = 9;
        }),
        "ann",
        ["yellow-1", "white-3", "white-3", "white-3", "white-1"],
      ).players["ann"]?.exploded,
    default: true,
    alternative: [{ thresholdCombine: "stack" }, false],
  },
  green3MovesScoringSpace: {
    run: (rules) => {
      const s = stopAll(
        brewChips(game({ books: { green: 3 }, houseRules: rules }), "ann", [
          "white-3",
          "white-3",
          "white-1",
          "green-2",
          "green-4",
        ]),
      ).state;
      return (s.players["ann"]?.data["scoring"] as { last: number } | undefined)?.last;
    },
    default: 19,
    alternative: [{ green3MovesScoringSpace: false }, 13],
  },
  extraIngredientTiming: {
    // A red set aside (red set 2) and the extra-ingredient card: which step comes first?
    run: (rules) => {
      const s = brewChips(
        game({ books: { red: 2 }, houseRules: rules }, (d) => {
          d.roundEffects.push("F22-extra-ingredient");
        }),
        "ann",
        ["red-1"],
      );
      return stopAll(s).state.step?.id;
    },
    default: "redDecisions",
    alternative: [{ extraIngredientTiming: "beforeRedDecisions" }, "extraIngredientEarly"],
  },
  secondChanceFirstFiveSafe: {
    run: (rules) => {
      const s = playRound(newGame({ houseRules: rules }), { fortune: "F08-second-chance" }).state;
      return brewChips(s, "ann", ["white-3", "white-3", "white-2"]).players["ann"]?.exploded;
    },
    default: false,
    alternative: [{ secondChanceFirstFiveSafe: false }, true],
  },
  fortuneTiesAllGain: {
    run: (rules) => {
      const s = playRound(newGame({ houseRules: rules }), {
        fortune: "F21-beginners-bonus",
        scores: { ann: 10, bo: 10 },
        bags: { ann: [], bo: [] },
      }).state;
      return [s.players["ann"]?.bag.length, s.players["bo"]?.bag.length];
    },
    default: [1, 1],
    alternative: [{ fortuneTiesAllGain: false }, [0, 0]],
  },
  doubleAppliesTo: {
    // Orange, yellow (set 2), then a red 1 with red set 1's +1: 1×2+1 = 3, or (1+1)×2 = 4.
    run: (rules) =>
      brewChips(game({ books: { yellow: 2, red: 1 }, houseRules: rules }), "ann", [
        "orange-1",
        "yellow-1",
        "red-1",
      ]).players["ann"]?.cauldron.at(-1)?.index,
    default: 5,
    alternative: [{ doubleAppliesTo: "totalDistance" }, 6],
  },
  flaskOnLookaheadChips: {
    run: (rules) => {
      const { state, ids } = setBag(game({ books: { blue: 1 }, houseRules: rules }), "ann", [
        "blue-1",
        "white-1",
      ]);
      let s = rigDraws(
        state,
        ids.map((chip) => ({ player: "ann", chip })),
      );
      s = act(s, stepAction("ann", "draw")).state;
      s = answer(s, "ann", ids[1]).state;
      return actionNames(s, "ann").includes("useFlask");
    },
    default: true,
    alternative: [{ flaskOnLookaheadChips: false }, false],
  },
  lockstepRounds1to8: {
    run: (rules) => newGame({ houseRules: rules }).step?.id,
    default: "brew",
    alternative: [{ lockstepRounds1to8: true }, "brewLockstep"],
  },
  fortuneUpgradeWhites: {
    run: (rules) =>
      playRound(newGame({ houseRules: rules }), {
        fortune: "F01-lucky-deal",
        bags: { ann: ["white-1"], bo: ["green-1"] },
      }).state.players["ann"]?.prompts[0]?.kind ?? "green 1 instead",
    default: "green 1 instead",
    alternative: [{ fortuneUpgradeWhites: true }, "chooseChipFrom"],
  },
  bonusDieTieBreak: {
    // Tied on bubble 3; Bo started a bubble further out.
    run: (rules) => {
      let s = brewChips(
        game({ houseRules: rules }, (d) => {
          const bo = d.players["bo"];
          if (bo) bo.droplet = 1;
        }),
        "ann",
        ["orange-1", "white-2"],
      );
      s = brewChips(s, "bo", ["white-2"]);
      return stopAll(s).events.flatMap((e) =>
        e.type === "custom" && e.name === "bonusDieRolled" ? [e.player] : [],
      );
    },
    default: ["ann", "bo"],
    alternative: [{ bonusDieTieBreak: "closestStartRolls" }, ["ann"]],
  },
  blackTieRequiresChip: {
    // Two players, no black chips: 0 = 0.
    run: (rules) =>
      inStep(stopAll(newGame({ houseRules: rules })).events, "chipEffects").some(
        (e) => e.type === "dropletMoved",
      ),
    default: true,
    alternative: [{ blackTieRequiresChip: true }, false],
  },
};

describe("house rules: default and alternative (Phase 5)", () => {
  it("every house-rule key has cases", () => {
    expect(Object.keys(CASES).sort()).toEqual([...HOUSE_RULE_KEYS].sort());
  });

  for (const key of HOUSE_RULE_KEYS) {
    const c = CASES[key];
    describe(key, () => {
      it(`default (${JSON.stringify(DEFAULT_HOUSE_RULES[key])})`, () => {
        expect(c.run({})).toEqual(c.default);
      });
      it(`alternative (${JSON.stringify(c.alternative[0][key])})`, () => {
        expect(c.alternative[0][key]).not.toEqual(DEFAULT_HOUSE_RULES[key]);
        expect(c.run(c.alternative[0])).toEqual(c.alternative[1]);
      });
    });
  }
});
