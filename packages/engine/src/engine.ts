/**
 * Public engine API (PLAN.md §5.2): createGame, applyAction, legalActions, replay.
 * Every call is pure: it returns a new state and never mutates its input.
 */
import { produce } from "immer";
import { SET_COLORS } from "./domain";
import { withDefaultHouseRules } from "./houseRules";
import { Kernel, resolveSystemPrompt } from "./kernel";
import { validateAnswer } from "./prompts";
import type { ContentRegistry, StepDef } from "./registry";
import { seedRng } from "./rng";
import {
  type Action,
  type ActionDescriptor,
  type EngineError,
  type GameEvent,
  type GameOptions,
  type GameSetup,
  type GameState,
  type Json,
  type PlayerId,
  type PlayerState,
  RuleViolation,
} from "./types";

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly error: EngineError };

/** Guard against step definitions that never complete. */
const MAX_TRANSITIONS = 10_000;

// ── Setup ─────────────────────────────────────────────────────────────────────

function resolveOptions(setup: GameSetup): GameOptions {
  const books = Object.fromEntries(
    SET_COLORS.map((c) => [c, setup.options?.books?.[c] ?? 1]),
  ) as GameOptions["books"];
  return {
    houseRules: withDefaultHouseRules(setup.options?.houseRules),
    boardSide: setup.options?.boardSide ?? "standard",
    books,
  };
}

function newPlayer(id: PlayerId, name: string, color: PlayerState["color"]): PlayerState {
  return {
    id,
    name,
    color,
    score: 0,
    rubies: 0,
    droplet: 0,
    tube: 0,
    flaskFull: true,
    bag: [],
    cauldron: [],
    setAside: [],
    lookahead: [],
    ratStone: null,
    exploded: false,
    stopped: false,
    thresholds: {},
    nextDistanceMultiplier: 1,
    prompts: [],
    data: {},
  };
}

/**
 * Start a new game. Throws on an invalid setup (a lobby bug, not a player
 * error): wrong player count, duplicate IDs, unknown start player, book sets
 * other than 1–4, or packs that don't match the registry.
 */
export function createGame(setup: GameSetup, registry: ContentRegistry, seed: string): GameState {
  return createGameWithEvents(setup, registry, seed).state;
}

/** Like `createGame`, also returning the events emitted during setup and round 1's start. */
export function createGameWithEvents(
  setup: GameSetup,
  registry: ContentRegistry,
  seed: string,
): { state: GameState; events: GameEvent[] } {
  const ids = setup.players.map((p) => p.id);
  if (ids.length < registry.minPlayers || ids.length > registry.maxPlayers) {
    throw new RangeError(
      `need ${registry.minPlayers}–${registry.maxPlayers} players, got ${ids.length}`,
    );
  }
  if (new Set(ids).size !== ids.length) throw new RangeError("player IDs must be unique");
  if (new Set(setup.players.map((p) => p.color)).size !== ids.length)
    throw new RangeError("player colours must be unique");
  if (setup.startPlayer !== undefined && !ids.includes(setup.startPlayer)) {
    throw new RangeError(`unknown start player ${setup.startPlayer}`);
  }
  for (const [color, set] of Object.entries(setup.options?.books ?? {})) {
    if (!(SET_COLORS as readonly string[]).includes(color))
      throw new RangeError(`books: ${color} has no set choice`);
    if (![1, 2, 3, 4].includes(set as number))
      throw new RangeError(`books: ${color} must be set 1, 2, 3 or 4, got ${String(set)}`);
  }
  if (setup.packs.join(",") !== registry.packIds.join(",")) {
    throw new RangeError(
      `setup packs [${setup.packs}] don't match the registry [${registry.packIds}]`,
    );
  }

  const initial: GameState = {
    schemaVersion: 1,
    seed,
    rng: seedRng(seed),
    packs: [...setup.packs],
    options: resolveOptions(setup),
    rounds: registry.rounds,
    round: 1,
    status: "playing",
    step: null,
    seatOrder: ids,
    startPlayer: setup.startPlayer ?? (ids[0] as PlayerId),
    players: Object.fromEntries(setup.players.map((p) => [p.id, newPlayer(p.id, p.name, p.color)])),
    chips: {},
    supply: { ...registry.supply },
    initialSupply: { ...registry.supply },
    removed: {},
    activeEffects: [],
    roundEffects: [],
    counters: { chip: 0, prompt: 0 },
    data: {},
  };

  const events: GameEvent[] = [];
  const state = produce(initial, (draft) => {
    const k = new Kernel(draft, registry, events);
    if (setup.startPlayer === undefined) draft.startPlayer = ids[k.rng.int(ids.length)] as PlayerId;
    for (const hook of registry.setupHooks) hook(k.setupContext());
    k.emit({ type: "gameStarted", startPlayer: draft.startPlayer });
    startRound(k);
    settle(k);
  });
  return { state, events };
}

// ── Round and step flow ───────────────────────────────────────────────────────

function startRound(k: Kernel): void {
  const d = k.draft;
  for (const p of Object.values(d.players)) {
    p.ratStone = null;
    p.exploded = false;
    p.stopped = false;
    p.thresholds = {};
    p.nextDistanceMultiplier = 1;
  }
  d.roundEffects = [];
  k.emit({ type: "roundStarted", round: d.round, startPlayer: d.startPlayer });
  enterStepFrom(k, 0);
}

function endRound(k: Kernel): void {
  const d = k.draft;
  d.step = null;
  if (d.round >= d.rounds) {
    d.status = "finished";
    k.emit({ type: "gameFinished" });
    return;
  }
  // The start player passes to the left (R-ROUND, round end).
  d.startPlayer = k.leftOf(d.startPlayer);
  d.round += 1;
  startRound(k);
}

function stepDef(k: Kernel, id: string): StepDef {
  const def = k.registry.pipeline.find((s) => s.id === id);
  if (!def) throw new Error(`step ${id} is not in the pipeline`);
  return def;
}

/** Enter the first applicable step at or after pipeline index `from`. */
function enterStepFrom(k: Kernel, from: number): void {
  const d = k.draft;
  const pipeline = k.registry.pipeline;
  for (let i = from; i < pipeline.length; i++) {
    const def = pipeline[i] as StepDef;
    // Provisional step so appliesTo/involves can read step data.
    d.step = { id: def.id, involved: [], players: {}, turn: 0, tick: 0, data: {} };
    const ctx = k.stepContext();
    if (def.appliesTo && !def.appliesTo(ctx)) continue;
    const involved = k.turnOrder().filter((p) => !def.involves || def.involves(ctx, p));
    d.step = {
      id: def.id,
      involved,
      players: Object.fromEntries(involved.map((p) => [p, { done: false, commit: null }])),
      turn: 0,
      tick: 0,
      data: {},
    };
    k.emit({ type: "stepStarted", step: def.id });
    def.enter?.(k.stepContext());
    if (def.kind === "auto") for (const p of involved) markDone(k, p);
    else if (def.kind === "sequential") beginTurn(k, def);
    return;
  }
  endRound(k);
}

function markDone(k: Kernel, player: PlayerId): void {
  const ps = k.draft.step?.players[player];
  if (ps) ps.done = true;
}

/** Sequential steps: skip finished players and announce whose turn it is. */
function beginTurn(k: Kernel, def: StepDef): void {
  const s = k.draft.step;
  if (!s) return;
  while (s.turn < s.involved.length && s.players[s.involved[s.turn] as PlayerId]?.done) s.turn += 1;
  const current = s.involved[s.turn];
  if (current !== undefined) def.onTurn?.(k.stepContext(), current);
}

function anyPrompts(k: Kernel): boolean {
  return Object.values(k.draft.players).some((p) => p.prompts.length > 0);
}

function stepComplete(k: Kernel): boolean {
  const s = k.draft.step;
  if (!s) return false;
  return s.involved.every((p) => s.players[p]?.done) && !anyPrompts(k);
}

/**
 * Lockstep: once every involved player who isn't done has committed, resolve
 * the tick. Returns true if a tick was resolved.
 */
function resolveLockstepTick(k: Kernel, def: StepDef): boolean {
  const s = k.draft.step;
  if (!s || def.kind !== "lockstep") return false;
  const waiting = s.involved.filter((p) => !s.players[p]?.done);
  if (waiting.length === 0 || !waiting.every((p) => s.players[p]?.commit !== null)) return false;
  const commits = Object.fromEntries(waiting.map((p) => [p, s.players[p]?.commit ?? null]));
  for (const p of waiting) {
    const st = s.players[p];
    if (st) st.commit = null;
  }
  s.tick += 1;
  def.onCommits?.(k.stepContext(), commits);
  return true;
}

/** Advance turns, ticks and steps until the game waits for player input. */
function settle(k: Kernel): void {
  for (let n = 0; n < MAX_TRANSITIONS; n++) {
    const d = k.draft;
    if (d.status === "finished" || !d.step) return;
    const def = stepDef(k, d.step.id);
    def.sync?.(k.stepContext());
    if (resolveLockstepTick(k, def)) continue;
    if (def.kind === "sequential") {
      const before = d.step.turn;
      const current = d.step.involved[d.step.turn];
      if (current !== undefined && d.step.players[current]?.done && !anyPrompts(k)) {
        d.step.turn += 1;
        beginTurn(k, def);
        if (d.step.turn !== before) continue;
      }
    }
    if (!stepComplete(k)) return;
    def.exit?.(k.stepContext());
    k.emit({ type: "stepCompleted", step: def.id });
    const index = k.registry.pipeline.indexOf(def);
    enterStepFrom(k, index + 1);
  }
  throw new Error("engine: too many step transitions (a step never completes?)");
}

// ── Actions ───────────────────────────────────────────────────────────────────

function sameJson(a: Json | undefined, b: Json | undefined): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function currentTurn(state: Readonly<GameState>): PlayerId | undefined {
  return state.step?.involved[state.step.turn];
}

function dispatch(k: Kernel, action: Action): void {
  const d = k.draft;
  const player = k.playerState(action.player);

  if (action.type === "answerPrompt") {
    const head = player.prompts[0];
    if (!player.prompts.some((p) => p.id === action.prompt)) {
      throw new RuleViolation(
        "NO_SUCH_PROMPT",
        `no open prompt ${action.prompt} for ${action.player}`,
      );
    }
    if (!head || head.id !== action.prompt) {
      throw new RuleViolation("PROMPT_PENDING", `answer prompt ${head?.id} first`);
    }
    validateAnswer(d, action.player, head, action.answer);
    const prompt = JSON.parse(JSON.stringify(head));
    player.prompts.shift();
    k.emit({ type: "promptAnswered", player: action.player, prompt: prompt.id });
    const owner = prompt.owner;
    if (owner.kind === "effect") {
      const def = k.registry.effects[owner.effect];
      if (!def?.resolve)
        throw new Error(`effect ${owner.effect} raised a prompt but has no resolve()`);
      def.resolve(k.effectContext(owner.effect, action.player), prompt, action.answer);
    } else if (owner.kind === "step") {
      const def = stepDef(k, owner.step);
      if (!def.onPrompt)
        throw new Error(`step ${owner.step} raised a prompt but has no onPrompt()`);
      def.onPrompt(k.stepContext(), action.player, prompt, action.answer);
    } else {
      resolveSystemPrompt(k, action.player, owner.handler, action.answer, prompt.data);
    }
    return;
  }

  if (player.prompts.length > 0) {
    throw new RuleViolation(
      "PROMPT_PENDING",
      `${action.player} must answer prompt ${player.prompts[0]?.id} first`,
    );
  }
  const s = d.step;
  if (!s) throw new RuleViolation("ACTION_NOT_ALLOWED", "no step in progress");
  const def = stepDef(k, s.id);
  const ps = s.players[action.player];
  if (!ps || ps.done)
    throw new RuleViolation("ACTION_NOT_ALLOWED", `${action.player} has nothing to do in ${s.id}`);

  if (action.type === "step") {
    if (def.kind === "auto" || !def.onAction) {
      throw new RuleViolation("ACTION_NOT_ALLOWED", `step ${s.id} takes no step actions`);
    }
    if (def.kind === "lockstep" && ps.commit !== null) {
      throw new RuleViolation("ACTION_NOT_ALLOWED", `${action.player} already committed`);
    }
    if (def.kind === "sequential" && currentTurn(d) !== action.player) {
      throw new RuleViolation("NOT_YOUR_TURN", `it is ${currentTurn(d)}'s turn`);
    }
    def.onAction(k.stepContext(), action.player, action.name, action.payload);
    return;
  }

  // commit
  if (def.kind !== "lockstep")
    throw new RuleViolation("ACTION_NOT_ALLOWED", `step ${s.id} takes no commits`);
  if (ps.commit !== null)
    throw new RuleViolation("ACTION_NOT_ALLOWED", `${action.player} already committed`);
  const options = def.commitOptions?.(k.stepContext(), action.player) ?? [];
  if (!options.some((o) => sameJson(o, action.payload))) {
    throw new RuleViolation("INVALID_PAYLOAD", `commit must be one of ${JSON.stringify(options)}`);
  }
  // The tick itself resolves in settle(), once everyone waiting has committed.
  ps.commit = action.payload;
}

/**
 * Apply a player action. Returns the new state and the events it caused, or an
 * error (and no change) if the action isn't allowed.
 */
export function applyAction(
  state: GameState,
  action: Action,
  registry: ContentRegistry,
): ActionResult {
  // Actions may come off the network: check the shape before trusting any field.
  const malformed = actionShapeError(action);
  if (malformed !== null)
    return { ok: false, error: { code: "MALFORMED_ACTION", message: malformed } };
  if (state.status === "finished")
    return { ok: false, error: { code: "GAME_FINISHED", message: "the game is over" } };
  if (!Object.hasOwn(state.players, action.player)) {
    return {
      ok: false,
      error: { code: "UNKNOWN_PLAYER", message: `unknown player ${action.player}` },
    };
  }
  const events: GameEvent[] = [];
  try {
    const next = produce(state, (draft) => {
      const k = new Kernel(draft, registry, events);
      dispatch(k, action);
      settle(k);
    });
    return { ok: true, state: next, events };
  } catch (e) {
    if (e instanceof RuleViolation)
      return { ok: false, error: { code: e.code, message: e.message } };
    throw e;
  }
}

/** Largest JSON nesting depth accepted in an action. */
const MAX_JSON_DEPTH = 8;

/** True for plain JSON values (no undefined, functions, NaN, class instances or deep nesting). */
export function isJsonValue(value: unknown, depth = 0): boolean {
  if (depth > MAX_JSON_DEPTH) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every((v) => isJsonValue(v, depth + 1));
  if (typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  return Object.values(value).every((v) => isJsonValue(v, depth + 1));
}

/** Why `action` isn't a well-formed Action, or null if it is. */
function actionShapeError(action: unknown): string | null {
  if (typeof action !== "object" || action === null || Array.isArray(action))
    return "an action must be an object";
  const a = action as {
    player?: unknown;
    type?: unknown;
    prompt?: unknown;
    answer?: unknown;
    name?: unknown;
    payload?: unknown;
  };
  if (typeof a.player !== "string") return "action.player must be a string";
  switch (a.type) {
    case "answerPrompt":
      if (typeof a.prompt !== "string") return "action.prompt must be a string";
      if (!isJsonValue(a.answer)) return "action.answer must be a JSON value";
      return null;
    case "step":
      if (typeof a.name !== "string") return "action.name must be a string";
      if (a.payload !== undefined && !isJsonValue(a.payload))
        return "action.payload must be a JSON value";
      return null;
    case "commit":
      if (!isJsonValue(a.payload)) return "action.payload must be a JSON value";
      return null;
    default:
      return `unknown action type ${JSON.stringify(String(a.type))}`;
  }
}

/** What `player` may do now. The first open prompt always comes first. */
export function legalActions(
  state: GameState,
  player: PlayerId,
  registry: ContentRegistry,
): ActionDescriptor[] {
  if (state.status === "finished" || !Object.hasOwn(state.players, player)) return [];
  const p = state.players[player];
  if (!p) return [];
  const head = p.prompts[0];
  if (head) return [{ type: "answerPrompt", prompt: head }];
  const s = state.step;
  const ps = s?.players[player];
  if (!s || !ps || ps.done) return [];
  const def = registry.pipeline.find((d) => d.id === s.id);
  if (!def || def.kind === "auto") return [];
  // Read-only context over the (frozen) state.
  const ctx = new Kernel(state as GameState, registry, []).stepContext();
  if (def.kind === "lockstep") {
    if (ps.commit !== null) return [];
    return [
      { type: "commit", payloads: def.commitOptions?.(ctx, player) ?? [] },
      ...(def.actions?.(ctx, player) ?? []),
    ];
  }
  if (def.kind === "sequential" && currentTurn(state) !== player) return [];
  return def.actions?.(ctx, player) ?? [];
}

/** Rebuild a game from its setup, seed and action log. Throws if any action fails. */
export function replay(
  setup: GameSetup,
  seed: string,
  log: readonly Action[],
  registry: ContentRegistry,
): GameState {
  let state = createGame(setup, registry, seed);
  log.forEach((action, i) => {
    const result = applyAction(state, action, registry);
    if (!result.ok)
      throw new Error(`replay failed at action ${i}: ${result.error.code} ${result.error.message}`);
    state = result.state;
  });
  return state;
}

// ── Helpers for tests and tools ───────────────────────────────────────────────

/** Count every chip kind across supply, removed chips and all player areas. */
export function chipCensus(state: Readonly<GameState>): Record<string, number> {
  const census: Record<string, number> = {};
  const add = (key: string, n: number) => {
    census[key] = (census[key] ?? 0) + n;
  };
  for (const [key, n] of Object.entries(state.supply)) add(key, n);
  for (const [key, n] of Object.entries(state.removed)) add(key, n);
  for (const p of Object.values(state.players)) {
    const ids = [...p.bag, ...p.setAside, ...p.lookahead, ...p.cauldron.map((c) => c.chip)];
    for (const id of ids) {
      const c = state.chips[id];
      if (c) add(`${c.color}-${c.value}`, 1);
    }
  }
  return census;
}

/** Every chip record is in exactly one player area, and nothing is orphaned. */
export function chipLocationsConsistent(state: Readonly<GameState>): boolean {
  const seen = new Set<string>();
  for (const p of Object.values(state.players)) {
    for (const id of [...p.bag, ...p.setAside, ...p.lookahead, ...p.cauldron.map((c) => c.chip)]) {
      if (seen.has(id) || !state.chips[id]) return false;
      seen.add(id);
    }
  }
  return seen.size === Object.keys(state.chips).length;
}
