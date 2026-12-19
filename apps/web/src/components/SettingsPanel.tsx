/**
 * Device settings (PLAN.md Phase 12): language, sound, vibration, less motion
 * and the scoring story's animations. Used on the start page, in the game
 * menu and on the TV.
 */
import type { ReactNode } from "react";
import { ART_PACKS } from "../art/context";
import { type StringKey, useT } from "../i18n";
import {
  LOOKS,
  lessMotion,
  type SettingKey,
  setLook,
  setSetting,
  useLook,
  useSetting,
} from "../settings/settings";
import { LanguageSwitch } from "./LanguageSwitch";

function Switch({
  setting,
  label,
  note,
}: {
  setting: SettingKey;
  label: StringKey;
  note?: string | null;
}): ReactNode {
  const { t } = useT();
  const on = useSetting(setting);
  return (
    <li className="flex flex-col gap-0.5">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => setSetting(setting, !on)}
        className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-parch-200 px-3 font-ui text-base font-extrabold text-wood-900"
      >
        <span className="text-left">{t(label)}</span>
        <span
          aria-hidden
          className={`rounded-full px-3 py-0.5 text-sm ${on ? "bg-broth-900 text-parch-100" : "bg-wood-700 text-parch-100"}`}
        >
          {t(on ? "settings.on" : "settings.off")}
        </span>
      </button>
      {note ? <p className="m-0 px-1 font-body text-sm text-ink-600">{note}</p> : null}
    </li>
  );
}

/** The look (Phase 19): four choices, each with a chip drawn in that look. */
export function LookChoice(): ReactNode {
  const { t } = useT();
  const look = useLook();
  return (
    <div className="flex flex-col gap-1">
      <span id="look-label" className="font-ui text-base font-extrabold text-wood-900">
        {t("settings.look")}
      </span>
      <div role="radiogroup" aria-labelledby="look-label" className="grid grid-cols-2 gap-2">
        {LOOKS.map((l) => (
          // biome-ignore lint/a11y/useSemanticElements: a styled radio button with a picture
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={look === l}
            onClick={() => setLook(l)}
            className={`flex min-h-11 items-center gap-2 rounded-xl px-2 py-1 font-ui text-base font-extrabold ${look === l ? "bg-broth-900 text-parch-100" : "bg-parch-200 text-wood-900"}`}
          >
            <svg viewBox="-34 -34 68 72" width={30} height={32} aria-hidden className="shrink-0">
              {ART_PACKS[l].chip({ color: "red", value: 2 })}
            </svg>
            <span className="text-left">{t(`settings.look.${l}` as StringKey)}</span>
          </button>
        ))}
      </div>
      {look === "lifelike" ? (
        <p className="m-0 px-1 font-body text-sm text-ink-600">{t("settings.lookSlow")}</p>
      ) : null}
    </div>
  );
}

export function SettingsPanel({
  tv = false,
  heading = true,
}: {
  tv?: boolean;
  /** Off where the surrounding panel already says "Settings". */
  heading?: boolean;
}): ReactNode {
  const { t } = useT();
  const reduce = useSetting("reduceMotion");
  const systemAsks = !reduce && lessMotion();
  return (
    <section
      aria-label={t("settings.title")}
      className="flex flex-col gap-3"
      data-testid="settings"
    >
      {heading ? (
        <h2 className="m-0 font-display text-2xl font-normal text-wood-900">
          {t("settings.title")}
        </h2>
      ) : null}
      <div className="flex items-center justify-between gap-2 rounded-xl bg-wood-700 px-3 py-2">
        <span className="font-ui text-base font-extrabold text-parch-100">
          {t("settings.language")}
        </span>
        <LanguageSwitch />
      </div>
      <LookChoice />
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        <Switch setting="sound" label="settings.sound" />
        {tv ? null : (
          <Switch
            setting="vibration"
            label="settings.vibration"
            note={t("settings.vibrationNote")}
          />
        )}
        <Switch
          setting="reduceMotion"
          label="settings.motion"
          note={systemAsks ? t("settings.motionSystem") : null}
        />
        <Switch setting="skipAnimations" label="settings.skip" />
      </ul>
    </section>
  );
}
