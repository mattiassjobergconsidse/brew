/**
 * Device settings (PLAN.md Phase 12): sound, vibration, less motion and the
 * scoring story's animations. Kept in localStorage per device; every switch is
 * a tiny external store so any component can read it with a hook.
 *
 * "Less motion" is on when the player turns it on here **or** the system asks
 * for reduced motion; it puts `reduce-motion` on `<html>`, which the CSS uses
 * for all game motion (fades only, no shake or arcs).
 */
import { useSyncExternalStore } from "react";

export type SettingKey = "sound" | "vibration" | "reduceMotion" | "skipAnimations";

const STORAGE: Record<SettingKey, string> = {
  sound: "brygd.sound",
  vibration: "brygd.vibration",
  reduceMotion: "brygd.reduceMotion",
  skipAnimations: "brygd.skipAnimations",
};

export const DEFAULTS: Record<SettingKey, boolean> = {
  sound: true,
  vibration: true,
  reduceMotion: false,
  skipAnimations: false,
};

/** Values stored before Phase 12 ("on"/"off" for sound, "1"/"0" for the story). */
function parse(raw: string | null, fallback: boolean): boolean {
  if (raw === null) return fallback;
  return raw === "on" || raw === "1" || raw === "true";
}

function read(key: SettingKey): boolean {
  try {
    return parse(globalThis.localStorage?.getItem(STORAGE[key]) ?? null, DEFAULTS[key]);
  } catch {
    return DEFAULTS[key];
  }
}

const values = Object.fromEntries(
  (Object.keys(STORAGE) as SettingKey[]).map((k) => [k, read(k)]),
) as Record<SettingKey, boolean>;
const listeners = new Set<() => void>();

export function getSetting(key: SettingKey): boolean {
  return values[key];
}

export function setSetting(key: SettingKey, on: boolean): void {
  values[key] = on;
  try {
    globalThis.localStorage?.setItem(STORAGE[key], on ? "1" : "0");
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  applyMotion();
  for (const l of listeners) l();
}

export function useSetting(key: SettingKey): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => values[key],
    () => values[key],
  );
}

/** Does the system ask for reduced motion? */
function systemReducedMotion(): boolean {
  try {
    return !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Less motion: the player's switch or the system setting. */
export function lessMotion(): boolean {
  return values.reduceMotion || systemReducedMotion();
}

/** Put `reduce-motion` on `<html>` when motion should be reduced. */
export function applyMotion(): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("reduce-motion", lessMotion());
}

/** Vibrate (Android) if the player allows it; a no-op elsewhere. */
export function vibrate(pattern: number | number[]): void {
  if (!values.vibration) return;
  (globalThis.navigator as { vibrate?: (p: number | number[]) => boolean } | undefined)?.vibrate?.(
    pattern,
  );
}

/** Start following the system's reduced-motion setting (call once at startup). */
export function initSettings(): void {
  applyMotion();
  applyLook();
  try {
    globalThis
      .matchMedia?.("(prefers-reduced-motion: reduce)")
      .addEventListener("change", applyMotion);
  } catch {
    // Old browsers: the class is still set once at startup.
  }
}

/**
 * The look (Phase 19): which art pack draws the game. "detailed" is the
 * default; "basic" is the light, high-contrast fallback.
 */
export const LOOKS = ["basic", "illustrated", "detailed", "lifelike"] as const;
export type Look = (typeof LOOKS)[number];
export const DEFAULT_LOOK: Look = "detailed";
const LOOK_STORAGE = "brygd.look";

function readLook(): Look {
  try {
    const raw = globalThis.localStorage?.getItem(LOOK_STORAGE);
    return (LOOKS as readonly string[]).includes(raw ?? "") ? (raw as Look) : DEFAULT_LOOK;
  } catch {
    return DEFAULT_LOOK;
  }
}

let look: Look = readLook();
const lookListeners = new Set<() => void>();

export function getLook(): Look {
  return look;
}

/** Put the look on `<html data-look>`, which the page background uses. */
export function applyLook(): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset["look"] = look;
}

export function setLook(next: Look): void {
  look = next;
  applyLook();
  try {
    globalThis.localStorage?.setItem(LOOK_STORAGE, next);
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  for (const l of lookListeners) l();
}

export function useLook(): Look {
  return useSyncExternalStore(
    (l) => {
      lookListeners.add(l);
      return () => lookListeners.delete(l);
    },
    () => look,
    () => look,
  );
}
