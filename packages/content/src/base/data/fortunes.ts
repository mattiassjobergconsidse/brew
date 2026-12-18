/**
 * Fortune-teller cards (RULES_SPEC §10, R-FORT). 24 unique cards.
 * IDs and summaries are our own wording; never use the printed card names.
 */

/** "beforeRound" = purple background, resolves at round start; "duringRound" = blue background. */
export type FortuneTiming = "beforeRound" | "duringRound";

export type FortuneId =
  | "F01-lucky-deal"
  | "F02-choose-carefully"
  | "F03-rat-invasion"
  | "F04-charity"
  | "F05-rats-blessing"
  | "F06-hard-choice"
  | "F07-good-start"
  | "F08-second-chance"
  | "F09-least-gets-most"
  | "F10-pot-fills"
  | "F11-snap-back"
  | "F12-pumpkin-party"
  | "F13-life-of-luxury"
  | "F14-perfect-balance"
  | "F15-double-luck"
  | "F16-magic-potion"
  | "F17-roll-the-die"
  | "F18-in-good-time"
  | "F19-glitter"
  | "F20-lucky-streak"
  | "F21-beginners-bonus"
  | "F22-extra-ingredient"
  | "F23-explosion-gift"
  | "F24-fair-trade";

export interface FortuneCard {
  readonly id: FortuneId;
  readonly timing: FortuneTiming;
  readonly summary: string;
}

const P = "beforeRound" as const;
const B = "duringRound" as const;

export const FORTUNES: readonly FortuneCard[] = [
  {
    id: "F01-lucky-deal",
    timing: P,
    summary: "Draw 4; may upgrade one to the next value, else take a green 1.",
  },
  { id: "F02-choose-carefully", timing: P, summary: "Choose: droplet +2, or a purple chip." },
  { id: "F03-rat-invasion", timing: P, summary: "Rat tails count double this round." },
  { id: "F04-charity", timing: P, summary: "Fewest rubies gains a ruby." },
  {
    id: "F05-rats-blessing",
    timing: P,
    summary: "Choose: any value-4 chip, or 1 VP per rat tail received.",
  },
  {
    id: "F06-hard-choice",
    timing: P,
    summary: "Choose: a black chip, any value-2 chip, or 3 rubies.",
  },
  {
    id: "F07-good-start",
    timing: P,
    summary: "Choose: rat stone as normal, or trade 1–3 rat tails for rubies.",
  },
  { id: "F08-second-chance", timing: B, summary: "After 5 chips, may start over once." },
  {
    id: "F09-least-gets-most",
    timing: P,
    summary: "Draw 5; lowest total gets a blue 2, others a ruby.",
  },
  { id: "F10-pot-fills", timing: P, summary: "Everyone moves their droplet 1." },
  { id: "F11-snap-back", timing: B, summary: "May return the first white drawn." },
  { id: "F12-pumpkin-party", timing: B, summary: "Orange chips move 1 extra step." },
  { id: "F13-life-of-luxury", timing: B, summary: "Explosion limit is 9 this round." },
  { id: "F14-perfect-balance", timing: B, summary: "Whites exactly 7 at round end: droplet +1." },
  { id: "F15-double-luck", timing: B, summary: "Bonus-die rollers roll twice." },
  { id: "F16-magic-potion", timing: B, summary: "All flasks refill free at round end." },
  { id: "F17-roll-the-die", timing: P, summary: "Everyone rolls the bonus die once." },
  { id: "F18-in-good-time", timing: P, summary: "Choose: 4 VP, or remove a white 1 from the bag." },
  { id: "F19-glitter", timing: B, summary: "Scoring bubble with a ruby: one extra ruby." },
  {
    id: "F20-lucky-streak",
    timing: B,
    summary: "Scoring bubble with a ruby: 2 extra VP, even if exploded.",
  },
  { id: "F21-beginners-bonus", timing: P, summary: "Fewest VP gains a green 1." },
  {
    id: "F22-extra-ingredient",
    timing: B,
    summary: "Unexploded players draw up to 5 and may place one.",
  },
  {
    id: "F23-explosion-gift",
    timing: B,
    summary: "If you explode, your left neighbour gains any value-2 chip.",
  },
  {
    id: "F24-fair-trade",
    timing: P,
    summary: "May trade 1 ruby for any value-1 chip except purple/black.",
  },
];
