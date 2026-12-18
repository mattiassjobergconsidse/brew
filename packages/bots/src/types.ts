/**
 * The bot contract. A bot sees the full engine state but must only use what
 * its own player could know: public state, its own bag contents (chips can be
 * counted), and its own prompts. It never reads the RNG state, the fortune
 * deck order or other players' prompts.
 */
import {
  type Action,
  type ActionDescriptor,
  type ContentRegistry,
  type GameState,
  type PlayerId,
  Rng,
  type RngState,
  seedRng,
} from "@brew/engine";

export interface BotInput {
  readonly state: GameState;
  readonly player: PlayerId;
  /** `legalActions(state, player, registry)`; never empty when a bot is asked. */
  readonly actions: readonly ActionDescriptor[];
  readonly registry: ContentRegistry;
}

export interface Bot {
  /** Short label for reports, e.g. "random" or "heuristic-0.25". */
  readonly name: string;
  /** Pick one of the legal actions. Returns null only if `actions` is empty. */
  decide(input: BotInput): Action | null;
}

/** A bot's own seeded random source (separate from the game's RNG). */
export function botRng(seed: string): Rng {
  const holder: { rng: RngState } = { rng: seedRng(`bot:${seed}`) };
  return new Rng(holder);
}
