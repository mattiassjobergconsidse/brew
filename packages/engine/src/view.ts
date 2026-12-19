/**
 * Redacted views (PLAN.md §5.1.8). Views are built from a whitelist: a field
 * appears only if it is listed here, so new secret state never leaks by default.
 *
 * Hidden from everyone: RNG state, bag draw order, pack game data (fortune deck),
 * step-internal data, lockstep commits (only *who* committed is shown).
 * Hidden from others: a player's prompts, look-ahead chips and bag contents.
 */
import { explosionThreshold } from "./brewMath";
import type { ChipColor, ChipValue } from "./domain";
import type { HouseRules } from "./houseRules";
import type { ContentRegistry } from "./registry";
import type { BoardSide, GameEvent, GameOptions, GameState, Json, PlayerId, Prompt } from "./types";

export interface ChipView {
  readonly id: string;
  readonly color: ChipColor;
  readonly value: ChipValue;
}

export interface PublicPlayerView {
  readonly id: PlayerId;
  readonly name: string;
  readonly color: string;
  readonly score: number;
  readonly rubies: number;
  readonly droplet: number;
  readonly tube: number;
  readonly flaskFull: boolean;
  readonly cauldron: readonly (ChipView & { readonly index: number })[];
  readonly setAside: readonly ChipView[];
  readonly bagSize: number;
  readonly lookaheadCount: number;
  readonly ratStone: number | null;
  readonly exploded: boolean;
  readonly stopped: boolean;
  readonly whiteTotal: number;
  /** The explosion threshold in effect for this player (Phase 10: the white gauge). */
  readonly threshold: number;
  readonly hasOpenPrompt: boolean;
}

export interface PrivatePlayerView {
  readonly prompts: readonly Prompt[];
  readonly lookahead: readonly ChipView[];
  /** Bag contents as counts per kind ("white-1": 3), or null when hidden (house rule `showBagContents`). */
  readonly bag: Readonly<Record<string, number>> | null;
}

export interface StepView {
  readonly id: string;
  readonly kind: string;
  readonly involved: readonly PlayerId[];
  readonly done: readonly PlayerId[];
  /** Sequential steps: whose turn it is. */
  readonly turn: PlayerId | null;
  /** Lockstep steps: who has committed this tick (not what). */
  readonly committed: readonly PlayerId[];
  readonly tick: number;
  /** Public data the step chooses to show. */
  readonly data: Json;
}

export interface PlayerView {
  readonly viewer: PlayerId | "spectator";
  readonly status: GameState["status"];
  readonly round: number;
  readonly rounds: number;
  readonly step: StepView | null;
  readonly seatOrder: readonly PlayerId[];
  readonly startPlayer: PlayerId;
  readonly houseRules: HouseRules;
  readonly boardSide: BoardSide;
  readonly books: GameOptions["books"];
  readonly activeEffects: readonly string[];
  readonly roundEffects: readonly string[];
  readonly supply: Readonly<Record<string, number>>;
  readonly players: readonly PublicPlayerView[];
  /** The viewer's own private data; null for spectators. */
  readonly you: PrivatePlayerView | null;
  /** Public data from each pack's `view` hook, by pack ID (e.g. the fortune card on the table). */
  readonly packs: Readonly<Record<string, Json>>;
}

export function viewFor(
  state: GameState,
  viewer: PlayerId | "spectator",
  registry: ContentRegistry,
): PlayerView {
  const chip = (id: string): ChipView => {
    const c = state.chips[id];
    if (!c) throw new Error(`unknown chip ${id}`);
    return { id, color: c.color, value: c.value };
  };

  const players = state.seatOrder.map((id): PublicPlayerView => {
    const p = state.players[id];
    if (!p) throw new Error(`unknown player ${id}`);
    const cauldron = p.cauldron.map((pc) => ({ ...chip(pc.chip), index: pc.index }));
    return {
      id: p.id,
      name: p.name,
      color: p.color,
      score: p.score,
      rubies: p.rubies,
      droplet: p.droplet,
      tube: p.tube,
      flaskFull: p.flaskFull,
      cauldron,
      setAside: p.setAside.map(chip),
      bagSize: p.bag.length,
      lookaheadCount: p.lookahead.length,
      ratStone: p.ratStone,
      exploded: p.exploded,
      stopped: p.stopped,
      whiteTotal: cauldron.reduce((n, c) => (c.color === "white" ? n + c.value : n), 0),
      threshold: explosionThreshold(state, id),
      hasOpenPrompt: p.prompts.length > 0,
    };
  });

  let you: PrivatePlayerView | null = null;
  const me = viewer === "spectator" ? undefined : state.players[viewer];
  if (me) {
    let bag: Record<string, number> | null = null;
    if (state.options.houseRules.showBagContents) {
      bag = {};
      for (const id of me.bag) {
        const c = chip(id);
        const key = `${c.color}-${c.value}`;
        bag[key] = (bag[key] ?? 0) + 1;
      }
    }
    you = { prompts: me.prompts, lookahead: me.lookahead.map(chip), bag };
  }

  const s = state.step;
  const def = s ? registry.pipeline.find((d) => d.id === s.id) : undefined;
  const step: StepView | null = s
    ? {
        id: s.id,
        kind: def?.kind ?? "unknown",
        involved: s.involved,
        done: s.involved.filter((p) => s.players[p]?.done),
        turn: def?.kind === "sequential" ? (s.involved[s.turn] ?? null) : null,
        committed: s.involved.filter(
          (p) => s.players[p]?.commit !== null && s.players[p]?.commit !== undefined,
        ),
        tick: s.tick,
        data: def?.view ? def.view(state, viewer) : null,
      }
    : null;

  return {
    viewer,
    status: state.status,
    round: state.round,
    rounds: state.rounds,
    step,
    seatOrder: state.seatOrder,
    startPlayer: state.startPlayer,
    houseRules: state.options.houseRules,
    boardSide: state.options.boardSide,
    books: state.options.books,
    activeEffects: state.activeEffects,
    roundEffects: state.roundEffects,
    supply: state.supply,
    players,
    you,
    packs: Object.fromEntries(
      Object.entries(registry.views).map(([pack, view]) => [pack, view(state, viewer)]),
    ),
  };
}

/**
 * Events as `viewer` may see them (PLAN.md §6.3: views and events are sent per
 * player). Other players' draws stay hidden unless the chip was placed in the
 * same batch (a placed chip is public anyway): look-ahead draws (blue set 1,
 * F01, F09, F22) must not reveal what someone else saw.
 */
export function eventsFor(
  events: readonly GameEvent[],
  viewer: PlayerId | "spectator",
): GameEvent[] {
  const placed = new Set<string>();
  for (const e of events) if (e.type === "chipPlaced") placed.add(e.chip);
  return events.filter((e) => e.type !== "chipDrawn" || e.player === viewer || placed.has(e.chip));
}
