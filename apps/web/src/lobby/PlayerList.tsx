/**
 * The players in seat order. For the host: drag a row by its handle (or use
 * the arrow buttons) to change the order, and remove players who left.
 */
import type { PlayerId } from "@brew/engine";
import type { LobbyPlayer } from "@brew/protocol";
import { type PointerEvent, type ReactNode, useRef, useState } from "react";
import { ColorDot, StatusDot } from "../components/ui";
import { type StringKey, useT } from "../i18n";
import { moved, slotAt } from "./reorder";

export function PlayerList({
  players,
  me,
  editable,
  onReorder,
  onKick,
}: {
  players: readonly LobbyPlayer[];
  me: PlayerId | null;
  editable: boolean;
  onReorder?: (order: PlayerId[]) => void;
  onKick?: (player: PlayerId) => void;
}): ReactNode {
  const { t } = useT();
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);

  const ids = players.map((p) => p.id);
  const shown = drag ? moved(players, drag.from, drag.to) : players;

  const middles = () =>
    [...(list.current?.children ?? [])].map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    });
  const start = (i: number) => (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: i, to: i });
  };
  const move = (e: PointerEvent) => {
    if (drag) setDrag({ ...drag, to: slotAt(e.clientY, middles()) });
  };
  const end = () => {
    if (drag && drag.from !== drag.to) onReorder?.(moved(ids, drag.from, drag.to));
    setDrag(null);
  };

  return (
    <ol ref={list} className="m-0 flex list-none flex-col gap-2 p-0">
      {shown.map((p) => {
        const i = ids.indexOf(p.id);
        const dragging = drag !== null && players[drag.from]?.id === p.id;
        const colorName = p.color ? t(`color.${p.color}` as StringKey) : "";
        return (
          <li
            key={p.id}
            className={`flex items-center gap-3 rounded-xl border-2 bg-parch-100 px-3 py-2 ${
              dragging ? "border-gold-600 shadow-lg" : "border-wood-500/40"
            }`}
          >
            {editable ? (
              <span
                aria-hidden
                onPointerDown={start(i)}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={() => setDrag(null)}
                className="cursor-grab touch-none select-none px-1 font-ui text-2xl leading-none text-wood-500"
              >
                ⠿
              </span>
            ) : null}
            <ColorDot color={p.color} label={colorName} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-ui text-lg font-extrabold text-wood-900">
                {p.name}
                {p.id === me ? (
                  <span className="font-medium text-ink-600"> ({t("lobby.you")})</span>
                ) : null}
              </span>
              <span className="flex items-center gap-2 font-ui text-sm text-ink-600">
                {p.bot ? (
                  <span className="rounded-full bg-wood-700 px-2 text-xs font-extrabold text-parch-100">
                    {t("bots.badge", { level: t(`bots.${p.bot}` as StringKey) })}
                  </span>
                ) : (
                  <>
                    <StatusDot
                      online={p.connected}
                      label={t(p.connected ? "lobby.online" : "lobby.offline")}
                    />
                    {p.host ? t("lobby.host") : t(p.ready ? "lobby.ready" : "lobby.notReady")}
                  </>
                )}
              </span>
            </span>
            {editable ? (
              <span className="flex items-center gap-1">
                <ArrowButton
                  label={t("lobby.moveUp", { name: p.name })}
                  disabled={i === 0}
                  onClick={() => onReorder?.(moved(ids, i, i - 1))}
                >
                  ▲
                </ArrowButton>
                <ArrowButton
                  label={t("lobby.moveDown", { name: p.name })}
                  disabled={i === ids.length - 1}
                  onClick={() => onReorder?.(moved(ids, i, i + 1))}
                >
                  ▼
                </ArrowButton>
                {p.host ? null : (
                  <ArrowButton
                    label={t("lobby.kick", { name: p.name })}
                    onClick={() => onKick?.(p.id)}
                  >
                    ✕
                  </ArrowButton>
                )}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function ArrowButton({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="h-10 w-10 rounded-lg bg-wood-900/10 font-ui text-base text-wood-900 hover:bg-wood-900/20 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
