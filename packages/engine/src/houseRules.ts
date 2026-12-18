/**
 * House rules: every ambiguous rule is a host-configurable option with an
 * owner-accepted default. Source of truth: docs/rules/OPEN_QUESTIONS.md,
 * table "House-rule option keys" (a test keeps this file in sync with it).
 *
 * Engine code must read these options and never hard-code a default.
 */

export interface HouseRules {
  /** OQ-3: chips gained from cards/effects only in colours whose book is in play. */
  readonly gainsRequireBookInPlay: boolean;
  /** OQ-5: where chips given up to purple effects go. */
  readonly returnedChipsGoTo: "supply" | "removed";
  /** OQ-6: ruby supply; "unlimited" or a hard cap (the box holds 20). */
  readonly rubySupply: "unlimited" | number;
  /** OQ-7: what step E buys in round 9. */
  readonly finalRoundShop: "vpOnly" | "vpAndIngredients";
  /** OQ-8: test-tube droplet moving past the last tube. */
  readonly tubeOverflow: "stop" | "overflowToCauldron";
  /** OQ-8: test-tube chip bonuses ignore whether the colour's book is in play. */
  readonly tubeChipsIgnoreBookAvailability: boolean;
  /** OQ-9: show each player their bag contents (counts only, never draw order). */
  readonly showBagContents: boolean;
  /** OQ-10: how explosion-threshold raises combine. */
  readonly thresholdCombine: "max" | "stack";
  /** OQ-11: green set 3's move changes the scoring bubble for steps C–E. */
  readonly green3MovesScoringSpace: boolean;
  /** OQ-12: when the "extra ingredient" fortune card resolves. */
  readonly extraIngredientTiming: "afterRedDecisions" | "beforeRedDecisions";
  /** OQ-14: the first 5 chips drawn under "second chance" can't explode the pot. */
  readonly secondChanceFirstFiveSafe: boolean;
  /** OQ-15: on a tie for the fewest VP (F21), all tied players gain; off = nobody does. */
  readonly fortuneTiesAllGain: boolean;
  /** OQ-16: what yellow set 2 doubles. */
  readonly doubleAppliesTo: "printedValue" | "totalDistance";
  /** OQ-17: the flask may save a white chip placed via a blue look-ahead. */
  readonly flaskOnLookaheadChips: boolean;
  /** OQ-18: "stir the pot" lockstep drawing in rounds 1–8 (round 9 is always lockstep). */
  readonly lockstepRounds1to8: boolean;
  /** OQ-20: the "lucky deal" fortune card may upgrade white chips. */
  readonly fortuneUpgradeWhites: boolean;
  /** Rulebook: who rolls the bonus die on a tie. */
  readonly bonusDieTieBreak: "allRoll" | "closestStartRolls";
  /** OQ-25: black 2-player side: an equal count earns the droplet step only if you have a black chip. */
  readonly blackTieRequiresChip: boolean;
}

export type HouseRuleKey = keyof HouseRules;

/** Owner-accepted defaults (2026-12-17). Labelled "Standard" in the lobby. */
export const DEFAULT_HOUSE_RULES: HouseRules = {
  gainsRequireBookInPlay: true,
  returnedChipsGoTo: "supply",
  rubySupply: "unlimited",
  finalRoundShop: "vpOnly",
  tubeOverflow: "stop",
  tubeChipsIgnoreBookAvailability: true,
  showBagContents: true,
  thresholdCombine: "max",
  green3MovesScoringSpace: true,
  extraIngredientTiming: "afterRedDecisions",
  secondChanceFirstFiveSafe: true,
  fortuneTiesAllGain: true,
  doubleAppliesTo: "printedValue",
  flaskOnLookaheadChips: true,
  lockstepRounds1to8: false,
  fortuneUpgradeWhites: false,
  bonusDieTieBreak: "allRoll",
  blackTieRequiresChip: false,
};

/** How each option's value is shaped: drives validation (protocol) and the lobby UI (Phase 8). */
export type HouseRuleShape =
  | { readonly kind: "boolean" }
  | { readonly kind: "enum"; readonly values: readonly string[] }
  | { readonly kind: "unlimitedOrCount"; readonly min: number };

export interface HouseRuleMeta {
  /** Where the rule comes from: an OPEN_QUESTIONS id (e.g. "OQ-3") or "rulebook". */
  readonly source: string;
  readonly shape: HouseRuleShape;
}

const BOOL = { kind: "boolean" } as const;

export const HOUSE_RULES_META: { readonly [K in HouseRuleKey]: HouseRuleMeta } = {
  gainsRequireBookInPlay: { source: "OQ-3", shape: BOOL },
  returnedChipsGoTo: { source: "OQ-5", shape: { kind: "enum", values: ["supply", "removed"] } },
  rubySupply: { source: "OQ-6", shape: { kind: "unlimitedOrCount", min: 1 } },
  finalRoundShop: {
    source: "OQ-7",
    shape: { kind: "enum", values: ["vpOnly", "vpAndIngredients"] },
  },
  tubeOverflow: { source: "OQ-8", shape: { kind: "enum", values: ["stop", "overflowToCauldron"] } },
  tubeChipsIgnoreBookAvailability: { source: "OQ-8", shape: BOOL },
  showBagContents: { source: "OQ-9", shape: BOOL },
  thresholdCombine: { source: "OQ-10", shape: { kind: "enum", values: ["max", "stack"] } },
  green3MovesScoringSpace: { source: "OQ-11", shape: BOOL },
  extraIngredientTiming: {
    source: "OQ-12",
    shape: { kind: "enum", values: ["afterRedDecisions", "beforeRedDecisions"] },
  },
  secondChanceFirstFiveSafe: { source: "OQ-14", shape: BOOL },
  fortuneTiesAllGain: { source: "OQ-15", shape: BOOL },
  doubleAppliesTo: {
    source: "OQ-16",
    shape: { kind: "enum", values: ["printedValue", "totalDistance"] },
  },
  flaskOnLookaheadChips: { source: "OQ-17", shape: BOOL },
  lockstepRounds1to8: { source: "OQ-18", shape: BOOL },
  fortuneUpgradeWhites: { source: "OQ-20", shape: BOOL },
  bonusDieTieBreak: {
    source: "rulebook",
    shape: { kind: "enum", values: ["allRoll", "closestStartRolls"] },
  },
  blackTieRequiresChip: { source: "OQ-25", shape: BOOL },
};

/** All option keys, in the order of the OPEN_QUESTIONS table. */
export const HOUSE_RULE_KEYS = Object.keys(DEFAULT_HOUSE_RULES) as readonly HouseRuleKey[];

/** Fill in defaults for any option the host didn't set. */
export function withDefaultHouseRules(partial: Partial<HouseRules> = {}): HouseRules {
  return { ...DEFAULT_HOUSE_RULES, ...partial };
}
