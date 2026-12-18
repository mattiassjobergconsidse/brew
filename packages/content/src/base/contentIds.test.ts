/**
 * Phase 5 acceptance: every content ID of the base pack (effects, steps,
 * fortune cards) is named in at least one test. Together with the coverage
 * threshold on packages/content (every function runs), nothing in the pack is
 * untested.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FORTUNES } from "./data/fortunes";
import { FORTUNE_EFFECTS } from "./pack/ids";
import { basePack } from "./pack/index";

function testSources(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .map((e) => {
      const path = join(dir, e.name);
      if (e.isDirectory()) return testSources(path);
      return e.name.endsWith(".test.ts") && e.name !== "contentIds.test.ts"
        ? readFileSync(path, "utf8")
        : "";
    })
    .join("\n");
}

const SOURCES = testSources(join(import.meta.dirname, ".."));

/** How a test may name an ID: literally, through its constant, or as a book choice. */
function spellings(id: string): string[] {
  const out = [`"${id}"`];
  const key = Object.entries(FORTUNE_EFFECTS).find(([, v]) => v === id)?.[0];
  if (key) out.push(`FORTUNE_EFFECTS.${key}`);
  const book = /^(green|blue|red|yellow|purple)-([1-4])$/.exec(id);
  if (book) out.push(`${book[1]}: ${book[2]}`);
  return out;
}

const IDS = {
  effects: (basePack.effects ?? []).map((e) => e.id),
  steps: (basePack.steps ?? []).map((s) => s.id),
  fortunes: FORTUNES.map((f) => f.id),
};

describe("every base-pack content ID is tested", () => {
  for (const [kind, ids] of Object.entries(IDS)) {
    it(`${kind} (${ids.length})`, () => {
      const missing = ids.filter((id) => !spellings(id).some((s) => SOURCES.includes(s)));
      expect(missing).toEqual([]);
    });
  }
});
