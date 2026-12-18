/**
 * The kernel: the only code that mutates game state. It wraps an Immer draft
 * and implements the context interfaces handed to steps and effects, so every
 * change emits the right event and respects house rules and the supply.
 */

import { isDraft, original } from "immer";
import { combineThresholds } from "./brewMath";
import type {
  ChipRef,
  DrawContext,
  EffectContext,
  GameApi,
  PlacementContext,
  PlayerApi,
  SetupContext,
  StepContext,
} from "./contexts";
import type { ChipColor, ChipValue } from "./domain";
import type { HouseRules } from "./houseRules";
import type { ContentRegistry, EffectDef } from "./registry";
import { Rng } from "./rng";
import { leftOf, rightOf, turnOrder } from "./seats";
import {
  type ChipId,
  type ChipRecord,
  chipKey,
  type GameEvent,
  type GameOptions,
  type GameState,
  type Json,
  type PlacedChip,
  type PlayerId,
  type PlayerState,
  type PromptId,
  type PromptOwner,
  type PromptSpec,
  type Reward,
  RuleViolation,
  type StepState,
} from "./types";

/** Sort chip IDs numerically ("c2" < "c10") so bag order is canonical. */
export function compareChipIds(a: ChipId, b: ChipId): number {
  return Number(a.slice(1)) - Number(b.slice(1));
}

function insertSorted(list: ChipId[], id: ChipId): void {
  let i = list.length;
  while (i > 0 && compareChipIds(list[i - 1] as ChipId, id) > 0) i--;
  list.splice(i, 0, id);
}

export class Kernel implements GameApi {
  readonly rng: Rng;
  /**
   * Chip records never change once created (only added or deleted), so reads go
   * through a cache and, for chips that existed before this action, the original
   * (un-drafted) state. Reading them through the Immer draft would create a proxy
   * per chip, which was the engine's biggest cost in Phase 6 profiling.
   */
  private readonly chipCache = new Map<ChipId, ChipRef>();
  private readonly baseChips: Readonly<Record<ChipId, ChipRecord>>;

  constructor(
    /** A mutable Immer draft (or, for read-only use, a frozen state). */
    readonly draft: GameState,
    readonly registry: ContentRegistry,
    readonly events: GameEvent[],
  ) {
    this.rng = new Rng(draft);
    this.baseChips = isDraft(draft) ? (original(draft.chips) ?? draft.chips) : draft.chips;
  }

  // ── GameApi ───────────────────────────────────────────────────────────────

  get state(): Readonly<GameState> {
    return this.draft;
  }
  get options(): GameOptions {
    return this.draft.options;
  }
  get houseRules(): HouseRules {
    return this.draft.options.houseRules;
  }
  get round(): number {
    return this.draft.round;
  }

  turnOrder(): PlayerId[] {
    return turnOrder(this.draft);
  }
  leftOf(player: PlayerId): PlayerId {
    return leftOf(this.draft, player);
  }
  rightOf(player: PlayerId): PlayerId {
    return rightOf(this.draft, player);
  }

  player(id: PlayerId): PlayerApi {
    return new PlayerOps(this, id);
  }

  playerState(id: PlayerId): PlayerState {
    const p = this.draft.players[id];
    if (!p) throw new RuleViolation("UNKNOWN_PLAYER", `unknown player ${id}`);
    return p;
  }

  chip(id: ChipId): ChipRef {
    const cached = this.chipCache.get(id);
    if (cached) return cached;
    if (!Object.hasOwn(this.draft.chips, id)) throw new Error(`unknown chip ${id}`);
    const c = (
      Object.hasOwn(this.baseChips, id) ? this.baseChips[id] : this.draft.chips[id]
    ) as ChipRecord;
    const ref: ChipRef = { id, color: c.color, value: c.value };
    this.chipCache.set(id, ref);
    return ref;
  }

  /** Delete a chip record (it went back to the supply). */
  forgetChip(id: ChipId): void {
    delete this.draft.chips[id];
    this.chipCache.delete(id);
  }

  supplyCount(color: ChipColor, value: ChipValue): number {
    return this.draft.supply[chipKey(color, value)] ?? 0;
  }

  bookInPlay(color: ChipColor): boolean {
    return this.draft.round >= (this.registry.colorAvailableFrom[color] ?? 1);
  }

  colorAvailable(color: ChipColor): boolean {
    if (!this.houseRules.gainsRequireBookInPlay) return true;
    return this.bookInPlay(color);
  }

  addRoundEffect(effect: string): void {
    if (!this.registry.effects[effect]) throw new Error(`unknown effect ${effect}`);
    if (!this.draft.roundEffects.includes(effect)) this.draft.roundEffects.push(effect);
  }

  activateEffect(effect: string): void {
    if (!this.registry.effects[effect]) throw new Error(`unknown effect ${effect}`);
    if (!this.draft.activeEffects.includes(effect)) this.draft.activeEffects.push(effect);
  }

  getData(key: string): Json | undefined {
    return this.draft.data[key];
  }
  setData(key: string, value: Json): void {
    this.draft.data[key] = value;
  }

  emit(event: GameEvent): void {
    this.events.push(event);
  }

  // ── Prompts ───────────────────────────────────────────────────────────────

  raisePrompt(
    player: PlayerId,
    spec: PromptSpec,
    owner: PromptOwner,
    topic: string,
    data: Json,
  ): PromptId {
    const p = this.playerState(player);
    this.draft.counters.prompt += 1;
    const id = `p${this.draft.counters.prompt}`;
    p.prompts.push({ ...spec, id, owner, topic, data });
    this.emit({ type: "promptRaised", player, prompt: id, topic });
    return id;
  }

  // ── Effects ───────────────────────────────────────────────────────────────

  /** Active effects in a fixed order: game-long first, then this round's. */
  activeEffectDefs(): EffectDef[] {
    return [...this.draft.activeEffects, ...this.draft.roundEffects].map((id) => {
      const def = this.registry.effects[id];
      if (!def) throw new Error(`active effect ${id} is not registered`);
      return def;
    });
  }

  effectContext(effect: string, player: PlayerId): EffectContext {
    return new EffectOps(this, player, effect);
  }

  /** Call a named hook on every active effect, for one player. */
  runHook(name: string, player: PlayerId, arg?: Json): void {
    for (const def of this.activeEffectDefs()) {
      const hook = def.hooks?.[name];
      if (hook) hook(this.effectContext(def.id, player), arg);
    }
  }

  // ── Step context ──────────────────────────────────────────────────────────

  stepContext(): StepContext {
    return new StepOps(this);
  }

  setupContext(): SetupContext {
    return this;
  }
}

/** Operations on one player (PlayerApi). */
class PlayerOps implements PlayerApi {
  constructor(
    protected readonly k: Kernel,
    readonly id: PlayerId,
  ) {
    k.playerState(id);
  }

  get state(): Readonly<PlayerState> {
    return this.k.playerState(this.id);
  }
  protected get p(): PlayerState {
    return this.k.playerState(this.id);
  }

  gainVP(amount: number): void {
    if (amount <= 0) return;
    this.p.score += amount;
    this.k.emit({ type: "vpGained", player: this.id, amount });
  }

  gainRubies(amount: number): number {
    let gained = Math.max(0, Math.floor(amount));
    const cap = this.k.houseRules.rubySupply;
    if (cap !== "unlimited") {
      const held = Object.values(this.k.draft.players).reduce((n, q) => n + q.rubies, 0);
      gained = Math.min(gained, Math.max(0, cap - held));
    }
    if (gained > 0) {
      this.p.rubies += gained;
      this.k.emit({ type: "rubiesChanged", player: this.id, delta: gained });
    }
    return gained;
  }

  spendRubies(amount: number): boolean {
    if (amount < 0 || this.p.rubies < amount) return false;
    if (amount === 0) return true;
    this.p.rubies -= amount;
    this.k.emit({ type: "rubiesChanged", player: this.id, delta: -amount });
    return true;
  }

  setFlask(full: boolean): void {
    if (this.p.flaskFull === full) return;
    this.p.flaskFull = full;
    this.k.emit({ type: "flaskChanged", player: this.id, full });
  }

  moveDroplet(steps: number): void {
    if (steps <= 0) return;
    if (this.k.options.boardSide === "testTubes") {
      this.k.raisePrompt(
        this.id,
        { kind: "chooseOne", options: ["cauldron", "tubes"] },
        { kind: "system", handler: "dropletTarget" },
        "droplet/target",
        { steps },
      );
      return;
    }
    this.moveCauldronDroplet(steps);
  }

  moveCauldronDroplet(steps: number): void {
    const from = this.p.droplet;
    const to = Math.min(from + steps, this.k.registry.board.trackLastIndex);
    if (to === from) return;
    this.p.droplet = to;
    this.k.emit({ type: "dropletMoved", player: this.id, from, to });
  }

  advanceTube(steps: number): void {
    const tubes = this.k.registry.board.tubes ?? [];
    const last = tubes.length - 1;
    for (let s = 0; s < steps; s++) {
      if (this.p.tube >= last) {
        if (this.k.houseRules.tubeOverflow === "overflowToCauldron")
          this.moveCauldronDroplet(steps - s);
        return;
      }
      this.p.tube += 1;
      this.k.emit({ type: "tubeAdvanced", player: this.id, to: this.p.tube });
      const reward = tubes[this.p.tube];
      if (reward) this.applyReward(reward, { fromTube: true });
    }
  }

  applyReward(reward: Reward, opts: { fromTube?: boolean } = {}): void {
    switch (reward.kind) {
      case "vp":
        this.gainVP(reward.amount);
        return;
      case "ruby":
        this.gainRubies(reward.amount);
        return;
      case "droplet":
        this.moveDroplet(reward.steps);
        return;
      case "chip":
        this.gainChip(reward.color, reward.value, {
          ignoreAvailability:
            opts.fromTube === true && this.k.houseRules.tubeChipsIgnoreBookAvailability,
        });
        return;
    }
  }

  gainChip(
    color: ChipColor,
    value: ChipValue,
    opts: { ignoreAvailability?: boolean } = {},
  ): ChipId | null {
    if (!opts.ignoreAvailability && !this.k.colorAvailable(color)) return null;
    const key = chipKey(color, value);
    if ((this.k.draft.supply[key] ?? 0) <= 0) return null;
    this.k.draft.supply[key] = (this.k.draft.supply[key] ?? 0) - 1;
    this.k.draft.counters.chip += 1;
    const id = `c${this.k.draft.counters.chip}`;
    this.k.draft.chips[id] = { color, value };
    insertSorted(this.p.bag, id);
    this.k.emit({ type: "chipGained", player: this.id, chip: id, color, value });
    return id;
  }

  /** Remove a chip from wherever it is in this player's area. */
  private detach(chip: ChipId): void {
    const p = this.p;
    for (const list of [p.bag, p.setAside, p.lookahead]) {
      const i = list.indexOf(chip);
      if (i >= 0) {
        list.splice(i, 1);
        return;
      }
    }
    const i = p.cauldron.findIndex((c) => c.chip === chip);
    if (i >= 0) {
      p.cauldron.splice(i, 1);
      return;
    }
    throw new Error(`chip ${chip} is not in ${this.id}'s area`);
  }

  drawChip(): ChipId | null {
    const bag = this.p.bag;
    if (bag.length === 0) return null;
    const index = this.k.rng.pickIndex(bag.length);
    const id = bag[index] as ChipId;
    bag.splice(index, 1);
    this.p.lookahead.push(id);
    const c = this.k.chip(id);
    this.k.emit({ type: "chipDrawn", player: this.id, chip: id, color: c.color, value: c.value });
    return id;
  }

  drawAndPlace(): { chip: ChipId; placed: PlacedChip | null } | null {
    const id = this.drawChip();
    if (id === null) return null;
    return { chip: id, placed: this.placeDrawnChip(id) };
  }

  placeDrawnChip(id: ChipId): PlacedChip | null {
    if (!this.p.lookahead.includes(id)) throw new Error(`chip ${id} is not in the look-ahead area`);
    const chip = this.k.chip(id);
    let prevented = false;
    for (const def of this.k.activeEffectDefs()) {
      if (!def.onDraw) continue;
      const ctx = Object.assign(this.k.effectContext(def.id, this.id), {
        preventPlacement: () => {
          prevented = true;
        },
      }) as DrawContext;
      def.onDraw(ctx, chip);
    }
    const stillDrawn = this.p.lookahead.includes(id);
    if (prevented || !stillDrawn) return null;
    return this.placeChip(id);
  }

  placeChip(
    chipId: ChipId,
    options: { noExplosion?: boolean; skipChipEffects?: boolean } = {},
  ): PlacedChip {
    const chip = this.k.chip(chipId);
    const start = this.lastPosition();
    this.detach(chipId);

    let extra = 0;
    for (const def of options.skipChipEffects ? [] : this.k.activeEffectDefs()) {
      if (!def.modifyPlacement) continue;
      const ctx = Object.assign(this.k.effectContext(def.id, this.id), {
        moveExtra: (steps: number) => {
          extra += steps;
        },
      }) as PlacementContext;
      def.modifyPlacement(ctx, chip);
    }

    const multiplier = this.p.nextDistanceMultiplier;
    this.p.nextDistanceMultiplier = 1;
    const distance =
      this.k.houseRules.doubleAppliesTo === "printedValue"
        ? chip.value * multiplier + extra
        : (chip.value + extra) * multiplier;
    const index = Math.min(start + Math.max(0, distance), this.k.registry.board.trackLastIndex);
    const placed = { chip: chipId, index };
    this.p.cauldron.push(placed);
    this.k.emit({ type: "chipPlaced", player: this.id, chip: chipId, index, distance });

    for (const def of options.skipChipEffects ? [] : this.k.activeEffectDefs()) {
      def.afterPlace?.(this.k.effectContext(def.id, this.id), chip, index);
    }

    // Explosion check (R-BREW-4) after the after-place effects, so threshold
    // changes from this chip (yellow set 3) already count.
    if (!this.p.exploded && !options.noExplosion) {
      const whiteTotal = this.whiteTotal();
      const threshold = this.threshold();
      if (whiteTotal > threshold) {
        this.p.exploded = true;
        this.k.emit({ type: "potExploded", player: this.id, chip: chipId, whiteTotal, threshold });
        this.k.runHook("potExploded", this.id, chipId);
      }
    }
    this.k.runHook("chipSettled", this.id, chipId);
    return placed;
  }

  moveCauldronChip(chip: ChipId, steps: number): void {
    const i = this.p.cauldron.findIndex((c) => c.chip === chip);
    const placed = this.p.cauldron[i];
    if (!placed) throw new Error(`chip ${chip} is not in ${this.id}'s cauldron`);
    const from = placed.index;
    const to = Math.min(from + Math.max(0, steps), this.k.registry.board.trackLastIndex);
    if (to === from) return;
    this.p.cauldron[i] = { chip, index: to };
    this.k.emit({ type: "chipMoved", player: this.id, chip, from, to });
  }

  returnChipToBag(chip: ChipId): void {
    this.detach(chip);
    insertSorted(this.p.bag, chip);
    this.k.emit({ type: "chipReturnedToBag", player: this.id, chip });
  }

  returnChipToSupply(chip: ChipId): void {
    const { color, value } = this.k.chip(chip);
    this.detach(chip);
    this.k.forgetChip(chip);
    const key = chipKey(color, value);
    if (this.k.houseRules.returnedChipsGoTo === "supply") {
      this.k.draft.supply[key] = (this.k.draft.supply[key] ?? 0) + 1;
    } else {
      this.k.draft.removed[key] = (this.k.draft.removed[key] ?? 0) + 1;
    }
    this.k.emit({ type: "chipReturnedToSupply", player: this.id, color, value });
  }

  setAside(chip: ChipId): void {
    this.detach(chip);
    this.p.setAside.push(chip);
    this.k.emit({ type: "chipSetAside", player: this.id, chip });
  }

  returnPlacedChipsToBag(): void {
    // Same result and events as returnChipToBag per chip, built in one go: round end
    // moves a whole pot, and chip-by-chip splicing through the draft was slow.
    const ids = [...this.p.cauldron.map((c) => c.chip), ...this.p.lookahead];
    if (ids.length === 0) return;
    this.p.bag = [...this.p.bag, ...ids].sort(compareChipIds);
    this.p.cauldron = [];
    this.p.lookahead = [];
    for (const chip of ids) this.k.emit({ type: "chipReturnedToBag", player: this.id, chip });
  }

  whiteTotal(): number {
    return this.p.cauldron.reduce((sum, { chip }) => {
      const c = this.k.chip(chip);
      return c.color === "white" ? sum + c.value : sum;
    }, 0);
  }

  threshold(): number {
    return combineThresholds(this.p.thresholds, this.k.houseRules.thresholdCombine);
  }

  setThreshold(source: string, value: number): void {
    const before = this.threshold();
    this.p.thresholds[source] = value;
    const after = this.threshold();
    if (after !== before)
      this.k.emit({ type: "thresholdChanged", player: this.id, threshold: after });
  }

  multiplyNextDistance(factor: number): void {
    this.p.nextDistanceMultiplier *= factor;
  }

  lastPosition(): number {
    const last = this.p.cauldron[this.p.cauldron.length - 1];
    return last ? last.index : (this.p.ratStone ?? this.p.droplet);
  }

  setRatStone(position: number | null): void {
    this.p.ratStone = position;
  }
  setExploded(exploded: boolean): void {
    this.p.exploded = exploded;
  }
  setStopped(stopped: boolean): void {
    this.p.stopped = stopped;
  }

  getData(key: string): Json | undefined {
    return this.p.data[key];
  }
  setData(key: string, value: Json): void {
    this.p.data[key] = value;
  }
}

/** Effect context: player operations bound to one effect. */
class EffectOps extends PlayerOps implements EffectContext {
  constructor(
    k: Kernel,
    player: PlayerId,
    readonly effectId: string,
  ) {
    super(k, player);
  }
  get game(): GameApi {
    return this.k;
  }
  prompt(spec: PromptSpec, topic: string, data: Json = null): PromptId {
    return this.k.raisePrompt(
      this.id,
      spec,
      { kind: "effect", effect: this.effectId },
      topic,
      data,
    );
  }
}

/** Step context: game API plus step bookkeeping. */
class StepOps implements StepContext {
  constructor(private readonly k: Kernel) {}

  get state(): Readonly<GameState> {
    return this.k.state;
  }
  get options(): GameOptions {
    return this.k.options;
  }
  get houseRules(): HouseRules {
    return this.k.houseRules;
  }
  get round(): number {
    return this.k.round;
  }
  get rng(): Rng {
    return this.k.rng;
  }
  get step(): Readonly<StepState> {
    return this.s;
  }
  private get s(): StepState {
    const s = this.k.draft.step;
    if (!s) throw new Error("no step in progress");
    return s;
  }

  turnOrder(): PlayerId[] {
    return this.k.turnOrder();
  }
  leftOf(player: PlayerId): PlayerId {
    return this.k.leftOf(player);
  }
  rightOf(player: PlayerId): PlayerId {
    return this.k.rightOf(player);
  }
  player(id: PlayerId): PlayerApi {
    return this.k.player(id);
  }
  chip(id: ChipId): ChipRef {
    return this.k.chip(id);
  }
  supplyCount(color: ChipColor, value: ChipValue): number {
    return this.k.supplyCount(color, value);
  }
  bookInPlay(color: ChipColor): boolean {
    return this.k.bookInPlay(color);
  }
  colorAvailable(color: ChipColor): boolean {
    return this.k.colorAvailable(color);
  }
  addRoundEffect(effect: string): void {
    this.k.addRoundEffect(effect);
  }
  getData(key: string): Json | undefined {
    return this.k.getData(key);
  }
  setData(key: string, value: Json): void {
    this.k.setData(key, value);
  }
  emit(event: GameEvent): void {
    this.k.emit(event);
  }
  runHook(name: string, player: PlayerId, arg?: Json): void {
    this.k.runHook(name, player, arg);
  }

  getStepData(key: string): Json | undefined {
    return this.s.data[key];
  }
  setStepData(key: string, value: Json): void {
    this.s.data[key] = value;
  }
  markDone(player: PlayerId): void {
    const ps = this.s.players[player];
    if (ps) ps.done = true;
  }
  isDone(player: PlayerId): boolean {
    return this.s.players[player]?.done ?? true;
  }
  prompt(player: PlayerId, spec: PromptSpec, topic: string, data: Json = null): PromptId {
    return this.k.raisePrompt(player, spec, { kind: "step", step: this.s.id }, topic, data);
  }
}

/** Handle answers to engine-owned prompts. */
export function resolveSystemPrompt(
  k: Kernel,
  player: PlayerId,
  handler: "dropletTarget",
  answer: Json,
  data: Json,
): void {
  if (handler === "dropletTarget") {
    const steps = (data as { steps: number }).steps;
    const ops = k.player(player) as PlayerOps;
    if (answer === 1) ops.advanceTube(steps);
    else ops.moveCauldronDroplet(steps);
  }
}
