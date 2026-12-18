import type { ReactNode } from "react";
import { href } from "../router";

/** Page frame: gold title over the wooden table, content on parchment. */
export function Shell({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pt-8 pb-12">
      <header className="mb-6 text-center">
        <a href={href("home")} className="no-underline">
          <h1 className="gold-title m-0 text-6xl sm:text-7xl">Brygd</h1>
        </a>
        <p className="mt-1 text-lg text-parch-200 italic">Ett bryggspel för vänner runt bordet</p>
      </header>
      <main className="flex flex-col gap-5">{children}</main>
    </div>
  );
}
