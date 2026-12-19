/**
 * Pure helpers for the game screen (Phase 10): what the player may do now,
 * which chips just landed, who is still brewing. Everything is derived from
 * the client snapshot (view + legal actions + events), never guessed: the
 * host's engine stays the only judge of what is legal.
 */
import { ACTION, STEP } from "@brew/content";
import type {
  ActionDescriptor,
  ChipColor,
  ChipFilter,
  ChipValue,
  ChipView,
  GameEvent,
  PlayerId,
  PlayerView,
  Prompt,
  PublicPlayerView,
} from "@brew/engine";

/** Which screen the current step needs. */
export type StepMode =
  | "free" // brewing, everyone at their own pace
  | "lockstep" // "stir the pot": commit draw or stop each tick
  | "redDecisions" // place / keep / return set-aside chips
  | "extraIngredient" // F22: draw up to 5, maybe place one
  | "other" // a later step (evaluation, shop …): generic panel until Phase 11
  | "none"; // between steps, or the game is over

export function stepMode(view: PlayerView | null): StepMode {
  const id = view?.step?.id;
  if (!id || view.status !== "playing") return "none";
  if (id === STEP.brew.id) return "free";
  if (id === STEP.brewLockstep.id) return "lockstep";
  if (id === STEP.redDecisions.id) return "redDecisions";
  if (id === STEP.extraIngredient.id || id === STEP.extraIngredientEarly.id)
    return "extraIngredient";
  return "other";
}

export type Commit = "draw" | "stop";

export interface BrewControls {
  readonly draw: boolean;
  readonly stop: boolean;
  /** R-BREW-5: put the white just drawn back (the flask empties). */
  readonly flask: boolean;
  /** F11: put the first white back (once). */
  readonly snapBack: boolean;
  /** Set-aside chips that may go back to the bag now. */
  readonly returnable: readonly string[];
  /** Lockstep: the commits allowed this tick (empty if not asked). */
  readonly commit: readonly Commit[];
}

const stepAction = (actions: readonly ActionDescriptor[], name: string) =>
  actions.find((a) => a.type === "step" && a.name === name) as
    | Extract<ActionDescriptor, { type: "step" }>
    | undefined;

export function brewControls(actions: readonly ActionDescriptor[]): BrewControls {
  const commit = actions.find((a) => a.type === "commit");
  const ret = stepAction(actions, ACTION.returnSetAside);
  return {
    draw: !!stepAction(actions, ACTION.draw),
    stop: !!stepAction(actions, ACTION.stop),
    flask: !!stepAction(actions, ACTION.useFlask),
    snapBack: !!stepAction(actions, ACTION.snapBack),
    returnable: (ret?.payloads ?? []).filter((p): p is string => typeof p === "string"),
    commit: (commit?.type === "commit" ? commit.payloads : []).filter(
      (p): p is Commit => p === "draw" || p === "stop",
    ),
  };
}

/** The prompt the player can answer now (only the oldest open one is answerable). */
export function openPrompt(actions: readonly ActionDescriptor[]): Prompt | null {
  const a = actions.find((x) => x.type === "answerPrompt");
  return a?.type === "answerPrompt" ? a.prompt : null;
}

/** Step actions other than the ones the brewing controls and prompts cover. */
export function otherActions(
  actions: readonly ActionDescriptor[],
): Extract<ActionDescriptor, { type: "step" }>[] {
  return actions.filter((a): a is Extract<ActionDescriptor, { type: "step" }> => a.type === "step");
}

/** Every chip this viewer can identify by ID: cauldrons, set-aside, own look-ahead, and drawn events. */
export function chipLookup(
  view: PlayerView,
  events: readonly GameEvent[] = [],
): ReadonlyMap<string, ChipView> {
  const map = new Map<string, ChipView>();
  for (const p of view.players) {
    for (const c of p.cauldron) map.set(c.id, { id: c.id, color: c.color, value: c.value });
    for (const c of p.setAside) map.set(c.id, c);
  }
  for (const c of view.you?.lookahead ?? []) map.set(c.id, c);
  for (const e of events)
    if ((e.type === "chipDrawn" || e.type === "chipGained") && !map.has(e.chip))
      map.set(e.chip, { id: e.chip, color: e.color, value: e.value });
  return map;
}

/** Cauldron indexes where `player`'s chips landed in this update (for the arrival animation). */
export function freshPlacements(events: readonly GameEvent[], player: PlayerId): number[] {
  const out: number[] = [];
  for (const e of events) {
    if (e.type === "chipPlaced" && e.player === player) out.push(e.index);
    if (e.type === "chipMoved" && e.player === player) out.push(e.to);
  }
  return out;
}

/** Did `player`'s pot explode in this update? */
export function explodedNow(events: readonly GameEvent[], player: PlayerId): boolean {
  return events.some((e) => e.type === "potExploded" && e.player === player);
}

/** Players in the current step who haven't finished it yet, in seat order. */
export function stillActive(view: PlayerView): PublicPlayerView[] {
  const step = view.step;
  if (!step) return [];
  return view.players.filter((p) => step.involved.includes(p.id) && !step.done.includes(p.id));
}

/** A player's brewing state for badges and labels. */
export type BrewState = "brewing" | "stopped" | "exploded" | "committed" | "idle";

export function brewState(view: PlayerView, player: PublicPlayerView): BrewState {
  if (player.exploded) return "exploded";
  const step = view.step;
  const mode = stepMode(view);
  if (mode !== "free" && mode !== "lockstep") return player.stopped ? "stopped" : "idle";
  if (player.stopped || step?.done.includes(player.id)) return "stopped";
  if (mode === "lockstep" && step?.committed.includes(player.id)) return "committed";
  return "brewing";
}

const matches = (filter: ChipFilter, color: ChipColor, value: ChipValue) =>
  (!filter.colors || filter.colors.includes(color)) &&
  (!filter.values || filter.values.includes(value));

export interface SupplyChoice {
  readonly color: ChipColor;
  readonly value: ChipValue;
  readonly count: number;
}

const COLOR_ORDER: readonly ChipColor[] = [
  "white",
  "orange",
  "green",
  "blue",
  "red",
  "yellow",
  "purple",
  "black",
];

/** Chip kinds from a "color-value" count record, matching `filter`, in stock, sorted. */
export function kindsIn(
  counts: Readonly<Record<string, number>>,
  filter: ChipFilter = {},
): SupplyChoice[] {
  const out: SupplyChoice[] = [];
  for (const [key, count] of Object.entries(counts)) {
    const [color, v] = key.split("-") as [ChipColor, string];
    const value = Number(v) as ChipValue;
    if (count > 0 && matches(filter, color, value)) out.push({ color, value, count });
  }
  return out.sort(
    (a, b) => COLOR_ORDER.indexOf(a.color) - COLOR_ORDER.indexOf(b.color) || a.value - b.value,
  );
}

/** Supply chip kinds matching a prompt's filter that are still in stock. */
export function supplyChoices(view: PlayerView, filter: ChipFilter): SupplyChoice[] {
  return kindsIn(view.supply, filter);
}

/** The viewer's own cauldron chips matching a prompt's filter. */
export function cauldronChoices(
  view: PlayerView,
  filter: ChipFilter,
): (ChipView & { index: number })[] {
  const me = view.players.find((p) => p.id === view.viewer);
  return (me?.cauldron ?? []).filter((c) => matches(filter, c.color, c.value));
}

/** A fortune-card prompt topic "F05-…/choice" split into card and question. */
export function fortuneTopic(topic: string): { card: string; question: string } | null {
  const m = /^(F\d\d-[a-z-]+)\/([a-zA-Z]+)$/.exec(topic);
  return m ? { card: m[1] as string, question: m[2] as string } : null;
}

/** Everyone but the viewer, in seat order starting after the viewer. */
export function opponentsOf(view: PlayerView): PublicPlayerView[] {
  const order = view.seatOrder;
  const me = order.indexOf(view.viewer as PlayerId);
  const rotated = me < 0 ? order : [...order.slice(me + 1), ...order.slice(0, me)];
  return rotated.flatMap((id) => view.players.filter((p) => p.id === id));
}
