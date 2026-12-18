/**
 * The PLAN.md §5.5 invariants, checked after every action of a simulated game.
 * Returns human-readable violations instead of throwing, so a simulation can
 * report them all with the game's seed for reproduction.
 *
 * | §5.5 invariant | check here |
 * |---|---|
 * | chip count per player changes only via buy, give or loss | `chipCountDelta` |
 * | white total > threshold ⇔ exploded; no draws after exploding or stopping | `brewing` |
 * | RNG only through ctx.rng | static (scripts/check-engine-purity.mjs) and `replay` |
 * | every state is JSON round-trip equal | `jsonProblem` |
 * | chip conservation | `chipCensus` + `chipLocationsConsistent` |
 * | scoring bubble = last chip index + 1, capped at the ladle | `scoring` |
 * | replay equals the live state | at game end, in the simulation |
 * | no step completes with an open prompt | `promptOwners` |
 * | scores never decrease | `scores` |
 */
import { DATA, FORTUNE_EFFECTS, type ScoringData } from "@brew/content";
import {
  type ContentRegistry,
  chipCensus,
  chipLocationsConsistent,
  explosionThreshold,
  type GameEvent,
  type GameState,
  type PlayerState,
  whiteTotal,
} from "@brew/engine";

const BREW_STEPS = new Set(["brew", "brewLockstep"]);
/** Steps during which the fixed scoring position must match the pot. */
const EVAL_STEPS = new Set(["bonusDie", "rubyBubble", "scoreAndShop", "spendRubies"]);

/** Path to the first value that doesn't survive a JSON round trip, or null. */
export function jsonProblem(value: unknown, path = "state"): string | null {
  if (value === null || typeof value === "string" || typeof value === "boolean") return null;
  if (typeof value === "number")
    return Number.isFinite(value) && !Object.is(value, -0) ? null : path;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const p = jsonProblem(value[i], `${path}[${i}]`);
      if (p) return p;
    }
    return null;
  }
  if (typeof value !== "object") return path;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return path;
  for (const [k, v] of Object.entries(value)) {
    const p = jsonProblem(v, `${path}.${k}`);
    if (p) return p;
  }
  return null;
}

function chipCount(p: PlayerState): number {
  return p.bag.length + p.cauldron.length + p.setAside.length + p.lookahead.length;
}

function sameCounts(a: Record<string, number>, b: Readonly<Record<string, number>>): string | null {
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if ((a[key] ?? 0) !== (b[key] ?? 0)) return `${key}: ${a[key] ?? 0} ≠ ${b[key] ?? 0}`;
  }
  return null;
}

function chipsOf(events: readonly GameEvent[], player: string, type: GameEvent["type"]): number {
  return events.filter((e) => e.type === type && "player" in e && e.player === player).length;
}

/** Check one transition `before` → `after` caused by an action that emitted `events`. */
export function checkTransition(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  registry: ContentRegistry,
): string[] {
  const out: string[] = [];
  const json = jsonProblem(after);
  if (json) out.push(`JSON round trip: ${json} is not plain JSON`);

  const census = sameCounts(chipCensus(after), after.initialSupply);
  if (census) out.push(`chip conservation: ${census}`);
  if (!chipLocationsConsistent(after)) out.push("chip locations: a chip is in two places or none");

  if (after.round < before.round) out.push("round went backwards");
  if (after.status === "finished" && after.round !== after.rounds)
    out.push(`finished in round ${after.round} of ${after.rounds}`);

  const brewing = BREW_STEPS.has(after.step?.id ?? "");
  const brewedBefore = BREW_STEPS.has(before.step?.id ?? "");
  const secondChance = after.roundEffects.includes(FORTUNE_EFFECTS.secondChance);

  for (const id of after.seatOrder) {
    const a = after.players[id] as PlayerState;
    const b = before.players[id] as PlayerState;

    // Chip count per player: only gains and returns to the supply change it.
    const delta = chipCount(a) - chipCount(b);
    const expected =
      chipsOf(events, id, "chipGained") - chipsOf(events, id, "chipReturnedToSupply");
    if (delta !== expected)
      out.push(`${id}: chip count changed by ${delta}, events say ${expected}`);

    if (a.score < b.score) out.push(`${id}: score went down from ${b.score} to ${a.score}`);
    if (a.rubies < 0) out.push(`${id}: negative rubies`);
    if (a.droplet < 0 || a.droplet > registry.board.trackLastIndex)
      out.push(`${id}: droplet off the track (${a.droplet})`);
    if (a.tube < 0 || a.tube >= Math.max(1, registry.board.tubes?.length ?? 1))
      out.push(`${id}: tube droplet off the tubes (${a.tube})`);
    if (a.lookahead.length > 0 && a.prompts.length === 0)
      out.push(`${id}: look-ahead chips with no prompt to resolve them`);
    for (const c of a.cauldron) {
      if (c.index < 0 || c.index > registry.board.trackLastIndex)
        out.push(`${id}: chip ${c.chip} off the track at ${c.index}`);
    }

    // R-BREW-4 while brewing: exploded ⇔ whites above the threshold.
    if (brewing && a.cauldron.length > 0) {
      const total = whiteTotal(after, id);
      const limit = explosionThreshold(after, id);
      if (a.exploded && total <= limit)
        out.push(`${id}: exploded with whites ${total} ≤ threshold ${limit}`);
      // F08 lets a player decide to continue over the limit (OQ-30): the next chip explodes.
      if (!a.exploded && total > limit && !secondChance)
        out.push(`${id}: whites ${total} > threshold ${limit} but not exploded`);
    }
    // No draws after exploding or stopping.
    if (brewedBefore && (b.exploded || b.stopped)) {
      const drew = events.some(
        (e) => (e.type === "chipDrawn" || e.type === "chipPlaced") && e.player === id,
      );
      if (drew) out.push(`${id}: drew after ${b.exploded ? "exploding" : "stopping"}`);
    }

    // R-EVAL-0: the fixed scoring position is the last chip (or the start for an empty pot).
    // The fixed scoring position is the last chip (or the start for an empty pot). Books can
    // change the pot afterwards: green set 3 moves the last chip forward (with house rule
    // green3MovesScoringSpace off the position stays, OQ-11), purple sets 2 and 4 take chips
    // out. So: never a chip beyond the position, and an exact match when no such book is used.
    const scoring = a.data[DATA.scoring] as ScoringData | undefined;
    if (EVAL_STEPS.has(after.step?.id ?? "") && scoring) {
      const { books, houseRules } = after.options;
      const green3Stays = books.green === 3 && !houseRules.green3MovesScoringSpace;
      const furthest = Math.max(scoring.start, ...a.cauldron.map((c) => c.index));
      if (!green3Stays && furthest > scoring.last)
        out.push(`${id}: a chip at ${furthest} lies beyond the scoring position ${scoring.last}`);
      const potChanges = books.green === 3 || books.purple === 2 || books.purple === 4;
      const last = a.cauldron.at(-1)?.index ?? scoring.start;
      if (!potChanges && scoring.last !== last)
        out.push(`${id}: scoring position ${scoring.last} but the last chip is at ${last}`);
    }

    // Prompts owned by a step belong to the step in progress.
    for (const prompt of a.prompts) {
      if (prompt.owner.kind === "step" && prompt.owner.step !== after.step?.id)
        out.push(`${id}: open prompt of step ${prompt.owner.step} during ${after.step?.id}`);
    }
  }

  return out;
}
