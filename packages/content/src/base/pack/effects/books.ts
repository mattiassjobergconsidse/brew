/**
 * Recipe-book effects (RULES_SPEC §8, R-BOOK). Effect IDs equal the BookId
 * ("blue-1", "black-34p", …). Placement-time books (blue, red, yellow) are
 * here; evaluation-time books (green, purple, black) are in `evaluation.ts`.
 */
import type { ChipId, ChipRef, EffectContext, EffectDef } from "@brew/engine";
import { TRACK } from "../../data/track";
import { HOOK, TOPIC } from "../ids";
import { blue2Data, brewData, setBlue2Data, setBrewData } from "../playerData";
import { EVALUATION_BOOK_EFFECTS } from "./evaluation";

/** Chip records of the player's cauldron, in placement order. */
function cauldronChips(ctx: EffectContext): ChipRef[] {
  return ctx.state.cauldron.map((c) => ctx.game.chip(c.chip));
}

function countColor(ctx: EffectContext, color: ChipRef["color"]): number {
  return cauldronChips(ctx).filter((c) => c.color === color).length;
}

function landsOnRuby(index: number): boolean {
  return TRACK[index]?.ruby === true;
}

// ── Blue ──────────────────────────────────────────────────────────────────────

/** R-BOOK-BLUE-1: look at as many chips as the value; may place one, return the rest. */
const blue1: EffectDef = {
  id: "blue-1",
  afterPlace(ctx, chip) {
    if (chip.color !== "blue") return;
    const drawn: ChipId[] = [];
    for (let i = 0; i < chip.value; i++) {
      const id = ctx.drawChip();
      if (id === null) break;
      drawn.push(id);
    }
    if (drawn.length === 0) return;
    ctx.prompt({ kind: "chooseChipFrom", chips: drawn, optional: true }, TOPIC.blue1Choose, {
      chips: drawn,
    });
  },
  resolve(ctx, prompt, answer) {
    const chips = (prompt.data as { chips: ChipId[] }).chips;
    // Return the others first, then place the chosen chip by the normal rules:
    // its own effect triggers (a red under set 2 is set aside, a blue looks again).
    for (const id of chips) if (id !== answer) ctx.returnChipToBag(id);
    if (typeof answer !== "string") return;
    setBrewData(ctx, { lookaheadPlacement: true });
    ctx.placeDrawnChip(answer);
    setBrewData(ctx, { lookaheadPlacement: false });
  },
};

/**
 * R-BOOK-BLUE-2: protection span. Each placement inside a span is covered;
 * a new blue covers as many chips as its value, but spans don't stack: the larger
 * of "what's left" and "the new one" applies.
 */
const blue2: EffectDef = {
  id: "blue-2",
  afterPlace(ctx, chip) {
    const { cover } = blue2Data(ctx);
    let next = Math.max(0, cover - 1);
    if (chip.color === "blue") next = Math.max(next, chip.value);
    setBlue2Data(ctx, { cover: next, lastCovered: cover > 0 });
  },
  hooks: {
    potExploded(ctx) {
      if (blue2Data(ctx).lastCovered) setBlue2Data(ctx, { protected: true });
    },
  },
};

/** R-BOOK-BLUE-3: a blue landing on a ruby bubble gains a ruby. */
const blue3: EffectDef = {
  id: "blue-3",
  afterPlace(ctx, chip, index) {
    if (chip.color === "blue" && landsOnRuby(index)) ctx.gainRubies(1);
  },
};

/** R-BOOK-BLUE-4: a blue landing on a ruby bubble gains VP equal to its value. */
const blue4: EffectDef = {
  id: "blue-4",
  afterPlace(ctx, chip, index) {
    if (chip.color === "blue" && landsOnRuby(index)) ctx.gainVP(chip.value);
  },
};

// ── Red ───────────────────────────────────────────────────────────────────────

/** R-BOOK-RED-1: +1 with 1–2 oranges in the pot, +2 with 3 or more. */
const red1: EffectDef = {
  id: "red-1",
  modifyPlacement(ctx, chip) {
    if (chip.color !== "red") return;
    const oranges = countColor(ctx, "orange");
    if (oranges >= 3) ctx.moveExtra(2);
    else if (oranges >= 1) ctx.moveExtra(1);
  },
};

/** R-BOOK-RED-2: a drawn red is set aside; decisions come after brewing (redDecisions step). */
const red2: EffectDef = {
  id: "red-2",
  onDraw(ctx, chip) {
    if (chip.color !== "red") return;
    ctx.preventPlacement();
    ctx.setAside(chip.id);
    setBrewData(ctx, { setAsideSincePlace: true });
  },
};

/** R-BOOK-RED-3: right after a white, move extra steps equal to that white's value. */
const red3: EffectDef = {
  id: "red-3",
  modifyPlacement(ctx, chip) {
    if (chip.color !== "red") return;
    const prev = cauldronChips(ctx).at(-1);
    if (prev?.color === "white") ctx.moveExtra(prev.value);
  },
};

/** R-BOOK-RED-4: with a red in the pot, white 1s move 2 steps. */
const red4: EffectDef = {
  id: "red-4",
  modifyPlacement(ctx, chip) {
    if (chip.color === "white" && chip.value === 1 && countColor(ctx, "red") > 0) {
      ctx.moveExtra(1);
    }
  },
};

// ── Yellow ────────────────────────────────────────────────────────────────────

/** R-BOOK-YELLOW-1: directly after a white (the previous draw), may return that white. */
const yellow1: EffectDef = {
  id: "yellow-1",
  afterPlace(ctx, chip) {
    if (chip.color !== "yellow" || ctx.state.exploded) return;
    const cauldron = ctx.state.cauldron;
    const prev = cauldron[cauldron.length - 2];
    if (!prev || brewData(ctx).setAsideSincePlace) return;
    if (ctx.game.chip(prev.chip).color !== "white") return;
    ctx.prompt({ kind: "confirm" }, TOPIC.yellow1ReturnWhite, { white: prev.chip });
  },
  resolve(ctx, prompt, answer) {
    const white = (prompt.data as { white: ChipId }).white;
    if (answer === true && ctx.state.cauldron.some((c) => c.chip === white)) {
      ctx.returnChipToBag(white);
    }
  },
};

/** R-BOOK-YELLOW-2: the next placed chip moves double (OQ-16: house rule `doubleAppliesTo`). */
const yellow2: EffectDef = {
  id: "yellow-2",
  afterPlace(ctx, chip) {
    if (chip.color === "yellow") ctx.multiplyNextDistance(2);
  },
};

/** R-BOOK-YELLOW-3: threshold 8 from the first yellow, 9 from the third (OQ-10). */
const yellow3: EffectDef = {
  id: "yellow-3",
  afterPlace(ctx, chip) {
    if (chip.color !== "yellow") return;
    const yellows = countColor(ctx, "yellow");
    ctx.setThreshold("yellow-3", yellows >= 3 ? 9 : 8);
  },
  hooks: {
    // F08 start over: the yellows went back to the bag (7 is neutral).
    [HOOK.brewRestart](ctx) {
      if (ctx.state.thresholds["yellow-3"] !== undefined) ctx.setThreshold("yellow-3", 7);
    },
  },
};

/** R-BOOK-YELLOW-4: the 1st/2nd/3rd yellow move +1/+2/+3 extra. */
const yellow4: EffectDef = {
  id: "yellow-4",
  modifyPlacement(ctx, chip) {
    if (chip.color !== "yellow") return;
    const before = countColor(ctx, "yellow");
    if (before < 3) ctx.moveExtra(before + 1);
  },
};

// ── All books ─────────────────────────────────────────────────────────────────

/** R-BOOK-ORANGE: no effect (registered so the book shows as in play). */
const orange: EffectDef = { id: "orange" };

export const BOOK_EFFECTS: readonly EffectDef[] = [
  orange,
  ...EVALUATION_BOOK_EFFECTS.slice(0, 2),
  blue1,
  blue2,
  blue3,
  blue4,
  red1,
  red2,
  red3,
  red4,
  yellow1,
  yellow2,
  yellow3,
  yellow4,
  ...EVALUATION_BOOK_EFFECTS.slice(2),
];
