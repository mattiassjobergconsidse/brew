/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOUSE_RULES,
  HOUSE_RULE_KEYS,
  HOUSE_RULES_META,
  type HouseRuleKey,
  withDefaultHouseRules,
} from "./houseRules";

/** Rows of the markdown table that follows `heading` (header and separator rows skipped). */
function tableAfter(markdown: string, heading: string): string[][] {
  const start = markdown.indexOf(heading);
  if (start < 0) throw new Error(`heading not found: ${heading}`);
  const rows: string[][] = [];
  let seenTable = false;
  for (const line of markdown.slice(start).split("\n").slice(1)) {
    if (!line.startsWith("|")) {
      if (seenTable) break;
      continue;
    }
    seenTable = true;
    const cells = line
      .replaceAll("\\|", "¦")
      .split("|")
      .slice(1, -1)
      .map((c) => c.replaceAll("¦", "|").trim());
    rows.push(cells);
  }
  return rows.slice(2);
}

const stripTicks = (s: string) => s.replace(/`/g, "").replace(/'/g, "").trim();

const OPEN_QUESTIONS = readFileSync(
  new URL("../../../docs/rules/OPEN_QUESTIONS.md", import.meta.url),
  "utf8",
);
const docRows = tableAfter(OPEN_QUESTIONS, "## House-rule option keys");

describe("house rules ↔ docs/rules/OPEN_QUESTIONS.md", () => {
  it("lists exactly the same keys, in the same order", () => {
    expect(docRows.map((r) => stripTicks(r[1] ?? ""))).toEqual([...HOUSE_RULE_KEYS]);
  });

  it.each(docRows.map((r) => [stripTicks(r[1] ?? ""), r] as const))(
    "%s: default, source and allowed values match the doc",
    (key, row) => {
      const k = key as HouseRuleKey;
      const [source = "", , typeCell = "", defaultCell = ""] = row;
      const meta = HOUSE_RULES_META[k];

      const docSource = source === "(rulebook)" ? "rulebook" : source;
      expect(meta.source).toBe(docSource);

      expect(String(DEFAULT_HOUSE_RULES[k])).toBe(stripTicks(defaultCell));

      const shape = meta.shape;
      if (shape.kind === "boolean") expect(typeCell).toBe("boolean");
      else if (shape.kind === "enum") {
        expect(typeCell.split("|").map(stripTicks)).toEqual([...shape.values]);
      } else expect(typeCell.split("|").map(stripTicks)).toEqual(["unlimited", "number"]);
    },
  );
});

describe("house rule defaults", () => {
  it("every default fits its declared shape", () => {
    for (const key of HOUSE_RULE_KEYS) {
      const value = DEFAULT_HOUSE_RULES[key];
      const shape = HOUSE_RULES_META[key].shape;
      if (shape.kind === "boolean") expect(typeof value).toBe("boolean");
      else if (shape.kind === "enum") expect(shape.values).toContain(value);
      else
        expect(value === "unlimited" || (typeof value === "number" && value >= shape.min)).toBe(
          true,
        );
    }
  });

  it("withDefaultHouseRules fills unset options and keeps chosen ones", () => {
    expect(withDefaultHouseRules()).toEqual(DEFAULT_HOUSE_RULES);
    const custom = withDefaultHouseRules({ rubySupply: 20, lockstepRounds1to8: true });
    expect(custom.rubySupply).toBe(20);
    expect(custom.lockstepRounds1to8).toBe(true);
    expect(custom.finalRoundShop).toBe("vpOnly");
  });

  it("does not let callers mutate the shared defaults", () => {
    const rules = withDefaultHouseRules();
    expect(rules).not.toBe(DEFAULT_HOUSE_RULES);
  });
});
