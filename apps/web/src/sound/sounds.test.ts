import { describe, expect, it, vi } from "vitest";
import {
  type AudioLike,
  playBubbling,
  playSound,
  RECIPES,
  SOUND_NAMES,
  startBubbling,
} from "./sounds";

/** A fake Web Audio context that records what each recipe builds. */
function fakeAudio() {
  const log: string[] = [];
  const param = () => ({
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const node = (kind: string) => ({
    kind,
    connect: vi.fn(),
    start: vi.fn(() => log.push(`start ${kind}`)),
    stop: vi.fn(),
    frequency: param(),
    gain: param(),
    Q: param(),
    type: "",
    buffer: null as unknown,
  });
  const ctx = {
    currentTime: 1,
    sampleRate: 8000,
    destination: {} as AudioNode,
    createOscillator: () => node("osc"),
    createGain: () => node("gain"),
    createBiquadFilter: () => node("filter"),
    createBuffer: (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource: () => node("noise"),
  } as unknown as AudioLike;
  return { ctx, log };
}

describe("generated sounds", () => {
  it("every sound builds and starts at least one voice", () => {
    expect(Object.keys(RECIPES).sort()).toEqual([...SOUND_NAMES].sort());
    for (const name of SOUND_NAMES) {
      const { ctx, log } = fakeAudio();
      RECIPES[name](ctx, 1);
      expect(log.length, name).toBeGreaterThan(0);
    }
  });

  it("the bubbling loop keeps scheduling until stopped", () => {
    const { ctx, log } = fakeAudio();
    const queued: (() => void)[] = [];
    const cancel = vi.fn();
    const stop = startBubbling(ctx, (fn) => queued.push(fn), cancel);
    queued.shift()?.();
    queued.shift()?.();
    expect(log.filter((l) => l === "start osc")).toHaveLength(3);
    stop();
    expect(cancel).toHaveBeenCalled();
  });

  it("does nothing where the browser has no Web Audio", () => {
    expect(() => playSound("plop")).not.toThrow();
    expect(playBubbling()).toBeTypeOf("function");
  });
});
