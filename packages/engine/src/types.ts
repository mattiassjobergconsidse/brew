/**
 * Engine state, actions, prompts, events and errors (PLAN.md §5).
 *
 * Everything in `GameState` is plain JSON: strings, numbers, booleans, null,
 * arrays and plain objects. No classes, Maps, Sets, Dates or functions.
 */
import type { BookSet, ChipColor, ChipValue, PlayerColor, SetColor } from "./domain";
import type { HouseRules } from "./houseRules";

// ── JSON ──────────────────────────────────────────────────────────────────────

export type Json =
  null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type JsonObject = { readonly [key: string]: Json };

// ── Identifiers ───────────────────────────────────────────────────────────────

export type PlayerId = string;
export type ChipId = string;
export type PromptId = string;
export type PackId = string;
export type StepId = string;
export type EffectId = string;

/** Supply key for a chip kind, e.g. "white-1", "blue-4". */
export type ChipKey = `${ChipColor}-${ChipValue}`;

export const chipKey = (color: ChipColor, value: ChipValue): ChipKey => `${color}-${value}`;

export function parseChipKey(key: ChipKey): { color: ChipColor; value: ChipValue } {
  const [color, value] = key.split("-") as [ChipColor, string];
  return { color, value: Number(value) as ChipValue };
}

// ── Rewards (bonus die, test tubes, effects) ──────────────────────────────────

export type Reward =
  | { readonly kind: "vp"; readonly amount: number }
  | { readonly kind: "ruby"; readonly amount: number }
  | { readonly kind: "droplet"; readonly steps: number }
  | { readonly kind: "chip"; readonly color: ChipColor; readonly value: ChipValue };

// ── Setup and options ─────────────────────────────────────────────────────────

export type BoardSide = "standard" | "testTubes";

/** Game-wide options, fixed at setup. */
export interface GameOptions {
  readonly houseRules: HouseRules;
  /** Cauldron board side (R-VAR-TUBE). */
  readonly boardSide: BoardSide;
  /** Recipe-book set per set colour (R-COMP-4). */
  readonly books: { readonly [C in SetColor]: BookSet };
}

export interface SetupPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: PlayerColor;
}

/** Everything needed to start a game. `players` is in seat order (clockwise). */
export interface GameSetup {
  readonly players: readonly SetupPlayer[];
  /** Start player; if omitted the seeded RNG picks one. */
  readonly startPlayer?: PlayerId;
  /** Content packs to load, e.g. ["base"]. */
  readonly packs: readonly PackId[];
  /** Options; anything omitted gets its default. */
  readonly options?: {
    readonly houseRules?: Partial<HouseRules>;
    readonly boardSide?: BoardSide;
    readonly books?: Partial<{ readonly [C in SetColor]: BookSet }>;
  };
}

// ── RNG ───────────────────────────────────────────────────────────────────────

/** xoshiro128** state: four unsigned 32-bit integers. */
export type RngState = readonly [number, number, number, number];

// ── Chips and players ─────────────────────────────────────────────────────────

export interface ChipRecord {
  readonly color: ChipColor;
  readonly value: ChipValue;
}

export interface PlacedChip {
  readonly chip: ChipId;
  /** Bubble index on the cauldron track. */
  readonly index: number;
}

/** Where a chip is (PLAN.md §5.1.11). Chips back in the supply have no record. */
export type ChipLocation =
  | { readonly kind: "bag"; readonly player: PlayerId }
  | { readonly kind: "cauldron"; readonly player: PlayerId; readonly index: number }
  | { readonly kind: "setAside"; readonly player: PlayerId }
  | { readonly kind: "lookahead"; readonly player: PlayerId };

export interface PlayerState {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: PlayerColor;
  score: number;
  rubies: number;
  /** Cauldron start position (R-SETUP-4); moves permanently. */
  droplet: number;
  /** Test-tube droplet position (R-VAR-TUBE); 0 = start tube. */
  tube: number;
  flaskFull: boolean;
  /** Unordered multiset, kept sorted by chip ID so draws are reproducible. */
  bag: ChipId[];
  /** Placed chips in placement order. */
  cauldron: PlacedChip[];
  setAside: ChipId[];
  lookahead: ChipId[];
  // Round-scoped fields: the engine resets them at the start of every round.
  /** Rat stone position this round, or null (R-RAT-2). */
  ratStone: number | null;
  exploded: boolean;
  stopped: boolean;
  /** Explosion-threshold settings by source, e.g. { "yellow-3": 8, F13: 9 }. */
  thresholds: Record<string, number>;
  /** Multiplier for the next placed chip's distance (yellow set 2). */
  nextDistanceMultiplier: number;
  // Not round-scoped:
  /** Open prompts, oldest first. Only the first can be answered. */
  prompts: Prompt[];
  /** Pack-specific per-player state (e.g. Herb Witches cards). */
  data: Record<string, Json>;
}

// ── Prompts ───────────────────────────────────────────────────────────────────

/** Serialisable filter over chip kinds. Omitted fields match everything. */
export interface ChipFilter {
  readonly colors?: readonly ChipColor[];
  readonly values?: readonly ChipValue[];
}

/** What a prompt asks. Answers are validated by the engine before routing. */
export type PromptSpec =
  /** Pick one option by index. */
  | { readonly kind: "chooseOne"; readonly options: readonly Json[] }
  /** Pick one of the listed chips, or null when `optional`. */
  | {
      readonly kind: "chooseChipFrom";
      readonly chips: readonly ChipId[];
      readonly optional: boolean;
    }
  /** Pick an integer in [min, max]. */
  | { readonly kind: "chooseNumber"; readonly min: number; readonly max: number }
  /** Pick a chip kind available in the supply, or null when `optional`. */
  | { readonly kind: "chooseSupplyChip"; readonly filter: ChipFilter; readonly optional: boolean }
  /** Pick a chip in your own cauldron, or null when `optional`. */
  | { readonly kind: "chooseCauldronChip"; readonly filter: ChipFilter; readonly optional: boolean }
  /** Yes or no. */
  | { readonly kind: "confirm" };

export type PromptAnswer = Json;

/** Who handles the answer. */
export type PromptOwner =
  | { readonly kind: "effect"; readonly effect: EffectId }
  | { readonly kind: "step"; readonly step: StepId }
  | { readonly kind: "system"; readonly handler: "dropletTarget" };

export type Prompt = PromptSpec & {
  readonly id: PromptId;
  readonly owner: PromptOwner;
  /** Free-form key telling the owner which question this is, e.g. "blue-1/pick". */
  readonly topic: string;
  /** Data the owner needs to resume. */
  readonly data: Json;
};

// ── Steps ─────────────────────────────────────────────────────────────────────

export interface StepPlayerState {
  done: boolean;
  /** Lockstep commit for the current tick, if any. */
  commit: Json | null;
}

export interface StepState {
  readonly id: StepId;
  /** Players taking part in this step (others are skipped). */
  readonly involved: PlayerId[];
  players: Record<PlayerId, StepPlayerState>;
  /** Sequential steps: index into `involved` of the player whose turn it is. */
  turn: number;
  /** Lockstep steps: counts resolved ticks. */
  tick: number;
  /** Step-owned data. */
  data: Record<string, Json>;
}

// ── Game state ────────────────────────────────────────────────────────────────

export interface GameState {
  readonly schemaVersion: 1;
  readonly seed: string;
  rng: RngState;
  readonly packs: readonly PackId[];
  readonly options: GameOptions;
  /** Total rounds (9 in the base game). */
  readonly rounds: number;
  round: number;
  status: "playing" | "finished";
  step: StepState | null;
  readonly seatOrder: readonly PlayerId[];
  startPlayer: PlayerId;
  players: Record<PlayerId, PlayerState>;
  /** Every chip outside the supply. */
  chips: Record<ChipId, ChipRecord>;
  /** Chips still in the supply, by kind. */
  supply: Record<string, number>;
  /** Supply at game start, for conservation checks. */
  readonly initialSupply: Readonly<Record<string, number>>;
  /** Chips taken out of the game (house rule `returnedChipsGoTo: "removed"`). */
  removed: Record<string, number>;
  /** Effects active all game (chosen recipe books). */
  activeEffects: EffectId[];
  /** Effects active this round only (fortune cards); cleared at round start. */
  roundEffects: EffectId[];
  counters: { chip: number; prompt: number };
  /** Pack-owned game data (fortune deck, etc.). Hidden from views unless a pack exposes it. */
  data: Record<string, Json>;
}

// ── Actions ───────────────────────────────────────────────────────────────────

export type Action =
  | {
      readonly type: "answerPrompt";
      readonly player: PlayerId;
      readonly prompt: PromptId;
      readonly answer: PromptAnswer;
    }
  /** A step-specific action, e.g. { name: "draw" } during brewing. */
  | {
      readonly type: "step";
      readonly player: PlayerId;
      readonly name: string;
      readonly payload?: Json;
    }
  /** Lockstep commit for the current tick. */
  | { readonly type: "commit"; readonly player: PlayerId; readonly payload: Json };

/** Something a player may do now, for UIs and bots. */
export type ActionDescriptor =
  | { readonly type: "answerPrompt"; readonly prompt: Prompt }
  | { readonly type: "step"; readonly name: string; readonly payloads?: readonly Json[] }
  | { readonly type: "commit"; readonly payloads: readonly Json[] };

// ── Events ────────────────────────────────────────────────────────────────────

export type GameEvent =
  | { readonly type: "gameStarted"; readonly startPlayer: PlayerId }
  | { readonly type: "roundStarted"; readonly round: number; readonly startPlayer: PlayerId }
  | { readonly type: "stepStarted"; readonly step: StepId }
  | { readonly type: "stepCompleted"; readonly step: StepId }
  | {
      readonly type: "promptRaised";
      readonly player: PlayerId;
      readonly prompt: PromptId;
      readonly topic: string;
    }
  | { readonly type: "promptAnswered"; readonly player: PlayerId; readonly prompt: PromptId }
  | {
      readonly type: "chipDrawn";
      readonly player: PlayerId;
      readonly chip: ChipId;
      readonly color: ChipColor;
      readonly value: ChipValue;
    }
  | {
      readonly type: "chipPlaced";
      readonly player: PlayerId;
      readonly chip: ChipId;
      readonly index: number;
      readonly distance: number;
    }
  | {
      readonly type: "chipMoved";
      readonly player: PlayerId;
      readonly chip: ChipId;
      readonly from: number;
      readonly to: number;
    }
  | { readonly type: "chipReturnedToBag"; readonly player: PlayerId; readonly chip: ChipId }
  | { readonly type: "chipSetAside"; readonly player: PlayerId; readonly chip: ChipId }
  | {
      readonly type: "chipGained";
      readonly player: PlayerId;
      readonly chip: ChipId;
      readonly color: ChipColor;
      readonly value: ChipValue;
    }
  | {
      readonly type: "chipReturnedToSupply";
      readonly player: PlayerId;
      readonly color: ChipColor;
      readonly value: ChipValue;
    }
  | { readonly type: "rubiesChanged"; readonly player: PlayerId; readonly delta: number }
  | { readonly type: "vpGained"; readonly player: PlayerId; readonly amount: number }
  | {
      readonly type: "dropletMoved";
      readonly player: PlayerId;
      readonly from: number;
      readonly to: number;
    }
  | { readonly type: "tubeAdvanced"; readonly player: PlayerId; readonly to: number }
  /** The white total went above the threshold (R-BREW-4). `chip` caused it. */
  | {
      readonly type: "potExploded";
      readonly player: PlayerId;
      readonly chip: ChipId;
      readonly whiteTotal: number;
      readonly threshold: number;
    }
  | { readonly type: "thresholdChanged"; readonly player: PlayerId; readonly threshold: number }
  | { readonly type: "flaskChanged"; readonly player: PlayerId; readonly full: boolean }
  | { readonly type: "gameFinished" }
  /** Pack-defined event, e.g. { name: "potExploded" }. */
  | {
      readonly type: "custom";
      readonly name: string;
      readonly player?: PlayerId;
      readonly data?: Json;
    };

// ── Errors ────────────────────────────────────────────────────────────────────

export type EngineErrorCode =
  | "GAME_FINISHED"
  | "UNKNOWN_PLAYER"
  | "NOT_YOUR_TURN"
  | "PROMPT_PENDING"
  | "NO_SUCH_PROMPT"
  | "INVALID_ANSWER"
  | "ACTION_NOT_ALLOWED"
  | "INVALID_PAYLOAD"
  /** The action itself is malformed (wrong shape or non-JSON values). */
  | "MALFORMED_ACTION";

export interface EngineError {
  readonly code: EngineErrorCode;
  readonly message: string;
}

/** Thrown inside step/effect handlers to reject an action; caught by `applyAction`. */
export class RuleViolation extends Error {
  constructor(
    readonly code: EngineErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RuleViolation";
  }
}
