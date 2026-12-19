/**
 * Art packs (STYLE_GUIDE §2): every visual component takes data props only and
 * asks the active pack for its drawing. The default `basic` pack is flat SVG;
 * a later illustrated pack (Phase 19) can draw the same pieces differently
 * without touching game or layout code.
 *
 * Each piece is drawn in a fixed logical box, so new art drops into the same
 * slots:
 * - chip: box [-34, 34]², centre (0, 0), outline radius ≈ 28
 * - icon and die face: box [-20, 20]²
 * - cauldron: board radius 230 around (0, 0); bubbles are drawn around their own
 *   centre with the radius given (positions come from `layout.ts`, not the pack)
 * - test tube: box [-20, 20] × [-50, 50]
 * - score tile: box [-18, 18]²; rat glyph: box [-10, 10]²
 * Cards and recipe books are HTML, laid out by the pack inside a fixed size.
 */

import type { BookId, FortuneTiming, TrackSpace } from "@brew/content";
import type { ChipColor, ChipValue, PlayerColor, Reward } from "@brew/engine";
import type { ReactNode } from "react";

export type IconName =
  | "ruby"
  | "coin"
  | "vp"
  | "droplet"
  | "ratStone"
  | "flaskFull"
  | "flaskEmpty"
  | "bag"
  | "die"
  | "seal0"
  | "seal50"
  | "lamp"
  | "stir";

export const ICON_NAMES: readonly IconName[] = [
  "ruby",
  "coin",
  "vp",
  "droplet",
  "ratStone",
  "flaskFull",
  "flaskEmpty",
  "bag",
  "die",
  "seal0",
  "seal50",
  "lamp",
  "stir",
];

export interface IconProps {
  /** Player colour for the droplet and the rat stone. */
  readonly player?: PlayerColor;
  /** The number on a VP tag. */
  readonly count?: number;
}

export interface FortuneCardArt {
  readonly timing: FortuneTiming;
  readonly title: string;
  readonly text: string;
  /** "Before the round" / "This round", in the current language. */
  readonly timingLabel: string;
}

export interface RecipeBookArt {
  readonly book: BookId;
  readonly color: ChipColor;
  /** Set 1–4 (bookmarks), or null for orange and black. */
  readonly set: number | null;
  readonly title: string;
  readonly summary: string;
  readonly pricesLabel: string;
  /** Price per value, in value order. */
  readonly prices: readonly { readonly value: ChipValue; readonly price: number }[];
  /** A chip drawing for the price list (so the book can show the right chip art). */
  readonly chip: (value: ChipValue) => ReactNode;
}

export interface ArtPack {
  readonly id: string;
  /** Shared SVG definitions (filters, gradients), mounted once by <ArtDefs />. */
  defs(): ReactNode;
  /** CSS classes for the app's surfaces. */
  readonly surfaces: { readonly wood: string; readonly parchment: string };
  chip(p: {
    readonly color: ChipColor;
    readonly value: ChipValue;
    readonly shadow?: boolean;
  }): ReactNode;
  icon(name: IconName, p?: IconProps): ReactNode;
  dieFace(face: Reward): ReactNode;
  cauldronBody(p: { readonly rim: PlayerColor; readonly mini: boolean }): ReactNode;
  bubble(p: {
    readonly space: TrackSpace;
    readonly radius: number;
    readonly glow: boolean;
    readonly mini: boolean;
  }): ReactNode;
  ladle(p: {
    readonly coins: number;
    readonly vp: number;
    readonly glow: boolean;
    readonly mini: boolean;
  }): ReactNode;
  tube(p: { readonly reward: Reward | null; readonly reached: boolean }): ReactNode;
  scoreTile(p: { readonly n: number }): ReactNode;
  rat(): ReactNode;
  fortuneCard(p: FortuneCardArt): ReactNode;
  recipeBook(p: RecipeBookArt): ReactNode;
}
