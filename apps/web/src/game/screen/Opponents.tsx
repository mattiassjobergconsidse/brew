/**
 * The live opponent strip (STYLE_GUIDE §9): a mini cauldron per opponent with
 * their brewing state; tap one to see it full size.
 */
import type { GameEvent, PlayerColor, PlayerView, PublicPlayerView } from "@brew/engine";
import { type ReactNode, useEffect, useRef } from "react";
import { Button, ColorDot } from "../../components/ui";
import { type StringKey, useT } from "../../i18n";
import { Cauldron } from "../Cauldron";
import { Chip } from "../Chip";
import { Icon } from "../Icon";
import { WhiteGauge } from "../WhiteGauge";
import { type BrewState, brewState, freshPlacements } from "./model";

const BADGE: Record<BrewState, string> = {
  brewing: "bg-broth-700 text-parch-100",
  stopped: "bg-parch-300 text-wood-900",
  exploded: "bg-ruby text-parch-100",
  committed: "bg-gold-400 text-wood-900",
  idle: "",
};

export function StateBadge({ state }: { state: BrewState }): ReactNode {
  const { t } = useT();
  if (state === "idle") return null;
  return (
    <span
      data-state={state}
      className={`rounded-full px-2 font-ui text-xs font-extrabold leading-5 ${BADGE[state]}`}
    >
      {t(`badge.${state}` as StringKey)}
    </span>
  );
}

export function OpponentStrip({
  view,
  players,
  events,
  version,
  size = 84,
  scoringOf = () => null,
  onOpen,
}: {
  view: PlayerView;
  players: readonly PublicPlayerView[];
  events: readonly GameEvent[];
  version: number;
  size?: number;
  /** The scoring bubble per player during evaluation (gold glow). */
  scoringOf?: (player: string) => number | "ladle" | null;
  onOpen: (player: PublicPlayerView) => void;
}): ReactNode {
  const { t } = useT();
  if (players.length === 0) return null;
  return (
    <ul
      aria-label={t("game.opponents")}
      className="m-0 flex list-none justify-center gap-2 overflow-x-auto p-0 px-1 py-1"
    >
      {players.map((p) => {
        const state = brewState(view, p);
        return (
          <li key={p.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onOpen(p)}
              aria-label={
                state === "idle"
                  ? t("game.enlarge", { name: p.name })
                  : `${t("game.enlarge", { name: p.name })}, ${t(`badge.${state}` as StringKey)}`
              }
              className={`flex flex-col items-center rounded-xl bg-wood-900/60 p-1 text-parch-100 ${state === "exploded" ? "pot-dim" : ""}`}
            >
              <Cauldron
                rim={p.color as PlayerColor}
                name={p.name}
                variant="mini"
                size={size}
                chips={p.cauldron}
                droplet={p.droplet}
                ratStone={p.ratStone}
                fresh={freshPlacements(events, p.id)}
                freshKey={version}
                scoring={scoringOf(p.id)}
                ratKey={view.round}
              />
              <span className="flex max-w-24 items-center gap-1 font-ui text-sm font-extrabold">
                <ColorDot color={p.color as PlayerColor} label="" size={3} />
                <span className="truncate">{p.name}</span>
              </span>
              <span className="flex items-center gap-1 font-ui text-xs">
                <StateBadge state={state} />
                <span aria-hidden>
                  {p.whiteTotal}/{p.threshold > 30 ? "–" : p.threshold}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One opponent's board, full size, in a modal sheet. */
export function OpponentDialog({
  view,
  player,
  scoring = null,
  onClose,
}: {
  view: PlayerView;
  player: PublicPlayerView;
  scoring?: number | "ladle" | null;
  onClose: () => void;
}): ReactNode {
  const { t } = useT();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("cauldron.label", { name: player.name })}
      className="fixed inset-0 z-40 flex items-end justify-center bg-wood-900/70 p-2 sm:items-center"
    >
      <div className="parchment sheet-in flex max-h-full w-full max-w-md flex-col gap-2 overflow-y-auto p-4">
        <div className="flex items-center gap-2">
          <ColorDot color={player.color as PlayerColor} label="" />
          <h2 className="m-0 flex-1 font-display text-2xl font-normal text-wood-900">
            {player.name}
          </h2>
          <StateBadge state={brewState(view, player)} />
        </div>
        <div className="flex gap-4 font-ui text-lg font-extrabold">
          <span className="flex items-center gap-1">
            <Icon name="vp" size={24} count={player.score} />
            <span aria-hidden>{player.score}</span>
          </span>
          <span className="flex items-center gap-1">
            <Icon name="ruby" size={22} label={t("game.rubies", { count: player.rubies })} />
            <span aria-hidden>{player.rubies}</span>
          </span>
          <Icon
            name={player.flaskFull ? "flaskFull" : "flaskEmpty"}
            size={24}
            player={player.color as PlayerColor}
          />
        </div>
        <div className={player.exploded ? "pot-dim" : ""}>
          <Cauldron
            rim={player.color as PlayerColor}
            name={player.name}
            chips={player.cauldron}
            droplet={player.droplet}
            ratStone={player.ratStone}
            scoring={scoring}
          />
        </div>
        <div className="rounded-lg bg-wood-700 p-2">
          <WhiteGauge total={player.whiteTotal} limit={player.threshold} />
        </div>
        {player.setAside.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-ui text-base">{t("game.setAside")}:</span>
            {player.setAside.map((c) => (
              <Chip key={c.id} color={c.color} value={c.value} size={36} />
            ))}
          </div>
        ) : null}
        <Button ref={close} onClick={onClose} className="mt-1">
          {t("game.close")}
        </Button>
      </div>
    </div>
  );
}
