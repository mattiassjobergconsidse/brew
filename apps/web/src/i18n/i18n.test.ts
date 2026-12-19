import { DEFAULT_HOUSE_RULES, HOUSE_RULE_KEYS, HOUSE_RULES_META } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { en } from "./en";
import { format, getLanguage, setLanguage, translate } from "./index";
import { sv } from "./sv";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries", () => {
  it("English has exactly the Swedish keys, and no empty strings", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(sv).sort());
    for (const [key, value] of [...Object.entries(sv), ...Object.entries(en)])
      expect(value.trim(), key).not.toBe("");
  });

  it("both languages use the same placeholders in each string", () => {
    for (const key of Object.keys(sv) as (keyof typeof sv)[])
      expect(placeholders(en[key]), key).toEqual(placeholders(sv[key]));
  });

  it("every house rule has a title, a help line and labels for its enum values", () => {
    for (const key of HOUSE_RULE_KEYS) {
      for (const part of ["title", "help"])
        expect(`hr.${key}.${part}` in sv, `${key}.${part}`).toBe(true);
      const shape = HOUSE_RULES_META[key].shape;
      if (shape.kind === "enum")
        for (const v of shape.values) expect(`hr.${key}.${v}` in sv, `${key}.${v}`).toBe(true);
    }
    expect(Object.keys(DEFAULT_HOUSE_RULES)).toHaveLength(HOUSE_RULE_KEYS.length);
  });

  it("never names the published game", () => {
    for (const value of [...Object.values(sv), ...Object.values(en)])
      expect(value).not.toMatch(/kvacksalvare|quacks|quedlinburg/i);
  });
});

describe("translate and format", () => {
  it("fills placeholders and leaves unknown ones", () => {
    expect(format("{a} och {b}", { a: 1 })).toBe("1 och {b}");
    expect(translate("en", "lobby.players", { count: 2, max: 4 })).toBe("Players (2 of 4)");
    expect(translate("sv", "lobby.players", { count: 2, max: 4 })).toBe("Spelare (2 av 4)");
  });

  it("defaults to Swedish and switches language", () => {
    expect(getLanguage()).toBe("sv");
    setLanguage("en");
    expect(getLanguage()).toBe("en");
    setLanguage("sv");
  });
});
