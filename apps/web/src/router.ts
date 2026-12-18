import { useSyncExternalStore } from "react";

/**
 * Minimal hash router (GitHub Pages has no SPA fallback, see PLAN.md §3).
 * Routes look like `#/join?r=ROOM&k=SECRET`.
 */
export type Route = "home" | "join" | "game" | "gallery" | "notFound";

export interface Location {
  route: Route;
  params: URLSearchParams;
}

const ROUTES: Record<string, Route> = {
  "": "home",
  "/": "home",
  "/join": "join",
  "/game": "game",
  "/gallery": "gallery",
};

export function parseHash(hash: string): Location {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const [path = "", query = ""] = raw.split("?", 2);
  return { route: ROUTES[path] ?? "notFound", params: new URLSearchParams(query) };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getHash(): string {
  return window.location.hash;
}

export function useLocation(): Location {
  const hash = useSyncExternalStore(subscribe, getHash, () => "");
  return parseHash(hash);
}

export function href(route: Exclude<Route, "notFound">): string {
  return route === "home" ? "#/" : `#/${route}`;
}
