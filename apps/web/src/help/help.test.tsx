/** Phase 12: settings, the rules in brief and the ingredient help. */
import { basePack } from "@brew/content";
import { buildRegistry, createGame, viewFor } from "@brew/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsPanel } from "../components/SettingsPanel";
import { setLanguage } from "../i18n";
import { RulesPage } from "../pages/RulesPage";
import { QUICK_REFERENCE } from "../rules/quickRef";
import {
  applyMotion,
  DEFAULTS,
  getSetting,
  lessMotion,
  setSetting,
  vibrate,
} from "../settings/settings";
import { AllBooks, GameHouseRules, GameIngredients, QuickReference } from "./Help";

const REG = buildRegistry([basePack]);

afterEach(() => {
  setLanguage("sv");
  for (const [k, v] of Object.entries(DEFAULTS)) setSetting(k as keyof typeof DEFAULTS, v);
});

describe("rules in brief", () => {
  it("has the same sections in Swedish and English, each with points", () => {
    const ids = (l: "sv" | "en") => QUICK_REFERENCE[l].map((s) => s.id);
    expect(ids("sv")).toEqual(ids("en"));
    for (const l of ["sv", "en"] as const)
      for (let i = 0; i < QUICK_REFERENCE[l].length; i++) {
        const sv = QUICK_REFERENCE.sv[i];
        const en = QUICK_REFERENCE.en[i];
        expect(sv?.points.length, sv?.id).toBe(en?.points.length);
        expect(QUICK_REFERENCE[l][i]?.points.length).toBeGreaterThan(0);
      }
  });

  it("never names the published game (IP guardrail)", () => {
    const text = JSON.stringify(QUICK_REFERENCE);
    expect(text).not.toMatch(/kvacksalvare|quacks|quedlinburg/i);
  });

  it("renders on the rules page with every recipe book group", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(<RulesPage />);
    expect(html).toContain("Rules in brief");
    expect(html).toContain("Scoring A–F");
    expect(html).toContain("All recipe books");
    expect(html).toContain("Raven skull");
  });
});

describe("in-game help", () => {
  it("lists this game's ingredients, with yellow and purple marked as later", () => {
    setLanguage("en");
    const view = viewFor(
      createGame(
        {
          players: [
            { id: "a", name: "A", color: "red" },
            { id: "b", name: "B", color: "blue" },
          ],
          startPlayer: "a",
          packs: ["base"],
        },
        REG,
        "help",
      ),
      "a",
      REG,
    );
    const html = renderToStaticMarkup(<GameIngredients view={view} limit={7} />);
    expect(html).toContain("worth more than 7");
    expect(html).toContain("(from round 2)");
    expect(html).toContain("(from round 3)");
    expect(renderToStaticMarkup(<GameHouseRules rules={{}} />)).toContain("No house rules");
    expect(renderToStaticMarkup(<GameHouseRules rules={{ lockstepRounds1to8: true }} />)).toContain(
      "<strong>",
    );
    expect(renderToStaticMarkup(<QuickReference headingLevel={3} />)).toContain("<h3");
    expect(renderToStaticMarkup(<AllBooks />)).toContain('aria-expanded="false"');
  });
});

describe("settings", () => {
  it("switches are remembered and less motion follows the switch", () => {
    const store = new Map<string, string>();
    const classes = new Set<string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    vi.stubGlobal("document", {
      documentElement: {
        classList: {
          toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)),
        },
      },
    });
    try {
      expect(getSetting("sound")).toBe(true);
      setSetting("sound", false);
      expect(getSetting("sound")).toBe(false);
      expect(store.get("brygd.sound")).toBe("0");
      setSetting("reduceMotion", true);
      expect(lessMotion()).toBe(true);
      expect(classes.has("reduce-motion")).toBe(true);
      setSetting("reduceMotion", false);
      applyMotion();
      expect(classes.has("reduce-motion")).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("vibrates only when allowed", () => {
    const calls: unknown[] = [];
    vi.stubGlobal("navigator", {
      vibrate: (p: unknown) => {
        calls.push(p);
        return true;
      },
    });
    try {
      vibrate(30);
      setSetting("vibration", false);
      vibrate(30);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(calls).toEqual([30]);
  });

  it("the panel shows every switch (no vibration on a TV)", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(<SettingsPanel />);
    for (const label of [
      "Sound",
      "Vibration",
      "Less motion",
      "Skip animations in scoring",
      "Language",
    ])
      expect(html).toContain(label);
    expect(renderToStaticMarkup(<SettingsPanel tv />)).not.toContain("Vibration");
  });
});
