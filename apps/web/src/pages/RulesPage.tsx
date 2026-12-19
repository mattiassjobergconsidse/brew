/** #/rules — the rules in brief and every recipe book (PLAN.md Phase 12). */
import type { ReactNode } from "react";
import { AllBooks, QuickReference } from "../help/Help";
import { useT } from "../i18n";
import { href } from "../router";
import { Shell } from "./Shell";

export function RulesPage(): ReactNode {
  const { t } = useT();
  return (
    <Shell>
      <div className="parchment flex flex-col gap-6 p-5 sm:p-6">
        <QuickReference />
        <AllBooks />
        <a href={href("home")} className="font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </div>
    </Shell>
  );
}
