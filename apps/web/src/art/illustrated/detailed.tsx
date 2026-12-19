/**
 * Proposal B (Phase 19): the illustrated look with more detail. Same slots
 * and shapes; adds a printed inner border and hatching on the chips, finer
 * pictogram details, an engraved cauldron band, herbs and steam in the broth,
 * and sparkles on the bubbles.
 */
import type { TrackSpace } from "@brew/content";
import type { ChipColor, ChipValue, PlayerColor, Reward } from "@brew/engine";
import type { ReactNode } from "react";
import type { ArtPack, FortuneCardArt, IconName, IconProps, RecipeBookArt } from "../types";
import { illustratedBubble, illustratedCauldronBody } from "./boards";
import { illustratedChip } from "./chips";
import { illustratedIcon } from "./icons";
import { illustratedPack } from "./index";
import {
  illustratedDieFace,
  illustratedFortuneCard,
  illustratedRat,
  illustratedRecipeBook,
  illustratedScoreTile,
  illustratedTube,
} from "./pieces";
import { CHIP_HEX, lighten } from "./shade";

const INK = "#3a2a1c";

/** Extra details drawn over the illustrated pictograms (same ±16 box). */
const DETAILS: Readonly<Record<ChipColor, ReactNode>> = {
  white: (
    <g stroke="#8c7f5c" strokeWidth={0.6} fill="none">
      <path d="M-8 -1 l0 1.4 M-9 0 h2 M1 -4 l0 1.4 M0 -3 h2 M9 0 l0 1.4 M8 1 h2 M-4 7 l0 1.4 M-5 8 h2" />
      <path d="M3 10 Q7 10 10 12.5" stroke="#3f6a2a" />
    </g>
  ),
  orange: (
    <g fill="none">
      <path d="M-10 -2 Q-11 4 -9 10 M10 -2 Q11 4 9 10" stroke="#a8501a" strokeWidth={0.7} />
      <g fill="#ffd9a8" opacity={0.7}>
        <circle cx={-6} cy={6} r={0.6} />
        <circle cx={7} cy={0} r={0.6} />
        <circle cx={4} cy={9} r={0.5} />
      </g>
      <path d="M6 -14 Q8 -12 11 -12" stroke="#3f6a2a" strokeWidth={0.6} />
    </g>
  ),
  green: (
    <g stroke={INK} strokeWidth={0.5} fill="none">
      <path d="M-13 -6 l-1 -1 M-14 2 l-1 1 M-12 10 l-1 1 M13 -6 l1 -1 M14 2 l1 1 M12 10 l1 1" />
      <g fill="#5d8f3a" stroke="none">
        <circle cx={-3} cy={8} r={0.8} />
        <circle cx={3} cy={8} r={0.8} />
        <circle cx={-4} cy={1} r={0.6} />
        <circle cx={4} cy={1} r={0.6} />
      </g>
    </g>
  ),
  blue: (
    <g stroke={INK} strokeWidth={0.5} fill="none">
      <path d="M-6 -14 L-5 -11 L-7 -9 M5 -14 Q6 -12 4 -11" />
      <path d="M8 1 l1.5 -0.5" strokeWidth={0.8} />
      <path d="M-11 -1 Q-9 2 -10 4" stroke="#7d8da0" />
    </g>
  ),
  red: (
    <g fill="none">
      <path
        d="M-10 1.5 L-8 3 M-6 2.5 L-5 4 M-2 3 L-1.5 4.5 M2 3 L1.5 4.5 M6 2.5 L5 4 M10 1.5 L8 3"
        stroke="#b07a62"
        strokeWidth={0.6}
      />
      <path d="M-3 9 V12 M0 9 V13 M3 9 V12" stroke="#d8c7ad" strokeWidth={0.6} />
      <path d="M-13 15 L-12 12 M12 15 L13 12" stroke="#4f7a2c" strokeWidth={1} />
    </g>
  ),
  yellow: (
    <g stroke="#80582a" strokeWidth={0.5} fill="none">
      <path d="M-4 -7 Q-2 -8 0 -7 M-5 5 Q-3 4 -1 5 M2 7 Q4 6 5 7" />
      <path d="M-6 0 l-1.5 0.5 M6 2 l1.5 0.5 M-5 -6 l-1.5 -0.5" />
      <path d="M-5 -14 L-4 -12 M5 -14 L4 -12" stroke="#3f6a2a" strokeWidth={0.6} />
    </g>
  ),
  purple: (
    <g fill="none">
      <path d="M-4 6 Q0 9 4 6 M-3 11 Q0 12 2 10" stroke="#c58cc4" strokeWidth={0.7} />
      <g fill="#fff">
        <path d="M13 -12 l0.8 2 l2 0.8 l-2 0.8 l-0.8 2 l-0.8 -2 l-2 -0.8 l2 -0.8z" />
        <path d="M-14 4 l0.6 1.4 l1.4 0.6 l-1.4 0.6 l-0.6 1.4 l-0.6 -1.4 l-1.4 -0.6 l1.4 -0.6z" />
      </g>
    </g>
  ),
  black: (
    <g stroke="#5c5468" strokeWidth={0.5} fill="none">
      <path d="M-3 -4 Q-9 -9 -14 -6 M-3 -2 Q-9 -2 -14 -2 M3 -4 Q9 -9 14 -6 M3 -2 Q9 -2 14 -2" />
      <path d="M-2 4 Q-7 7 -8 12 M2 4 Q7 7 8 12" />
      <g fill="#e9e3d2" stroke="none">
        <circle cx={-14} cy={-3} r={0.6} />
        <circle cx={14} cy={-3} r={0.6} />
        <circle cx={-12} cy={-9} r={0.6} />
        <circle cx={12} cy={-9} r={0.6} />
      </g>
    </g>
  ),
};

function detailedChip(p: { color: ChipColor; value: ChipValue; shadow?: boolean }): ReactNode {
  const base = CHIP_HEX[p.color];
  const light = p.color === "black" ? "#8a8296" : lighten(base, 0.55);
  return (
    <g>
      {illustratedChip(p)}
      {/* Printed border and engraved hatching in the face's lower right. */}
      <use
        href={`#ill-blob-${p.color}`}
        transform="scale(.76)"
        fill="none"
        stroke={light}
        strokeOpacity={0.75}
        strokeWidth={1.1}
        strokeDasharray="1.6 2.2"
      />
      <use
        href={`#ill-blob-${p.color}`}
        transform="scale(.86)"
        fill="url(#dt-hatch)"
        opacity={0.22}
        clipPath="url(#dt-lower-right)"
      />
      <g transform="translate(-6,0) scale(.82)">{DETAILS[p.color]}</g>
    </g>
  );
}

const STEAM = [
  "M-120 -40 Q-140 -80 -110 -110 Q-90 -130 -110 -160",
  "M60 -20 Q40 -60 70 -90 Q90 -110 70 -140",
  "M-20 120 Q-40 80 -10 50",
];

/** Herb bits floating in the broth. */
const HERBS = [
  [-150, 60, 20],
  [130, 90, -40],
  [40, -170, 70],
  [-60, -150, 10],
  [170, -60, 120],
  [-110, 150, -80],
] as const;

function detailedCauldronBody(p: { rim: PlayerColor; mini: boolean }): ReactNode {
  return (
    <g>
      {illustratedCauldronBody(p)}
      {p.mini ? null : (
        <>
          {/* Engraved band on the rim. */}
          <circle r={220} fill="none" stroke="#1a1008" strokeOpacity={0.35} strokeWidth={1} />
          <circle r={226.5} fill="none" stroke="#1a1008" strokeOpacity={0.35} strokeWidth={1} />
          <circle
            r={223.2}
            fill="none"
            stroke="#fff"
            strokeOpacity={0.35}
            strokeWidth={1.2}
            strokeDasharray="2 9"
          />
          {HERBS.map(([x, y, a]) => (
            <g key={`${x},${y}`} transform={`translate(${x},${y}) rotate(${a})`} opacity={0.8}>
              <path
                d="M0 0 Q6 -5 12 0 Q6 5 0 0Z"
                fill="#4f7a2c"
                stroke="#244c1a"
                strokeWidth={0.8}
              />
              <path d="M0 0 H11" stroke="#a8d07a" strokeWidth={0.6} />
            </g>
          ))}
          <g fill="none" stroke="#fff" strokeOpacity={0.22} strokeWidth={9} strokeLinecap="round">
            {STEAM.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        </>
      )}
    </g>
  );
}

function detailedBubble(p: {
  space: TrackSpace;
  radius: number;
  glow: boolean;
  mini: boolean;
}): ReactNode {
  const r = p.radius;
  return (
    <g>
      {illustratedBubble(p)}
      {p.mini ? null : (
        <>
          <circle r={r - 2.5} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={0.6} />
          <path
            transform={`translate(${r * 0.55},${-r * 0.62}) scale(.55)`}
            d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1Z"
            fill="#fff"
            opacity={0.85}
          />
        </>
      )}
    </g>
  );
}

function detailedIcon(name: IconName, p: IconProps = {}): ReactNode {
  const base = illustratedIcon(name, p);
  switch (name) {
    case "coin":
      return (
        <g>
          {base}
          <circle
            r={13.2}
            fill="none"
            stroke="var(--gold-800)"
            strokeOpacity={0.7}
            strokeWidth={1.2}
            strokeDasharray="0.1 2.6"
            strokeLinecap="round"
          />
        </g>
      );
    case "ruby":
      return (
        <g>
          {base}
          <path
            d="M-10 -9 L-6 -4 M10 -9 L6 -4 M-6 -4 L-4 6 M6 -4 L4 6"
            stroke="#ffb3bc"
            strokeOpacity={0.6}
            strokeWidth={0.6}
          />
          <path d="M9 -16 l0.8 2 l2 0.8 l-2 0.8 l-0.8 2 l-0.8 -2 l-2 -0.8 l2 -0.8z" fill="#fff" />
        </g>
      );
    case "bag":
      return (
        <g>
          {base}
          <path
            d="M-11 6 Q0 10 11 6"
            fill="none"
            stroke="#8a7a68"
            strokeWidth={0.8}
            strokeDasharray="1.5 1.5"
          />
          <path d="M5 -8 Q9 -4 8 2" fill="none" stroke="var(--gold-400)" strokeWidth={1} />
        </g>
      );
    case "droplet":
      return (
        <g>
          {base}
          <circle r={9.5} fill="none" stroke="#000" strokeOpacity={0.15} strokeWidth={0.8} />
          <circle r={6} fill="none" stroke="#000" strokeOpacity={0.1} strokeWidth={0.8} />
        </g>
      );
    default:
      return base;
  }
}

function detailedTube(p: { reward: Reward | null; reached: boolean }): ReactNode {
  return (
    <g>
      {illustratedTube(p)}
      {p.reached ? (
        <g fill="none" stroke="#e3f1ea" strokeOpacity={0.8} strokeWidth={0.7}>
          <circle cx={-5} cy={26} r={1.6} />
          <circle cx={6} cy={18} r={1.1} />
          <circle cx={2} cy={30} r={1} />
        </g>
      ) : null}
      <path d="M-13 -36 H13" stroke="var(--ink-600)" strokeOpacity={0.4} strokeWidth={0.6} />
    </g>
  );
}

function detailedScoreTile(p: { n: number }): ReactNode {
  return (
    <g>
      {illustratedScoreTile(p)}
      <rect
        x={-14}
        y={-14}
        width={28}
        height={28}
        rx={2.5}
        fill="none"
        stroke="var(--parch-300)"
        strokeWidth={0.7}
        strokeDasharray="1.2 1.8"
      />
    </g>
  );
}

function detailedRat(): ReactNode {
  return (
    <g>
      {illustratedRat()}
      <path d="M8 -1 L11 -2 M8 0 L11 0.5 M8 1 L10.5 2.5" stroke="#3a2a1c" strokeWidth={0.35} />
      <path d="M-4 4 l-0.5 1.5 M2 4 l0.5 1.5" stroke="#3a2a1c" strokeWidth={0.7} />
    </g>
  );
}

function detailedDieFace(face: Reward): ReactNode {
  return (
    <g>
      {illustratedDieFace(face)}
      <rect
        x={-14}
        y={-14}
        width={28}
        height={28}
        rx={5}
        fill="none"
        stroke="#8a8378"
        strokeOpacity={0.5}
        strokeWidth={0.6}
      />
    </g>
  );
}

/** Gilded corner flourishes for cards and books. */
function corners(color: string): ReactNode {
  const flourish = (
    <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden>
      <path
        d="M2 18 V6 Q2 2 6 2 H18 M5 18 V9 Q5 5 9 5 H18 M8 12 Q8 8 12 8"
        fill="none"
        stroke={color}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <circle cx={12} cy={12} r={1.6} fill={color} />
    </svg>
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-1">
      {(
        [
          "",
          "scale-x-[-1] right-0",
          "scale-y-[-1] bottom-0",
          "scale-[-1] right-0 bottom-0",
        ] as const
      ).map((pos) => (
        <span key={pos || "tl"} className={`absolute ${pos}`}>
          {flourish}
        </span>
      ))}
    </div>
  );
}

const STARS = (
  <svg
    aria-hidden
    className="pointer-events-none absolute top-[52px] left-0 w-full"
    viewBox="0 0 180 120"
    height={120}
  >
    {(
      [
        [20, 20, 1],
        [158, 34, 0.8],
        [28, 96, 0.7],
        [150, 104, 1],
      ] as const
    ).map(([x, y, k]) => (
      <path
        key={`${x},${y}`}
        transform={`translate(${x},${y}) scale(${k})`}
        d="M0 -6 L1.5 -1.5 L6 0 L1.5 1.5 L0 6 L-1.5 1.5 L-6 0 L-1.5 -1.5Z"
        fill="#fff6d8"
        opacity={0.9}
      />
    ))}
  </svg>
);

function detailedFortuneCard(p: FortuneCardArt): ReactNode {
  return illustratedFortuneCard(p, {
    ornament: (
      <>
        {corners("#f5cf7a")}
        {STARS}
      </>
    ),
  });
}

function detailedRecipeBook(p: RecipeBookArt): ReactNode {
  return illustratedRecipeBook(p, {
    ornament: (
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {(["top-0 left-0", "top-0 right-0", "bottom-0 left-0", "bottom-0 right-0"] as const).map(
          (pos) => (
            <span
              key={pos}
              className={`absolute ${pos} block h-3.5 w-3.5 rounded-sm`}
              style={{
                background:
                  "radial-gradient(circle at 35% 30%,#fff0b8,var(--gold-400) 50%,var(--gold-800))",
                boxShadow: "0 1px 2px #0008",
              }}
            />
          ),
        )}
      </div>
    ),
  });
}

/** This look's own definitions (on top of the illustrated look's). */
export function detailedOwnDefs(): ReactNode {
  return (
    <defs>
      <pattern
        id="dt-hatch"
        width={3}
        height={3}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <path d="M0 0 V3" stroke="#1a1008" strokeWidth={0.7} />
      </pattern>
      <clipPath id="dt-lower-right">
        <path d="M-30 30 L30 -30 L40 40 Z" />
      </clipPath>
    </defs>
  );
}

function defs(): ReactNode {
  return (
    <>
      {illustratedPack.defs()}
      {detailedOwnDefs()}
    </>
  );
}

export const detailedPack: ArtPack = {
  ...illustratedPack,
  id: "detailed",
  defs,
  chip: detailedChip,
  icon: detailedIcon,
  cauldronBody: detailedCauldronBody,
  bubble: detailedBubble,
  tube: detailedTube,
  scoreTile: detailedScoreTile,
  rat: detailedRat,
  dieFace: detailedDieFace,
  fortuneCard: detailedFortuneCard,
  recipeBook: detailedRecipeBook,
};
