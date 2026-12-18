/**
 * Evaluation (RULES_SPEC §7, R-EVAL), steps A–F, plus the lamp at round start
 * and the game end.
 *
 * | order | step         | kind         | rule |
 * |-------|--------------|--------------|------|
 * | 10    | lamp         | auto         | R-ROUND-LAMP |
 * | 48    | evalStart    | auto         | R-EVAL-0: fix each scoring position |
 * | 50    | bonusDie     | auto         | R-EVAL-A |
 * | 60    | chipEffects  | sequential   | R-EVAL-B (black, green, purple) |
 * | 70    | rubyBubble   | auto         | R-EVAL-C (+ F19, F20) |
 * | 80    | scoreAndShop | sequential   | R-EVAL-D, R-EVAL-E, R-EVAL-DE, R-EVAL-ROUND9 |
 * | 90    | spendRubies  | simultaneous | R-EVAL-F (not in the last round) |
 * | 950   | gameEnd      | auto         | R-END |
 */
import {
  type ActionDescriptor,
  CHIP_COLORS,
  type ChipColor,
  type ChipValue,
  type GameApi,
  type Json,
  type PlayerId,
  RuleViolation,
  type StepContext,
  type StepDef,
} from "@brew/engine";
import { BONUS_DIE_FACES } from "../../data/bonusDie";
import { blackBookFor, bookById, type RecipeBook, setBook } from "../../data/books";
import { LAMPS } from "../../data/lamps";
import { scoringSpace } from "../../data/track";
import { ACTION, FORTUNE_EFFECTS, GAME_DATA, HOOK, STEP } from "../ids";
import { blue2Data, scoringData, setScoringData } from "../playerData";

const isFinalRound = (ctx: StepContext) => ctx.round >= ctx.state.rounds;
const hasRoundEffect = (ctx: StepContext, id: string) => ctx.state.roundEffects.includes(id);

/** The scoring space of a player's pot this round. */
export function scoringSpaceOf(ctx: GameApi, player: PlayerId) {
  return scoringSpace(scoringData(ctx.player(player)).last);
}

// ── Lamp (R-ROUND-LAMP) ───────────────────────────────────────────────────────

export const lampStep: StepDef = {
  ...STEP.lamp,
  kind: "auto",
  enter(ctx) {
    const effects = LAMPS[ctx.round as keyof typeof LAMPS] ?? [];
    for (const effect of effects) {
      if (effect.kind === "everyoneGainsChip") {
        for (const id of ctx.turnOrder())
          ctx.player(id).gainChip(effect.color, effect.value, { ignoreAvailability: true });
      }
      ctx.emit({ type: "custom", name: "lamp", data: effect as unknown as Json });
    }
  },
};

// ── Evaluation start (R-EVAL-0) ───────────────────────────────────────────────

export const evalStartStep: StepDef = {
  ...STEP.evalStart,
  kind: "auto",
  enter(ctx) {
    for (const id of ctx.turnOrder()) {
      const p = ctx.player(id);
      const start = p.state.ratStone ?? p.state.droplet;
      // OQ-26: an empty pot scores from the bubble after its start position.
      const last = p.state.cauldron.at(-1)?.index ?? start;
      const mustChoose = p.state.exploded && !blue2Data(p).protected;
      setScoringData(p, { last, start, mustChoose });
    }
  },
};

// ── A: bonus die (R-EVAL-A) ───────────────────────────────────────────────────

/** Who rolls the bonus die: the furthest unexploded pot(s), plus every unexploded ladle. */
export function bonusDieRollers(ctx: GameApi): PlayerId[] {
  const candidates = ctx.turnOrder().filter((id) => !ctx.player(id).state.exploded);
  if (candidates.length === 0) return [];
  const last = (id: PlayerId) => scoringData(ctx.player(id)).last;
  const furthest = Math.max(...candidates.map(last));
  let rollers = candidates.filter((id) => last(id) === furthest);
  if (rollers.length > 1 && ctx.houseRules.bonusDieTieBreak === "closestStartRolls") {
    const start = (id: PlayerId) => scoringData(ctx.player(id)).start;
    const closest = Math.min(...rollers.map(start));
    rollers = rollers.filter((id) => start(id) === closest);
  }
  const ladle = candidates.filter((id) => scoringSpaceOf(ctx, id).kind === "ladle");
  return candidates.filter((id) => rollers.includes(id) || ladle.includes(id));
}

/** Roll the bonus die for a player and apply the face (also used by fortune card F17). */
export function rollBonusDie(ctx: GameApi, player: PlayerId): void {
  const face = ctx.rng.int(BONUS_DIE_FACES.length);
  ctx.emit({ type: "custom", name: "bonusDieRolled", player, data: { face } });
  ctx.player(player).applyReward(BONUS_DIE_FACES[face] as (typeof BONUS_DIE_FACES)[number]);
}

export const bonusDieStep: StepDef = {
  ...STEP.bonusDie,
  kind: "auto",
  enter(ctx) {
    const rolls = hasRoundEffect(ctx, FORTUNE_EFFECTS.doubleLuck) ? 2 : 1;
    for (const id of bonusDieRollers(ctx)) {
      for (let r = 0; r < rolls; r++) rollBonusDie(ctx, id);
    }
  },
};

// ── B: chip effects (R-EVAL-B) ────────────────────────────────────────────────

export const chipEffectsStep: StepDef = {
  ...STEP.chipEffects,
  kind: "sequential",
  onTurn(ctx, player) {
    // Every active book's `evaluate` hook; prompts hold this player's turn.
    ctx.runHook(HOOK.evaluate, player);
    ctx.markDone(player);
  },
};

// ── C: ruby (R-EVAL-C, F19, F20) ──────────────────────────────────────────────

export const rubyBubbleStep: StepDef = {
  ...STEP.rubyBubble,
  kind: "auto",
  enter(ctx) {
    for (const id of ctx.turnOrder()) {
      const space = scoringSpaceOf(ctx, id);
      if (space.kind !== "bubble" || !space.ruby) continue;
      const p = ctx.player(id);
      p.gainRubies(hasRoundEffect(ctx, FORTUNE_EFFECTS.glitter) ? 2 : 1);
      if (hasRoundEffect(ctx, FORTUNE_EFFECTS.luckyStreak)) p.gainVP(2);
    }
  },
};

// ── D + E: VP and shop (R-EVAL-D, R-EVAL-E, R-EVAL-DE, R-EVAL-ROUND9) ─────────

/** The recipe book for a colour in this game (orange, black by player count, chosen sets). */
export function bookFor(ctx: GameApi, color: ChipColor): RecipeBook | null {
  if (color === "white") return null;
  if (color === "orange") return bookById("orange");
  if (color === "black") return blackBookFor(ctx.turnOrder().length);
  return setBook(color, ctx.options.books[color]);
}

export interface ShopChip {
  readonly color: ChipColor;
  readonly value: ChipValue;
}

/** Price of a chip kind, or null if it can't be bought now (no price, book not in play, none left). */
export function shopPrice(ctx: GameApi, chip: ShopChip): number | null {
  const price = bookFor(ctx, chip.color)?.prices[chip.value];
  if (price === undefined) return null;
  // Buying always needs the book on the table (house rule gainsRequireBookInPlay is for free gains).
  if (!ctx.bookInPlay(chip.color) || ctx.supplyCount(chip.color, chip.value) <= 0) return null;
  return price;
}

/** Every purchase of 0, 1 or 2 chips (different colours) affordable with `coins`. */
export function affordablePurchases(ctx: GameApi, coins: number): ShopChip[][] {
  const kinds: { chip: ShopChip; price: number }[] = [];
  for (const color of CHIP_COLORS) {
    for (const value of [1, 2, 3, 4] as ChipValue[]) {
      const price = shopPrice(ctx, { color, value });
      if (price !== null && price <= coins) kinds.push({ chip: { color, value }, price });
    }
  }
  const out: ShopChip[][] = [[]];
  kinds.forEach((a, i) => {
    out.push([a.chip]);
    for (const b of kinds.slice(i + 1)) {
      if (a.chip.color !== b.chip.color && a.price + b.price <= coins) out.push([a.chip, b.chip]);
    }
  });
  return out;
}

/** The final round's step E buys VP: 5 coins each (R-EVAL-ROUND9). */
export const COINS_PER_VP = 5;

type ShopPhase = "choose" | "shop";

function phaseOf(ctx: StepContext, player: PlayerId): ShopPhase | undefined {
  return ((ctx.getStepData("phase") ?? {}) as Record<string, ShopPhase>)[player];
}

function setPhase(ctx: StepContext, player: PlayerId, phase: ShopPhase): void {
  const phases = (ctx.getStepData("phase") ?? {}) as Record<string, ShopPhase>;
  ctx.setStepData("phase", { ...phases, [player]: phase });
}

function coinsToVP(ctx: StepContext, player: PlayerId): void {
  ctx.player(player).gainVP(Math.floor(scoringSpaceOf(ctx, player).coins / COINS_PER_VP));
  ctx.markDone(player);
}

/** Step E for one player (after D, or instead of it). */
function enterShop(ctx: StepContext, player: PlayerId): void {
  if (isFinalRound(ctx) && ctx.houseRules.finalRoundShop === "vpOnly") {
    coinsToVP(ctx, player);
    return;
  }
  setPhase(ctx, player, "shop");
}

function parsePurchase(payload: Json | undefined): ShopChip[] {
  if (!Array.isArray(payload) || payload.length > 2)
    throw new RuleViolation("INVALID_PAYLOAD", "buy 0, 1 or 2 chips");
  return payload.map((c) => {
    const { color, value } = (c ?? {}) as { color?: unknown; value?: unknown };
    if (typeof color !== "string" || typeof value !== "number")
      throw new RuleViolation("INVALID_PAYLOAD", "each chip is { color, value }");
    return { color: color as ChipColor, value: value as ChipValue };
  });
}

export const scoreAndShopStep: StepDef = {
  ...STEP.scoreAndShop,
  kind: "sequential",
  onTurn(ctx, player) {
    if (scoringData(ctx.player(player)).mustChoose) {
      // R-EVAL-DE: an exploded pot gets D or E, not both (blue set 2 protection lifts this).
      setPhase(ctx, player, "choose");
      return;
    }
    ctx.player(player).gainVP(scoringSpaceOf(ctx, player).vp);
    enterShop(ctx, player);
  },
  actions(ctx, player) {
    const phase = phaseOf(ctx, player);
    if (phase === "choose")
      return [
        { type: "step", name: ACTION.chooseVP },
        { type: "step", name: ACTION.chooseShop },
      ];
    if (phase !== "shop") return [];
    const out: ActionDescriptor[] = [
      {
        type: "step",
        name: ACTION.buy,
        payloads: affordablePurchases(ctx, scoringSpaceOf(ctx, player).coins) as unknown as Json[],
      },
    ];
    if (isFinalRound(ctx)) out.push({ type: "step", name: ACTION.coinsToVP });
    return out;
  },
  onAction(ctx, player, name, payload) {
    const phase = phaseOf(ctx, player);
    if (phase === "choose" && name === ACTION.chooseVP) {
      ctx.player(player).gainVP(scoringSpaceOf(ctx, player).vp);
      ctx.markDone(player);
      return;
    }
    if (phase === "choose" && name === ACTION.chooseShop) {
      enterShop(ctx, player);
      return;
    }
    if (phase === "shop" && name === ACTION.coinsToVP && isFinalRound(ctx)) {
      coinsToVP(ctx, player);
      return;
    }
    if (phase === "shop" && name === ACTION.buy) {
      const chips = parsePurchase(payload);
      if (chips.length === 2 && chips[0]?.color === chips[1]?.color)
        throw new RuleViolation("INVALID_PAYLOAD", "two chips must be of different colours");
      let total = 0;
      for (const chip of chips) {
        const price = shopPrice(ctx, chip);
        if (price === null)
          throw new RuleViolation("INVALID_PAYLOAD", `${chip.color}-${chip.value} can't be bought`);
        total += price;
      }
      if (total > scoringSpaceOf(ctx, player).coins)
        throw new RuleViolation("INVALID_PAYLOAD", "not enough coins");
      // Bought chips go into the bag (R-EVAL-E); leftover coins are lost.
      for (const chip of chips) ctx.player(player).gainChip(chip.color, chip.value);
      ctx.markDone(player);
      return;
    }
    throw new RuleViolation("ACTION_NOT_ALLOWED", `${name} isn't possible now`);
  },
};

// ── F: rubies (R-EVAL-F) ──────────────────────────────────────────────────────

/** Rubies for one droplet step or a flask refill. */
export const RUBIES_PER_USE = 2;

export const spendRubiesStep: StepDef = {
  ...STEP.spendRubies,
  kind: "simultaneous",
  // In the last round rubies become VP at the game end instead (R-END-2).
  appliesTo: (ctx) => !isFinalRound(ctx),
  actions(ctx, player) {
    const p = ctx.player(player).state;
    const out: ActionDescriptor[] = [];
    if (p.rubies >= RUBIES_PER_USE) out.push({ type: "step", name: ACTION.buyDroplet });
    if (p.rubies >= RUBIES_PER_USE && !p.flaskFull)
      out.push({ type: "step", name: ACTION.refillFlask });
    out.push({ type: "step", name: ACTION.doneRubies });
    return out;
  },
  onAction(ctx, player, name) {
    const p = ctx.player(player);
    if (name === ACTION.doneRubies) {
      ctx.markDone(player);
      return;
    }
    if (name === ACTION.refillFlask && p.state.flaskFull)
      throw new RuleViolation("ACTION_NOT_ALLOWED", "the flask is already full");
    if (name !== ACTION.buyDroplet && name !== ACTION.refillFlask)
      throw new RuleViolation("ACTION_NOT_ALLOWED", `unknown action ${name}`);
    if (!p.spendRubies(RUBIES_PER_USE))
      throw new RuleViolation("ACTION_NOT_ALLOWED", "not enough rubies");
    // The droplet move is permanent; on the test-tube side it asks which droplet (R-VAR-TUBE-2).
    if (name === ACTION.buyDroplet) p.moveDroplet(1);
    else p.setFlask(true);
  },
  sync(ctx) {
    // Nothing left to buy: done.
    for (const id of ctx.step.involved) {
      if (!ctx.isDone(id) && ctx.player(id).state.rubies < RUBIES_PER_USE) ctx.markDone(id);
    }
  },
};

// ── Game end (R-END) ──────────────────────────────────────────────────────────

export interface GameResultEntry {
  readonly player: PlayerId;
  readonly score: number;
  /** 1 = winner; tied players share a place (R-END-3). */
  readonly place: number;
}

export const gameEndStep: StepDef = {
  ...STEP.gameEnd,
  kind: "auto",
  appliesTo: isFinalRound,
  enter(ctx) {
    // R-END-2: 2 rubies = 1 VP, as often as affordable (coins were converted in step E).
    for (const id of ctx.turnOrder()) {
      const p = ctx.player(id);
      const vp = Math.floor(p.state.rubies / RUBIES_PER_USE);
      if (vp > 0 && p.spendRubies(vp * RUBIES_PER_USE)) p.gainVP(vp);
    }
    // R-END-3: highest score; ties broken by the furthest last-round pot; then shared.
    const key = (id: PlayerId) => [ctx.player(id).state.score, scoringData(ctx.player(id)).last];
    const order = [...ctx.state.seatOrder].sort((a, b) => {
      const [sa = 0, la = 0] = key(a);
      const [sb = 0, lb = 0] = key(b);
      return sb - sa || lb - la;
    });
    const result: GameResultEntry[] = [];
    order.forEach((id, i) => {
      const prev = result[i - 1];
      const prevId = order[i - 1];
      const tied =
        prev !== undefined && prevId !== undefined && key(prevId).join() === key(id).join();
      result.push({
        player: id,
        score: ctx.player(id).state.score,
        place: tied ? prev.place : i + 1,
      });
    });
    ctx.setData(GAME_DATA.result, result as unknown as Json);
    ctx.emit({ type: "custom", name: "gameResult", data: result as unknown as Json });
  },
};
