/**
 * Illustrated pack: test tubes, score tiles, the rat, die faces, fortune
 * cards and recipe books (Phase 19). Same boxes and sizes as the basic pack.
 */
import type { Reward } from "@brew/engine";
import type { CSSProperties, ReactNode } from "react";
import { basicDieGlyph } from "../basic/icons";
import type { FortuneCardArt, RecipeBookArt } from "../types";
import { illustratedChip } from "./chips";
import { illustratedIcon } from "./icons";

const INK = "#3a2a1c";
const numeral = {
  fontFamily: "Alegreya Sans, sans-serif",
  fontWeight: 800,
  fontStyle: "italic",
  textAnchor: "middle",
} as const;

function rewardGlyph(reward: Reward): ReactNode {
  switch (reward.kind) {
    case "ruby":
      return <g transform="scale(.65)">{illustratedIcon("ruby")}</g>;
    case "vp":
      return <g transform="scale(.7)">{illustratedIcon("vp", { count: reward.amount })}</g>;
    case "droplet":
      return <g transform="scale(.6)">{illustratedIcon("droplet")}</g>;
    case "chip":
      return (
        <g transform="scale(.42)">
          {illustratedChip({ color: reward.color, value: reward.value })}
        </g>
      );
  }
}

/** A glass test tube with a cork (box ±20 × ±50); reached tubes glow with broth. */
export function illustratedTube({
  reward,
  reached,
}: {
  reward: Reward | null;
  reached: boolean;
}): ReactNode {
  return (
    <g>
      <ellipse cy={44} rx={14} ry={3} fill="#000" opacity={0.25} />
      <path
        d="M-13 -42 H13 V30 A13 13 0 0 1 -13 30 Z"
        fill={reached ? "url(#ill-tube-full)" : "url(#ill-glass)"}
        stroke="var(--ink-600)"
        strokeWidth={1.3}
      />
      {reached ? (
        <path d="M-12.4 -6 Q0 -9 12.4 -6" fill="none" stroke="#e3f1ea" strokeWidth={1.2} />
      ) : null}
      <path
        d="M-15 -49 H15 L13 -41 H-13Z"
        fill="url(#ill-cork)"
        stroke="var(--wood-900)"
        strokeWidth={1.2}
      />
      <path d="M-11 -46 h4 M-2 -47 h5 M7 -45 h3" stroke="#6b4428" strokeWidth={0.8} />
      <path
        d="M-8 -36 V26"
        stroke="#fff"
        strokeOpacity={0.75}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <path
        d="M8 -30 V0"
        stroke="#fff"
        strokeOpacity={0.3}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <g transform="translate(0,14)">{reward ? rewardGlyph(reward) : null}</g>
    </g>
  );
}

/** A parchment score tile (box ±18); every tenth has a gold edge. */
export function illustratedScoreTile({ n }: { n: number }): ReactNode {
  const tens = n % 10 === 0;
  return (
    <g>
      <rect x={-16} y={-15} width={34} height={34} rx={4} fill="#000" opacity={0.18} />
      <rect
        x={-17}
        y={-17}
        width={34}
        height={34}
        rx={4}
        fill="url(#ill-parch)"
        stroke={tens ? "var(--gold-600)" : "var(--parch-300)"}
        strokeWidth={tens ? 2 : 1.4}
      />
      <path d="M-14 -14 H14" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.2} />
      <text y={6} {...numeral} fontSize={tens ? 16 : 14} fill="var(--ink-900)">
        {n}
      </text>
    </g>
  );
}

/** A small, shaded rat (box ±10). */
export function illustratedRat(): ReactNode {
  return (
    <g stroke={INK} strokeWidth={0.8} strokeLinejoin="round">
      <path d="M-7 3 Q-11 5 -9 9 Q-7 10 -10 10" fill="none" stroke="#c8a8a0" strokeWidth={1.2} />
      <path d="M-7 3 Q-7 -4 0 -5 Q6 -5 8.5 0 Q6 4 -2 4Z" fill="url(#ill-fur)" />
      <circle cx={4.5} cy={-4.2} r={2} fill="#d8b4ac" />
      <circle cx={6} cy={-1} r={0.8} fill={INK} stroke="none" />
      <circle cx={8.6} cy={0} r={0.6} fill="#d07a80" stroke="none" />
      <path d="M-3 -3 Q0 -4.5 3 -4" fill="none" stroke="#fff" strokeOpacity={0.6} />
    </g>
  );
}

/** A cream die with a bevel (box ±20). */
export function illustratedDieBody(face: ReactNode): ReactNode {
  return (
    <g>
      <rect x={-16} y={-15} width={34} height={34} rx={7} fill="#000" opacity={0.22} />
      <rect
        x={-17}
        y={-17}
        width={34}
        height={34}
        rx={7}
        fill="url(#ill-ivory)"
        stroke="#8a8378"
        strokeWidth={1.3}
      />
      <path d="M-12 -14 H10" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
      {face}
    </g>
  );
}

export function illustratedDieFace(face: Reward): ReactNode {
  return illustratedDieBody(
    face.kind === "chip" ? (
      <g transform="scale(.42)">{illustratedChip({ color: face.color, value: face.value })}</g>
    ) : (
      basicDieGlyph(face)
    ),
  );
}

const FAMILY = {
  beforeRound: {
    a: "#d9bff4",
    b: "var(--fort-before)",
    c: "#5a3a86",
    orb: "var(--fort-before-bg)",
    rim: "#c8b0e6",
  },
  duringRound: {
    a: "#c4e3f8",
    b: "var(--fort-during)",
    c: "#245f8a",
    orb: "var(--fort-during-bg)",
    rim: "#a9cde8",
  },
} as const;

/** Extra styling a look can add to cards and books (B adds ornaments, C texture). */
export interface CardFinish {
  readonly frame?: string;
  readonly paper?: string;
  readonly ornament?: ReactNode;
}

/** A fortune card: a carved frame, a glass orb on a stand, a parchment ribbon. */
export function illustratedFortuneCard(
  { timing, title, text, timingLabel }: FortuneCardArt,
  finish: CardFinish = {},
): ReactNode {
  const f = FAMILY[timing];
  const frame: CSSProperties = {
    background: `${finish.frame ? `${finish.frame},` : ""}linear-gradient(160deg,${f.a},${f.b} 55%,${f.c})`,
    boxShadow: "inset 0 0 0 2px #f5cf7a99, inset 0 2px 6px #fff8, 0 6px 14px #0007",
  };
  return (
    <div
      className="relative flex h-[260px] w-[180px] flex-col justify-between rounded-xl border-[3px] border-wood-900 p-2.5"
      style={frame}
    >
      {finish.ornament}
      <span
        className="mx-auto rounded-full px-3 py-0.5 text-center font-ui text-xs font-extrabold uppercase tracking-wide text-ink-900"
        style={{
          background: `${finish.paper ? `${finish.paper},` : ""}linear-gradient(var(--parch-100),var(--parch-300))`,
          boxShadow: "0 1px 2px #0005",
        }}
      >
        {timingLabel}
      </span>
      <div className="relative mx-1 my-1.5 flex flex-1 flex-col items-center">
        <div
          className="flex w-full flex-1 items-center justify-center p-3 text-center font-body text-[13px] leading-snug font-bold text-ink-900"
          style={{
            background: `radial-gradient(circle at 32% 24%,#fff 0 10%,transparent 26%),radial-gradient(circle at 45% 40%,#fff,${f.orb} 58%,${f.rim})`,
            borderRadius: "50% / 45%",
            boxShadow: `inset 0 -8px 16px ${f.rim}, inset 0 0 0 1.5px #ffffffaa, 0 3px 6px #0005`,
          }}
        >
          {text}
        </div>
        <div
          aria-hidden
          className="-mt-1 h-2.5 w-16 rounded-b-lg"
          style={{
            background: "linear-gradient(#c99a68,var(--wood-700))",
            boxShadow: "0 2px 3px #0006",
          }}
        />
      </div>
      <div
        className="px-3 py-1 text-center font-display text-lg leading-tight text-wood-900"
        style={{
          background: `${finish.paper ? `${finish.paper},` : ""}linear-gradient(var(--parch-100),var(--parch-200) 60%,var(--parch-300))`,
          clipPath: "polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%)",
        }}
      >
        {title}
      </div>
    </div>
  );
}

/** A recipe book: a leather cover, pages shaded toward the spine, ribbon bookmarks. */
export function illustratedRecipeBook(
  { color, set, title, summary, pricesLabel, prices, chip }: RecipeBookArt,
  finish: CardFinish = {},
): ReactNode {
  const paper = (g: string) => `${finish.paper ? `${finish.paper},` : ""}${g}`;
  return (
    <div className="relative w-[300px] pt-3">
      {set ? (
        <div className="absolute top-0 right-6 z-10 flex gap-1" aria-hidden>
          {["m1", "m2", "m3", "m4"].slice(0, set).map((mark) => (
            <span
              key={mark}
              className="block h-7 w-2.5"
              style={{
                background: `linear-gradient(90deg,var(--chip-${color}),#fff6 45%,var(--chip-${color}) 60%)`,
                clipPath: "polygon(0 0,100% 0,100% 100%,50% 82%,0 100%)",
                filter: "drop-shadow(0 1px 1px #0008)",
              }}
            />
          ))}
        </div>
      ) : null}
      <div
        className="relative rounded-lg p-[5px]"
        style={{
          background: `${finish.frame ? `${finish.frame},` : ""}linear-gradient(150deg,#8a5a34,#5a3518 60%,#3b2516)`,
          boxShadow: "0 6px 14px #0007, inset 0 1px 0 #c99a68",
        }}
      >
        {finish.ornament}
        <div className="grid grid-cols-[110px_1fr] overflow-hidden rounded-md">
          <div
            className="flex flex-col gap-1 p-2"
            style={{
              background: paper(
                "linear-gradient(90deg,var(--parch-200),var(--parch-100) 70%,#d2bb98)",
              ),
            }}
          >
            <span className="font-ui text-xs font-extrabold uppercase tracking-wide text-ink-600">
              {pricesLabel}
            </span>
            {prices.map(({ value, price }) => (
              <span key={value} className="flex items-center gap-1.5">
                <svg viewBox="-34 -34 68 68" width={30} height={30} aria-hidden>
                  {chip(value)}
                </svg>
                <span className="font-ui text-lg font-extrabold text-ink-900 italic">{price}</span>
                <svg viewBox="-20 -20 40 40" width={16} height={16} aria-hidden>
                  {illustratedIcon("coin")}
                </svg>
              </span>
            ))}
          </div>
          <div
            className="flex flex-col gap-1 p-3"
            style={{
              background: paper(
                "linear-gradient(90deg,#d2bb98,var(--parch-100) 22%,var(--parch-100))",
              ),
            }}
          >
            <span className="font-display text-lg leading-tight text-wood-900">{title}</span>
            <span className="font-body text-sm leading-snug text-ink-900">{summary}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
