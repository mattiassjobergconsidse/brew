/** The game screen's top bar (STYLE_GUIDE §9): round and lamp, VP, rubies, flask, menu. */
import { LAMPS } from "@brew/content";
import type { PlayerColor, PlayerView, PublicPlayerView, RoundNumber } from "@brew/engine";
import type { ReactNode } from "react";
import { type StringKey, type Translate, useT } from "../../i18n";
import { chipLabel } from "../Chip";
import { Icon } from "../Icon";

export function lampText(t: Translate, round: number): string {
  const effects = LAMPS[round as RoundNumber] ?? [];
  const parts = effects.map((e) => {
    switch (e.kind) {
      case "bookEntersPlay":
        return t("lamp.bookEntersPlay", { ingredient: t(`ingredient.${e.color}` as StringKey) });
      case "everyoneGainsChip":
        return t("lamp.everyoneGainsChip", { chip: chipLabel(t, e.color, e.value) });
      case "finalRound":
        return t("lamp.finalRound");
      default:
        return "";
    }
  });
  return t("game.lamp", { round, effect: parts.filter(Boolean).join(", ") || t("lamp.none") });
}

/**
 * The round's lamp (drawn by the art pack) with the round number; the start
 * player's marker sits on its corner so it takes no room in the bar.
 */
function Lamp({
  round,
  label,
  start,
}: {
  round: number;
  label: string;
  start: ReactNode;
}): ReactNode {
  return (
    <span className="relative inline-flex shrink-0 items-center" title={label}>
      <Icon name="lamp" size={30} label={label} />
      {start}
      <span
        aria-hidden
        className="absolute -right-1 -bottom-1 rounded-full bg-wood-900 px-1 font-ui text-xs font-extrabold text-gold-300"
      >
        {round}
      </span>
    </span>
  );
}

export function StatusBar({
  view,
  me,
  menu,
}: {
  view: PlayerView;
  me: PublicPlayerView | null;
  menu: ReactNode;
}): ReactNode {
  const { t } = useT();
  const startPlayer = me && view.startPlayer === me.id;
  return (
    <header className="flex items-center gap-1.5 rounded-b-2xl bg-wood-900/90 px-2 py-1.5 text-parch-100 shadow-md sm:gap-4 sm:px-3">
      <Lamp
        round={view.round}
        label={lampText(t, view.round)}
        start={
          startPlayer ? (
            <span
              role="img"
              aria-label={t("game.startPlayer")}
              title={t("game.startPlayer")}
              className="absolute -top-1.5 -left-1.5 rounded-full bg-gold-400 px-1 font-ui text-[10px] leading-4 font-extrabold text-wood-900 shadow"
            >
              {t("game.startShort")}
            </span>
          ) : null
        }
      />
      <h1 className="m-0 min-w-0 whitespace-nowrap font-ui text-base font-extrabold sm:text-lg">
        {/* Very narrow phones show "1/9"; screen readers always hear the full text. */}
        <span className="max-[369px]:sr-only">
          {t("game.round", { round: view.round, rounds: view.rounds })}
        </span>
        <span aria-hidden className="hidden max-[369px]:inline">
          {view.round}/{view.rounds}
        </span>
      </h1>
      <span className="flex-1" />
      {me ? (
        <ul className="m-0 flex list-none items-center gap-1.5 p-0 font-ui text-lg font-extrabold sm:gap-3">
          <li className="flex items-center gap-0.5" data-testid="my-score">
            <Icon name="vp" size={26} count={me.score} />
            <span aria-hidden>{me.score}</span>
          </li>
          <li className="flex items-center gap-0.5">
            <Icon name="ruby" size={24} label={t("game.rubies", { count: me.rubies })} />
            <span aria-hidden>{me.rubies}</span>
          </li>
          <li className="flex items-center">
            <Icon
              name={me.flaskFull ? "flaskFull" : "flaskEmpty"}
              size={26}
              player={me.color as PlayerColor}
            />
          </li>
        </ul>
      ) : null}
      {menu}
    </header>
  );
}
