/**
 * Phase 9: components render through the active art pack, from data only.
 * Rendered to static HTML in Node (no browser needed).
 */
import {
  BONUS_DIE_FACES,
  BOOKS,
  FORTUNES,
  RAT_TAIL_GAPS,
  TRACK,
  TUBES,
  valuesOf,
} from "@brew/content";
import { CHIP_COLORS } from "@brew/engine";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { Cauldron } from "../game/Cauldron";
import { Chip } from "../game/Chip";
import { FortuneCard } from "../game/FortuneCard";
import { DieFace, Icon } from "../game/Icon";
import { RecipeBook } from "../game/RecipeBook";
import { ScoreTrack } from "../game/ScoreTrack";
import { TubeRack } from "../game/TubeRack";
import { gaugeState, WhiteGauge } from "../game/WhiteGauge";
import { setLanguage } from "../i18n";
import { GalleryPage } from "../pages/GalleryPage";
import { basicPack } from "./basic";
import { LOBES } from "./basic/chips";
import { ArtDefs, ArtProvider } from "./context";
import { CAULDRON_LAYOUT, spiralLayout } from "./layout";
import { type ArtPack, ICON_NAMES } from "./types";

const html = (node: ReactNode) => renderToStaticMarkup(node);
const count = (s: string, needle: string) => s.split(needle).length - 1;

afterEach(() => setLanguage("sv"));

describe("chips", () => {
  it("every colour has its own lobe count (shape tells chips apart without colour)", () => {
    const counts = CHIP_COLORS.map((c) => LOBES[c]);
    expect(new Set(counts).size).toBe(CHIP_COLORS.length);
  });

  it("renders every chip with a spoken '{name} {value}' label in both languages", () => {
    for (const c of CHIP_COLORS)
      for (const v of valuesOf(c))
        expect(html(<Chip color={c} value={v} />)).toMatch(/role="img" aria-label="[^"]+ \d"/);
    expect(html(<Chip color="green" value={2} />)).toContain('aria-label="Korsspindel 2"');
    setLanguage("en");
    expect(html(<Chip color="green" value={2} />)).toContain('aria-label="Garden spider 2"');
  });

  it("uses a dark numeral on white chips and a white one elsewhere", () => {
    expect(html(<Chip color="white" value={1} />)).toMatch(/fill="#3a2a1c" stroke="#ffffff"/);
    expect(html(<Chip color="red" value={1} />)).toMatch(/fill="#ffffff" stroke="#1a120b"/);
  });
});

describe("icons and die faces", () => {
  it("renders every icon, labelled, and hides decorative ones", () => {
    for (const name of ICON_NAMES)
      expect(html(<Icon name={name} count={2} />)).toMatch(/role="img" aria-label="[^"]+"/);
    expect(html(<Icon name="vp" count={3} />)).toContain('aria-label="3 segerpoäng"');
    expect(html(<Icon name="ruby" label="" />)).toContain('aria-hidden="true"');
    expect(html(<Icon name="droplet" player="blue" />)).toContain("var(--p-blue)");
  });

  it("labels every bonus-die face", () => {
    const labels = BONUS_DIE_FACES.map(
      (f) => html(<DieFace face={f} />).match(/aria-label="([^"]+)"/)?.[1],
    );
    expect(labels).toEqual([
      "1 segerpoäng",
      "1 segerpoäng",
      "2 segerpoäng",
      "En rubin",
      "Droppen ett steg",
      "En pumpa 1",
    ]);
  });
});

describe("cauldron", () => {
  it("lays out 53 bubbles on a spiral without overlaps, inside the broth, plus the ladle", () => {
    const { bubbles, ladle, radius } = CAULDRON_LAYOUT;
    expect(bubbles).toHaveLength(TRACK.length);
    for (let i = 0; i < bubbles.length; i++) {
      const a = bubbles[i] as (typeof bubbles)[number];
      expect(Math.hypot(a.x, a.y) + a.r).toBeLessThan(212);
      for (let j = i + 1; j < bubbles.length; j++) {
        const b = bubbles[j] as (typeof bubbles)[number];
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${i}–${j}`).toBeGreaterThan(a.r + b.r);
      }
    }
    const last = bubbles.at(-1) as (typeof bubbles)[number];
    expect(Math.hypot(ladle.x - last.x, ladle.y - last.y)).toBeGreaterThan(last.r + 12);
    expect(radius).toBe(230);
    // The layout is a pure function of the bubble count.
    expect(spiralLayout(5).bubbles).toHaveLength(5);
  });

  it("draws bubbles, chips, droplet, rat stone and the scoring glow, and says what's in it", () => {
    const out = html(
      <Cauldron
        rim="red"
        name="Ada"
        chips={[
          { index: 1, color: "orange", value: 1 },
          { index: 2, color: "white", value: 3 },
        ]}
        droplet={0}
        ratStone={4}
        scoring={3}
      />,
    );
    expect(out).toContain(
      'aria-label="Adas kittel, Pumpa 1, Smällbär 3, Poängbubbla: 3 mynt, 0 segerpoäng"',
    );
    expect(count(out, "basic-glow")).toBe(1);
    expect(out).toContain("var(--p-red)");
    const ladle = html(<Cauldron rim="blue" name="Bo" scoring="ladle" variant="mini" />);
    expect(ladle).toContain("Sleven: 35 mynt, 15 segerpoäng");
    expect(ladle).toContain('width="96"');
    // Mini cauldrons draw no numbers.
    expect(count(ladle, "<text")).toBe(0);
  });
});

describe("white gauge", () => {
  it("is calm, warns one below the limit, is dangerous at it and exploded above", () => {
    expect([gaugeState(3, 7), gaugeState(6, 7), gaugeState(7, 7), gaugeState(8, 7)]).toEqual([
      "calm",
      "warning",
      "danger",
      "exploded",
    ]);
    const out = html(<WhiteGauge total={9} limit={7} />);
    expect(out).toContain('data-state="exploded"');
    expect(out).toContain('aria-label="Smällbär 9 av 7"');
    expect(count(out, "rounded-sm")).toBe(9);
  });
});

describe("tubes, score track, cards and books", () => {
  it("shows 13 tubes and the droplet", () => {
    const out = html(<TubeRack position={4} player="green" />);
    expect(count(out, 'd="M-13 -44')).toBe(TUBES.length);
    expect(out).toContain("Provrör, droppen vid rör 4");
  });

  it("shows tiles 0–50, a rat at every rat-tail gap and the seal side per player", () => {
    const out = html(
      <ScoreTrack
        players={[
          { name: "Ada", color: "blue", score: 7 },
          { name: "Bo", color: "red", score: 57 },
        ]}
      />,
    );
    expect(count(out, 'viewBox="-18 -18 36 36"')).toBe(51);
    expect(count(out, 'fill="#8b7b6b"')).toBe(RAT_TAIL_GAPS.length);
    expect(out).toContain("Bo: 57 segerpoäng");
    // Both markers sit on tile 7 (57 is 7 on the second lap).
    expect(count(out, "var(--p-")).toBe(4);
  });

  it("renders all 24 fortune cards with our own names and texts, in their timing family", () => {
    for (const f of FORTUNES) {
      const out = html(<FortuneCard id={f.id} />);
      expect(out).toContain(`data-timing="${f.timing}"`);
      expect(out).not.toMatch(/fortune\./);
    }
    expect(html(<FortuneCard id="F10-pot-fills" />)).toContain("Grytan stiger");
    expect(html(<FortuneCard id={"nope" as never} />)).toBe("");
  });

  it("renders every recipe book with its prices, effect and set bookmarks", () => {
    for (const b of BOOKS) {
      const out = html(<RecipeBook book={b.id} />);
      expect(out).not.toMatch(/book\./);
      expect(count(out, 'width="30" height="30"')).toBe(Object.keys(b.prices).length);
      expect(count(out, "rounded-b-sm")).toBe(b.set ?? 0);
    }
    expect(html(<RecipeBook book="blue-3" />)).toContain("Korpskalle, bok 3");
    expect(html(<RecipeBook book="black-2p" />)).toContain("Dödskallefjäril, 2 spelare");
    expect(html(<RecipeBook book="black-34p" />)).toContain("3–4 spelare");
    expect(html(<RecipeBook book="orange" />)).toContain("Ingen effekt.");
  });
});

describe("art packs are swappable", () => {
  it("every component draws through the active pack", () => {
    const marker = (what: string) => <g data-art={what} />;
    const fake: ArtPack = {
      id: "test",
      defs: () => <defs data-art="defs" />,
      surfaces: { wood: "w", parchment: "p" },
      chip: () => marker("chip"),
      icon: () => marker("icon"),
      dieFace: () => marker("die"),
      cauldronBody: () => marker("body"),
      bubble: () => marker("bubble"),
      ladle: () => marker("ladle"),
      tube: () => marker("tube"),
      scoreTile: () => marker("tile"),
      rat: () => marker("rat"),
      fortuneCard: () => <div data-art="card" />,
      recipeBook: (p) => <div data-art="book">{p.chip(1)}</div>,
    };
    const out = html(
      <ArtProvider pack={fake}>
        <ArtDefs />
        <Chip color="red" value={2} />
        <Icon name="bag" />
        <DieFace face={{ kind: "ruby", amount: 1 }} />
        <Cauldron rim="blue" name="x" chips={[{ index: 1, color: "red", value: 1 }]} />
        <TubeRack position={0} player="red" />
        <ScoreTrack players={[]} />
        <FortuneCard id="F01-lucky-deal" />
        <RecipeBook book="red-1" />
      </ArtProvider>,
    );
    for (const what of [
      "defs",
      "chip",
      "icon",
      "die",
      "body",
      "bubble",
      "ladle",
      "tube",
      "tile",
      "rat",
      "card",
      "book",
    ])
      expect(out, what).toContain(`data-art="${what}"`);
    expect(count(out, 'data-art="bubble"')).toBe(TRACK.length);
    // The basic pack draws nothing in the fake's place.
    expect(out).not.toContain("var(--chip-red)");
    expect(basicPack.id).toBe("basic");
  });

  it("the gallery renders every section", () => {
    const out = html(<GalleryPage />);
    for (const heading of [
      "Ingredienser",
      "Ikoner",
      "Kittel",
      "Provrör",
      "Poängspår",
      "Spådomskort",
      "Receptböcker",
      "Ljud",
      "Ytor",
    ])
      expect(out, heading).toContain(heading);
    expect(count(out, "data-timing=")).toBe(FORTUNES.length);
  });
});
