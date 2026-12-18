import type { Reward } from "./rewards";

/**
 * The bonus die's six faces (RULES_SPEC R-EVAL-A; verified from photos, OQ-2).
 * Each face is equally likely, so "1 VP" comes up 2 times in 6.
 */
export const BONUS_DIE_FACES: readonly Reward[] = [
  { kind: "vp", amount: 1 },
  { kind: "vp", amount: 1 },
  { kind: "vp", amount: 2 },
  { kind: "ruby", amount: 1 },
  { kind: "droplet", steps: 1 },
  { kind: "chip", color: "orange", value: 1 },
];
