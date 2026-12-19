/**
 * Where things sit on the cauldron (STYLE_GUIDE §6): an even Archimedean
 * spiral generated from the track data, bubble 0 in the centre and the ladle
 * after the last bubble. Art packs draw at these anchors; they never move them.
 */
import { TRACK } from "@brew/content";

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface CauldronLayout {
  /** Board radius (logical units). */
  readonly radius: number;
  readonly bubbles: readonly (Point & { readonly r: number })[];
  readonly ladle: Point;
}

const START_ANGLE = Math.PI * 2 * 0.55;
const FIRST_RING = 46;
/** Distance between spiral turns. */
const TURN_GAP = 46;
/** Distance between bubble centres along the spiral. */
const STEP = 38;

export function spiralLayout(count = TRACK.length): CauldronLayout {
  const rOf = (t: number) => FIRST_RING + (TURN_GAP * (t - START_ANGLE)) / (Math.PI * 2);
  const bubbles: (Point & { r: number })[] = [{ x: 0, y: 0, r: 18 }];
  let theta = START_ANGLE;
  for (let i = 1; i < count; i++) {
    let walked = 0;
    while (walked < STEP) {
      const r = rOf(theta);
      theta += 0.002;
      walked += r * 0.002;
    }
    const r = rOf(theta);
    bubbles.push({ x: Math.cos(theta) * r, y: Math.sin(theta) * r, r: 16 });
  }
  const t = theta + 0.35;
  const r = rOf(t);
  return { radius: 230, bubbles, ladle: { x: Math.cos(t) * r, y: Math.sin(t) * r } };
}

/** The layout for the base game's track, computed once. */
export const CAULDRON_LAYOUT: CauldronLayout = spiralLayout();
