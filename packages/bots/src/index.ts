/**
 * @brew/bots — AI players for tests, simulation and (later) seat filling,
 * plus the Phase 6 simulation runner, invariant checks and fuzzing.
 */
import { BASE_PACK_ID } from "@brew/content";
import { ENGINE_API_VERSION } from "@brew/engine";

export const BOTS_TARGET = { engine: ENGINE_API_VERSION, pack: BASE_PACK_ID } as const;

export { cauldronChoices, supplyChoices } from "./answers";
export { junkAction } from "./fuzz";
export {
  canonicalJson,
  checkGolden,
  fingerprint,
  type GoldenGame,
  type GoldenSummary,
  goldenConfigs,
  recordGolden,
} from "./golden";
export { chipWorth, createHeuristicBot, explosionRisk, type HeuristicOptions } from "./heuristic";
export { checkTransition, jsonProblem } from "./invariants";
export { createRandomBot } from "./random";
export { BUDGET, formatReport, overBudget, percentile } from "./report";
export {
  BOT_KINDS,
  type BotKind,
  baseRegistry,
  createBot,
  type GameRun,
  gameConfig,
  type RunOptions,
  randomHouseRules,
  runGame,
  runSimulation,
  type SimGameConfig,
  type SimOptions,
  type SimReport,
  type Violation,
} from "./sim";
export { type Bot, type BotInput, botRng } from "./types";
