/**
 * Evaluation-time recipe books (RULES_SPEC §8): black, green and purple. They
 * run in step B through the named hook `evaluate`, once per player in turn
 * order; exploded players get them too (R-EVAL-B). Choices are prompts, so a
 * player's turn waits until they are answered.
 */
import type { ChipColor, ChipId, ChipRef, ChipValue, EffectContext, EffectDef } from "@brew/engine";
import { TRACK } from "../../data/track";
import { HOOK, TOPIC } from "../ids";
import { setScoringData } from "../playerData";

function cauldronChips(ctx: EffectContext): (ChipRef & { index: number })[] {
  return ctx.state.cauldron.map((c) => ({ ...ctx.game.chip(c.chip), index: c.index }));
}

/** Green chips among the last and second-to-last placed chips. */
function lastTwoGreens(ctx: EffectContext): ChipRef[] {
  return cauldronChips(ctx)
    .slice(-2)
    .filter((c) => c.color === "green");
}

function blackCount(ctx: EffectContext, player: string): number {
  return ctx.game
    .player(player)
    .state.cauldron.filter((c) => ctx.game.chip(c.chip).color === "black").length;
}

// ── Black ─────────────────────────────────────────────────────────────────────

/** R-BOOK-BLACK-2P: equal → droplet 1; more → droplet 1 and a ruby (OQ-25: 0 = 0). */
const black2p: EffectDef = {
  id: "black-2p",
  hooks: {
    [HOOK.evaluate](ctx) {
      const mine = blackCount(ctx, ctx.id);
      const theirs = blackCount(ctx, ctx.game.leftOf(ctx.id));
      if (mine > theirs) {
        ctx.moveDroplet(1);
        ctx.gainRubies(1);
      } else if (mine === theirs && (mine > 0 || !ctx.game.houseRules.blackTieRequiresChip)) {
        ctx.moveDroplet(1);
      }
    },
  },
};

/** R-BOOK-BLACK-34P: more than one neighbour → droplet 1; more than both → droplet 1 and a ruby. */
const black34p: EffectDef = {
  id: "black-34p",
  hooks: {
    [HOOK.evaluate](ctx) {
      const mine = blackCount(ctx, ctx.id);
      const left = blackCount(ctx, ctx.game.leftOf(ctx.id));
      const right = blackCount(ctx, ctx.game.rightOf(ctx.id));
      if (mine > left && mine > right) {
        ctx.moveDroplet(1);
        ctx.gainRubies(1);
      } else if (mine > left || mine > right) {
        ctx.moveDroplet(1);
      }
    },
  },
};

// ── Green ─────────────────────────────────────────────────────────────────────

/** R-BOOK-GREEN-1: a ruby per green among the last two chips. */
const green1: EffectDef = {
  id: "green-1",
  hooks: {
    [HOOK.evaluate](ctx) {
      const n = lastTwoGreens(ctx).length;
      if (n > 0) ctx.gainRubies(n);
    },
  },
};

/** What green set 2 gives for a green of each value. */
const GREEN2_GAINS: Record<number, readonly ChipColor[]> = {
  1: ["orange"],
  2: ["blue", "red"],
  4: ["yellow", "purple"],
};

/** R-BOOK-GREEN-2: per green among the last two, a value-1 chip (a choice for greens 2 and 4). */
const green2: EffectDef = {
  id: "green-2",
  hooks: {
    [HOOK.evaluate](ctx) {
      for (const green of lastTwoGreens(ctx)) {
        // Only colours in play and still in the supply (OQ-3).
        const options = (GREEN2_GAINS[green.value] ?? []).filter(
          (c) => ctx.game.colorAvailable(c) && ctx.game.supplyCount(c, 1) > 0,
        );
        if (options.length === 1) ctx.gainChip(options[0] as ChipColor, 1);
        else if (options.length > 1)
          ctx.prompt({ kind: "chooseOne", options }, TOPIC.green2Pick, { options });
      }
    },
  },
  resolve(ctx, prompt, answer) {
    const options = (prompt.data as { options: ChipColor[] }).options;
    const color = options[answer as number];
    if (color) ctx.gainChip(color, 1);
  },
};

/** R-BOOK-GREEN-3: whites exactly 7 → move the last chip by the green total (OQ-1, OQ-11). */
const green3: EffectDef = {
  id: "green-3",
  hooks: {
    [HOOK.evaluate](ctx) {
      if (ctx.whiteTotal() !== 7) return;
      const chips = cauldronChips(ctx);
      const last = chips.at(-1);
      const greens = chips.filter((c) => c.color === "green").reduce((n, c) => n + c.value, 0);
      if (!last || greens === 0) return;
      ctx.moveCauldronChip(last.id, greens);
      if (ctx.game.houseRules.green3MovesScoringSpace) {
        const moved = ctx.state.cauldron.find((c) => c.chip === last.id);
        if (moved) setScoringData(ctx, { last: moved.index });
      }
    },
  },
};

/** R-BOOK-GREEN-4: per green among the last two, may pay 1 ruby to move the droplet 1. */
const green4: EffectDef = {
  id: "green-4",
  hooks: {
    [HOOK.evaluate](ctx) {
      const max = Math.min(lastTwoGreens(ctx).length, ctx.state.rubies);
      if (max > 0) ctx.prompt({ kind: "chooseNumber", min: 0, max }, TOPIC.green4Pay);
    },
  },
  resolve(ctx, _prompt, answer) {
    const n = answer as number;
    if (n > 0 && ctx.spendRubies(n)) ctx.moveDroplet(n);
  },
};

// ── Purple ────────────────────────────────────────────────────────────────────

function purples(ctx: EffectContext): (ChipRef & { index: number })[] {
  return cauldronChips(ctx).filter((c) => c.color === "purple");
}

/** Purple set 1 tiers (index = tier − 1). */
function purple1Tier(ctx: EffectContext, tier: number): void {
  if (tier === 1) ctx.gainVP(1);
  if (tier === 2) {
    ctx.gainVP(1);
    ctx.gainRubies(1);
  }
  if (tier === 3) {
    ctx.gainVP(2);
    ctx.moveDroplet(1);
  }
}

/** R-BOOK-PURPLE-1: by purple count (1/2/3+); a lower tier may be chosen. */
const purple1: EffectDef = {
  id: "purple-1",
  hooks: {
    [HOOK.evaluate](ctx) {
      const top = Math.min(purples(ctx).length, 3);
      if (top === 1) purple1Tier(ctx, 1);
      else if (top > 1)
        ctx.prompt(
          { kind: "chooseOne", options: Array.from({ length: top }, (_, i) => i + 1) },
          TOPIC.purple1Tier,
        );
    },
  },
  resolve(ctx, _prompt, answer) {
    purple1Tier(ctx, (answer as number) + 1);
  },
};

/** R-BOOK-PURPLE-2: return 1/2/3 purples to the supply for one bundle (OQ-5). */
const purple2: EffectDef = {
  id: "purple-2",
  hooks: {
    [HOOK.evaluate](ctx) {
      const top = Math.min(purples(ctx).length, 3);
      if (top === 0) return;
      // Option 0 = no exchange; option n = return n purples.
      const options = Array.from({ length: top + 1 }, (_, i) => i);
      ctx.prompt({ kind: "chooseOne", options }, TOPIC.purple2Exchange);
    },
  },
  resolve(ctx, _prompt, answer) {
    const n = answer as number;
    if (n === 0) return;
    for (const chip of purples(ctx).slice(-n)) ctx.returnChipToSupply(chip.id);
    if (n === 1) {
      ctx.gainChip("black", 1);
      ctx.gainVP(1);
      ctx.gainRubies(1);
    } else if (n === 2) {
      ctx.gainChip("green", 1);
      ctx.gainChip("blue", 2);
      ctx.gainVP(3);
      ctx.moveDroplet(1);
    } else {
      ctx.gainChip("yellow", 4);
      ctx.gainVP(6);
      ctx.gainRubies(1);
      ctx.moveDroplet(2);
    }
  },
};

/** R-BOOK-PURPLE-3: each purple scores by its bubble's printed number. */
const purple3: EffectDef = {
  id: "purple-3",
  hooks: {
    [HOOK.evaluate](ctx) {
      let vp = 0;
      for (const chip of purples(ctx)) {
        const coins = TRACK[chip.index]?.coins ?? 0;
        vp += coins >= 30 ? 3 : coins >= 20 ? 2 : coins >= 10 ? 1 : 0;
      }
      ctx.gainVP(vp);
    },
  },
};

/** Purple set 4 tiers: [from value, to value]. Tier n needs n purples (3 = "3 or more"). */
const PURPLE4_TIERS: readonly (readonly [ChipValue, ChipValue])[] = [
  [1, 2],
  [2, 4],
  [1, 4],
];

/** Colours with a cauldron chip of `from` that can be swapped for `to` (the supply has one). */
function upgradeColors(ctx: EffectContext, from: ChipValue, to: ChipValue): ChipColor[] {
  const colors = cauldronChips(ctx)
    .filter((c) => c.value === from && ctx.game.supplyCount(c.color, to) > 0)
    .map((c) => c.color);
  return [...new Set(colors)];
}

/** R-BOOK-PURPLE-4: upgrade one cauldron chip by purple count; a lower tier may be chosen. */
const purple4: EffectDef = {
  id: "purple-4",
  hooks: {
    [HOOK.evaluate](ctx) {
      const top = Math.min(purples(ctx).length, 3);
      // Option 0 = no upgrade; option n = tier n, offered only if a chip can be upgraded.
      const tiers = PURPLE4_TIERS.slice(0, top)
        .map(([from, to], i) => ({ tier: i + 1, colors: upgradeColors(ctx, from, to) }))
        .filter((t) => t.colors.length > 0)
        .map((t) => t.tier);
      if (tiers.length === 0) return;
      ctx.prompt({ kind: "chooseOne", options: [0, ...tiers] }, TOPIC.purple4Tier, {
        options: [0, ...tiers],
      });
    },
  },
  resolve(ctx, prompt, answer) {
    if (prompt.topic === TOPIC.purple4Tier) {
      const tier = (prompt.data as { options: number[] }).options[answer as number] ?? 0;
      const fromTo = PURPLE4_TIERS[tier - 1];
      if (!fromTo) return;
      const [from, to] = fromTo;
      ctx.prompt(
        {
          kind: "chooseCauldronChip",
          filter: { values: [from], colors: upgradeColors(ctx, from, to) },
          optional: true,
        },
        TOPIC.purple4Chip,
        { to },
      );
      return;
    }
    // TOPIC.purple4Chip: swap the chip; the new one goes straight into the bag.
    if (typeof answer !== "string") return;
    const { to } = prompt.data as { to: ChipValue };
    const { color } = ctx.game.chip(answer as ChipId);
    ctx.returnChipToSupply(answer as ChipId);
    ctx.gainChip(color, to, { ignoreAvailability: true });
  },
};

export const EVALUATION_BOOK_EFFECTS: readonly EffectDef[] = [
  black2p,
  black34p,
  green1,
  green2,
  green3,
  green4,
  purple1,
  purple2,
  purple3,
  purple4,
];
