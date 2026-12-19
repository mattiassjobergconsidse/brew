/**
 * Game effects driven by events (STYLE_GUIDE §7): sounds, the explosion shake
 * and the Android haptic, each behind its switch in the settings.
 */
import type { GameEvent, PlayerId } from "@brew/engine";
import { useEffect, useRef, useState } from "react";
import { setSetting, useSetting, vibrate } from "../../settings/settings";
import { playSound, type SoundName } from "../../sound/sounds";

export function setSoundOn(on: boolean): void {
  setSetting("sound", on);
}

export function useSoundOn(): boolean {
  return useSetting("sound");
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
      vibrate([60, 40, 120]);
      setShaking(true);
      const timer = setTimeout(() => setShaking(false), 900);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [version, events, me, sound]);
  return { shaking };
}
