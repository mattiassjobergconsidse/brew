/** Command-line options for `pnpm sim` (pure, so it can be tested). */
import { BOT_KINDS, type BotKind } from "../src/index";

export interface SimArgs {
  games: number;
  seed: string;
  check: boolean;
  fuzz: number;
  houseRules: "default" | "random";
  bots: BotKind[];
  players: number[];
  /** Fail (exit 1) when the timing is over the performance budget. */
  budget: boolean;
  help: boolean;
}

export const USAGE = `Usage: pnpm sim [options]

  --games N          games to play (default 1000)
  --seed S           simulation seed (default "sim"); same seed, same games
  --no-check         skip the per-action invariant checks and replay (timing only)
  --fuzz R           chance 0–1 of a junk action before each real one (default 0)
  --house-rules M    "default" (standard rules, random lockstep) or "random" (every rule random)
  --bots LIST        bot kinds per seat, from ${BOT_KINDS.join(",")} (default all)
  --players LIST     player counts, e.g. 2,4 (default 2,3,4)
  --budget           fail if the timing is over the performance budget (use with --no-check)
  --help             show this text`;

/** Parse argv (without "node script"). Throws an Error with a readable message. */
export function parseArgs(argv: readonly string[]): SimArgs {
  const args: SimArgs = {
    games: 1000,
    seed: "sim",
    check: true,
    fuzz: 0,
    houseRules: "default",
    bots: [...BOT_KINDS],
    players: [2, 3, 4],
    budget: false,
    help: false,
  };
  const rest = argv.filter((a) => a !== "--");
  for (let i = 0; i < rest.length; i++) {
    const flag = rest[i] as string;
    const value = () => {
      const v = rest[++i];
      if (v === undefined) throw new Error(`${flag} needs a value`);
      return v;
    };
    switch (flag) {
      case "--games": {
        const n = Number(value());
        if (!Number.isInteger(n) || n < 1) throw new Error("--games must be a positive integer");
        args.games = n;
        break;
      }
      case "--seed":
        args.seed = value();
        break;
      case "--no-check":
        args.check = false;
        break;
      case "--fuzz": {
        const r = Number(value());
        if (!(r >= 0 && r <= 1)) throw new Error("--fuzz must be between 0 and 1");
        args.fuzz = r;
        break;
      }
      case "--house-rules": {
        const m = value();
        if (m !== "default" && m !== "random")
          throw new Error('--house-rules is "default" or "random"');
        args.houseRules = m;
        break;
      }
      case "--bots": {
        const kinds = value().split(",");
        for (const k of kinds)
          if (!(BOT_KINDS as readonly string[]).includes(k)) throw new Error(`unknown bot "${k}"`);
        args.bots = kinds as BotKind[];
        break;
      }
      case "--players": {
        const counts = value().split(",").map(Number);
        if (counts.some((n) => ![2, 3, 4].includes(n)))
          throw new Error("--players takes 2, 3 and/or 4");
        args.players = counts;
        break;
      }
      case "--budget":
        args.budget = true;
        break;
      case "--help":
      case "-h":
        args.help = true;
        break;
      default:
        throw new Error(`unknown option ${flag}`);
    }
  }
  return args;
}
