/**
 * Test harness for the base pack: scripted games where the bag hands out
 * exactly the chips a test asks for.
 *
 * `rigDraws` doesn't touch the bag; it searches for an RNG state whose next
 * picks select the wanted chips, so the engine draws them by its own rules.
 */
import {
  type Action,
  applyAction,
  type BookSet,
  buildRegistry,
  type ChipId,
  type ContentPack,
  createGame,
  type GameEvent,
  type GameSetup,
  type GameState,
  type HouseRules,
  type Json,
  legalActions,
  type PlayerId,
  type Prompt,
  parseChipKey,
  Rng,
  type RngState,
  type SetColor,
  seedRng,
} from "@brew/engine";
import type { FortuneId } from "../data/fortunes";
import { fortuneStepWith } from "../pack/fortune";
import { DATA, STEP } from "../pack/ids";
import { basePack } from "../pack/index";

/** Plans for a round, read by the test-only pack at that round's start. */
function planFor(ctx: { round: number; getData(key: string): unknown }): RoundPlan | undefined {
  return ((ctx.getData("test.round") ?? {}) as Record<string, RoundPlan>)[String(ctx.round)];
}

/**
 * Test-only pack. At a round's start (order 15) it can raise scores and move
 * droplets, set F07 rat-tail choices and turn round effects on. It also
 * replaces the fortune step: tests reveal exactly the card they plan
 * (`fortune`), or none, instead of the shuffled deck.
 */
export const testHooksPack: ContentPack = {
  id: "test-hooks",
  requires: ["base"],
  stepPatches: [
    {
      kind: "replace",
      id: STEP.fortune.id,
      step: fortuneStepWith((ctx) => planFor(ctx)?.fortune ?? null),
    },
  ],
  steps: [
    {
      id: "testRoundStart",
      order: 15,
      kind: "auto",
      enter(ctx) {
        const round = planFor(ctx);
        // Tests only: set scores before the rats step (real scores change through VP gains).
        for (const [player, score] of Object.entries(round?.scores ?? {})) {
          const p = ctx.player(player);
          p.gainVP(score - p.state.score);
        }
        for (const [player, rubies] of Object.entries(round?.rubies ?? {})) {
          const p = ctx.player(player);
          if (rubies > p.state.rubies) p.gainRubies(rubies - p.state.rubies);
          else p.spendRubies(p.state.rubies - rubies);
        }
        for (const [player, droplet] of Object.entries(round?.droplets ?? {})) {
          const p = ctx.player(player);
          p.moveDroplet(droplet - p.state.droplet);
        }
        for (const [player, kinds] of Object.entries(round?.bags ?? {})) {
          const p = ctx.player(player);
          for (const id of [...p.state.bag]) p.returnChipToSupply(id);
          for (const kind of kinds) {
            const { color, value } = parseChipKey(kind as never);
            if (p.gainChip(color, value, { ignoreAvailability: true }) === null)
              throw new Error(`test plan: supply has no ${kind}`);
          }
        }
        for (const id of round?.effects ?? []) ctx.addRoundEffect(id);
        for (const [player, n] of Object.entries(round?.forgo ?? {})) {
          ctx.player(player).setData(DATA.ratTailsForgone, n);
        }
      },
    },
  ],
};

export const REGISTRY = buildRegistry([basePack, testHooksPack]);

export const PLAYERS = [
  { id: "ann", name: "Ann", color: "yellow" },
  { id: "bo", name: "Bo", color: "blue" },
  { id: "cy", name: "Cy", color: "green" },
  { id: "di", name: "Di", color: "red" },
] as const;

export interface GameOpts {
  readonly players?: 2 | 3 | 4;
  readonly houseRules?: Partial<HouseRules>;
  readonly books?: Partial<Record<SetColor, BookSet>>;
  readonly boardSide?: "standard" | "testTubes";
  readonly seed?: string;
}

export function setupFor(opts: GameOpts = {}): GameSetup {
  return {
    players: PLAYERS.slice(0, opts.players ?? 2),
    startPlayer: "ann",
    packs: ["base", "test-hooks"],
    options: {
      ...(opts.houseRules ? { houseRules: opts.houseRules } : {}),
      ...(opts.books ? { books: opts.books } : {}),
      ...(opts.boardSide ? { boardSide: opts.boardSide } : {}),
    },
  };
}

export function newGame(opts: GameOpts = {}): GameState {
  return createGame(setupFor(opts), REGISTRY, opts.seed ?? "test");
}

/** Copy a state and change it (test setup only; real games change state through actions). */
export function edit(state: GameState, fn: (draft: GameState) => void): GameState {
  const draft = structuredClone(state) as GameState;
  fn(draft);
  return draft;
}

/**
 * Replace a player's bag with chips of the given kinds ("white-1", …), taken
 * from the supply (the old bag goes back to it). Returns the new chip IDs in
 * the order given.
 */
export function setBag(
  state: GameState,
  player: PlayerId,
  kinds: readonly string[],
): { state: GameState; ids: ChipId[] } {
  const ids: ChipId[] = [];
  const next = edit(state, (d) => {
    const p = d.players[player];
    if (!p) throw new Error(`no player ${player}`);
    for (const id of p.bag) {
      const c = d.chips[id];
      if (!c) continue;
      const key = `${c.color}-${c.value}`;
      d.supply[key] = (d.supply[key] ?? 0) + 1;
      delete d.chips[id];
    }
    p.bag = [];
    for (const kind of kinds) {
      if ((d.supply[kind] ?? 0) <= 0) throw new Error(`supply has no ${kind}`);
      d.supply[kind] = (d.supply[kind] ?? 0) - 1;
      d.counters.chip += 1;
      const id = `c${d.counters.chip}`;
      const { color, value } = parseChipKey(kind as never);
      d.chips[id] = { color, value };
      p.bag.push(id);
      ids.push(id);
    }
    // Chip IDs only grow, so appending keeps the bag sorted.
  });
  return { state: next, ids };
}

/** Chip ID of the first chip of `kind` in a player's bag. */
export function inBag(state: GameState, player: PlayerId, kind: string): ChipId {
  const id = state.players[player]?.bag.find((c) => {
    const chip = state.chips[c];
    return chip && `${chip.color}-${chip.value}` === kind;
  });
  if (!id) throw new Error(`${player} has no ${kind} in the bag`);
  return id;
}

/**
 * Make the next draws pick these chips, in this order. Each entry is a draw
 * from that player's bag (a top-level draw or a look-ahead draw). Chips must
 * not return to a bag between the rigged draws.
 */
export function rigDraws(
  state: GameState,
  draws: readonly { player: PlayerId; chip: ChipId }[],
): GameState {
  const bags: Record<string, ChipId[]> = {};
  const picks: { index: number; size: number }[] = [];
  for (const { player, chip } of draws) {
    bags[player] ??= [...(state.players[player]?.bag ?? [])];
    const bag = bags[player];
    const index = bag.indexOf(chip);
    if (index < 0) throw new Error(`rigDraws: ${chip} is not in ${player}'s bag`);
    picks.push({ index, size: bag.length });
    bag.splice(index, 1);
  }
  for (let attempt = 0; attempt < 1_000_000; attempt++) {
    const holder: { rng: RngState } = { rng: seedRng(`rig-${attempt}`) };
    const rng = new Rng(holder);
    if (picks.every(({ index, size }) => rng.pickIndex(size) === index)) {
      return edit(state, (d) => {
        d.rng = seedRng(`rig-${attempt}`);
      });
    }
  }
  throw new Error("rigDraws: no RNG state found (too many draws at once?)");
}

export interface Played {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** Apply an action that must succeed. */
export function act(state: GameState, action: Action): Played {
  const r = applyAction(state, action, REGISTRY);
  if (!r.ok)
    throw new Error(`${action.type} by ${action.player}: ${r.error.code} ${r.error.message}`);
  return { state: r.state, events: r.events };
}

/** Apply an action that must fail; returns the error code. */
export function reject(state: GameState, action: Action): string {
  const r = applyAction(state, action, REGISTRY);
  if (r.ok) throw new Error(`${action.type} by ${action.player} unexpectedly succeeded`);
  return r.error.code;
}

export const stepAction = (player: PlayerId, name: string, payload?: unknown): Action =>
  payload === undefined
    ? { type: "step", player, name }
    : { type: "step", player, name, payload: payload as never };

/** Free-mode draw; with `chips`, rig the draw (and any look-ahead draws) first. */
export function draw(state: GameState, player: PlayerId, ...chips: ChipId[]): Played {
  const rigged = chips.length
    ? rigDraws(
        state,
        chips.map((chip) => ({ player, chip })),
      )
    : state;
  return act(rigged, stepAction(player, "draw"));
}

export function stop(state: GameState, player: PlayerId): Played {
  return act(state, stepAction(player, "stop"));
}

/** Answer the player's open prompt. */
export function answer(state: GameState, player: PlayerId, value: unknown): Played {
  const prompt = state.players[player]?.prompts[0];
  if (!prompt) throw new Error(`${player} has no open prompt`);
  return act(state, { type: "answerPrompt", player, prompt: prompt.id, answer: value as never });
}

/** Where each chip ended up in a player's cauldron: [kind, index][]. */
export function cauldron(state: GameState, player: PlayerId): [string, number][] {
  return (state.players[player]?.cauldron ?? []).map(({ chip, index }) => {
    const c = state.chips[chip];
    return [`${c?.color}-${c?.value}`, index];
  });
}

/** What a player may do now: step action names, "commit", or "prompt:<topic>". */
export function actionNames(state: GameState, player: PlayerId): string[] {
  return legalActions(state, player, REGISTRY).flatMap((d) =>
    d.type === "step" ? [d.name] : d.type === "commit" ? ["commit"] : [`prompt:${d.prompt.topic}`],
  );
}

/** Turn on round effects (fortune cards) for the rest of the current round. */
export function withRoundEffects(state: GameState, ...effects: string[]): GameState {
  return edit(state, (d) => {
    d.roundEffects.push(...effects);
  });
}

/** A plain answer for any prompt: decline where possible, else the first option. */
export function defaultAnswer(prompt: Prompt): Json {
  switch (prompt.kind) {
    case "confirm":
      return false;
    case "chooseNumber":
      return prompt.min;
    case "chooseOne":
      return 0;
    default:
      return null;
  }
}

/** Steps after brewing: evaluation has begun (or the round is over). */
const POST_BREW = new Set([
  "evalStart",
  "bonusDie",
  "chipEffects",
  "rubyBubble",
  "scoreAndShop",
  "spendRubies",
  "roundEnd",
  "gameEnd",
]);

/** Brewing is over for everyone: the game is in evaluation or a later round. */
export function pastBrewing(state: GameState, round: number): boolean {
  return state.round > round || state.status === "finished" || POST_BREW.has(state.step?.id ?? "");
}

/** One plain action for whoever can act first (seat order), or null if nobody can. */
export function plainAction(state: GameState): Action | null {
  for (const id of state.seatOrder) {
    const prompt = state.players[id]?.prompts[0];
    if (prompt)
      return { type: "answerPrompt", player: id, prompt: prompt.id, answer: defaultAnswer(prompt) };
    const names = actionNames(state, id);
    if (names.length === 0) continue;
    if (state.step?.id === "brewLockstep") return { type: "commit", player: id, payload: "stop" };
    if (names.includes("stop")) return stepAction(id, "stop");
    if (names.includes("keepSetAside")) return stepAction(id, "keepSetAside");
    if (names.includes("extraDraw")) return stepAction(id, "extraDraw", 0);
    if (names.includes("chooseVP")) return stepAction(id, "chooseVP");
    if (names.includes("buy")) return stepAction(id, "buy", []);
    if (names.includes("doneRubies")) return stepAction(id, "doneRubies");
    throw new Error(`plainAction: no plain choice among ${names.join(", ")} for ${id}`);
  }
  return null;
}

export interface RoundPlan {
  /** Reveal this fortune card at the round's start. */
  readonly fortune?: FortuneId;
  readonly effects?: string[];
  readonly forgo?: Record<string, number>;
  /** Raise scores to these values at the next round's start (before the rats). */
  readonly scores?: Record<string, number>;
  /** Set ruby counts at the next round's start. */
  readonly rubies?: Record<string, number>;
  /** Move droplets forward to these positions at the next round's start. */
  readonly droplets?: Record<string, number>;
  /** Replace these players' bags at the next round's start (before the fortune card). */
  readonly bags?: Record<string, string[]>;
}

/**
 * Finish the current round with plain choices (`plainAction`): stop brewing,
 * keep set-aside chips, skip F22, take VP when exploded, buy nothing, keep
 * rubies. `next` plans the round that starts. Returns the state waiting in the
 * next round's first interactive step, and every event on the way.
 */
export function playRound(state: GameState, next: RoundPlan = {}): Played {
  let s = edit(state, (d) => {
    const plan = (d.data["test.round"] ?? {}) as Record<string, unknown>;
    d.data["test.round"] = { ...plan, [String(d.round + 1)]: next } as never;
  });
  const events: GameEvent[] = [];
  const startRound = s.round;
  for (let guard = 0; guard < 200 && s.round === startRound && s.status === "playing"; guard++) {
    const action = plainAction(s);
    if (!action) break;
    const r = act(s, action);
    s = r.state;
    events.push(...r.events);
  }
  if (s.round === startRound && s.status === "playing")
    throw new Error("playRound: round did not end");
  return { state: s, events };
}

export function finishRound(state: GameState, next: RoundPlan = {}): GameState {
  return playRound(state, next).state;
}

/** Everyone still brewing stops (free mode). Returns the state and all events. */
export function stopAll(state: GameState): Played {
  let s = state;
  const events: GameEvent[] = [];
  for (const id of s.seatOrder) {
    if (s.step?.id !== "brew" || !actionNames(s, id).includes("stop")) continue;
    const r = stop(s, id);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

/** Take plain actions until `until(state)` holds. */
export function playUntil(state: GameState, until: (s: GameState) => boolean): Played {
  let s = state;
  const events: GameEvent[] = [];
  for (let guard = 0; guard < 500 && !until(s); guard++) {
    const action = plainAction(s);
    if (!action) throw new Error("playUntil: nobody can act");
    const r = act(s, action);
    s = r.state;
    events.push(...r.events);
  }
  if (!until(s)) throw new Error("playUntil: condition never held");
  return { state: s, events };
}

/** Brew these chips for a player in order (replacing their bag). */
export function brewChips(state: GameState, player: PlayerId, kinds: string[]): GameState {
  const bag = setBag(state, player, kinds);
  let s = bag.state;
  for (const id of bag.ids) s = draw(s, player, id).state;
  return s;
}
