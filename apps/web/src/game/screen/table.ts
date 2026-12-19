/**
 * The base pack's public table data (scoring positions, prices, rat tails,
 * result) and a per-round log of the events this device has seen, for the
 * evaluation narration (Phase 11).
 */
import { BASE_PACK_ID, type BaseTableView, type BookId, STEP } from "@brew/content";
import type { ChipColor, GameEvent, PlayerId, PlayerView } from "@brew/engine";

export function tableOf(view: PlayerView): BaseTableView | null {
  return (view.packs[BASE_PACK_ID] as unknown as BaseTableView | undefined) ?? null;
}

/** The bubble index that scores for `player` (for the cauldron's glow), "ladle", or null. */
export function scoringOf(table: BaseTableView | null, player: PlayerId): number | "ladle" | null {
  const s = table?.scoring?.[player];
  if (!s) return null;
  return s.space.kind === "ladle" ? "ladle" : s.space.index;
}

/** The recipe book in play for a colour. */
export function bookIdFor(view: PlayerView, color: ChipColor): BookId | null {
  if (color === "white") return null;
  if (color === "orange") return "orange";
  if (color === "black") return view.seatOrder.length <= 2 ? "black-2p" : "black-34p";
  const set = (view.books as Partial<Record<string, number>>)[color];
  return set ? (`${color}-${set}` as BookId) : null;
}

/** One logged event and the step it happened in. */
export interface LogEntry {
  readonly step: string;
  readonly event: GameEvent;
  /** The snapshot version that brought it (to animate only the newest lines). */
  readonly version: number;
}

export interface RoundLog {
  readonly round: number;
  /** The step the next event belongs to (from `stepStarted` events). */
  readonly step: string;
  readonly entries: readonly LogEntry[];
}

export const EMPTY_LOG: RoundLog = { round: 0, step: "", entries: [] };

/**
 * Add one update's events to the log. A new round (or `gameStarted`) starts a
 * fresh log; `stepStarted` events move the current step on.
 */
export function appendLog(
  log: RoundLog,
  events: readonly GameEvent[],
  version: number,
  fallbackStep: string,
  round: number,
): RoundLog {
  let current = log.round === round ? log : { round, step: fallbackStep, entries: [] };
  const entries = [...current.entries];
  let step = current.step || fallbackStep;
  for (const e of events) {
    if (e.type === "roundStarted" || e.type === "gameStarted") {
      current = { round, step: "", entries: [] };
      entries.length = 0;
    }
    if (e.type === "stepStarted") step = e.step;
    entries.push({ step, event: e, version });
  }
  return { round, step, entries };
}

/** Evaluation sections A–F (RULES_SPEC R-EVAL), plus the game end. */
export const EVAL_SECTIONS = [
  { key: "A", steps: [STEP.bonusDie.id] },
  { key: "B", steps: [STEP.chipEffects.id] },
  { key: "C", steps: [STEP.rubyBubble.id] },
  { key: "DE", steps: [STEP.scoreAndShop.id] },
  { key: "F", steps: [STEP.spendRubies.id] },
  { key: "END", steps: [STEP.gameEnd.id] },
] as const;

export type SectionKey = (typeof EVAL_SECTIONS)[number]["key"];

/** Event kinds worth a line in the evaluation story. */
export function isStoryEvent(e: GameEvent): boolean {
  switch (e.type) {
    case "vpGained":
    case "rubiesChanged":
    case "chipGained":
    case "dropletMoved":
    case "tubeAdvanced":
    case "chipReturnedToSupply":
      return true;
    case "flaskChanged":
      return e.full;
    case "custom":
      return e.name === "bonusDieRolled";
    default:
      return false;
  }
}

/** The story lines of each evaluation section this round, in order. */
export function evaluationStory(log: RoundLog): Record<SectionKey, LogEntry[]> {
  const out = { A: [], B: [], C: [], DE: [], F: [], END: [] } as Record<SectionKey, LogEntry[]>;
  for (const entry of log.entries) {
    const section = EVAL_SECTIONS.find((s) => (s.steps as readonly string[]).includes(entry.step));
    if (section && isStoryEvent(entry.event)) out[section.key].push(entry);
  }
  return out;
}

/** Is the game in evaluation (from the start of evaluation to the round's end)? */
export function inEvaluation(view: PlayerView): boolean {
  const id = view.step?.id ?? "";
  return (
    view.status === "finished" ||
    [
      STEP.evalStart.id,
      STEP.bonusDie.id,
      STEP.chipEffects.id,
      STEP.rubyBubble.id,
      STEP.scoreAndShop.id,
      STEP.spendRubies.id,
    ].includes(id as never)
  );
}
