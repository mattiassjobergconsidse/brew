import { describe, expect, it } from "vitest";
import { DEFAULT_EXPLOSION_THRESHOLD, ENGINE_API_VERSION } from "./index";

describe("@brew/engine placeholder", () => {
  it("exposes the API version", () => {
    expect(ENGINE_API_VERSION).toBe(1);
  });
  it("uses the rulebook explosion threshold (R-BREW-4)", () => {
    expect(DEFAULT_EXPLOSION_THRESHOLD).toBe(7);
  });
});
