import type { Reward } from "./rewards";

/**
 * Test-tube variant track (RULES_SPEC §9, R-VAR-TUBE-3), on the back of the
 * cauldron boards. Tube 0 is the start; each step right grants that tube's
 * bonus immediately. Chip bonuses go straight into the bag.
 */
export const TUBES: readonly (Reward | null)[] = [
  null,
  { kind: "ruby", amount: 1 },
  { kind: "vp", amount: 1 },
  { kind: "chip", color: "blue", value: 1 },
  { kind: "vp", amount: 2 },
  { kind: "chip", color: "black", value: 1 },
  { kind: "vp", amount: 2 },
  { kind: "chip", color: "red", value: 2 },
  { kind: "vp", amount: 3 },
  { kind: "chip", color: "purple", value: 1 },
  { kind: "vp", amount: 3 },
  { kind: "chip", color: "yellow", value: 4 },
  { kind: "vp", amount: 4 },
];

/** Index of the last tube (behaviour past it: house rule `tubeOverflow`). */
export const LAST_TUBE_INDEX = TUBES.length - 1;
