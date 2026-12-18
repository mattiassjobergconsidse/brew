/**
 * The interfaces content code uses to read and change the game (PLAN.md §5.4).
 * Steps and effects never touch GameState directly; they go through these, so
 * every change emits the right event and respects house rules and the supply.
 */
import type { ChipColor, ChipValue } from "./domain";
import type { HouseRules } from "./houseRules";
import type { Rng } from "./rng";
import type {
  ChipId,
  ChipRecord,
  GameEvent,
  GameOptions,
  GameState,
  Json,
  PlacedChip,
  PlayerId,
  PlayerState,
  PromptId,
  PromptSpec,
  Reward,
  StepState,
} from "./types";

/** A chip together with its kind. */
export interface ChipRef extends ChipRecord {
  readonly id: ChipId;
}

/** Read access and game-wide operations, shared by every context. */
export interface GameApi {
  /** Current state. Read only: change it through the methods below. */
  readonly state: Readonly<GameState>;
  readonly options: GameOptions;
  readonly houseRules: HouseRules;
  readonly round: number;
  readonly rng: Rng;
  /** Start player first, then clockwise. */
  turnOrder(): PlayerId[];
  leftOf(player: PlayerId): PlayerId;
  rightOf(player: PlayerId): PlayerId;
  /** Operations on one player. */
  player(id: PlayerId): PlayerApi;
  chip(id: ChipId): ChipRef;
  /** Chips of this kind left in the supply. */
  supplyCount(color: ChipColor, value: ChipValue): number;
  /** Whether the colour's recipe book is on the table this round (yellow from round 2, …). Shops use this. */
  bookInPlay(color: ChipColor): boolean;
  /** Whether a colour may be **gained for free** this round: `bookInPlay`, unless house rule `gainsRequireBookInPlay` is off. */
  colorAvailable(color: ChipColor): boolean;
  /** Turn an effect on for this round only (fortune cards). */
  addRoundEffect(effect: string): void;
  /** Pack-level game data. */
  getData(key: string): Json | undefined;
  setData(key: string, value: Json): void;
  emit(event: GameEvent): void;
  /** Call a named hook (EffectDef.hooks) on every active effect, for one player. */
  runHook(name: string, player: PlayerId, arg?: Json): void;
}

/** Operations on one player. Every method emits the matching event. */
export interface PlayerApi {
  readonly id: PlayerId;
  readonly state: Readonly<PlayerState>;

  // Score and resources
  gainVP(amount: number): void;
  /** Returns the rubies actually gained (house rule `rubySupply` may cap it). */
  gainRubies(amount: number): number;
  /** Returns false (and changes nothing) if the player can't afford it. */
  spendRubies(amount: number): boolean;
  setFlask(full: boolean): void;
  /**
   * Move the droplet forward. On the test-tube board side this asks the player
   * which droplet to move (R-VAR-TUBE-2).
   */
  moveDroplet(steps: number): void;
  /** Move the test-tube droplet, granting each tube's bonus (R-VAR-TUBE-3). */
  advanceTube(steps: number): void;
  applyReward(reward: Reward): void;

  // Chips
  /**
   * Take a chip from the supply into the bag. Returns null if none is left or
   * the colour isn't available (unless `ignoreAvailability`).
   */
  gainChip(
    color: ChipColor,
    value: ChipValue,
    opts?: { ignoreAvailability?: boolean },
  ): ChipId | null;
  /** Draw a uniformly random chip from the bag into the look-ahead area. */
  drawChip(): ChipId | null;
  /** Draw, run on-draw hooks, then place unless a hook prevented it. Null if the bag is empty. */
  drawAndPlace(): { chip: ChipId; placed: PlacedChip | null } | null;
  /**
   * For a chip already in the look-ahead area (blue set 1): run on-draw hooks,
   * then place it unless a hook prevented it (red set 2 sets it aside).
   */
  placeDrawnChip(chip: ChipId): PlacedChip | null;
  /**
   * Place a chip from the bag, look-ahead or set-aside area: placement modifiers,
   * after-place effects, then the explosion check (R-BREW-4), which sets
   * `exploded`, emits `potExploded` and runs the `potExploded` hook.
   */
  /**
   * `noExplosion`: skip the explosion check for this chip (fortune cards that
   * draw chips "do not involve any risk", e.g. F22).
   * `skipChipEffects`: no placement modifiers and no after-place effects for
   * this chip ("the action of the chip placed with the card is not carried out", F22).
   */
  placeChip(
    chip: ChipId,
    options?: { noExplosion?: boolean; skipChipEffects?: boolean },
  ): PlacedChip;
  /** Move a chip already in the cauldron forward (green set 3), capped at the last bubble. */
  moveCauldronChip(chip: ChipId, steps: number): void;
  returnChipToBag(chip: ChipId): void;
  /** Give a chip back (house rule `returnedChipsGoTo`: supply or out of the game). */
  returnChipToSupply(chip: ChipId): void;
  setAside(chip: ChipId): void;
  /** Return cauldron and look-ahead chips to the bag (set-aside chips stay). */
  returnPlacedChipsToBag(): void;

  // Brewing state
  whiteTotal(): number;
  /** Effective explosion threshold (house rule `thresholdCombine`). */
  threshold(): number;
  setThreshold(source: string, value: number): void;
  /** Multiply the next placed chip's distance (yellow set 2). */
  multiplyNextDistance(factor: number): void;
  /** Index of the last placed chip, or the start position if the cauldron is empty. */
  lastPosition(): number;
  setRatStone(position: number | null): void;
  setExploded(exploded: boolean): void;
  setStopped(stopped: boolean): void;

  // Pack data
  getData(key: string): Json | undefined;
  setData(key: string, value: Json): void;
}

/** Context for step handlers. */
export interface StepContext extends GameApi {
  readonly step: Readonly<StepState>;
  /** Step-owned data. */
  getStepData(key: string): Json | undefined;
  setStepData(key: string, value: Json): void;
  markDone(player: PlayerId): void;
  isDone(player: PlayerId): boolean;
  /** Ask a player something; the answer comes back to the step's `onPrompt`. */
  prompt(player: PlayerId, spec: PromptSpec, topic: string, data?: Json): PromptId;
}

/** Context for effect hooks, bound to one player and one effect. */
export interface EffectContext extends PlayerApi {
  readonly game: GameApi;
  readonly effectId: string;
  /** Ask this player something; the answer comes back to the effect's `resolve`. */
  prompt(spec: PromptSpec, topic: string, data?: Json): PromptId;
}

/** Extra powers while a chip is being drawn. */
export interface DrawContext extends EffectContext {
  /** Don't place the drawn chip (red set 2 sets it aside, blue set 1 looks ahead). */
  preventPlacement(): void;
}

/** Extra powers while a chip's distance is computed. */
export interface PlacementContext extends EffectContext {
  /** Add steps to the chip being placed (red sets 1/3/4, yellow set 4, F12). */
  moveExtra(steps: number): void;
}

/** Context for pack setup hooks (before round 1). */
export interface SetupContext extends GameApi {
  /** Turn an effect on for the whole game (chosen recipe books). */
  activateEffect(effect: string): void;
}
