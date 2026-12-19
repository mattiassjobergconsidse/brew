/**
 * Content packs and the registry built from them (PLAN.md §5.3–5.4).
 * The registry holds code (step and effect handlers); game state only stores
 * their IDs. Build it once and pass it to every engine call.
 */

import type {
  ChipRef,
  DrawContext,
  EffectContext,
  PlacementContext,
  SetupContext,
  StepContext,
} from "./contexts";
import type { ChipColor } from "./domain";
import type {
  ActionDescriptor,
  ChipKey,
  EffectId,
  GameState,
  Json,
  PackId,
  PlayerId,
  Prompt,
  PromptAnswer,
  Reward,
  StepId,
} from "./types";

// ── Steps ─────────────────────────────────────────────────────────────────────

/**
 * - `auto`: runs in `enter` and completes at once (unless it raised prompts).
 * - `simultaneous`: involved players act in any order; done when all are done.
 * - `sequential`: involved players act one at a time in turn order.
 * - `lockstep`: like simultaneous, but players commit a choice each tick and
 *   `onCommits` resolves everyone's choices together ("stir the pot"). The tick
 *   resolves as soon as every involved player who isn't done has committed.
 */
export type StepKind = "auto" | "simultaneous" | "sequential" | "lockstep";

export interface StepDef {
  readonly id: StepId;
  /** Position in the round; lower runs first. Gaps let packs insert steps. */
  readonly order: number;
  readonly kind: StepKind;
  /** Run this step in the current round? Default: always. */
  appliesTo?(ctx: StepContext): boolean;
  /** Does this player take part? Default: everyone. */
  involves?(ctx: StepContext, player: PlayerId): boolean;
  enter?(ctx: StepContext): void;
  /**
   * Called whenever the engine settles (after every action, including prompt
   * answers handled by effects). Use it to react to state changed elsewhere,
   * e.g. mark a player done once an effect exploded their pot.
   */
  sync?(ctx: StepContext): void;
  /** Sequential steps: called when it becomes a player's turn. */
  onTurn?(ctx: StepContext, player: PlayerId): void;
  /**
   * Step actions the player may take now (for UIs and bots). Lockstep steps may
   * offer actions too; they are allowed only before the player commits this tick.
   */
  actions?(ctx: StepContext, player: PlayerId): ActionDescriptor[];
  /** Handle a step action. Throw `RuleViolation` to reject it. */
  onAction?(ctx: StepContext, player: PlayerId, name: string, payload: Json | undefined): void;
  /** Lockstep: the choices a player may commit this tick. */
  commitOptions?(ctx: StepContext, player: PlayerId): Json[];
  /** Lockstep: resolve everyone's commits together (keys in turn order). */
  onCommits?(ctx: StepContext, commits: Record<PlayerId, Json>): void;
  /** Answer to a prompt this step raised. */
  onPrompt?(ctx: StepContext, player: PlayerId, prompt: Prompt, answer: PromptAnswer): void;
  exit?(ctx: StepContext): void;
  /** Public step data for views (default: nothing). */
  view?(state: Readonly<GameState>, viewer: PlayerId | "spectator"): Json;
}

export type StepPatch =
  | { readonly kind: "replace"; readonly id: StepId; readonly step: StepDef }
  | { readonly kind: "wrap"; readonly id: StepId; readonly wrap: (inner: StepDef) => StepDef };

// ── Effects ───────────────────────────────────────────────────────────────────

/**
 * An effect: a recipe book, a fortune card or an expansion rule. Every hook of
 * every active effect is called for every chip; hooks check the chip themselves.
 */
export interface EffectDef {
  readonly id: EffectId;
  onDraw?(ctx: DrawContext, chip: ChipRef): void;
  modifyPlacement?(ctx: PlacementContext, chip: ChipRef): void;
  afterPlace?(ctx: EffectContext, chip: ChipRef, index: number): void;
  /** Answer to a prompt this effect raised. */
  resolve?(ctx: EffectContext, prompt: Prompt, answer: PromptAnswer): void;
  /**
   * Named hooks, called for one player at a time. The engine itself calls:
   * - `potExploded` (arg: chip ID) when a placement explodes the pot;
   * - `chipSettled` (arg: chip ID) after every placement, once the explosion
   *   check is done.
   * Steps call others, e.g. "evaluate" in step B.
   */
  readonly hooks?: Readonly<Record<string, (ctx: EffectContext, arg?: Json) => void>>;
}

// ── Packs ─────────────────────────────────────────────────────────────────────

export interface BoardDef {
  /** Last cauldron bubble a chip can occupy (52 in the base game). */
  readonly trackLastIndex: number;
  /** Test-tube rewards; index 0 is the start tube (null = no bonus). */
  readonly tubes?: readonly (Reward | null)[];
}

export interface ContentPack {
  readonly id: PackId;
  readonly requires?: readonly PackId[];
  /** Rounds per game (the first pack that sets it wins; default 9). */
  readonly rounds?: number;
  readonly minPlayers?: number;
  readonly maxPlayers?: number;
  /** Chips this pack adds to the supply. */
  readonly supply?: Readonly<Partial<Record<ChipKey, number>>>;
  /** First round each colour may be gained or bought (default 1). */
  readonly colorAvailableFrom?: Readonly<Partial<Record<ChipColor, number>>>;
  /** Board geometry; exactly one loaded pack must define it. */
  readonly board?: BoardDef;
  readonly effects?: readonly EffectDef[];
  readonly steps?: readonly StepDef[];
  readonly stepPatches?: readonly StepPatch[];
  /** Runs after the core setup, before round 1 (fill bags, choose effects, …). */
  setup?(ctx: SetupContext): void;
  /**
   * Public pack data for views (e.g. the fortune card on the table). It must
   * return only what `viewer` may see; it lands in `PlayerView.packs[pack id]`.
   */
  view?(state: Readonly<GameState>, viewer: PlayerId | "spectator"): Json;
}

export interface ContentRegistry {
  readonly packIds: readonly PackId[];
  /** Round steps in execution order, after patches. */
  readonly pipeline: readonly StepDef[];
  readonly effects: Readonly<Record<EffectId, EffectDef>>;
  readonly supply: Readonly<Record<string, number>>;
  readonly colorAvailableFrom: Readonly<Partial<Record<ChipColor, number>>>;
  readonly board: BoardDef;
  readonly rounds: number;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly setupHooks: readonly ((ctx: SetupContext) => void)[];
  /** Pack view hooks, by pack ID (see `ContentPack.view`). */
  readonly views: Readonly<
    Record<PackId, (state: Readonly<GameState>, viewer: PlayerId | "spectator") => Json>
  >;
}

/** A content pack is broken (a programming error, not a player error). */
export class RegistryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistryError";
  }
}

/** Build and validate a registry. Pack order matters: later packs patch earlier ones. */
export function buildRegistry(packs: readonly ContentPack[]): ContentRegistry {
  const ids = new Set<PackId>();
  for (const pack of packs) {
    if (ids.has(pack.id)) throw new RegistryError(`duplicate pack "${pack.id}"`);
    for (const req of pack.requires ?? []) {
      if (!ids.has(req))
        throw new RegistryError(
          `pack "${pack.id}" requires "${req}", which must be loaded before it`,
        );
    }
    ids.add(pack.id);
  }

  const effects: Record<EffectId, EffectDef> = {};
  for (const pack of packs) {
    for (const effect of pack.effects ?? []) {
      if (effects[effect.id])
        throw new RegistryError(`duplicate effect "${effect.id}" (pack "${pack.id}")`);
      effects[effect.id] = effect;
    }
  }

  const steps = new Map<StepId, StepDef>();
  for (const pack of packs) {
    for (const step of pack.steps ?? []) {
      if (steps.has(step.id))
        throw new RegistryError(`duplicate step "${step.id}" (pack "${pack.id}")`);
      steps.set(step.id, step);
    }
    for (const patch of pack.stepPatches ?? []) {
      const target = steps.get(patch.id);
      if (!target) throw new RegistryError(`pack "${pack.id}" patches unknown step "${patch.id}"`);
      const next = patch.kind === "replace" ? patch.step : patch.wrap(target);
      if (next.id !== patch.id) throw new RegistryError(`patch of "${patch.id}" must keep its id`);
      steps.set(patch.id, next);
    }
  }
  const pipeline = [...steps.values()].sort(
    (a, b) => a.order - b.order || a.id.localeCompare(b.id),
  );
  for (let i = 1; i < pipeline.length; i++) {
    const a = pipeline[i - 1];
    const b = pipeline[i];
    if (a && b && a.order === b.order) {
      throw new RegistryError(`steps "${a.id}" and "${b.id}" share order ${a.order}`);
    }
  }

  const supply: Record<string, number> = {};
  for (const pack of packs) {
    for (const [key, count] of Object.entries(pack.supply ?? {})) {
      if (!Number.isInteger(count) || (count ?? 0) < 0)
        throw new RegistryError(`invalid supply ${key}=${count}`);
      supply[key] = (supply[key] ?? 0) + (count ?? 0);
    }
  }

  const boards = packs.filter((p) => p.board);
  if (boards.length !== 1)
    throw new RegistryError(`exactly one pack must define the board (found ${boards.length})`);
  const board = boards[0]?.board as BoardDef;

  const colorAvailableFrom: Partial<Record<ChipColor, number>> = {};
  for (const pack of packs) Object.assign(colorAvailableFrom, pack.colorAvailableFrom ?? {});

  const rounds = packs.find((p) => p.rounds !== undefined)?.rounds ?? 9;
  const minPlayers = Math.max(2, ...packs.map((p) => p.minPlayers ?? 2));
  const maxPlayers = Math.max(...packs.map((p) => p.maxPlayers ?? 0), 0) || 4;

  return {
    packIds: packs.map((p) => p.id),
    pipeline,
    effects,
    supply,
    colorAvailableFrom,
    board,
    rounds,
    minPlayers,
    maxPlayers,
    setupHooks: packs.flatMap((p) => (p.setup ? [p.setup.bind(p)] : [])),
    views: Object.fromEntries(packs.flatMap((p) => (p.view ? [[p.id, p.view.bind(p)]] : []))),
  };
}
