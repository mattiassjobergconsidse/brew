/**
 * Pure helpers behind the lobby UI: book presets and house-rule values and
 * labels. Kept apart from the components so they can be unit-tested.
 */
import { BOOK_PRESETS, type PresetId } from "@brew/content";
import {
  type BookSet,
  DEFAULT_HOUSE_RULES,
  HOUSE_RULE_KEYS,
  HOUSE_RULES_META,
  type HouseRuleKey,
  type HouseRules,
  SET_COLORS,
  type SetColor,
} from "@brew/engine";
import { joinUrl, type LobbySettings, type LobbyView, type RoomRef } from "@brew/protocol";
import type { StringKey, Translate } from "../i18n";
import type { NetMode } from "../session/config";

export const PRESETS = Object.keys(BOOK_PRESETS) as PresetId[];
export const BOOK_COLORS: readonly SetColor[] = SET_COLORS;
export const BOOK_SETS: readonly BookSet[] = [1, 2, 3, 4];

/** The preset these books match, or "custom". */
export function presetOf(books: LobbySettings["books"]): PresetId | "custom" {
  const match = PRESETS.find((id) => BOOK_COLORS.every((c) => BOOK_PRESETS[id][c] === books[c]));
  return match ?? "custom";
}

export type RuleValue = HouseRules[HouseRuleKey];

/** The choices offered for a rule (for the ruby supply: unlimited or a few caps). */
export function ruleChoices(key: HouseRuleKey): readonly RuleValue[] {
  const shape = HOUSE_RULES_META[key].shape;
  if (shape.kind === "boolean") return [true, false];
  if (shape.kind === "enum") return shape.values as RuleValue[];
  return ["unlimited", 20, 15, 10];
}

export function isStandard(key: HouseRuleKey, value: RuleValue): boolean {
  return DEFAULT_HOUSE_RULES[key] === value;
}

/** The value in effect: the host's choice or the standard one. */
export function ruleValue(rules: Partial<HouseRules>, key: HouseRuleKey): RuleValue {
  return rules[key] ?? DEFAULT_HOUSE_RULES[key];
}

/** How many rules differ from standard. */
export function changedRules(rules: Partial<HouseRules>): HouseRuleKey[] {
  return HOUSE_RULE_KEYS.filter((k) => !isStandard(k, ruleValue(rules, k)));
}

/** Set one rule; a rule set back to standard is dropped, so "all standard" is `{}`. */
export function withRule(
  rules: Partial<HouseRules>,
  key: HouseRuleKey,
  value: RuleValue,
): Partial<HouseRules> {
  const next: Record<string, unknown> = { ...rules };
  if (isStandard(key, value)) delete next[key];
  else next[key] = value;
  return next as Partial<HouseRules>;
}

export function ruleTitle(t: Translate, key: HouseRuleKey): string {
  return t(`hr.${key}.title` as StringKey);
}

export function ruleHelp(t: Translate, key: HouseRuleKey): string {
  return t(`hr.${key}.help` as StringKey);
}

/** A readable label for a rule's value, e.g. "On", "Back to the supply", "At most 20". */
export function valueLabel(t: Translate, key: HouseRuleKey, value: RuleValue): string {
  if (typeof value === "boolean") return t(value ? "rules.on" : "rules.off");
  if (value === "unlimited") return t("rules.unlimited");
  if (typeof value === "number") return t("rules.atMost", { count: value });
  return t(`hr.${key}.${value}` as StringKey);
}

/** Can the host start? 2–4 players (per the content), all ready, each with their own colour. */
export function canStart(lobby: LobbyView): boolean {
  const n = lobby.players.length;
  return (
    n >= lobby.minPlayers &&
    n <= lobby.maxPlayers &&
    lobby.players.every((p) => p.ready && p.color !== null) &&
    new Set(lobby.players.map((p) => p.color)).size === n
  );
}

/** The join link for the QR code; `net=tabs` rooms pass the mode on to joiners. */
/** The TV / table screen's link (Phase 11b): the same room, opened at `#/table`. */
export function tvLink(room: RoomRef, net: NetMode, pageUrl: string): string {
  return inviteLink(room, net, pageUrl).replace("#/join?", "#/table?");
}

export function inviteLink(room: RoomRef, net: NetMode, pageUrl: string): string {
  const link = joinUrl(pageUrl, room);
  return net === "tabs" ? `${link}&net=tabs` : link;
}
