import { BOOK_PRESETS } from "@brew/content";
import { DEFAULT_HOUSE_RULES } from "@brew/engine";
import { DEFAULT_LOBBY_SETTINGS, type LobbyView } from "@brew/protocol";
import { describe, expect, it } from "vitest";
import { translate } from "../i18n";
import {
  canStart,
  changedRules,
  inviteLink,
  isStandard,
  presetOf,
  ruleChoices,
  ruleHelp,
  ruleTitle,
  ruleValue,
  valueLabel,
  withRule,
} from "./model";
import { moved, slotAt } from "./reorder";

const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
  translate("en", key, vars);

describe("book presets", () => {
  it("recognises each preset and calls anything else custom", () => {
    expect(presetOf(BOOK_PRESETS.firstGame)).toBe("firstGame");
    expect(presetOf(BOOK_PRESETS.set3)).toBe("set3");
    expect(presetOf({ ...BOOK_PRESETS.set2, red: 4 })).toBe("custom");
  });
});

describe("house rules in the lobby", () => {
  it("offers each rule's choices, standard first for booleans", () => {
    expect(ruleChoices("showBagContents")).toEqual([true, false]);
    expect(ruleChoices("tubeOverflow")).toEqual(["stop", "overflowToCauldron"]);
    expect(ruleChoices("rubySupply")).toEqual(["unlimited", 20, 15, 10]);
  });

  it("tracks what differs from standard, dropping rules set back to standard", () => {
    expect(changedRules({})).toEqual([]);
    const one = withRule({}, "lockstepRounds1to8", true);
    expect(one).toEqual({ lockstepRounds1to8: true });
    expect(changedRules(one)).toEqual(["lockstepRounds1to8"]);
    expect(withRule(one, "lockstepRounds1to8", false)).toEqual({});
    expect(changedRules({ showBagContents: true })).toEqual([]);
    expect(ruleValue({}, "rubySupply")).toBe(DEFAULT_HOUSE_RULES.rubySupply);
    expect(isStandard("rubySupply", 20)).toBe(false);
  });

  it("labels every value readably", () => {
    expect(valueLabel(t, "showBagContents", true)).toBe("On");
    expect(valueLabel(t, "showBagContents", false)).toBe("Off");
    expect(valueLabel(t, "rubySupply", "unlimited")).toBe("Unlimited");
    expect(valueLabel(t, "rubySupply", 20)).toBe("At most 20");
    expect(valueLabel(t, "returnedChipsGoTo", "removed")).toBe("Out of the game");
    expect(ruleTitle(t, "showBagContents")).toBe("Show bag contents");
    expect(ruleHelp(t, "showBagContents")).toMatch(/never the order/);
  });
});

describe("starting and inviting", () => {
  const lobby = (players: { ready: boolean; color: "red" | "blue" | null }[]): LobbyView => ({
    players: players.map((p, i) => ({
      id: `p${i}`,
      name: `P${i}`,
      connected: true,
      host: i === 0,
      bot: null,
      ...p,
    })),
    settings: DEFAULT_LOBBY_SETTINGS,
    started: false,
    minPlayers: 2,
    maxPlayers: 4,
    watchers: 0,
    successor: null,
    epoch: 0,
  });

  it("needs 2–4 ready players, each with their own colour", () => {
    expect(canStart(lobby([{ ready: true, color: "red" }]))).toBe(false);
    expect(
      canStart(
        lobby([
          { ready: true, color: "red" },
          { ready: false, color: "blue" },
        ]),
      ),
    ).toBe(false);
    expect(
      canStart(
        lobby([
          { ready: true, color: "red" },
          { ready: true, color: null },
        ]),
      ),
    ).toBe(false);
    expect(
      canStart(
        lobby([
          { ready: true, color: "red" },
          { ready: true, color: "red" },
        ]),
      ),
    ).toBe(false);
    expect(
      canStart(
        lobby([
          { ready: true, color: "red" },
          { ready: true, color: "blue" },
        ]),
      ),
    ).toBe(true);
  });

  it("builds the join link from the page address, passing tabs mode on", () => {
    const room = { roomId: "ABCDEFGH01", secret: "ABCDEFGH01MNPQRS" };
    const page = "https://x.github.io/brew/#/host?r=ABCDEFGH01";
    expect(inviteLink(room, "p2p", page)).toBe(
      "https://x.github.io/brew/#/join?r=ABCDEFGH01&k=ABCDEFGH01MNPQRS",
    );
    expect(inviteLink(room, "tabs", page)).toMatch(/&net=tabs$/);
  });
});

describe("reordering seats", () => {
  it("moves an item and clamps the target", () => {
    expect(moved(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moved(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moved(["a", "b", "c"], 1, 9)).toEqual(["a", "c", "b"]);
    expect(moved(["a", "b", "c"], 5, 0)).toEqual(["a", "b", "c"]);
  });

  it("finds the slot under the pointer", () => {
    expect(slotAt(5, [10, 30, 50])).toBe(0);
    expect(slotAt(31, [10, 30, 50])).toBe(2);
    expect(slotAt(99, [10, 30, 50])).toBe(2);
  });
});
