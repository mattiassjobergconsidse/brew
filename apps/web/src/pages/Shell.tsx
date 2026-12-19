import type { ReactNode } from "react";
import { LanguageSwitch } from "../components/LanguageSwitch";
import { useT } from "../i18n";
import { href } from "../router";

/** Page frame: gold title over the wooden table, content on parchment. */
export function Shell({ children }: { children: ReactNode }): ReactNode {
  const { t } = useT();
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pt-4 pb-12">
      <div className="flex items-center justify-end gap-3">
        <a href={href("rules")} className="font-ui text-sm font-extrabold text-parch-200">
          {t("quickref.title")}
        </a>
        <LanguageSwitch />
      </div>
      <header className="mb-6 text-center">
        <a href={href("home")} className="no-underline">
          <h1 className="gold-title m-0 text-6xl sm:text-7xl">Brygd</h1>
        </a>
        <p className="mt-1 text-lg text-parch-100 italic">{t("app.subtitle")}</p>
      </header>
      <main className="flex flex-col gap-5">{children}</main>
    </div>
  );
}
