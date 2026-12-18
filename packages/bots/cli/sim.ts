/**
 * `pnpm sim --games 1000`: play bot games, check every invariant, print a
 * sanity report. Exits with code 1 on any invariant violation.
 */
import { performance } from "node:perf_hooks";
import { formatReport, overBudget, runSimulation } from "../src/index";
import { parseArgs, USAGE } from "./args";

function main(): number {
  let args: ReturnType<typeof parseArgs>;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${(e as Error).message}\n\n${USAGE}`);
    return 2;
  }
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const started = performance.now();
  const step = Math.max(1, Math.floor(args.games / 20));
  const report = runSimulation({
    games: args.games,
    seed: args.seed,
    checkInvariants: args.check,
    checkReplay: args.check,
    fuzzRate: args.fuzz,
    houseRules: args.houseRules,
    bots: args.bots,
    playerCounts: args.players,
    now: () => performance.now(),
    onGame: (run, i) => {
      if ((i + 1) % step === 0 || run.violations.length > 0)
        process.stderr.write(
          `\r${i + 1}/${args.games} games${run.violations.length > 0 ? ` (violation in ${run.config.seed})` : ""}   `,
        );
    },
  });
  process.stderr.write("\n");
  console.log(formatReport(report));
  console.log(`\nTotal time: ${((performance.now() - started) / 1000).toFixed(1)} s`);
  if (args.budget) {
    const over = overBudget(report);
    console.log(
      over.length === 0 ? "Performance budget: ✔" : `Performance budget: ✘ ${over.join("; ")}`,
    );
    if (over.length > 0) return 1;
  }
  return report.violationCount === 0 ? 0 : 1;
}

process.exitCode = main();
