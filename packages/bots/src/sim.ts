/**
 * Simulation runner (PLAN.md Phase 6): plays seeded games with bots, checks
 * the §5.5 invariants after every action, optionally fuzzes the engine with
 * junk actions in between, and gathers statistics for a sanity check.
 *
 * Everything is deterministic from the simulation seed, so any violation can
 * be reproduced with `runGame(config)`. Timing is optional (`now`), because
 * clocks aren't available in every environment and don't affect play.
 */
import { BASE_PACK_ID, basePack, GAME_DATA, type GameResultEntry } from "@brew/content";
import {
  type Action,
  applyAction,
  type BoardSide,
  type BookSet,
  buildRegistry,
  type ContentRegistry,
  createGame,
  type EngineErrorCode,
  type GameSetup,
  type GameState,
  HOUSE_RULES_META,
  type HouseRuleKey,
  type HouseRules,
  legalActions,
  type PlayerId,
  type Rng,
  replay,
  SET_COLORS,
} from "@brew/engine";
import { junkAction } from "./fuzz";
import { createHeuristicBot } from "./heuristic";
import { checkTransition } from "./invariants";
import { createRandomBot } from "./random";
import { type Bot, botRng } from "./types";

// ── Bots and game configs ─────────────────────────────────────────────────────

export const BOT_KINDS = ["random", "cautious", "heuristic", "bold"] as const;
export type BotKind = (typeof BOT_KINDS)[number];

const RISK: Record<Exclude<BotKind, "random">, number> = {
  cautious: 0.15,
  heuristic: 0.25,
  bold: 0.4,
};

export function createBot(kind: BotKind, seed: string): Bot {
  return kind === "random"
    ? createRandomBot(seed)
    : createHeuristicBot({ riskLimit: RISK[kind], seed });
}

export interface SimGameConfig {
  readonly seed: string;
  readonly setup: GameSetup;
  /** One bot kind per seat, in seat order. */
  readonly bots: readonly BotKind[];
}

export interface ConfigOptions {
  /** Player counts to choose from (default 2–4). */
  readonly playerCounts?: readonly number[];
  /** Bot kinds to choose from per seat (default all). */
  readonly bots?: readonly BotKind[];
  /** "default": the standard rules plus random lockstep; "random": every house rule random. */
  readonly houseRules?: "default" | "random";
}

const SEATS = [
  { id: "a", name: "Ada", color: "yellow" },
  { id: "b", name: "Bo", color: "blue" },
  { id: "c", name: "Cy", color: "green" },
  { id: "d", name: "Di", color: "red" },
] as const;

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[rng.int(items.length)] as T;
}

/** A random value for every house rule, from its declared shape. */
export function randomHouseRules(rng: Rng): HouseRules {
  const entries = (Object.keys(HOUSE_RULES_META) as HouseRuleKey[]).map((key) => {
    const shape = HOUSE_RULES_META[key].shape;
    if (shape.kind === "boolean") return [key, rng.int(2) === 1];
    if (shape.kind === "enum") return [key, pick(rng, shape.values)];
    return [key, rng.int(3) === 0 ? "unlimited" : shape.min + rng.int(20)];
  });
  return Object.fromEntries(entries) as unknown as HouseRules;
}

/** Game `index` of a simulation: random player count, books, board side, rules and bots. */
export function gameConfig(
  simSeed: string,
  index: number,
  options: ConfigOptions = {},
): SimGameConfig {
  const seed = `${simSeed}#${index}`;
  const rng = botRng(`config:${seed}`);
  const count = pick(rng, options.playerCounts ?? [2, 3, 4]);
  const kinds = options.bots ?? BOT_KINDS;
  const books = Object.fromEntries(SET_COLORS.map((c) => [c, (1 + rng.int(4)) as BookSet]));
  const boardSide: BoardSide = rng.int(2) === 0 ? "standard" : "testTubes";
  const houseRules: Partial<HouseRules> =
    options.houseRules === "random"
      ? randomHouseRules(rng)
      : { lockstepRounds1to8: rng.int(2) === 1 };
  return {
    seed,
    setup: {
      players: SEATS.slice(0, count),
      packs: [BASE_PACK_ID],
      options: { boardSide, books, houseRules },
    },
    bots: Array.from({ length: count }, () => pick(rng, kinds)),
  };
}

// ── One game ──────────────────────────────────────────────────────────────────

export interface RunOptions {
  /** Check the §5.5 invariants after every action (slower). Default true. */
  readonly checkInvariants?: boolean;
  /** Replay the action log at the end and compare. Default true. */
  readonly checkReplay?: boolean;
  /** Chance (0–1) of a junk action before each real one. Default 0. */
  readonly fuzzRate?: number;
  /** Clock in milliseconds, for timing `applyAction`; omit to skip timing. */
  readonly now?: () => number;
  /** Give up after this many actions (a game takes a few hundred). Default 20 000. */
  readonly maxActions?: number;
  /** Bot factory (tests use it to plant a misbehaving bot). Default `createBot`. */
  readonly createBot?: (kind: BotKind, seed: string) => Bot;
}

export interface Violation {
  readonly seed: string;
  /** Index into the game's action log when it was found (-1: setup or end). */
  readonly action: number;
  readonly message: string;
}

export interface GameRun {
  readonly config: SimGameConfig;
  readonly finished: boolean;
  readonly state: GameState;
  readonly log: readonly Action[];
  readonly violations: readonly Violation[];
  /** Junk actions sent, and how many of them the engine accepted (legal by chance). */
  readonly fuzz: { readonly sent: number; readonly accepted: number };
  /** Final ranking, or empty if the game didn't finish. */
  readonly result: readonly GameResultEntry[];
  /** Pots that exploded, and pots brewed (players × rounds). */
  readonly explosions: number;
  readonly pots: number;
  /** Chip kinds (not white) whose supply ran out at some point. */
  readonly exhausted: readonly string[];
  /** Prompts raised, by topic (shows which decisions the bots met). */
  readonly prompts: Readonly<Record<string, number>>;
  /** Milliseconds per real `applyAction` call (empty without a clock). */
  readonly applyMs: readonly number[];
  /** Whole game, without invariant checks and replay (0 without a clock). */
  readonly gameMs: number;
}

let sharedRegistry: ContentRegistry | null = null;
/** The base-pack registry, built once. */
export function baseRegistry(): ContentRegistry {
  sharedRegistry ??= buildRegistry([basePack]);
  return sharedRegistry;
}

const ERROR_CODES: readonly EngineErrorCode[] = [
  "GAME_FINISHED",
  "UNKNOWN_PLAYER",
  "NOT_YOUR_TURN",
  "PROMPT_PENDING",
  "NO_SUCH_PROMPT",
  "INVALID_ANSWER",
  "ACTION_NOT_ALLOWED",
  "INVALID_PAYLOAD",
  "MALFORMED_ACTION",
];

function message(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

export function runGame(config: SimGameConfig, options: RunOptions = {}): GameRun {
  const registry = baseRegistry();
  const check = options.checkInvariants ?? true;
  const fuzzRate = options.fuzzRate ?? 0;
  const maxActions = options.maxActions ?? 20_000;
  const now = options.now;
  const rng = botRng(`sim:${config.seed}`);
  const bots = new Map<PlayerId, Bot>(
    config.setup.players.map((p, i) => [
      p.id,
      (options.createBot ?? createBot)(config.bots[i] ?? "heuristic", `${config.seed}/${p.id}`),
    ]),
  );
  const violations: Violation[] = [];
  const flag = (action: number, msg: string) =>
    violations.push({ seed: config.seed, action, message: msg });

  const log: Action[] = [];
  const applyMs: number[] = [];
  let overhead = 0;
  const fuzz = { sent: 0, accepted: 0 };
  const exhausted = new Set<string>();
  const prompts: Record<string, number> = {};
  let explosions = 0;
  const started = now?.() ?? 0;

  let state = createGame(config.setup, registry, config.seed);
  const noteSupply = (s: GameState) => {
    for (const [key, n] of Object.entries(s.supply)) {
      if (n === 0 && !key.startsWith("white") && (s.initialSupply[key] ?? 0) > 0)
        exhausted.add(key);
    }
  };

  /** Apply, check and record one action. Returns false if it was rejected. */
  const step = (action: Action, junk: boolean): boolean => {
    const t0 = now?.() ?? 0;
    let r: ReturnType<typeof applyAction>;
    try {
      r = applyAction(state, action, registry);
    } catch (e) {
      flag(
        log.length,
        `applyAction threw on ${junk ? "a junk" : "a bot"} action ${safeJson(action)}: ${message(e)}`,
      );
      return false;
    }
    if (now && !junk) applyMs.push(now() - t0);
    if (!r.ok) {
      if (!ERROR_CODES.includes(r.error.code))
        flag(log.length, `unknown error code ${r.error.code}`);
      if (!junk)
        flag(
          log.length,
          `bot ${bots.get(action.player)?.name} made an illegal move ${safeJson(action)}: ${r.error.code} ${r.error.message}`,
        );
      return false;
    }
    if (junk) fuzz.accepted += 1;
    const t1 = now?.() ?? 0;
    if (check)
      for (const v of checkTransition(state, r.state, r.events, registry)) flag(log.length, v);
    for (const e of r.events) {
      if (e.type === "potExploded") explosions += 1;
      else if (e.type === "promptRaised") prompts[e.topic] = (prompts[e.topic] ?? 0) + 1;
    }
    noteSupply(r.state);
    overhead += (now?.() ?? 0) - t1;
    log.push(action);
    state = r.state;
    return true;
  };

  while (state.status === "playing" && log.length < maxActions) {
    if (fuzzRate > 0 && rng.int(1_000_000) < fuzzRate * 1_000_000) {
      fuzz.sent += 1;
      step(junkAction(rng, state), true);
      if (state.status !== "playing") break;
    }
    const actors = state.seatOrder
      .map((id) => ({ id, actions: legalActions(state, id, registry) }))
      .filter((a) => a.actions.length > 0);
    if (actors.length === 0) {
      flag(log.length, `nobody can act in round ${state.round}, step ${state.step?.id}`);
      break;
    }
    const actor = pick(rng, actors);
    const bot = bots.get(actor.id) as Bot;
    const action = bot.decide({ state, player: actor.id, actions: actor.actions, registry });
    if (!action) {
      flag(log.length, `bot ${bot.name} gave no action`);
      break;
    }
    if (!step(action, false) && violations.length > 0) break;
  }
  const gameMs = now ? now() - started - overhead : 0;

  const finished = state.status === "finished";
  if (!finished && violations.length === 0)
    flag(log.length, `unfinished after ${log.length} actions`);
  if (finished && (options.checkReplay ?? true)) {
    try {
      const again = replay(config.setup, config.seed, log, registry);
      if (JSON.stringify(again) !== JSON.stringify(state))
        flag(-1, "replay differs from the live state");
    } catch (e) {
      flag(-1, `replay failed: ${message(e)}`);
    }
  }
  return {
    config,
    finished,
    state,
    log,
    violations,
    fuzz,
    result: finished ? ((state.data[GAME_DATA.result] ?? []) as unknown as GameResultEntry[]) : [],
    explosions,
    pots: config.setup.players.length * (finished ? state.rounds : state.round),
    exhausted: [...exhausted].sort(),
    prompts,
    applyMs,
    gameMs,
  };
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

// ── Many games ────────────────────────────────────────────────────────────────

export interface SimOptions extends ConfigOptions, RunOptions {
  readonly games: number;
  readonly seed?: string;
  /** Called after each game (progress output). */
  readonly onGame?: (run: GameRun, index: number) => void;
}

export interface BotStats {
  readonly seats: number;
  readonly wins: number;
  readonly totalScore: number;
}

export interface SimReport {
  readonly games: number;
  readonly finished: number;
  readonly violations: readonly Violation[];
  readonly violationCount: number;
  readonly byBot: Readonly<Record<string, BotStats>>;
  readonly byPlayers: Readonly<Record<string, { games: number; totalWinningScore: number }>>;
  readonly explosions: number;
  readonly pots: number;
  /** Games in which each chip kind ran out. */
  readonly exhausted: Readonly<Record<string, number>>;
  readonly fuzz: { readonly sent: number; readonly accepted: number };
  readonly applyMs: readonly number[];
  readonly gameMs: readonly number[];
}

/** Violations kept in full in a report; the rest are only counted. */
const KEEP_VIOLATIONS = 50;

export function runSimulation(options: SimOptions): SimReport {
  const seed = options.seed ?? "sim";
  const byBot: Record<string, { seats: number; wins: number; totalScore: number }> = {};
  const byPlayers: Record<string, { games: number; totalWinningScore: number }> = {};
  const exhausted: Record<string, number> = {};
  const violations: Violation[] = [];
  let violationCount = 0;
  let finished = 0;
  let explosions = 0;
  let pots = 0;
  const fuzz = { sent: 0, accepted: 0 };
  const applyMs: number[] = [];
  const gameMs: number[] = [];

  for (let i = 0; i < options.games; i++) {
    const run = runGame(gameConfig(seed, i, options), options);
    violationCount += run.violations.length;
    violations.push(...run.violations.slice(0, Math.max(0, KEEP_VIOLATIONS - violations.length)));
    fuzz.sent += run.fuzz.sent;
    fuzz.accepted += run.fuzz.accepted;
    explosions += run.explosions;
    pots += run.pots;
    for (const k of run.exhausted) exhausted[k] = (exhausted[k] ?? 0) + 1;
    applyMs.push(...run.applyMs);
    if (options.now) gameMs.push(run.gameMs);
    if (run.finished) {
      finished += 1;
      const players = String(run.config.bots.length);
      const top = run.result.filter((r) => r.place === 1);
      byPlayers[players] ??= { games: 0, totalWinningScore: 0 };
      byPlayers[players].games += 1;
      byPlayers[players].totalWinningScore += top[0]?.score ?? 0;
      run.config.setup.players.forEach((p, seat) => {
        const kind = run.config.bots[seat] ?? "heuristic";
        const entry = run.result.find((r) => r.player === p.id);
        byBot[kind] ??= { seats: 0, wins: 0, totalScore: 0 };
        byBot[kind].seats += 1;
        byBot[kind].totalScore += entry?.score ?? 0;
        if (entry?.place === 1) byBot[kind].wins += 1;
      });
    }
    options.onGame?.(run, i);
  }
  return {
    games: options.games,
    finished,
    violations,
    violationCount,
    byBot,
    byPlayers,
    explosions,
    pots,
    exhausted,
    fuzz,
    applyMs,
    gameMs,
  };
}
