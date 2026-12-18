import { RAT_TAIL_GAPS, SCORE_LAP } from "../data/ratTails";

const GAP_SET = new Set(RAT_TAIL_GAPS);

/**
 * Rat tails printed between `score` and the higher `leaderScore` (R-RAT-1, R-RAT-3).
 * Scores are absolute (they keep counting past 50); the tail pattern repeats every lap.
 */
export function ratTailsBetween(score: number, leaderScore: number): number {
  for (const s of [score, leaderScore]) {
    if (!Number.isInteger(s) || s < 0) throw new RangeError(`invalid score ${s}`);
  }
  let tails = 0;
  for (let gap = score; gap < leaderScore; gap++) {
    if (GAP_SET.has(gap % SCORE_LAP)) tails++;
  }
  return tails;
}

/**
 * Rat tails for every player given their scores (R-RAT-1). The leader(s) get 0;
 * `multiplier` is 2 under the "rat invasion" fortune card (F03).
 */
export function ratTailsForAll(scores: readonly number[], multiplier = 1): number[] {
  const leader = Math.max(...scores);
  return scores.map((s) => ratTailsBetween(s, leader) * multiplier);
}
