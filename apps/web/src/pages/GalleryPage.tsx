import type { ReactNode } from "react";
import { href } from "../router";
import { Shell } from "./Shell";

/** Phase 0 smoke test of tokens and fonts. Phase 9 turns this into the full component gallery. */
const SWATCHES: { token: string; label: string }[] = [
  { token: "--wood-900", label: "Trä mörk" },
  { token: "--wood-500", label: "Trä" },
  { token: "--parch-100", label: "Pergament" },
  { token: "--gold-400", label: "Guld" },
  { token: "--broth-300", label: "Brygd ljus" },
  { token: "--broth-500", label: "Brygd" },
  { token: "--broth-900", label: "Brygd djup" },
  { token: "--ruby", label: "Rubin" },
  { token: "--chip-white", label: "Smällbär" },
  { token: "--chip-orange", label: "Pumpa" },
  { token: "--chip-green", label: "Korsspindel" },
  { token: "--chip-blue", label: "Korpskalle" },
  { token: "--chip-red", label: "Flugsvamp" },
  { token: "--chip-yellow", label: "Alruna" },
  { token: "--chip-purple", label: "Spökessens" },
  { token: "--chip-black", label: "Dödskallefjäril" },
  { token: "--p-yellow", label: "Spelare gul" },
  { token: "--p-blue", label: "Spelare blå" },
  { token: "--p-green", label: "Spelare grön" },
  { token: "--p-red", label: "Spelare röd" },
];

export function GalleryPage(): ReactNode {
  return (
    <Shell>
      <section className="parchment p-6">
        <h2 className="m-0 mb-4 font-display text-3xl font-normal text-wood-900">Typsnitt</h2>
        <p className="m-0 font-display text-3xl">Kittelns hemlighet</p>
        <p className="m-0 mb-1 text-lg">
          Lägg brickan lika många steg som dess värde. Åäö fungerar.
        </p>
        <p className="m-0 font-ui text-3xl font-extrabold italic">1 2 3 4 · 35 · 15</p>
      </section>
      <section className="parchment p-6">
        <h2 className="m-0 mb-4 font-display text-3xl font-normal text-wood-900">Färger</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {SWATCHES.map(({ token, label }) => (
            <div
              key={token}
              className="overflow-hidden rounded-lg bg-white/60 font-ui text-sm shadow"
            >
              <div className="h-12" style={{ background: `var(${token})` }} />
              <div className="px-2 py-1">
                {label}
                <br />
                <code className="text-xs text-ink-600">{token}</code>
              </div>
            </div>
          ))}
        </div>
      </section>
      <a href={href("home")} className="text-center font-ui font-extrabold text-gold-300">
        ← Till startsidan
      </a>
    </Shell>
  );
}
