/**
 * Performance budget (PLAN.md Phase 6): applyAction < 1 ms median and a full
 * simulated game < 50 ms on a desktop. `pnpm sim` prints the real numbers.
 * Here the clock runs under test instrumentation (coverage) on any machine, so
 * the game budget is checked with 3× headroom: this catches regressions, not
 * the exact budget.
 */
import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import { gameConfig, percentile, runGame } from "../src/index";

describe("performance budget", () => {
  it("applyAction median < 1 ms; a whole game well within budget", () => {
    const applyMs: number[] = [];
    const gameMs: number[] = [];
    const now = () => performance.now();
    // Warm up the JIT first.
    for (let i = 0; i < 3; i++)
      runGame(gameConfig("warm", i), { checkInvariants: false, checkReplay: false });
    for (let i = 0; i < 20; i++) {
      const run = runGame(gameConfig("perf", i), {
        checkInvariants: false,
        checkReplay: false,
        now,
      });
      applyMs.push(...run.applyMs);
      gameMs.push(run.gameMs);
    }
    expect(percentile(applyMs, 50)).toBeLessThan(1);
    expect(percentile(gameMs, 50)).toBeLessThan(150);
  }, 60_000);
});
