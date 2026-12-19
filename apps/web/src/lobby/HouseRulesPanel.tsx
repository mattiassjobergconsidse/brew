/**
 * Every house rule with a one-line explanation; the standard choice is marked.
 * The host edits them (and can reset all to standard); players see them
 * read-only, in the lobby and later from the in-game menu.
 */
import { HOUSE_RULE_KEYS, type HouseRuleKey, type HouseRules } from "@brew/engine";
import type { ReactNode } from "react";
import { Button, selectClass } from "../components/ui";
import { useT } from "../i18n";
import {
  changedRules,
  isStandard,
  type RuleValue,
  ruleChoices,
  ruleHelp,
  ruleTitle,
  ruleValue,
  valueLabel,
  withRule,
} from "./model";

/** Choices travel through <select> as JSON, so booleans and numbers survive. */
const encode = (v: RuleValue) => JSON.stringify(v);
const decode = (s: string) => JSON.parse(s) as RuleValue;

export function HouseRulesPanel({
  rules,
  editable,
  onChange,
}: {
  rules: Partial<HouseRules>;
  editable: boolean;
  onChange?: (rules: Partial<HouseRules>) => void;
}): ReactNode {
  const { t } = useT();
  const changed = changedRules(rules);
  return (
    <details className="parchment group p-5 sm:p-6">
      <summary className="relative flex cursor-pointer list-none items-center justify-between gap-2">
        <span className="font-display text-2xl text-wood-900">{t("rules.title")}</span>
        <span className="font-ui text-base text-ink-600">
          {changed.length === 0
            ? t("rules.allStandard")
            : t("rules.changed", { count: changed.length })}
          <span
            aria-hidden
            className="ml-2 inline-block transition-transform group-open:rotate-180"
          >
            ▾
          </span>
        </span>
      </summary>
      <div className="relative mt-3 flex flex-col gap-4">
        <p className="m-0 font-body text-base text-ink-600">{t("rules.intro")}</p>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {HOUSE_RULE_KEYS.map((key: HouseRuleKey) => {
            const value = ruleValue(rules, key);
            const standard = isStandard(key, value);
            return (
              <li key={key} className="flex flex-col gap-1 border-b border-wood-500/20 pb-3">
                <span className="font-ui text-base font-extrabold text-wood-900">
                  {ruleTitle(t, key)}
                </span>
                <span className="font-body text-base text-ink-600">{ruleHelp(t, key)}</span>
                {editable ? (
                  <select
                    aria-label={ruleTitle(t, key)}
                    className={`${selectClass} self-start`}
                    value={encode(value)}
                    onChange={(e) => onChange?.(withRule(rules, key, decode(e.target.value)))}
                  >
                    {ruleChoices(key).map((choice) => (
                      <option key={encode(choice)} value={encode(choice)}>
                        {valueLabel(t, key, choice)}
                        {isStandard(key, choice) ? ` (${t("rules.standard")})` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-ui text-base font-extrabold text-ink-900">
                    {valueLabel(t, key, value)}
                  </span>
                )}
                {standard && !editable ? (
                  <span className="self-start rounded bg-broth-100 px-2 font-ui text-xs font-extrabold uppercase tracking-wide text-broth-900">
                    {t("rules.standard")}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        {editable ? (
          <Button
            variant="secondary"
            disabled={changed.length === 0}
            onClick={() => onChange?.({})}
            className="self-start"
          >
            {t("rules.reset")}
          </Button>
        ) : null}
      </div>
    </details>
  );
}
