/**
 * Core game vocabulary shared by every package.
 * Plain string/number unions only, so game state stays JSON (PLAN.md §5.1).
 */

/** Ingredient colours (RULES_SPEC §0 glossary). Neutral IDs, never the publisher's names. */
export const CHIP_COLORS = [
  "white",
  "orange",
  "green",
  "blue",
  "red",
  "yellow",
  "purple",
  "black",
] as const;
export type ChipColor = (typeof CHIP_COLORS)[number];

/** Coloured ingredients that have a recipe book (everything except white). */
export type IngredientColor = Exclude<ChipColor, "white">;

/** Colours whose recipe book comes in four sets (R-COMP-4). */
export const SET_COLORS = ["green", "blue", "red", "yellow", "purple"] as const;
export type SetColor = (typeof SET_COLORS)[number];

export const CHIP_VALUES = [1, 2, 3, 4] as const;
export type ChipValue = (typeof CHIP_VALUES)[number];

/** A kind of chip (colour + value). Individual chips get IDs in Phase 2. */
export interface ChipKind {
  readonly color: ChipColor;
  readonly value: ChipValue;
}

/** Recipe-book set, identified on the physical book by its bookmark count (R-COMP-4). */
export type BookSet = 1 | 2 | 3 | 4;

/** Player colours of the base game (R-COMP-1). A 5th arrives with the Herb Witches pack. */
export const PLAYER_COLORS = ["yellow", "blue", "green", "red"] as const;
export type PlayerColor = (typeof PLAYER_COLORS)[number];

/** Number of rounds in a game (R-ROUND). */
export const ROUND_COUNT = 9 as const;
export type RoundNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** Default white-chip explosion threshold: a white total above this explodes (R-BREW-4). */
export const DEFAULT_EXPLOSION_THRESHOLD = 7 as const;
