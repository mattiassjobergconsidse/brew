/**
 * The game table, loaded on demand (PLAN.md Phase 12: keeps the start page's
 * bundle small). The lobby calls `preloadGameScreen()` so the code is already
 * there when the host presses Start.
 */
import { lazy, type ReactNode, Suspense } from "react";
import type { Session } from "../../session/session";

const load = () => import("./GameScreen");
const GameScreen = lazy(() => load().then((m) => ({ default: m.GameScreen })));

/** Start fetching the game table's code (idempotent; the browser caches it). */
export function preloadGameScreen(): void {
  void load();
}

export function LazyGameScreen({ session }: { session: Session }): ReactNode {
  return (
    <Suspense fallback={null}>
      <GameScreen session={session} />
    </Suspense>
  );
}
