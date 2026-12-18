import { describe, expect, it } from "vitest";
import { BOTS_TARGET } from "./index";

describe("@brew/bots placeholder", () => {
  it("targets the current engine and base pack", () => {
    expect(BOTS_TARGET).toEqual({ engine: 2, pack: "base" });
  });
});
