/** Board side, recipe books and start player: editable by the host, read-only for others. */
import { BOOK_PRESETS, type PresetId } from "@brew/content";
import type { BookSet, SetColor } from "@brew/engine";
import type { LobbyPlayer, LobbySettings } from "@brew/protocol";
import { type ReactNode, useId, useState } from "react";
import { labelClass, Panel, selectClass } from "../components/ui";
import { type StringKey, useT } from "../i18n";
import { BOOK_COLORS, BOOK_SETS, PRESETS, presetOf } from "./model";

export function SettingsPanel({
  settings,
  players,
  editable,
  onChange,
}: {
  settings: LobbySettings;
  players: readonly LobbyPlayer[];
  editable: boolean;
  onChange?: (patch: Partial<LobbySettings>) => void;
}): ReactNode {
  const { t } = useT();
  const ids = { side: useId(), preset: useId(), start: useId() };
  const preset = presetOf(settings.books);
  // Per-colour choices show for a custom mix (or once the host picks "custom").
  const [customOpen, setCustomOpen] = useState(false);
  const showColours = preset === "custom" || (editable && customOpen);
  const startName =
    settings.startPlayer === "random"
      ? t("lobby.startRandom")
      : (players.find((p) => p.id === settings.startPlayer)?.name ?? t("lobby.startRandom"));

  const row = (id: string, label: string, control: ReactNode, value: string) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {editable ? control : <span className="font-ui text-base">{value}</span>}
    </div>
  );

  return (
    <Panel title={t("lobby.settings")}>
      <div className="flex flex-col gap-3">
        {row(
          ids.side,
          t("lobby.boardSide"),
          <select
            id={ids.side}
            className={selectClass}
            value={settings.boardSide}
            onChange={(e) =>
              onChange?.({ boardSide: e.target.value as LobbySettings["boardSide"] })
            }
          >
            <option value="standard">{t("lobby.side.standard")}</option>
            <option value="testTubes">{t("lobby.side.testTubes")}</option>
          </select>,
          t(settings.boardSide === "standard" ? "lobby.side.standard" : "lobby.side.testTubes"),
        )}
        {row(
          ids.preset,
          t("lobby.books"),
          <select
            id={ids.preset}
            className={selectClass}
            value={showColours ? "custom" : preset}
            onChange={(e) => {
              const id = e.target.value as PresetId | "custom";
              setCustomOpen(id === "custom");
              if (id !== "custom") onChange?.({ books: BOOK_PRESETS[id] });
            }}
          >
            {PRESETS.map((id) => (
              <option key={id} value={id}>
                {t(`lobby.preset.${id}` as StringKey)}
              </option>
            ))}
            <option value="custom">{t("lobby.preset.custom")}</option>
          </select>,
          t(`lobby.preset.${preset}` as StringKey),
        )}
        <div className={`grid-cols-2 gap-2 sm:grid-cols-5 ${showColours ? "grid" : "hidden"}`}>
          {BOOK_COLORS.map((c: SetColor) => {
            const label = t("lobby.bookFor", { color: t(`color.${c}` as StringKey) });
            return editable ? (
              <label key={c} className="flex flex-col gap-1 font-ui text-sm text-ink-600">
                {label}
                <select
                  className={selectClass}
                  value={settings.books[c]}
                  onChange={(e) =>
                    onChange?.({
                      books: { ...settings.books, [c]: Number(e.target.value) as BookSet },
                    })
                  }
                >
                  {BOOK_SETS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div key={c} className="flex flex-col gap-1 font-ui text-sm text-ink-600">
                {label}
                <span className="font-ui text-base font-extrabold text-ink-900">
                  {settings.books[c]}
                </span>
              </div>
            );
          })}
        </div>
        {row(
          ids.start,
          t("lobby.startPlayer"),
          <select
            id={ids.start}
            className={selectClass}
            value={settings.startPlayer}
            onChange={(e) => onChange?.({ startPlayer: e.target.value })}
          >
            <option value="random">{t("lobby.startRandom")}</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>,
          startName,
        )}
      </div>
    </Panel>
  );
}
