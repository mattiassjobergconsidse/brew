/**
 * The score track (STYLE_GUIDE §6): parchment tiles 0–50 with a small rat at
 * each rat-tail gap (R-RAT-3) and player markers. Past 50 a player's marker
 * goes round again and their seal shows its 50 side.
 */
import { RAT_TAIL_GAPS, SCORE_LAP } from "@brew/content";
import type { PlayerColor } from "@brew/engine";
import type { ReactNode } from "react";
import { useArt } from "../art/context";
import { useT } from "../i18n";

export interface ScoreMarker {
  readonly name: string;
  readonly color: PlayerColor;
  readonly score: number;
}

const GAPS = new Set(RAT_TAIL_GAPS);

export function ScoreTrack({ players }: { players: readonly ScoreMarker[] }): ReactNode {
  const art = useArt();
  const { t } = useT();
  const tiles = Array.from({ length: SCORE_LAP + 1 }, (_, n) => n);
  return (
    <figure className="m-0" aria-label={t("score.label")}>
      <ul className="m-0 mb-2 flex list-none flex-wrap gap-3 p-0 font-ui text-base">
        {players.map((p) => (
          <li key={p.name} className="flex items-center gap-1.5">
            <svg viewBox="-20 -20 40 40" width={22} height={22} aria-hidden>
              {art.icon(p.score >= SCORE_LAP ? "seal50" : "seal0")}
            </svg>
            <span
              className="inline-block h-3 w-3 rounded-full border border-wood-900"
              style={{ background: `var(--p-${p.color})` }}
            />
            {t("score.player", { name: p.name, score: p.score })}
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(34px,1fr))] gap-1" aria-hidden>
        {tiles.map((n) => {
          const here = players.filter(
            (p) => p.score % SCORE_LAP === n || (n === SCORE_LAP && p.score === SCORE_LAP),
          );
          return (
            <svg
              key={n}
              aria-hidden
              viewBox="-18 -18 36 36"
              className="aspect-square w-full overflow-visible"
            >
              {art.scoreTile({ n })}
              {GAPS.has(n) ? <g transform="translate(15,13) scale(.55)">{art.rat()}</g> : null}
              {here.map((p, i) => (
                <circle
                  key={p.name}
                  cx={-9 + (i % 2) * 18}
                  cy={i < 2 ? -10 : 10}
                  r={5}
                  fill={`var(--p-${p.color})`}
                  stroke="var(--wood-900)"
                  strokeWidth={1.5}
                />
              ))}
            </svg>
          );
        })}
      </div>
    </figure>
  );
}
