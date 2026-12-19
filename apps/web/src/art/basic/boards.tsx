/**
 * Basic pack: cauldron parts, test tubes, score tiles, fortune cards and
 * recipe books (STYLE_GUIDE §6). Positions come from layout.ts; these only
 * draw at the anchors they're given.
 */

import type { TrackSpace } from "@brew/content";
import type { PlayerColor, Reward } from "@brew/engine";
import type { ReactNode } from "react";
import type { FortuneCardArt, RecipeBookArt } from "../types";
import { basicChip } from "./chips";
import { basicIcon } from "./icons";

const numeral = {
  fontFamily: "Alegreya Sans, sans-serif",
  fontWeight: 800,
  fontStyle: "italic",
  textAnchor: "middle",
} as const;

export function basicCauldronBody({ rim, mini }: { rim: PlayerColor; mini: boolean }): ReactNode {
  return (
    <g>
      <circle r={228} fill={`var(--p-${rim})`} />
      {mini ? null : (
        <circle r={228} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={3} />
      )}
      <circle r={217} fill="#1c2a4a" />
      <circle r={212} fill="url(#basic-broth)" />
      {mini ? null : <circle r={212} fill="url(#basic-bubbles)" opacity={0.5} />}
    </g>
  );
}

export function basicBubble({
  space,
  radius,
  glow,
  mini,
}: {
  space: TrackSpace;
  radius: number;
  glow: boolean;
  mini: boolean;
}): ReactNode {
  return (
    <g>
      {glow ? (
        <circle
          r={radius + 5}
          fill="none"
          stroke="var(--gold-300)"
          strokeWidth={5}
          filter="url(#basic-glow)"
        />
      ) : null}
      <circle r={radius} fill="var(--broth-300)" stroke="var(--broth-900)" strokeWidth={1.2} />
      <circle cx={-4} cy={-4} r={radius * 0.35} fill="#fff" opacity={0.35} />
      {mini ? null : (
        <>
          <text
            y={space.vp ? -1 : 4}
            {...numeral}
            fontSize={space.index < 6 ? 13 : 11}
            fill="#fff"
            stroke="var(--broth-900)"
            strokeWidth={0.8}
            paintOrder="stroke"
          >
            {space.coins}
          </text>
          {space.vp ? (
            <g>
              <rect
                x={-6}
                y={2}
                width={12}
                height={9}
                rx={1.5}
                fill="var(--parch-200)"
                stroke="var(--ink-600)"
                strokeWidth={0.6}
              />
              <text y={9.6} {...numeral} fontStyle="normal" fontSize={7.5} fill="var(--ink-900)">
                {space.vp}
              </text>
            </g>
          ) : null}
        </>
      )}
      {space.ruby ? (
        <path
          d={`M${radius - 3} ${-radius + 1} l3 -3 l3 3 l-3 4z`}
          fill="var(--ruby)"
          stroke="#5a0010"
          strokeWidth={0.5}
        />
      ) : null}
    </g>
  );
}

export function basicLadle({
  coins,
  vp,
  glow,
  mini,
}: {
  coins: number;
  vp: number;
  glow: boolean;
  mini: boolean;
}): ReactNode {
  return (
    <g>
      {glow ? (
        <rect
          x={-21}
          y={-17}
          width={42}
          height={34}
          rx={9}
          fill="none"
          stroke="var(--gold-300)"
          strokeWidth={5}
          filter="url(#basic-glow)"
        />
      ) : null}
      <rect
        x={-16}
        y={-12}
        width={32}
        height={24}
        rx={6}
        fill="var(--wood-500)"
        stroke="var(--wood-900)"
      />
      {mini ? null : (
        <>
          <text y={-1} {...numeral} fontSize={11} fill="#fff">
            {coins}
          </text>
          <text y={9} {...numeral} fontStyle="normal" fontSize={8} fill="var(--parch-100)">
            {vp} VP
          </text>
        </>
      )}
    </g>
  );
}

function rewardGlyph(reward: Reward): ReactNode {
  switch (reward.kind) {
    case "ruby":
      return <g transform="scale(.65)">{basicIcon("ruby")}</g>;
    case "vp":
      return <g transform="scale(.7)">{basicIcon("vp", { count: reward.amount })}</g>;
    case "droplet":
      return <g transform="scale(.6)">{basicIcon("droplet")}</g>;
    case "chip":
      return (
        <g transform="scale(.42)">{basicChip({ color: reward.color, value: reward.value })}</g>
      );
  }
}

/** A glass test tube (box ±20 × ±50) holding its reward. */
export function basicTube({
  reward,
  reached,
}: {
  reward: Reward | null;
  reached: boolean;
}): ReactNode {
  return (
    <g>
      <path
        d="M-13 -44 H13 V30 A13 13 0 0 1 -13 30 Z"
        fill={reached ? "var(--broth-300)" : "#e8f2f4"}
        fillOpacity={reached ? 0.9 : 0.75}
        stroke="var(--ink-600)"
        strokeWidth={1.4}
      />
      <rect
        x={-16}
        y={-48}
        width={32}
        height={6}
        rx={2}
        fill="var(--wood-500)"
        stroke="var(--wood-900)"
      />
      <path
        d="M-8 -36 V24"
        stroke="#fff"
        strokeOpacity={0.6}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <g transform="translate(0,14)">{reward ? rewardGlyph(reward) : null}</g>
    </g>
  );
}

export function basicScoreTile({ n }: { n: number }): ReactNode {
  const tens = n % 10 === 0;
  return (
    <g>
      <rect
        x={-17}
        y={-17}
        width={34}
        height={34}
        rx={4}
        fill={tens ? "var(--parch-200)" : "var(--parch-100)"}
        stroke="var(--parch-300)"
        strokeWidth={1.5}
      />
      <text y={6} {...numeral} fontSize={tens ? 16 : 14} fill="var(--ink-900)">
        {n}
      </text>
    </g>
  );
}

/** A small original rat (box ±10), marking the rat-tail gaps on the score track. */
export function basicRat(): ReactNode {
  return (
    <g stroke="var(--ink-900)" strokeWidth={1} fill="#8b7b6b">
      <path d="M-7 3 Q-7 -4 0 -5 Q6 -5 8 0 Q6 4 -2 4Z" />
      <circle cx={5} cy={-4} r={1.8} fill="#c8a8a0" />
      <circle cx={6} cy={-1} r={0.7} fill="var(--ink-900)" stroke="none" />
      <path d="M-7 3 Q-11 5 -9 9 Q-7 10 -10 10" fill="none" strokeWidth={1.2} />
    </g>
  );
}

const FAMILY = {
  beforeRound: {
    frame: "linear-gradient(160deg,#c9a6ee,var(--fort-before))",
    orb: "radial-gradient(circle at 40% 35%,#fff,var(--fort-before-bg) 60%,#c8b0e6)",
  },
  duringRound: {
    frame: "linear-gradient(160deg,#a8d4f2,var(--fort-during))",
    orb: "radial-gradient(circle at 40% 35%,#fff,var(--fort-during-bg) 60%,#a9cde8)",
  },
} as const;

/** A fortune card: a crystal-ball orb with the text, a parchment ribbon with the name. */
export function basicFortuneCard({ timing, title, text, timingLabel }: FortuneCardArt): ReactNode {
  const f = FAMILY[timing];
  return (
    <div
      className="flex h-[260px] w-[180px] flex-col justify-between rounded-xl border-[3px] border-wood-900 p-2.5 shadow-lg"
      style={{ background: f.frame }}
    >
      <span className="text-center font-ui text-xs font-extrabold uppercase tracking-wide text-ink-900">
        {timingLabel}
      </span>
      <div
        className="mx-1 my-1.5 flex flex-1 items-center justify-center p-3 text-center font-body text-[13px] leading-snug font-bold text-ink-900"
        style={{ background: f.orb, borderRadius: "50% / 45%" }}
      >
        {text}
      </div>
      <div className="rounded-md bg-parch-200 px-1 py-1 text-center font-display text-lg leading-tight text-wood-900">
        {title}
      </div>
    </div>
  );
}

/** A recipe book: an open book with prices per value on the left, the effect on the right; bookmarks = set. */
export function basicRecipeBook({
  color,
  set,
  title,
  summary,
  pricesLabel,
  prices,
  chip,
}: RecipeBookArt): ReactNode {
  return (
    <div className="relative w-[300px] pt-3">
      {set ? (
        <div className="absolute top-0 right-6 flex gap-1" aria-hidden>
          {["m1", "m2", "m3", "m4"].slice(0, set).map((mark) => (
            <span
              key={mark}
              className="block h-6 w-2.5 rounded-b-sm"
              style={{ background: `var(--chip-${color})`, boxShadow: "0 1px 2px #0006" }}
            />
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-[110px_1fr] overflow-hidden rounded-lg border-[3px] border-wood-900 bg-parch-100 shadow-lg">
        <div className="flex flex-col gap-1 border-r-2 border-parch-300 bg-parch-200 p-2">
          <span className="font-ui text-xs font-extrabold uppercase tracking-wide text-ink-600">
            {pricesLabel}
          </span>
          {prices.map(({ value, price }) => (
            <span key={value} className="flex items-center gap-1.5">
              <svg viewBox="-34 -34 68 68" width={30} height={30} aria-hidden>
                {chip(value)}
              </svg>
              <span className="font-ui text-lg font-extrabold text-ink-900 italic">{price}</span>
              {basicCoinInline()}
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-1 p-3">
          <span className="font-display text-lg leading-tight text-wood-900">{title}</span>
          <span className="font-body text-sm leading-snug text-ink-900">{summary}</span>
        </div>
      </div>
    </div>
  );
}

function basicCoinInline(): ReactNode {
  return (
    <svg viewBox="-20 -20 40 40" width={16} height={16} aria-hidden>
      {basicIcon("coin")}
    </svg>
  );
}
