/**
 * Phase 19: the four looks. Every look draws every piece, every gradient,
 * filter, pattern and shape it refers to is defined (by the app's
 * <AllArtDefs/>), chips keep their lobe shapes, and the look is a setting.
 */
import { BONUS_DIE_FACES, BOOKS, FORTUNES, TRACK } from "@brew/content";
import { CHIP_COLORS } from "@brew/engine";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsPanel } from "../components/SettingsPanel";
import { Cauldron } from "../game/Cauldron";
import { Chip } from "../game/Chip";
import { FortuneCard } from "../game/FortuneCard";
import { DieFace, Icon } from "../game/Icon";
import { RecipeBook } from "../game/RecipeBook";
import { ScoreTrack } from "../game/ScoreTrack";
import { TubeRack } from "../game/TubeRack";
import { setLanguage } from "../i18n";
import { DEFAULT_LOOK, getLook, LOOKS, setLook } from "../settings/settings";
import { AllArtDefs, ART_PACKS, ArtProvider, ChosenArt, useArt } from "./context";
import { ICON_NAMES } from "./types";

const html = (node: ReactNode) => renderToStaticMarkup(node);

function everything(): ReactNode {
  return (
    <>
      {CHIP_COLORS.map((c) => (
        <Chip key={c} color={c} value={2} />
      ))}
      {ICON_NAMES.map((n) => (
        <Icon key={n} name={n} count={1} />
      ))}
      {BONUS_DIE_FACES.map((f) => (
        <DieFace key={JSON.stringify(f)} face={f} />
      ))}
      <Cauldron
        rim="green"
        name="x"
        chips={[{ index: 3, color: "red", value: 1 }]}
        droplet={2}
        ratStone={4}
        scoring={TRACK.length - 1}
      />
      <Cauldron rim="yellow" name="y" variant="mini" scoring="ladle" />
      <TubeRack position={4} player="blue" />
      <ScoreTrack players={[{ color: "red", score: 51, name: "A" }]} />
      <FortuneCard id={FORTUNES[0]?.id ?? "F01-lucky-deal"} />
      <FortuneCard id={FORTUNES[FORTUNES.length - 1]?.id ?? "F01-lucky-deal"} />
      <RecipeBook book={BOOKS[3]?.id ?? "orange"} />
    </>
  );
}

/** Ids a piece of markup refers to: url(#id) and href="#id". */
function references(markup: string): Set<string> {
  const ids = new Set<string>();
  for (const m of markup.matchAll(/url\(#([\w-]+)\)|href="#([\w-]+)"/g))
    ids.add(m[1] ?? m[2] ?? "");
  return ids;
}

const DEFINED = new Set([...html(<AllArtDefs />).matchAll(/id="([\w-]+)"/g)].map((m) => m[1]));

afterEach(() => {
  setLanguage("sv");
  setLook(DEFAULT_LOOK);
});

describe("looks", () => {
  it.each(LOOKS)("%s draws every piece, with every reference defined", (look) => {
    const out = html(<ArtProvider pack={ART_PACKS[look]}>{everything()}</ArtProvider>);
    expect(out.length).toBeGreaterThan(10_000);
    const missing = [...references(out)].filter((id) => !DEFINED.has(id));
    expect(missing).toEqual([]);
  });

  it("each look draws chips its own way but keeps the shape per colour", () => {
    const chip = (look: (typeof LOOKS)[number]) =>
      html(
        <ArtProvider pack={ART_PACKS[look]}>
          <Chip color="purple" value={3} />
        </ArtProvider>,
      );
    const drawn = LOOKS.map(chip);
    expect(new Set(drawn).size).toBe(LOOKS.length);
    for (const look of ["illustrated", "detailed", "lifelike"] as const)
      expect(chip(look)).toContain("#ill-blob-purple");
    expect(DEFINED.has("ill-blob-purple")).toBe(true);
  });

  it("ids are unique across the looks' definitions", () => {
    const all = [...html(<AllArtDefs />).matchAll(/id="([\w-]+)"/g)].map((m) => m[1]);
    expect(all.length).toBe(new Set(all).size);
  });
});

function Which(): ReactNode {
  return <span>{useArt().id}</span>;
}

describe("the look setting", () => {
  it("defaults to detailed and the app draws with the chosen look", () => {
    expect(getLook()).toBe("detailed");
    expect(
      html(
        <ChosenArt>
          <Which />
        </ChosenArt>,
      ),
    ).toContain("detailed");
    setLook("lifelike");
    expect(
      html(
        <ChosenArt>
          <Which />
        </ChosenArt>,
      ),
    ).toContain("lifelike");
  });

  it("is remembered on the device", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    setLook("basic");
    expect(store.get("brygd.look")).toBe("basic");
    vi.unstubAllGlobals();
  });

  it("the settings offer the four looks, each with a preview chip", () => {
    setLanguage("en");
    const out = html(<SettingsPanel />);
    for (const label of ["Simple", "Illustrated", "Detailed", "Lifelike"])
      expect(out).toContain(label);
    expect(out.match(/role="radio"/g)).toHaveLength(4);
    expect(out).toMatch(/aria-checked="true"[^>]*>.*?Detailed/);
    setLook("lifelike");
    expect(html(<SettingsPanel />)).toContain("May be slow on older phones");
  });
});
