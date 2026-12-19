/** Name and colour, asked before hosting or joining (remembered on the device). */
import { PLAYER_COLORS, type PlayerColor } from "@brew/engine";
import { MAX_NAME_LENGTH } from "@brew/protocol";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { type StringKey, useT } from "../i18n";
import type { Profile } from "../session/identity";
import { Button, ColorDot, inputClass, labelClass } from "./ui";

export function PlayerForm({
  initial,
  submitLabel,
  busy = false,
  taken = [],
  onSubmit,
}: {
  initial: Profile;
  submitLabel: string;
  busy?: boolean;
  /** Colours other players already have (shown, but still selectable: the host picks a free one). */
  taken?: readonly PlayerColor[];
  onSubmit: (profile: Profile) => void;
}): ReactNode {
  const { t } = useT();
  const [name, setName] = useState(initial.name);
  const [color, setColor] = useState<PlayerColor | null>(initial.color);
  const nameId = useId();
  const valid = name.trim().length > 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid && !busy) onSubmit({ name: name.trim(), color });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className={labelClass}>
          {t("join.name")}
        </label>
        <input
          id={nameId}
          className={inputClass}
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="nickname"
          placeholder={t("join.namePlaceholder")}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className={`${labelClass} mb-1`}>{t("join.color")}</legend>
        <div className="flex flex-wrap gap-2">
          {PLAYER_COLORS.map((c) => {
            const label = t(`color.${c}` as StringKey);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={`flex min-h-12 items-center gap-2 rounded-xl border-2 px-3 font-ui text-base font-extrabold ${
                  color === c ? "border-wood-900 bg-gold-300" : "border-wood-500/50 bg-parch-100"
                }`}
              >
                <ColorDot color={c} label="" />
                {label}
                {taken.includes(c) ? (
                  <span className="font-medium text-ink-600">({t("join.colorTaken")})</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Button type="submit" disabled={!valid || busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
