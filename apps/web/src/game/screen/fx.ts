/**
 * Game effects driven by events (STYLE_GUIDE §7): sounds, the explosion shake
 * and the Android haptic. The sound switch is remembered on the device.
 */
import type { GameEvent, PlayerId } from "@brew/engine";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { playSound, type SoundName } from "../../sound/sounds";

const SOUND_KEY = "brygd.sound";
const listeners = new Set<() => void>();

function readSound(): boolean {
  try {
    return globalThis.localStorage?.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

let soundOn = readSound();

export function setSoundOn(on: boolean): void {
  soundOn = on;
  try {
    globalThis.localStorage?.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  for (const l of listeners) l();
}

export function useSoundOn(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => soundOn,
    () => soundOn,
  );
}

/** The sounds an update should play for `me` ("all": a TV, everyone's), in order, without repeats. */
export function soundsFor(events: readonly GameEvent[], me: PlayerId | null | "all"): SoundName[] {
  const out = new Set<SoundName>();
  for (const e of events) {
    if (e.type === "gameFinished") out.add("fanfare");
    if (!("player" in e) || (me !== "all" && e.player !== me)) continue;
    if (e.type === "custom" && e.name === "bonusDieRolled") out.add("die");
    if (e.type === "chipPlaced") out.add("plop");
    else if (e.type === "potExploded") out.add("explode");
    else if (e.type === "flaskChanged") out.add("cork");
    else if (e.type === "rubiesChanged" && e.delta > 0) out.add("gem");
    else if (e.type === "chipGained") out.add("coin");
  }
  // The explosion drowns out the plop of the chip that caused it.
  if (out.has("explode")) out.delete("plop");
  return [...out];
}

/**
 * Play the sounds and haptics for each new update (keyed by `version`), and
 * report whether the pot is shaking right now (250 ms after an explosion).
 */
export function useGameFx(
  version: number,
  events: readonly GameEvent[],
  me: PlayerId | null | "all",
): { shaking: boolean } {
  const sound = useSoundOn();
  const seen = useRef(version);
  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    const sounds = soundsFor(events, me);
    if (sound) for (const s of sounds) playSound(s);
    if (sounds.includes("explode")) {
      (navigator as { vibrate?: (p: number[]) => boolean }).vibrate?.([60, 40, 120]);
      setShaking(true);
      const timer = setTimeout(() => setShaking(false), 900);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [version, events, me, sound]);
  return { shaking };
}
