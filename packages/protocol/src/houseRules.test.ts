import { DEFAULT_HOUSE_RULES, HOUSE_RULE_KEYS, HOUSE_RULES_META } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { houseRulesSchema, parseHouseRules } from "./houseRules";

describe("houseRulesSchema", () => {
  it("covers exactly the engine's house-rule keys", () => {
    expect(Object.keys(houseRulesSchema.shape).sort()).toEqual([...HOUSE_RULE_KEYS].sort());
  });

  it("accepts the defaults", () => {
    expect(houseRulesSchema.parse(DEFAULT_HOUSE_RULES)).toEqual(DEFAULT_HOUSE_RULES);
  });

  it.each(HOUSE_RULE_KEYS.map((k) => [k] as const))("%s accepts every allowed value", (key) => {
    const shape = HOUSE_RULES_META[key].shape;
    const values: unknown[] =
      shape.kind === "boolean"
        ? [true, false]
        : shape.kind === "enum"
          ? [...shape.values]
          : ["unlimited", shape.min, 20];
    for (const v of values) {
      expect(
        () => houseRulesSchema.parse({ ...DEFAULT_HOUSE_RULES, [key]: v }),
        `${key}=${String(v)}`,
      ).not.toThrow();
    }
  });

  it.each(HOUSE_RULE_KEYS.map((k) => [k] as const))("%s rejects an invalid value", (key) => {
    expect(() =>
      houseRulesSchema.parse({ ...DEFAULT_HOUSE_RULES, [key]: "nonsense-value" }),
    ).toThrow();
  });

  it("rejects a ruby cap of 0 or a fraction", () => {
    expect(() => houseRulesSchema.parse({ ...DEFAULT_HOUSE_RULES, rubySupply: 0 })).toThrow();
    expect(() => houseRulesSchema.parse({ ...DEFAULT_HOUSE_RULES, rubySupply: 2.5 })).toThrow();
  });
});

describe("parseHouseRules", () => {
  it("fills defaults for missing options", () => {
    expect(parseHouseRules(undefined)).toEqual(DEFAULT_HOUSE_RULES);
    expect(parseHouseRules({ finalRoundShop: "vpAndIngredients" })).toEqual({
      ...DEFAULT_HOUSE_RULES,
      finalRoundShop: "vpAndIngredients",
    });
  });

  it("rejects unknown keys (protects against version mismatches)", () => {
    expect(() => parseHouseRules({ madeUpRule: true })).toThrow();
  });

  it("rejects wrong types", () => {
    expect(() => parseHouseRules({ showBagContents: "yes" })).toThrow();
  });
});
