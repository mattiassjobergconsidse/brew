import type { ReactNode } from "react";
import { LANGUAGES, setLanguage, useT } from "../i18n";

/** Svenska / English toggle (Swedish is the default; the choice is remembered). */
export function LanguageSwitch(): ReactNode {
  const { lang, t } = useT();
  return (
    <fieldset className="m-0 flex items-center gap-1 border-0 p-0" aria-label={t("lang.label")}>
      {LANGUAGES.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLanguage(l)}
          className={`min-h-9 rounded-lg px-3 font-ui text-sm font-extrabold ${
            lang === l
              ? "bg-gold-400 text-wood-900"
              : "bg-wood-900/40 text-parch-200 hover:text-parch-100"
          }`}
        >
          {t(l === "sv" ? "lang.sv" : "lang.en")}
        </button>
      ))}
    </fieldset>
  );
}
