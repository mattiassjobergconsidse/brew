/**
 * The performance budget (PLAN.md Phase 6) is measured by `pnpm perf`, not
 * here: a stopwatch inside `pnpm check` runs under coverage instrumentation
 * with every test file in parallel, which made it flaky (several times slower
 * than real play). This file tests the budget check itself, deterministically.
 */
import { describe, expect, it } from "vitest";
import { BUDGET, formatReport, overBudget, runSimulation } from "../src/index";

describe("performance budget check", () => {
  it("is 1 ms per applyAction and 50 ms per game (medians)", () => {
    expect(BUDGET).toEqual({ applyActionMedianMs: 1, gameMedianMs: 50 });
  });

  it("passes within budget and when nothing was timed", () => {
    expect(overBudget({ applyMs: [0.05, 0.9, 3], gameMs: [20, 49, 80] })).toEqual([]);
    expect(overBudget({ applyMs: [], gameMs: [] })).toEqual([]);
  });

  it("names each overrun", () => {
    expect(overBudget({ applyMs: [1, 1, 2], gameMs: [10] })).toEqual([
      "applyAction median 1.000 ms ≥ 1 ms",
    ]);
    expect(overBudget({ applyMs: [0.1], gameMs: [50, 60, 70] })).toEqual([
      "game median 60.0 ms ≥ 50 ms",
    ]);
  });

  it("the report shows the budget next to the measured medians", () => {
    let t = 0;
    const report = runSimulation({
      games: 2,
      seed: "b",
      checkInvariants: false,
      now: () => (t += 0.25),
    });
    const text = formatReport(report);
    expect(text).toContain("(budget 1 ms)");
    expect(text).toContain("(budget 50 ms)");
  });
});
