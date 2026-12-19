/** #/history — past games on this device and stats (PLAN.md Phase 18). */
import type { ChipColor } from "@brew/engine";
import { type ReactNode, useEffect, useState } from "react";
import { Button, ColorDot, Panel } from "../components/ui";
import { Chip } from "../game/Chip";
import { clearGames, type GameRecord, loadGames, statsOf } from "../history/history";
import { type StringKey, useT } from "../i18n";
import { href } from "../router";
import { Shell } from "./Shell";

function Stat({ label, value }: { label: string; value: string }): ReactNode {
  return (
    <div className="flex flex-col items-center rounded-xl bg-parch-200 px-3 py-2">
      <dt className="font-ui text-sm text-ink-600">{label}</dt>
      <dd className="m-0 font-ui text-2xl font-extrabold text-wood-900">{value}</dd>
    </div>
  );
}

export function HistoryList({ games }: { games: readonly GameRecord[] }): ReactNode {
  const { t, lang } = useT();
  const stats = statsOf(games);
  const fmt = (n: number | null, digits = 0) =>
    n === null
      ? "–"
      : n.toLocaleString(lang === "sv" ? "sv-SE" : "en-GB", { maximumFractionDigits: digits });
  const date = (ms: number) =>
    new Date(ms).toLocaleDateString(lang === "sv" ? "sv-SE" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  if (games.length === 0) return <p className="m-0 font-body text-base">{t("history.empty")}</p>;
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="stats-title">
        <h2 id="stats-title" className="m-0 mb-2 font-display text-2xl font-normal text-wood-900">
          {t("history.stats")}
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label={t("history.played")} value={fmt(stats.played)} />
          <Stat label={t("history.wins")} value={fmt(stats.wins)} />
          <Stat
            label={t("history.winRate")}
            value={stats.played ? `${fmt((100 * stats.wins) / stats.played)} %` : "–"}
          />
          <Stat label={t("history.best")} value={fmt(stats.best)} />
          <Stat label={t("history.average")} value={fmt(stats.average, 1)} />
          <Stat label={t("history.avgPlace")} value={fmt(stats.averagePlace, 1)} />
        </dl>
        {stats.favourites.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="font-ui text-base font-extrabold">{t("history.favourites")}:</span>
            {stats.favourites.map((f) => (
              <span key={f.color} className="flex items-center gap-1 font-ui">
                <Chip color={f.color as ChipColor} value={1} size={30} shadow={false} />
                <span>
                  {t(`ingredient.${f.color}` as StringKey)} ×{f.count}
                </span>
              </span>
            ))}
          </div>
        ) : null}
      </section>
      <section aria-labelledby="games-title">
        <h2 id="games-title" className="m-0 mb-2 font-display text-2xl font-normal text-wood-900">
          {t("history.title")}
        </h2>
        <ol className="m-0 flex list-none flex-col gap-2 p-0" data-testid="history-games">
          {games.map((g) => (
            <li key={g.id} className="rounded-xl bg-parch-200 px-3 py-2">
              <p className="m-0 font-ui text-sm text-ink-600">
                {t("history.game", { date: date(g.finishedAt), players: g.players.length })}
              </p>
              <ul className="m-0 flex list-none flex-col p-0 font-ui text-base">
                {g.players.map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <span className="w-8 font-extrabold">
                      {t(`end.place.${Math.min(p.place, 4)}` as StringKey)}
                    </span>
                    <ColorDot color={p.color} label="" size={3} />
                    <span className={`flex-1 ${p.id === g.me ? "font-extrabold" : ""}`}>
                      {p.name}
                      {p.id === g.me ? ` (${t("history.you")})` : ""}
                      {p.bot ? ` · ${t("bots.name")}` : ""}
                    </span>
                    <span className="font-extrabold">{t("end.points", { score: p.score })}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function HistoryPage(): ReactNode {
  const { t } = useT();
  const [games, setGames] = useState<GameRecord[] | null>(null);
  useEffect(() => {
    void loadGames().then(setGames);
  }, []);
  return (
    <Shell>
      <Panel title={t("history.title")}>
        <p className="m-0 mb-4 font-body text-sm text-ink-600">{t("history.note")}</p>
        {games ? <HistoryList games={games} /> : null}
        {games && games.length > 0 ? (
          <Button
            variant="secondary"
            className="mt-5"
            onClick={() => {
              if (!window.confirm(t("history.clearConfirm"))) return;
              void clearGames().then(() => setGames([]));
            }}
          >
            {t("history.clear")}
          </Button>
        ) : null}
        <a href={href("home")} className="mt-4 inline-block font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </Panel>
    </Shell>
  );
}
