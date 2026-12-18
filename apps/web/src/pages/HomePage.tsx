import type { ReactNode } from "react";
import { href } from "../router";
import { Shell } from "./Shell";

export function HomePage(): ReactNode {
  return (
    <Shell>
      <section className="parchment p-6 sm:p-8">
        <h2 className="m-0 mb-3 font-display text-3xl font-normal text-wood-900">
          Välkommen, kvacksalvare!
        </h2>
        <p className="m-0 mb-4 text-lg leading-relaxed">
          Fyll din kittel, våga dra en ingrediens till – men akta dig för smällbären. Spelet byggs
          nu fas för fas; det här är grundstommen.
        </p>
        <div className="flex flex-wrap gap-3">
          <span className="rounded-xl bg-wood-700 px-5 py-3 font-ui text-lg font-extrabold text-parch-100 opacity-60">
            Skapa spel (snart)
          </span>
          <span className="rounded-xl bg-wood-700 px-5 py-3 font-ui text-lg font-extrabold text-parch-100 opacity-60">
            Gå med (snart)
          </span>
          <a
            href={href("gallery")}
            className="rounded-xl bg-gold-400 px-5 py-3 font-ui text-lg font-extrabold text-wood-900 no-underline shadow-md"
          >
            Stilgalleri
          </a>
        </div>
      </section>
      <p className="text-center font-ui text-sm text-parch-300">Fas 0 · utvecklingsversion</p>
    </Shell>
  );
}
