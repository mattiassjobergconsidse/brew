/**
 * Round start banner (lamp, fortune card, rat tails), the scoreboard and the
 * end screen (Phase 11).
 */
import { type BaseTableView, type FortuneId, type GameResultEntry, STEP } from "@brew/content";
import type { PlayerColor, PlayerView, PublicPlayerView } from "@brew/engine";
import { type ReactNode, useEffect, useRef } from "react";
import { Button, ColorDot } from "../../components/ui";
import { type StringKey, useT } from "../../i18n";
import { href } from "../../router";
import { FortuneCard } from "../FortuneCard";
import { Icon } from "../Icon";
import { lampText } from "./StatusBar";

/** Seconds before the round banner closes by itself. */
export const BANNER_SECONDS = 8;

export function RoundBanner({
  view,
  table,
  onClose,
}: {
  view: PlayerView;
  table: BaseTableView | null;
  onClose: () => void;
}): ReactNode {
  const { t } = useT();
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    go.current?.focus();
    const timer = setTimeout(onClose, BANNER_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [onClose]);
  const tails = view.players.filter((p) => (table?.ratTails[p.id] ?? 0) > 0);
  // Rat tails are counted in the rats step; before it (a fortune card still asking) they're last round's.
  const before = [STEP.lamp.id, STEP.fortune.id, STEP.rats.id] as readonly string[];
  const ratsKnown = !before.includes(view.step?.id ?? "");
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-wood-900/75 p-3"
      data-testid="round-banner"
    >
      <div className="parchment sheet-in flex max-h-full w-full max-w-md flex-col items-center gap-3 overflow-y-auto p-5 text-center [&>*]:shrink-0">
        <Icon name="lamp" size={48} label="" />
        <h2 id="round-title" className="m-0 font-display text-4xl font-normal text-wood-900">
          {t("round.title", { round: view.round })}
        </h2>
        <p className="m-0 font-ui text-base">{lampText(t, view.round)}</p>
        {table?.fortune ? (
          <div className="flex flex-col items-center gap-1">
            <span className="font-ui text-sm font-extrabold text-ink-600">
              {t("round.fortune")}
            </span>
            <FortuneCard id={table.fortune as FortuneId} />
          </div>
        ) : null}
        <div className={`flex flex-col items-center gap-1 ${ratsKnown ? "" : "hidden"}`}>
          <span className="font-ui text-sm font-extrabold text-ink-600">{t("round.ratTails")}</span>
          {tails.length === 0 ? (
            <p className="m-0 font-body text-sm">{t("round.ratTailsNone")}</p>
          ) : (
            <>
              <ul className="m-0 flex list-none flex-wrap justify-center gap-3 p-0 font-ui text-base">
                {tails.map((p) => (
                  <li key={p.id} className="flex items-center gap-1">
                    <Icon name="ratStone" size={22} player={p.color as PlayerColor} label="" />
                    {t("round.ratTailsOne", { name: p.name, count: table?.ratTails[p.id] ?? 0 })}
                  </li>
                ))}
              </ul>
              <p className="m-0 font-body text-sm text-ink-600">{t("round.ratNote")}</p>
            </>
          )}
        </div>
        <Button ref={go} onClick={onClose} className="w-full">
          {t("round.go")}
        </Button>
      </div>
    </div>
  );
}

export function Scoreboard({ players }: { players: readonly PublicPlayerView[] }): ReactNode {
  const { t } = useT();
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return (
    <table className="w-full border-collapse font-ui text-sm" aria-label={t("board.title")}>
      <thead>
        <tr className="text-left text-ink-600">
          <th className="py-1 font-extrabold">{t("board.player")}</th>
          <th className="py-1 text-right font-extrabold">{t("board.score")}</th>
          <th className="py-1 text-right font-extrabold">{t("board.rubies")}</th>
          <th className="py-1 text-right font-extrabold">{t("board.bag")}</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((p) => (
          <tr key={p.id} className="border-t border-parch-300">
            <td className="py-1">
              <span className="flex items-center gap-1.5">
                <ColorDot color={p.color as PlayerColor} label="" size={3} />
                {p.name}
              </span>
            </td>
            <td className="py-1 text-right font-extrabold">{p.score}</td>
            <td className="py-1 text-right">{p.rubies}</td>
            <td className="py-1 text-right">{p.bagSize + p.cauldron.length + p.setAside.length}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Do tied scores in the result differ in place (decided by the last pot)? Shared? */
export function tieNotes(result: readonly GameResultEntry[]): { broken: boolean; shared: boolean } {
  let broken = false;
  let shared = false;
  for (const a of result)
    for (const b of result) {
      if (a === b || a.score !== b.score) continue;
      if (a.place === b.place) shared = true;
      else broken = true;
    }
  return { broken, shared };
}

export function EndScreen({
  view,
  table,
  rubyVP,
  isHost,
  onPlayAgain,
}: {
  view: PlayerView;
  table: BaseTableView | null;
  /** VP each player got from leftover rubies at the end (from this device's log). */
  rubyVP: Readonly<Record<string, number>>;
  isHost: boolean;
  onPlayAgain: () => void;
}): ReactNode {
  const { t } = useT();
  const result: readonly GameResultEntry[] =
    table?.result ??
    [...view.players]
      .sort((a, b) => b.score - a.score)
      .map((p, i) => ({ player: p.id, score: p.score, place: i + 1 }));
  const byId = (id: string) => view.players.find((p) => p.id === id);
  const winners = result.filter((r) => r.place === 1).map((r) => byId(r.player)?.name ?? "?");
  const notes = tieNotes(result);
  return (
    <section
      aria-labelledby="end-title"
      className="parchment sheet-in flex flex-col gap-3 p-4"
      data-testid="end-screen"
    >
      <h2 id="end-title" className="m-0 font-display text-3xl font-normal text-wood-900">
        {t("end.title")}
      </h2>
      <p className="m-0 font-display text-3xl text-gold-800">
        {winners.length === 1
          ? t("end.winner", { name: winners[0] as string })
          : t("end.winners", { names: winners.join(", ") })}
      </p>
      <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
        {result.map((r) => {
          const p = byId(r.player);
          const space = table?.scoring?.[r.player]?.space;
          const pot = space
            ? space.kind === "ladle"
              ? t("eval.ladle")
              : t("end.lastPot", { index: space.index })
            : "";
          return (
            <li
              key={r.player}
              className={`flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 font-ui ${
                r.place === 1 ? "bg-gold-300" : "bg-parch-200"
              }`}
            >
              <span className="w-10 font-extrabold">
                {t(`end.place.${Math.min(r.place, 4)}` as StringKey)}
              </span>
              <ColorDot color={(p?.color ?? null) as PlayerColor | null} label="" size={4} />
              <span className="flex-1 text-lg font-extrabold">{p?.name}</span>
              <span className="text-lg font-extrabold">{t("end.points", { score: r.score })}</span>
              <span className="w-full pl-12 text-xs text-ink-600">
                {[pot, rubyVP[r.player] ? t("end.rubyVP", { count: rubyVP[r.player] ?? 0 }) : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          );
        })}
      </ol>
      {notes.broken ? <p className="m-0 font-body text-sm">{t("end.tieBreak")}</p> : null}
      {notes.shared ? <p className="m-0 font-body text-sm">{t("end.shared")}</p> : null}
      {isHost ? (
        <div className="flex flex-col gap-1">
          <Button onClick={onPlayAgain}>{t("end.again")}</Button>
          <p className="m-0 font-body text-sm text-ink-600">{t("end.againNote")}</p>
        </div>
      ) : (
        <p className="m-0 font-body text-sm text-ink-600">{t("end.waitHost")}</p>
      )}
      <p className="m-0 flex flex-wrap gap-4">
        <a href={href("history")} className="font-ui font-extrabold text-gold-800">
          {t("history.link")}
        </a>
        <a href={href("home")} className="font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </p>
    </section>
  );
}
