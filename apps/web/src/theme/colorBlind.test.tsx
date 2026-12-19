/**
 * Phase 12: every chip stays recognisable for colour-blind players. For each
 * simulated deficiency, chips whose colours become hard to tell apart must
 * still differ in silhouette (lobe count) and pictogram — which the basic pack
 * guarantees for every pair, and this test keeps true.
 */
import { CHIP_COLORS, type ChipColor } from "@brew/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LOBES, PICTOGRAMS } from "../art/basic/chips";
import {
  CVD_MATRICES,
  type Deficiency,
  deltaE,
  feColorMatrix,
  hexToRgb,
  simulate,
} from "./colorBlind";
import tokens from "./tokens.css?raw";

const hex = (c: ChipColor) => {
  const m = new RegExp(`--chip-${c}:\\s*(#[0-9a-fA-F]{6})`).exec(tokens);
  if (!m) throw new Error(`no --chip-${c}`);
  return m[1] as string;
};

describe("colour-blind safety", () => {
  it("lobe counts and pictograms are unique per colour", () => {
    expect(new Set(CHIP_COLORS.map((c) => LOBES[c])).size).toBe(CHIP_COLORS.length);
    const art = CHIP_COLORS.map((c) => renderToStaticMarkup(<g>{PICTOGRAMS[c]}</g>));
    expect(new Set(art).size).toBe(CHIP_COLORS.length);
  });

  for (const d of Object.keys(CVD_MATRICES) as Deficiency[]) {
    it(`${d}: colours that look alike still differ in shape and pictogram`, () => {
      const confusable: string[] = [];
      for (const a of CHIP_COLORS)
        for (const b of CHIP_COLORS) {
          if (a >= b) continue;
          if (deltaE(simulate(hex(a), d), simulate(hex(b), d)) < 20) {
            confusable.push(`${a}/${b}`);
            expect(LOBES[a]).not.toBe(LOBES[b]);
          }
        }
      // Documented, so a palette change that adds pairs is noticed.
      expect(confusable.length).toBeLessThan(CHIP_COLORS.length * 2);
    });
  }

  it("simulation sanity: grey stays grey, the filter string has 20 numbers", () => {
    const grey = simulate("#808080", "deuteranopia");
    expect(deltaE(grey, hexToRgb("#808080"))).toBeLessThan(1);
    expect(feColorMatrix("tritanopia").trim().split(/\s+/)).toHaveLength(20);
  });
});
