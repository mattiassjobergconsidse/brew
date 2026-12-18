import type { ChipColor, ChipValue } from "@brew/engine";

/**
 * Chip supply in the box (RULES_SPEC R-COMP-2). Finite: buying and gaining stop
 * when a kind runs out. The 3 spare white replacement chips are not used.
 */
export type SupplyCounts = {
  readonly [C in ChipColor]: Partial<Readonly<Record<ChipValue, number>>>;
};

export const SUPPLY: SupplyCounts = {
  white: { 1: 20, 2: 8, 3: 4 },
  green: { 1: 15, 2: 10, 4: 13 },
  blue: { 1: 14, 2: 10, 4: 10 },
  red: { 1: 12, 2: 8, 4: 10 },
  yellow: { 1: 13, 2: 6, 4: 10 },
  purple: { 1: 15 },
  black: { 1: 18 },
  orange: { 1: 20 },
};

/** Each player's starting bag, taken from the supply (R-SETUP-5). */
export const STARTING_BAG: readonly { color: ChipColor; value: ChipValue; count: number }[] = [
  { color: "white", value: 1, count: 4 },
  { color: "white", value: 2, count: 2 },
  { color: "white", value: 3, count: 1 },
  { color: "orange", value: 1, count: 1 },
  { color: "green", value: 1, count: 1 },
];

/** Rubies each player starts with (R-SETUP-4). */
export const STARTING_RUBIES = 1 as const;

/** Rubies in the box (R-COMP-3); a cap only if house rule `rubySupply` says so. */
export const RUBIES_IN_BOX = 20 as const;

/** Values a colour exists in. */
export function valuesOf(color: ChipColor): ChipValue[] {
  return (Object.keys(SUPPLY[color]).map(Number) as ChipValue[]).sort((a, b) => a - b);
}
