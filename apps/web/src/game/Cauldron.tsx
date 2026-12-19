/**
 * A player's cauldron (STYLE_GUIDE §6), generated from the track data: the
 * spiral of bubbles, the ladle, chips in their bubbles, the droplet and the rat
 * stone, and the scoring bubble's gold glow. "mini" is the opponent strip
 * version: same layout, no numbers.
 */
import { LADLE, TRACK } from "@brew/content";
import type { ChipColor, ChipValue, PlayerColor } from "@brew/engine";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import { CAULDRON_LAYOUT } from "../art/layout";
import { useT } from "../i18n";
import { chipLabel } from "./Chip";

export interface PlacedChip {
  readonly index: number;
  readonly color: ChipColor;
  readonly value: ChipValue;
}

export function Cauldron({
  rim,
  name,
  chips = [],
  droplet = 0,
  ratStone = null,
  scoring = null,
  variant = "full",
  size,
  fresh = [],
  freshKey = 0,
  ratKey,
}: {
  rim: PlayerColor;
  /** Owner's name (for the label). */
  name: string;
  chips?: readonly PlacedChip[];
  /** Bubble index where this player's chips start. */
  droplet?: number;
  ratStone?: number | null;
  /** The scoring bubble's index, "ladle", or null (not evaluating). */
  scoring?: number | "ladle" | null;
  variant?: "full" | "mini";
  size?: number;
  /** Bubble indexes whose chips just landed: they play the arrival animation. */
  fresh?: readonly number[];
  /** Changes with every update, so a chip landing on a reused bubble animates again. */
  freshKey?: number | string;
  /** When set (e.g. the round), the rat stone hops in whenever it or this changes. */
  ratKey?: number | string;
}): ReactNode {
  const art = useArt();
  const { t } = useT();
  const mini = variant === "mini";
  const L = CAULDRON_LAYOUT;
  const scoringSpace = scoring === "ladle" ? LADLE : scoring !== null ? TRACK[scoring] : undefined;
  const label = [
    t("cauldron.label", { name }),
    ...chips.map((c) => chipLabel(t, c.color, c.value)),
    scoringSpace
      ? t(scoring === "ladle" ? "cauldron.ladle" : "cauldron.scoring", {
          coins: scoringSpace.coins,
          vp: scoringSpace.vp,
        })
      : "",
  ]
    .filter(Boolean)
    .join(", ");
  const at = (i: number) =>
    L.bubbles[i] ?? L.bubbles[L.bubbles.length - 1] ?? { x: 0, y: 0, r: 16 };
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-L.radius} ${-L.radius} ${L.radius * 2} ${L.radius * 2}`}
      width={size ?? (mini ? 96 : "100%")}
      height={size ?? (mini ? 96 : undefined)}
      className="block max-w-full"
    >
      {art.cauldronBody({ rim, mini })}
      {TRACK.map((space, i) => {
        const b = at(i);
        return (
          <g key={space.index} transform={`translate(${b.x.toFixed(1)},${b.y.toFixed(1)})`}>
            {art.bubble({ space, radius: b.r, glow: scoring === i, mini })}
          </g>
        );
      })}
      <g transform={`translate(${L.ladle.x.toFixed(1)},${L.ladle.y.toFixed(1)})`}>
        {art.ladle({ coins: LADLE.coins, vp: LADLE.vp, glow: scoring === "ladle", mini })}
      </g>
      {ratStone !== null ? (
        <g
          key={`rat-${ratStone}-${ratKey ?? ""}`}
          transform={`translate(${at(ratStone).x},${at(ratStone).y})`}
        >
          <g className={ratKey !== undefined ? "rat-hop" : undefined}>
            <g transform="scale(.6)">{art.icon("ratStone", { player: rim })}</g>
          </g>
        </g>
      ) : null}
      <g transform={`translate(${at(droplet).x},${at(droplet).y}) scale(.75)`}>
        {art.icon("droplet", { player: rim })}
      </g>
      {chips.map((c) => {
        const isFresh = fresh.includes(c.index);
        return (
          <g
            key={isFresh ? `${c.index}@${freshKey}` : c.index}
            transform={`translate(${at(c.index).x},${at(c.index).y})`}
          >
            {isFresh ? <circle r={20} className="splash-ring" fill="none" /> : null}
            <g className={isFresh ? "chip-arrive" : undefined} data-fresh={isFresh || undefined}>
              <g transform="scale(.5)">{art.chip({ color: c.color, value: c.value })}</g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
