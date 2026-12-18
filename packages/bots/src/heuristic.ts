/**
 * HeuristicBot: a simple, readable strategy.
 *
 * - Brewing: stop once the chance that the next draw explodes the pot is above
 *   `riskLimit` (counting the whites still in its own bag). Uses the flask and
 *   F11 on a risky white.
 * - Shop: buys the affordable purchase with the highest total in a small value
 *   table (`chipWorth`) plus the bot's own seeded taste for colours, so bots
 *   buy different things; converts coins to VP in the last round.
 * - Rubies: refills the flask first, then moves the droplet.
 * - Prompts: answers every prompt kind, with sensible picks for each topic.
 *
 * It isn't meant to play well, only plausibly, so simulations exercise the
 * rules the way people do.
 */
import { ACTION, DATA, type ScoringData, scoringSpace, TOPIC } from "@brew/content";
import {
  type Action,
  type ChipColor,
  type ChipId,
  type ChipValue,
  explosionThreshold,
  type GameState,
  type Json,
  type PlayerId,
  type Prompt,
  type Rng,
  whiteTotal,
} from "@brew/engine";
import { answer, cauldronChoices, findStep, stepAction, supplyChoices } from "./answers";
import { type Bot, type BotInput, botRng } from "./types";

export interface HeuristicOptions {
  /** Stop drawing when P(next draw explodes) is above this (0–1). */
  readonly riskLimit: number;
  /** Seed for breaking ties between equally good purchases. */
  readonly seed: string;
}

/** How much a chip kind is worth to the bot (white is a liability, not a gain). */
export function chipWorth(color: ChipColor, value: ChipValue): number {
  switch (color) {
    case "white":
      return 0;
    case "orange":
      return 2;
    case "black":
    case "purple":
      return 5;
    default:
      return 1 + 1.4 * value;
  }
}

/** Chance that drawing one chip from the bag now explodes the pot. */
export function explosionRisk(state: GameState, player: PlayerId): number {
  const p = state.players[player];
  if (!p || p.bag.length === 0) return 0;
  const room = explosionThreshold(state, player) - whiteTotal(state, player);
  const bad = p.bag.filter((id) => {
    const c = state.chips[id];
    return c?.color === "white" && c.value > room;
  }).length;
  return bad / p.bag.length;
}

const isBrewing = (state: GameState) =>
  state.step?.id === "brew" || state.step?.id === "brewLockstep";

const isFinalRound = (state: GameState) => state.round >= state.rounds;

function scoring(state: GameState, player: PlayerId): ScoringData | undefined {
  return state.players[player]?.data[DATA.scoring] as ScoringData | undefined;
}

/** The best chip to place from a drawn selection; null if only whites and skipping is allowed. */
function bestChip(state: GameState, chips: readonly ChipId[], optional: boolean): ChipId | null {
  const ranked = [...chips].sort((a, b) => {
    const ca = state.chips[a];
    const cb = state.chips[b];
    const wa = ca ? chipWorth(ca.color, ca.value) + ca.value / 10 : 0;
    const wb = cb ? chipWorth(cb.color, cb.value) + cb.value / 10 : 0;
    return wb - wa;
  });
  const best = ranked[0] ?? null;
  // A white placed while brewing is pure risk.
  if (best !== null && optional && isBrewing(state) && state.chips[best]?.color === "white")
    return null;
  return best;
}

/** Fortune-card choices, by option name. Early rounds favour growth, late rounds points. */
function fortuneOption(options: readonly string[], round: number): number {
  const late = round >= 7;
  const preference = late
    ? ["vp", "rubies", "black", "chip", "purple", "droplet", "removeWhite"]
    : ["removeWhite", "droplet", "chip", "black", "purple", "rubies", "vp"];
  for (const want of preference) {
    const i = options.indexOf(want);
    if (i >= 0) return i;
  }
  return options.length - 1;
}

function chooseOne(
  bot: HeuristicOptions,
  input: BotInput,
  prompt: Prompt & { kind: "chooseOne" },
): number {
  const { state, player } = input;
  const last = prompt.options.length - 1;
  if (prompt.topic === TOPIC.secondChanceDecide) {
    // "continue" or "restart": start over when the pot is already risky.
    return explosionRisk(state, player) > bot.riskLimit ? 1 : 0;
  }
  if (prompt.topic === "droplet/target") {
    // Test-tube side: alternate so both tracks move; the cauldron late in the game.
    const p = state.players[player];
    return !isFinalRound(state) && p !== undefined && p.tube <= p.droplet / 4 ? 1 : 0;
  }
  if (prompt.topic === TOPIC.green2Pick) {
    const colors = prompt.options as string[];
    const worth = colors.map((c) => chipWorth(c as ChipColor, 1));
    return worth.indexOf(Math.max(...worth));
  }
  if (prompt.options.every((o) => typeof o === "string"))
    return fortuneOption(prompt.options as string[], state.round);
  // Tiers and exchanges: the biggest is best.
  return last;
}

function promptAnswer(bot: HeuristicOptions, input: BotInput, prompt: Prompt): Json {
  const { state, player } = input;
  switch (prompt.kind) {
    case "chooseOne":
      return chooseOne(bot, input, prompt);
    case "chooseNumber":
      // F07: trading rat tails for rubies is only worth a little.
      if (prompt.topic.endsWith("/forgo")) return Math.min(prompt.max, Math.max(prompt.min, 1));
      // Green set 4 and anything else: as much as allowed (droplet moves are permanent).
      return isFinalRound(state) && prompt.topic === TOPIC.green4Pay ? prompt.min : prompt.max;
    case "confirm":
      return true;
    case "chooseChipFrom":
      return bestChip(state, prompt.chips, prompt.optional);
    case "chooseSupplyChip": {
      const kinds = supplyChoices(state, prompt).sort(
        (a, b) => chipWorth(b.color, b.value) - chipWorth(a.color, a.value),
      );
      const best = kinds[0];
      // Optional gains cost something (F24: a ruby); skip them in the last rounds.
      if (!best || (prompt.optional && state.round >= state.rounds - 1)) return null;
      return { color: best.color, value: best.value };
    }
    case "chooseCauldronChip": {
      const chips = cauldronChoices(state, player, prompt);
      const best = chips.sort((a, b) => {
        const ca = state.chips[a];
        const cb = state.chips[b];
        return (cb ? chipWorth(cb.color, 4) : 0) - (ca ? chipWorth(ca.color, 4) : 0);
      })[0];
      return best ?? null;
    }
  }
}

/** Each bot gets its own taste for colours (0–2 extra worth), so purchases vary between bots. */
type Taste = Readonly<Partial<Record<ChipColor, number>>>;

function purchaseWorth(payload: Json, taste: Taste): number {
  const chips = payload as { color: ChipColor; value: ChipValue }[];
  return chips.reduce((n, c) => n + chipWorth(c.color, c.value) + (taste[c.color] ?? 0), 0);
}

function brewAction(bot: HeuristicOptions, input: BotInput): Action | null {
  const { state, player, actions } = input;
  const risk = explosionRisk(state, player);
  const room = explosionThreshold(state, player) - whiteTotal(state, player);
  // F11 is free: always send the first white back. The flask only when the pot is tight.
  if (findStep(actions, ACTION.snapBack)) return stepAction(player, ACTION.snapBack);
  if (findStep(actions, ACTION.useFlask) && room <= 3) return stepAction(player, ACTION.useFlask);

  const commit = actions.find((d) => d.type === "commit");
  if (commit?.type === "commit") {
    const draw = risk <= bot.riskLimit && commit.payloads.includes(ACTION.draw);
    return { type: "commit", player, payload: draw ? ACTION.draw : ACTION.stop };
  }
  if (findStep(actions, ACTION.draw) && risk <= bot.riskLimit)
    return stepAction(player, ACTION.draw);
  if (findStep(actions, ACTION.stop)) return stepAction(player, ACTION.stop);
  return null;
}

function otherAction(input: BotInput, rng: Rng, taste: Taste): Action | null {
  const { state, player, actions } = input;
  const place = findStep(actions, ACTION.placeSetAside);
  if (place?.payloads?.[0] !== undefined)
    return stepAction(player, ACTION.placeSetAside, place.payloads[0]);
  if (findStep(actions, ACTION.keepSetAside)) return stepAction(player, ACTION.keepSetAside);

  const extra = findStep(actions, ACTION.extraDraw);
  if (extra)
    return stepAction(player, ACTION.extraDraw, Math.max(0, ...(extra.payloads as number[])));

  if (findStep(actions, ACTION.chooseVP)) {
    // An exploded pot: points late in the game or when the coins are poor.
    const last = scoring(state, player)?.last ?? 0;
    const space = scoringSpace(last);
    const vp = state.round >= 6 || space.coins < 6;
    return stepAction(player, vp ? ACTION.chooseVP : ACTION.chooseShop);
  }
  if (findStep(actions, ACTION.coinsToVP)) return stepAction(player, ACTION.coinsToVP);
  const buy = findStep(actions, ACTION.buy);
  if (buy) {
    // The most valuable purchase; ties (same worth, other colours) broken at random so
    // every colour gets bought now and then.
    const options = buy.payloads ?? [[]];
    const top = Math.max(...options.map((o) => purchaseWorth(o, taste)));
    const best = options.filter((o) => purchaseWorth(o, taste) === top);
    return stepAction(player, ACTION.buy, best[rng.int(best.length)] ?? []);
  }

  if (findStep(actions, ACTION.refillFlask)) return stepAction(player, ACTION.refillFlask);
  if (findStep(actions, ACTION.buyDroplet)) return stepAction(player, ACTION.buyDroplet);
  if (findStep(actions, ACTION.doneRubies)) return stepAction(player, ACTION.doneRubies);
  return null;
}

export function createHeuristicBot(options: Partial<HeuristicOptions> = {}): Bot {
  const bot: HeuristicOptions = { riskLimit: options.riskLimit ?? 0.25, seed: options.seed ?? "" };
  const rng = botRng(`heuristic:${bot.seed}`);
  const taste: Taste = Object.fromEntries(
    (["orange", "blue", "red", "yellow", "green", "black", "purple"] as const).map((c) => [
      c,
      rng.int(5) / 2,
    ]),
  );
  return {
    name: `heuristic-${bot.riskLimit}`,
    decide(input) {
      const { actions, player } = input;
      const head = actions[0];
      if (!head) return null;
      if (head.type === "answerPrompt")
        return answer(player, head.prompt, promptAnswer(bot, input, head.prompt));
      const chosen = brewAction(bot, input) ?? otherAction(input, rng, taste);
      if (chosen) return chosen;
      // Anything else (a step added later): the first legal option.
      const payload = head.type === "commit" ? head.payloads[0] : head.payloads?.[0];
      return head.type === "commit"
        ? { type: "commit", player, payload: payload ?? null }
        : stepAction(player, head.name, payload);
    },
  };
}
