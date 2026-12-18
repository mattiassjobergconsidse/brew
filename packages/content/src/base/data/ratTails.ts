/**
 * Rat tails on the score track (RULES_SPEC §4, R-RAT-3).
 * Each entry `a` means a tail between score spaces a and a+1. The list repeats
 * every 50 points (the seal flips to its 50 side), with no tail at 50|51 or 0|1.
 */
export const RAT_TAIL_GAPS: readonly number[] = [
  1, 4, 7, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48,
];

/** Score-track length per lap. */
export const SCORE_LAP = 50 as const;
