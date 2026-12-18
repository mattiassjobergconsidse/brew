import { describe, expect, it } from "vitest";
import { PROTOCOL_ENGINE_API, PROTOCOL_VERSION } from "./index";

describe("@brew/protocol placeholder", () => {
  it("has a protocol version", () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(PROTOCOL_ENGINE_API).toBe(1);
  });
});
