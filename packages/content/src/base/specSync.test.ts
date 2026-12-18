/// <reference types="node" />
/**
 * Spec ↔ data: every table in docs/rules/RULES_SPEC.md must match the encoded
 * data exactly. If you change one, change the other (and say why in PROGRESS.md).
 */
import { readFileSync } from "node:fs";
import type { ChipValue } from "@brew/engine";
import { describe, expect, it } from "vitest";
import { BOOKS } from "./data/books";
import { FORTUNES } from "./data/fortunes";
import { RAT_TAIL_GAPS } from "./data/ratTails";
import { SUPPLY } from "./data/supply";
import { LADLE, TRACK } from "./data/track";
import { TUBES } from "./data/tubes";

const SPEC = readFileSync(new URL("../../../../docs/rules/RULES_SPEC.md", import.meta.url), "utf8");

/** Body rows of the first markdown table after `marker` (header + separator skipped). */
function tableAfter(marker: string): string[][] {
  const start = SPEC.indexOf(marker);
  if (start < 0) throw new Error(`marker not found in RULES_SPEC.md: ${marker}`);
  const rows: string[][] = [];
  let inTable = false;
  for (const raw of SPEC.slice(start).split("\n").slice(1)) {
    const line = raw.trim();
    if (!line.startsWith("|")) {
      if (inTable) break;
      continue;
    }
    inTable = true;
    rows.push(
      line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim()),
    );
  }
  return rows.slice(2);
}

const num = (s: string) => Number(s.replace(/\*/g, ""));

describe("R-TRACK: cauldron track ↔ RULES_SPEC §6", () => {
  const rows = tableAfter("## 6. Cauldron track data");
  // Each row holds three groups of (idx, coins, VP, ruby) separated by an empty cell.
  const docSpaces: { idx: string; coins: string; vp: string; ruby: string }[] = [];
  for (const r of rows) {
    for (let g = 0; g < 3; g++) {
      const [idx, coins, vp, ruby] = r.slice(g * 5, g * 5 + 4);
      if (idx !== undefined && idx !== "")
        docSpaces.push({ idx, coins: coins ?? "", vp: vp ?? "", ruby: ruby ?? "" });
    }
  }
  const bubbles = docSpaces.filter((s) => !s.idx.includes("ladle"));
  const ladle = docSpaces.find((s) => s.idx.includes("ladle"));

  it("has 53 bubbles (0–52)", () => {
    const indices = bubbles.map((s) => num(s.idx)).sort((a, b) => a - b);
    expect(indices).toEqual(TRACK.map((t) => t.index));
    expect(TRACK).toHaveLength(53);
  });

  it("matches coins, VP and ruby for every bubble", () => {
    const doc = [...bubbles]
      .sort((a, b) => num(a.idx) - num(b.idx))
      .map((s) => ({
        index: num(s.idx),
        coins: num(s.coins),
        vp: num(s.vp),
        ruby: s.ruby === "R",
      }));
    expect(doc).toEqual(TRACK);
  });

  it("matches the ladle (35 coins, 15 VP, no ruby)", () => {
    expect(ladle).toBeDefined();
    expect({ coins: num(ladle?.coins ?? ""), vp: num(ladle?.vp ?? "") }).toEqual({
      coins: LADLE.coins,
      vp: LADLE.vp,
    });
  });
});

describe("R-RAT-3: rat-tail gaps ↔ RULES_SPEC §4", () => {
  it("lists the same 23 gaps", () => {
    const line = SPEC.split("\n").find((l) => l.includes("`1|2, 4|5"));
    const doc = (line ?? "")
      .replace(/.*`(.*)`.*/, "$1")
      .split(",")
      .map((g) => Number(g.trim().split("|")[0]));
    expect(doc).toEqual([...RAT_TAIL_GAPS]);
    expect(RAT_TAIL_GAPS).toHaveLength(23);
  });
});

describe("R-COMP-2: chip supply ↔ RULES_SPEC §1", () => {
  const rows = tableAfter("**R-COMP-2 Chip supply");
  it("matches every colour and value", () => {
    const doc = Object.fromEntries(
      rows.map(([color = "", ...cells]) => {
        const counts: Partial<Record<ChipValue, number>> = {};
        ([1, 2, 3, 4] as const).forEach((v, i) => {
          const c = cells[i] ?? "";
          if (c !== "–" && c !== "") counts[v] = Number(c);
        });
        return [color, counts];
      }),
    );
    expect(doc).toEqual(SUPPLY);
  });

  it("row totals match and add up to 216", () => {
    let grand = 0;
    for (const [color = "", ...cells] of rows) {
      const total = Number(cells[4]);
      const sum = Object.values(SUPPLY[color as keyof typeof SUPPLY]).reduce(
        (a, b) => a + (b ?? 0),
        0,
      );
      expect(sum, color).toBe(total);
      grand += sum;
    }
    expect(grand).toBe(216);
  });
});

describe("R-BOOK: book prices ↔ RULES_SPEC §8", () => {
  const priceOf = (ruleId: string): number[] => {
    const line = SPEC.split("\n").find((l) => l.includes(`**${ruleId}**`));
    if (!line) throw new Error(`rule ${ruleId} not in spec`);
    const m = line.match(/\*\*\s*\((\d+)(?:\/(\d+)\/(\d+))?/);
    if (!m) throw new Error(`no price on ${ruleId}`);
    return m
      .slice(1)
      .filter((x) => x !== undefined)
      .map(Number);
  };

  it.each(BOOKS.filter((b) => b.set !== null).map((b) => [b.ruleId, b] as const))(
    "%s",
    (ruleId, book) => {
      expect(Object.values(book.prices)).toEqual(priceOf(ruleId));
    },
  );

  it("orange costs 3 and black costs 10", () => {
    expect(SPEC).toMatch(/\*\*R-BOOK-ORANGE\*\* Costs 3/);
    expect(SPEC).toMatch(/### Black \(always; cost 10/);
    expect(BOOKS.find((b) => b.id === "orange")?.prices).toEqual({ 1: 3 });
    for (const id of ["black-2p", "black-34p"]) {
      expect(BOOKS.find((b) => b.id === id)?.prices).toEqual({ 1: 10 });
    }
  });

  it("every book's rule ID exists in the spec", () => {
    for (const b of BOOKS) expect(SPEC, b.ruleId).toContain(`**${b.ruleId}**`);
  });
});

describe("R-FORT: fortune cards ↔ RULES_SPEC §10", () => {
  const rows = tableAfter("## 10. Fortune cards");
  it("has the same 24 IDs and timings, in order", () => {
    const doc = rows.map(([id = "", type = ""]) => ({
      id: id.replace(/`/g, ""),
      timing: type === "P" ? "beforeRound" : type === "B" ? "duringRound" : `?${type}`,
    }));
    expect(doc).toEqual(FORTUNES.map(({ id, timing }) => ({ id, timing })));
    expect(new Set(FORTUNES.map((f) => f.id)).size).toBe(24);
  });
});

describe("R-VAR-TUBE-3: test tubes ↔ RULES_SPEC §9", () => {
  it("matches every tube's bonus", () => {
    const rows = tableAfter("**R-VAR-TUBE-3**");
    const cells = (rows[0] ?? []).slice(1);
    const describe = (t: (typeof TUBES)[number]) => {
      if (t === null) return "start";
      switch (t.kind) {
        case "ruby":
          return `${t.amount} ruby`;
        case "vp":
          return `${t.amount} VP`;
        case "chip":
          return `${t.color} ${t.value} chip`;
        case "droplet":
          return `droplet ${t.steps}`;
      }
    };
    expect(cells).toEqual(TUBES.map(describe));
  });
});
