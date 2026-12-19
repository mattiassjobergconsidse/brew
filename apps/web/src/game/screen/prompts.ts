/**
 * Wording for prompts, by topic (content `TOPIC`). Unknown topics fall back to
 * a plain "Choose", so a new pack's prompt is still answerable.
 */
import { TOPIC } from "@brew/content";
import type { ChipColor, Json, Prompt } from "@brew/engine";
import { hasKey, type StringKey, type Translate } from "../../i18n";
import { fortuneTopic } from "./model";

export interface PromptCopy {
  readonly title: string;
  readonly note: string | null;
  /** The question itself, when the title names a card. */
  readonly question: string | null;
  /** Label for "none" (optional chip prompts). */
  readonly none: string;
  readonly yes: string;
  readonly no: string;
}

const CHIP_COLORS: readonly string[] = [
  "white",
  "orange",
  "green",
  "blue",
  "red",
  "yellow",
  "purple",
  "black",
];

const TOPIC_KEYS: Readonly<Record<string, string>> = {
  [TOPIC.blue1Choose]: "blue1",
  [TOPIC.yellow1ReturnWhite]: "yellow1",
  [TOPIC.extraIngredientChoose]: "extra",
  [TOPIC.secondChanceDecide]: "secondChance",
  [TOPIC.green2Pick]: "green2",
  [TOPIC.green4Pay]: "green4",
  [TOPIC.purple1Tier]: "purple1",
  [TOPIC.purple2Exchange]: "purple2",
  [TOPIC.purple4Tier]: "purple4",
  [TOPIC.purple4Chip]: "purple4Chip",
  "droplet/target": "dropletTarget",
};

const opt = (t: Translate, key: string, fallback: string) => (hasKey(key) ? t(key) : fallback);

export function promptCopy(t: Translate, prompt: Prompt): PromptCopy {
  const base = {
    none: t("prompt.none"),
    yes: t("prompt.yes"),
    no: t("prompt.no"),
  };
  const fortune = fortuneTopic(prompt.topic);
  if (fortune) {
    return {
      ...base,
      title: opt(t, `fortune.${fortune.card}.name`, t("prompt.title")),
      note: hasKey(`fortune.${fortune.card}.text`)
        ? t(`fortune.${fortune.card}.text` as StringKey)
        : null,
      question: opt(t, `prompt.fortune.${fortune.question}`, t("prompt.title")),
    };
  }
  const k = TOPIC_KEYS[prompt.topic];
  if (!k) return { ...base, title: t("prompt.title"), note: null, question: null };
  return {
    title: opt(t, `prompt.${k}.title`, t("prompt.title")),
    note: hasKey(`prompt.${k}.note`) ? t(`prompt.${k}.note` as StringKey) : null,
    question: null,
    none: opt(t, `prompt.${k}.none`, base.none),
    yes: opt(t, `prompt.${k}.yes`, base.yes),
    no: opt(t, `prompt.${k}.no`, base.no),
  };
}

/** Label for one option of a `chooseOne` prompt. */
export function optionLabel(t: Translate, prompt: Prompt, option: Json): string {
  if (typeof option === "string") {
    if (CHIP_COLORS.includes(option)) return t(`ingredient.${option as ChipColor}` as StringKey);
    return opt(t, `prompt.option.${option}`, option);
  }
  if (typeof option === "number") {
    // Purple exchange / upgrade: option 0 means "none".
    if (
      option === 0 &&
      (prompt.topic === TOPIC.purple2Exchange || prompt.topic === TOPIC.purple4Tier)
    )
      return t("prompt.option.zero");
    return t("prompt.option.n", { n: option });
  }
  return JSON.stringify(option);
}
