/**
 * The fortune deck (RULES_SPEC §10, R-FORT, R-SETUP-1).
 *
 * Setup shuffles the 24 cards into game data `fortune`. At each round start the
 * `fortune` step reveals the next card:
 * - purple cards (P) resolve right there; choices are prompts that every
 *   player answers at the same time, and the step waits for all of them;
 * - blue cards (B), and F03, become round effects (`addRoundEffect`) that the
 *   rest of the round reads.
 */
import type {
  ChipColor,
  ChipId,
  ChipValue,
  GameApi,
  Json,
  PlayerId,
  Prompt,
  StepContext,
  StepDef,
} from "@brew/engine";
import { FORTUNES, type FortuneId } from "../data/fortunes";
import { type ChipKind, drawToLookahead, gainableKinds, nextValue, returnLookahead } from "./chips";
import { DATA, FORTUNE_EFFECTS, GAME_DATA, STEP, TOPIC } from "./ids";
import { rollBonusDie } from "./steps/evaluation";
import { ratTailsThisRound } from "./steps/rats";

export interface FortuneDeck {
  readonly deck: FortuneId[];
  readonly next: number;
}

/** R-SETUP-1: shuffle the deck (setup only). */
export function shuffleFortuneDeck(game: GameApi): void {
  const deck = game.rng.shuffle(FORTUNES.map((c) => c.id));
  game.setData(GAME_DATA.fortune, { deck, next: 0 } satisfies FortuneDeck as unknown as Json);
}

/** The card revealed this round, if any. */
export function currentFortune(game: GameApi): FortuneId | null {
  return (game.getData(GAME_DATA.fortuneCurrent) as FortuneId | null | undefined) ?? null;
}

// ── Per-card handlers ─────────────────────────────────────────────────────────

interface CardHandler {
  /** Runs when the card is revealed. */
  reveal(ctx: StepContext): void;
  /** Answers to prompts this card raised. */
  onPrompt?(ctx: StepContext, player: PlayerId, prompt: Prompt, answer: Json): void;
}

const kindJson = (k: ChipKind) => ({ color: k.color, value: k.value });

/** Ask for "any chip" among `kinds`, or give it directly when there's exactly one. */
function askForChip(
  ctx: StepContext,
  player: PlayerId,
  card: FortuneId,
  kinds: ChipKind[],
  optional = false,
): void {
  if (kinds.length === 0) return;
  if (kinds.length === 1 && !optional) {
    const [k] = kinds as [ChipKind];
    ctx.player(player).gainChip(k.color, k.value);
    return;
  }
  ctx.prompt(
    player,
    {
      kind: "chooseSupplyChip",
      filter: {
        colors: [...new Set(kinds.map((k) => k.color))],
        values: [...new Set(kinds.map((k) => k.value))],
      },
      optional,
    },
    TOPIC.fortune(card, "chip"),
    { kinds: kinds.map(kindJson) },
  );
}

/** Answer to an `askForChip` prompt: gain it if it was one of the offered kinds. */
function gainChosenChip(ctx: StepContext, player: PlayerId, prompt: Prompt, answer: Json): boolean {
  if (answer === null) return false;
  const { color, value } = answer as { color: ChipColor; value: ChipValue };
  const kinds = (prompt.data as unknown as { kinds: ChipKind[] }).kinds;
  if (!kinds.some((k) => k.color === color && k.value === value)) return false;
  return ctx.player(player).gainChip(color, value) !== null;
}

/** Ask "which option?" or apply the only one without asking. */
function choose(
  ctx: StepContext,
  player: PlayerId,
  card: FortuneId,
  options: string[],
  apply: (option: string) => void,
): void {
  if (options.length === 1) apply(options[0] as string);
  else if (options.length > 1)
    ctx.prompt(player, { kind: "chooseOne", options }, TOPIC.fortune(card, "choice"), { options });
}

const optionOf = (prompt: Prompt, answer: Json) =>
  (prompt.data as { options: string[] }).options[answer as number];

/** A purple card whose prompts are a "choice" and possibly a follow-up "chip". */
function choiceCard(
  card: FortuneId,
  optionsFor: (ctx: StepContext, player: PlayerId) => string[],
  apply: (ctx: StepContext, player: PlayerId, option: string) => void,
): CardHandler {
  return {
    reveal(ctx) {
      for (const id of ctx.turnOrder())
        choose(ctx, id, card, optionsFor(ctx, id), (o) => apply(ctx, id, o));
    },
    onPrompt(ctx, player, prompt, answer) {
      if (prompt.topic === TOPIC.fortune(card, "chip")) gainChosenChip(ctx, player, prompt, answer);
      else {
        const option = optionOf(prompt, answer);
        if (option) apply(ctx, player, option);
      }
    },
  };
}

/** Players with the lowest `value`; with `allTied` false, a tie means nobody. */
function lowest(ctx: StepContext, value: (id: PlayerId) => number, allTied = true): PlayerId[] {
  const ids = ctx.turnOrder();
  const min = Math.min(...ids.map(value));
  const low = ids.filter((id) => value(id) === min);
  return low.length > 1 && !allTied ? [] : low;
}

/** Blue cards (and F03): active for the round, implemented as effects. */
const roundEffect = (card: FortuneId): CardHandler => ({
  reveal(ctx) {
    ctx.addRoundEffect(card);
  },
});

const F01 = "F01-lucky-deal" as const;
const F05 = "F05-rats-blessing" as const;
const F07 = "F07-good-start" as const;
const F24 = "F24-fair-trade" as const;

const HANDLERS: Record<FortuneId, CardHandler> = {
  // F01: draw 4; may swap one for the next-higher value of its colour; if none
  // can be upgraded, take a green 1 (whites only with house rule fortuneUpgradeWhites, OQ-20).
  [F01]: {
    reveal(ctx) {
      for (const id of ctx.turnOrder()) {
        const p = ctx.player(id);
        const drawn = drawToLookahead(p, 4);
        const upgradable = drawn.filter((c) => {
          const chip = ctx.chip(c);
          const to = nextValue(chip);
          if (to === null) return false;
          if (chip.color === "white" && !ctx.houseRules.fortuneUpgradeWhites) return false;
          return ctx.supplyCount(chip.color, to) > 0;
        });
        if (upgradable.length === 0) {
          p.gainChip("green", 1);
          returnLookahead(p);
          continue;
        }
        ctx.prompt(
          id,
          { kind: "chooseChipFrom", chips: upgradable, optional: true },
          TOPIC.fortune(F01, "upgrade"),
        );
      }
    },
    onPrompt(ctx, player, _prompt, answer) {
      const p = ctx.player(player);
      if (typeof answer === "string") {
        const chip = ctx.chip(answer as ChipId);
        const to = nextValue(chip);
        if (to !== null) {
          p.returnChipToSupply(answer as ChipId);
          // The colour is in the bag already, so the book is in play.
          p.gainChip(chip.color, to, { ignoreAvailability: true });
        }
      }
      returnLookahead(p);
    },
  },

  // F02: droplet +2, or a purple chip (OQ-13: "lila" = purple).
  "F02-choose-carefully": choiceCard(
    "F02-choose-carefully",
    (ctx) =>
      gainableKinds(ctx, { values: [1] }).some((k) => k.color === "purple")
        ? ["droplet", "purple"]
        : ["droplet"],
    (ctx, id, option) => {
      if (option === "droplet") ctx.player(id).moveDroplet(2);
      else ctx.player(id).gainChip("purple", 1);
    },
  ),

  "F03-rat-invasion": roundEffect("F03-rat-invasion"),

  // F04: the player(s) with the fewest rubies gain one.
  "F04-charity": {
    reveal(ctx) {
      for (const id of lowest(ctx, (p) => ctx.player(p).state.rubies)) ctx.player(id).gainRubies(1);
    },
  },

  // F05: any value-4 chip, or 1 VP per rat tail received this round.
  [F05]: choiceCard(
    F05,
    (ctx) => (gainableKinds(ctx, { values: [4] }).length > 0 ? ["chip", "vp"] : ["vp"]),
    (ctx, id, option) => {
      if (option === "vp") ctx.player(id).gainVP(ratTailsThisRound(ctx, id));
      else askForChip(ctx, id, F05, gainableKinds(ctx, { values: [4] }));
    },
  ),

  // F06: a black chip, or any value-2 chip, or 3 rubies.
  "F06-hard-choice": choiceCard(
    "F06-hard-choice",
    (ctx) => [
      ...(gainableKinds(ctx, { values: [1] }).some((k) => k.color === "black") ? ["black"] : []),
      ...(gainableKinds(ctx, { values: [2] }).length > 0 ? ["chip"] : []),
      "rubies",
    ],
    (ctx, id, option) => {
      if (option === "black") ctx.player(id).gainChip("black", 1);
      else if (option === "rubies") ctx.player(id).gainRubies(3);
      else askForChip(ctx, id, "F06-hard-choice", gainableKinds(ctx, { values: [2] }));
    },
  ),

  // F07: use the rat stone as normal, or give up 1–3 rat tails for as many rubies.
  [F07]: {
    reveal(ctx) {
      for (const id of ctx.turnOrder()) {
        const max = Math.min(3, ratTailsThisRound(ctx, id));
        if (max > 0)
          ctx.prompt(id, { kind: "chooseNumber", min: 0, max }, TOPIC.fortune(F07, "forgo"));
      }
    },
    onPrompt(ctx, player, _prompt, answer) {
      const n = answer as number;
      if (n <= 0) return;
      ctx.player(player).gainRubies(n);
      ctx.player(player).setData(DATA.ratTailsForgone, n);
    },
  },

  "F08-second-chance": roundEffect("F08-second-chance"),

  // F09: everyone draws 5; the lowest total gets a blue 2, everyone else a ruby.
  "F09-least-gets-most": {
    reveal(ctx) {
      const totals: Record<PlayerId, number> = {};
      for (const id of ctx.turnOrder()) {
        const p = ctx.player(id);
        totals[id] = drawToLookahead(p, 5).reduce((n, c) => n + ctx.chip(c).value, 0);
        ctx.emit({ type: "custom", name: "fortuneDrawTotal", player: id, data: totals[id] });
        returnLookahead(p);
      }
      const low = lowest(ctx, (id) => totals[id] ?? 0);
      for (const id of ctx.turnOrder()) {
        if (low.includes(id)) ctx.player(id).gainChip("blue", 2);
        else ctx.player(id).gainRubies(1);
      }
    },
  },

  // F10: everyone's droplet moves 1.
  "F10-pot-fills": {
    reveal(ctx) {
      for (const id of ctx.turnOrder()) ctx.player(id).moveDroplet(1);
    },
  },

  "F11-snap-back": roundEffect("F11-snap-back"),
  "F12-pumpkin-party": roundEffect("F12-pumpkin-party"),
  "F13-life-of-luxury": roundEffect("F13-life-of-luxury"),
  "F14-perfect-balance": roundEffect("F14-perfect-balance"),
  "F15-double-luck": roundEffect("F15-double-luck"),
  "F16-magic-potion": roundEffect("F16-magic-potion"),

  // F17: everyone rolls the bonus die once.
  "F17-roll-the-die": {
    reveal(ctx) {
      for (const id of ctx.turnOrder()) rollBonusDie(ctx, id);
    },
  },

  // F18: 4 VP, or remove a white 1 from your bag.
  "F18-in-good-time": choiceCard(
    "F18-in-good-time",
    (ctx, id) => (whiteOneInBag(ctx, id) ? ["vp", "removeWhite"] : ["vp"]),
    (ctx, id, option) => {
      const white = whiteOneInBag(ctx, id);
      if (option === "removeWhite" && white) ctx.player(id).returnChipToSupply(white);
      else ctx.player(id).gainVP(4);
    },
  ),

  "F19-glitter": roundEffect("F19-glitter"),
  "F20-lucky-streak": roundEffect("F20-lucky-streak"),

  // F21: the fewest VP gains a green 1 (OQ-15: ties per house rule fortuneTiesAllGain).
  "F21-beginners-bonus": {
    reveal(ctx) {
      const low = lowest(
        ctx,
        (id) => ctx.player(id).state.score,
        ctx.houseRules.fortuneTiesAllGain,
      );
      for (const id of low) ctx.player(id).gainChip("green", 1);
    },
  },

  "F22-extra-ingredient": roundEffect("F22-extra-ingredient"),
  "F23-explosion-gift": roundEffect("F23-explosion-gift"),

  // F24: may pay 1 ruby for any value-1 chip except purple and black.
  [F24]: {
    reveal(ctx) {
      const kinds = gainableKinds(ctx, { values: [1], excludeColors: ["purple", "black"] });
      for (const id of ctx.turnOrder()) {
        if (ctx.player(id).state.rubies >= 1) askForChip(ctx, id, F24, kinds, true);
      }
    },
    onPrompt(ctx, player, prompt, answer) {
      if (answer === null) return;
      const p = ctx.player(player);
      if (p.state.rubies < 1) return;
      if (gainChosenChip(ctx, player, prompt, answer)) p.spendRubies(1);
    },
  },
};

function whiteOneInBag(ctx: StepContext, player: PlayerId): ChipId | undefined {
  return ctx.player(player).state.bag.find((c) => {
    const chip = ctx.chip(c);
    return chip.color === "white" && chip.value === 1;
  });
}

/** Reveal `card` now: resolve a purple card, or turn a blue card on for the round. */
export function revealFortune(ctx: StepContext, card: FortuneId): void {
  ctx.setData(GAME_DATA.fortuneCurrent, card);
  ctx.emit({ type: "custom", name: "fortuneRevealed", data: card });
  HANDLERS[card].reveal(ctx);
}

/**
 * The round-start fortune step. `pick` chooses the card: by default the next
 * card of the shuffled deck (tests can pick a card instead, or none).
 */
export function fortuneStepWith(pick: (ctx: StepContext) => FortuneId | null): StepDef {
  return {
    ...STEP.fortune,
    kind: "auto",
    enter(ctx) {
      ctx.setData(GAME_DATA.fortuneCurrent, null);
      const card = pick(ctx);
      if (card) revealFortune(ctx, card);
    },
    onPrompt(ctx, player, prompt, answer) {
      const card = currentFortune(ctx);
      if (card) HANDLERS[card].onPrompt?.(ctx, player, prompt, answer);
    },
  };
}

/** Next card from the shuffled deck (the deck has 24 cards; a game has 9 rounds). */
export function drawFromDeck(ctx: StepContext): FortuneId | null {
  const d = ctx.getData(GAME_DATA.fortune) as FortuneDeck | undefined;
  if (!d || d.next >= d.deck.length) return null;
  ctx.setData(GAME_DATA.fortune, { deck: d.deck, next: d.next + 1 } as unknown as Json);
  return d.deck[d.next] ?? null;
}

export const fortuneStep = fortuneStepWith(drawFromDeck);

/** Every card has a handler (checked by tests). */
export const FORTUNE_HANDLER_IDS = Object.keys(HANDLERS) as FortuneId[];

/** Round effects (blue cards and F03) keyed by card, for docs and tests. */
export const ROUND_EFFECT_CARDS: readonly string[] = Object.values(FORTUNE_EFFECTS);
