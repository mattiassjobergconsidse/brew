import { describe, expect, it } from "vitest";
import {
  CHIP_COLORS,
  DEFAULT_EXPLOSION_THRESHOLD,
  ENGINE_API_VERSION,
  PLAYER_COLORS,
  ROUND_COUNT,
  SET_COLORS,
} from "./index";

describe("domain vocabulary", () => {
  it("exposes the engine API version", () => {
    expect(ENGINE_API_VERSION).toBe(0);
  });

  it("R-COMP-2: has the eight chip colours", () => {
    expect([...CHIP_COLORS].sort()).toEqual(
      ["black", "blue", "green", "orange", "purple", "red", "white", "yellow"].sort(),
    );
  });

  it("R-COMP-4: five colours have four book sets", () => {
    expect([...SET_COLORS].sort()).toEqual(["blue", "green", "purple", "red", "yellow"]);
  });

  it("R-COMP-1: base game has four player colours", () => {
    expect(PLAYER_COLORS).toEqual(["yellow", "blue", "green", "red"]);
  });

  it("R-ROUND: a game has 9 rounds", () => {
    expect(ROUND_COUNT).toBe(9);
  });

  it("R-BREW-4: whites above 7 explode by default", () => {
    expect(DEFAULT_EXPLOSION_THRESHOLD).toBe(7);
  });
});
