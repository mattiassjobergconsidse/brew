import { DEFAULT_HOUSE_RULES, type HouseRules } from "@brew/engine";
import { z } from "zod";

/**
 * Validates house rules arriving over the network (host settings in the lobby,
 * saved presets). Keys and values mirror `HouseRules` in @brew/engine; a test
 * keeps them in sync with HOUSE_RULES_META.
 */
export const houseRulesSchema = z
  .object({
    gainsRequireBookInPlay: z.boolean(),
    returnedChipsGoTo: z.enum(["supply", "removed"]),
    rubySupply: z.union([z.literal("unlimited"), z.number().int().min(1)]),
    finalRoundShop: z.enum(["vpOnly", "vpAndIngredients"]),
    tubeOverflow: z.enum(["stop", "overflowToCauldron"]),
    tubeChipsIgnoreBookAvailability: z.boolean(),
    showBagContents: z.boolean(),
    thresholdCombine: z.enum(["max", "stack"]),
    green3MovesScoringSpace: z.boolean(),
    extraIngredientTiming: z.enum(["afterRedDecisions", "beforeRedDecisions"]),
    secondChanceFirstFiveSafe: z.boolean(),
    fortuneTiesAllGain: z.boolean(),
    doubleAppliesTo: z.enum(["printedValue", "totalDistance"]),
    flaskOnLookaheadChips: z.boolean(),
    lockstepRounds1to8: z.boolean(),
    fortuneUpgradeWhites: z.boolean(),
    bonusDieTieBreak: z.enum(["allRoll", "closestStartRolls"]),
    blackTieRequiresChip: z.boolean(),
  })
  .strict() satisfies z.ZodType<HouseRules>;

/** Partial house rules (what a host actually changed); unknown keys are rejected. */
export const partialHouseRulesSchema = houseRulesSchema.partial();

/**
 * Parse untrusted input into complete house rules, filling unset options with
 * the defaults. Throws a ZodError on unknown keys or invalid values.
 */
export function parseHouseRules(input: unknown): HouseRules {
  const parsed = partialHouseRulesSchema.parse(input ?? {});
  // Zod types omitted keys as `| undefined`; drop them so defaults apply.
  const chosen = Object.fromEntries(
    Object.entries(parsed).filter(([, value]) => value !== undefined),
  ) as Partial<HouseRules>;
  return { ...DEFAULT_HOUSE_RULES, ...chosen };
}
