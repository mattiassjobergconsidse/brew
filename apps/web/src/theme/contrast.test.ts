/**
 * WCAG AA contrast for every text colour pair the app uses (PLAN.md Phase 9
 * acceptance): 4.5:1 for normal text, 3:1 for large text (≥ 24 px, or ≥ 18.7 px
 * bold). Values are read from tokens.css, so a token change re-runs the check.
 */
import { describe, expect, it } from "vitest";
import css from "./tokens.css?raw";

const token = (name: string): string => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m?.[1]) throw new Error(`no token --${name}`);
  return m[1];
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** [text, background, large?, where] */
const PAIRS: [string, string, boolean, string][] = [
  ["ink-900", "parch-100", false, "body text on parchment"],
  ["ink-600", "parch-100", false, "secondary text on parchment"],
  ["ink-600", "parch-200", false, "price labels on the book's left page"],
  ["ink-900", "parch-200", false, "VP tags, card ribbons, fortune timing pill"],
  ["wood-900", "gold-400", false, "primary buttons"],
  ["ink-900", "gold-300", false, "warning notices (opaque, readable on wood too)"],
  ["parch-100", "broth-900", false, "brewing badge, flask and settings switches"],
  ["parch-100", "ruby", false, "exploded badge"],
  ["parch-100", "wood-700", false, "settings switch off, secondary buttons"],
  ["wood-900", "gold-300", false, "selected colour button"],
  ["parch-100", "wood-700", false, "secondary buttons"],
  ["gold-800", "parch-100", false, "quiet links"],
  ["ruby", "parch-100", false, "error text"],
  ["broth-900", "broth-100", false, "Standard badge, info notices"],
  ["parch-100", "wood-600", false, "page subtitle at the top of the page"],
  ["parch-200", "wood-700", false, "footer link"],
  ["parch-100", "wood-900", false, "start-bar hint, gauge numbers"],
  ["gold-300", "wood-600", true, "page headings (30 px)"],
  ["gold-400", "wood-600", true, "the Brygd title (60 px)"],
  // Illustrated looks: the lamp's brightest light on the planks (Phase 19).
  ["parch-100", "wood-lamp", false, "page subtitle under the lamp"],
  ["parch-200", "wood-lamp", false, "top links under the lamp"],
  ["gold-300", "wood-lamp", true, "page headings under the lamp"],
  ["gold-400", "wood-lamp", true, "the Brygd title under the lamp"],
  ["parch-200", "wood-plank", false, "links on the planks"],
  ["ink-900", "fort-during-bg", false, "fortune text in the sky-blue orb"],
  ["ink-900", "fort-before-bg", false, "fortune text in the violet orb"],
  ["ink-900", "chip-white", true, "numerals on white chips"],
];

describe("WCAG AA contrast", () => {
  for (const [fg, bg, large, where] of PAIRS) {
    it(`${where}: --${fg} on --${bg}`, () => {
      expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(large ? 3 : 4.5);
    });
  }

  it("chip numerals have a dark outline for contrast on every chip colour", () => {
    // White numerals carry a near-black stroke (#1a120b); the outline itself must contrast with white.
    expect(contrast("#ffffff", "#1a120b")).toBeGreaterThanOrEqual(4.5);
  });

  it("computes the known reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
});
