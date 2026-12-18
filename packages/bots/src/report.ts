/** Plain-text summary of a simulation (`pnpm sim`). */
import type { SimReport } from "./sim";

/** The p-th percentile (0–100) of a list of numbers, by nearest rank; 0 for an empty list. */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1] as number;
}

/** PLAN.md Phase 6 performance budget, on a desktop, without invariant checks. */
export const BUDGET = { applyActionMedianMs: 1, gameMedianMs: 50 } as const;

/** Budget overruns in a timed report (empty when within budget or untimed). */
export function overBudget(r: Pick<SimReport, "applyMs" | "gameMs">): string[] {
  const out: string[] = [];
  const apply = percentile(r.applyMs, 50);
  const game = percentile(r.gameMs, 50);
  if (r.applyMs.length > 0 && apply >= BUDGET.applyActionMedianMs)
    out.push(`applyAction median ${apply.toFixed(3)} ms ≥ ${BUDGET.applyActionMedianMs} ms`);
  if (r.gameMs.length > 0 && game >= BUDGET.gameMedianMs)
    out.push(`game median ${game.toFixed(1)} ms ≥ ${BUDGET.gameMedianMs} ms`);
  return out;
}

const pct = (n: number, of: number) => (of === 0 ? "–" : `${((100 * n) / of).toFixed(1)} %`);
const avg = (n: number, of: number) => (of === 0 ? "–" : (n / of).toFixed(1));
const ms = (n: number) => `${n.toFixed(n < 1 ? 3 : 1)} ms`;

export function formatReport(r: SimReport): string {
  const lines: string[] = [];
  lines.push(`Games: ${r.games} (finished ${r.finished})`);
  lines.push(
    r.violationCount === 0
      ? "Invariant violations: 0 ✔"
      : `Invariant violations: ${r.violationCount} ✘ (first ${r.violations.length} below)`,
  );
  lines.push("");
  lines.push("Bot        seats   win rate   avg score");
  for (const [bot, s] of Object.entries(r.byBot).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(
      `${bot.padEnd(10)} ${String(s.seats).padStart(5)}   ${pct(s.wins, s.seats).padStart(8)}   ${avg(s.totalScore, s.seats).padStart(9)}`,
    );
  }
  lines.push("(ties count as a win for every tied player)");
  lines.push("");
  for (const [n, s] of Object.entries(r.byPlayers).sort()) {
    lines.push(
      `${n} players: ${s.games} games, average winning score ${avg(s.totalWinningScore, s.games)}`,
    );
  }
  lines.push(`Explosion rate: ${pct(r.explosions, r.pots)} of pots`);
  const exhausted = Object.entries(r.exhausted).sort(([, a], [, b]) => b - a);
  lines.push(
    exhausted.length === 0
      ? "Supply exhaustion: no chip kind ran out"
      : `Supply exhaustion (games in which a kind ran out): ${exhausted
          .map(([k, n]) => `${k} ${pct(n, r.games)}`)
          .join(", ")}`,
  );
  if (r.fuzz.sent > 0)
    lines.push(`Fuzz: ${r.fuzz.sent} junk actions, ${r.fuzz.accepted} accepted (legal by chance)`);
  if (r.applyMs.length > 0) {
    lines.push(
      `applyAction: median ${ms(percentile(r.applyMs, 50))} (budget ${BUDGET.applyActionMedianMs} ms), p99 ${ms(percentile(r.applyMs, 99))} (${r.applyMs.length} calls)`,
    );
  }
  if (r.gameMs.length > 0) {
    lines.push(
      `Game (engine + bots): median ${ms(percentile(r.gameMs, 50))} (budget ${BUDGET.gameMedianMs} ms), p95 ${ms(percentile(r.gameMs, 95))}`,
    );
  }
  if (r.violations.length > 0) {
    lines.push("");
    for (const v of r.violations) lines.push(`✘ ${v.seed} @${v.action}: ${v.message}`);
  }
  return lines.join("\n");
}
