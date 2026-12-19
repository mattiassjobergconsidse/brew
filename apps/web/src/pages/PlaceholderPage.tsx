import type { ReactNode } from "react";
import { useT } from "../i18n";
import { href } from "../router";
import { Shell } from "./Shell";

export function PlaceholderPage({ title, note }: { title: string; note: string }): ReactNode {
  const { t } = useT();
  return (
    <Shell>
      <section className="parchment p-6">
        <h2 className="m-0 mb-2 font-display text-3xl font-normal text-wood-900">{title}</h2>
        <p className="m-0 mb-4 text-lg">{note}</p>
        <a href={href("home")} className="font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </section>
    </Shell>
  );
}
