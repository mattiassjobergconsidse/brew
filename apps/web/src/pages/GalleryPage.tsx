/**
 * #/gallery (PLAN.md Phase 9): every visual component in every state, for a
 * light check against the approved style board and for accessibility checks
 * (greyscale and simulated colour-blind views of the chips).
 */

import { BONUS_DIE_FACES, BOOKS, FORTUNES, valuesOf } from "@brew/content";
import { CHIP_COLORS, PLAYER_COLORS } from "@brew/engine";
import { type ReactNode, useEffect, useState } from "react";
import { useArt } from "../art/context";
import { ICON_NAMES } from "../art/types";
import { LookChoice } from "../components/SettingsPanel";
import { Button, Panel } from "../components/ui";
import { Cauldron, type PlacedChip } from "../game/Cauldron";
import { Chip } from "../game/Chip";
import { FortuneCard } from "../game/FortuneCard";
import { DieFace, Icon } from "../game/Icon";
import { RecipeBook } from "../game/RecipeBook";
import { ScoreTrack } from "../game/ScoreTrack";
import { TubeRack } from "../game/TubeRack";
import { WhiteGauge } from "../game/WhiteGauge";
import { type StringKey, useT } from "../i18n";
import { href } from "../router";
import { playBubbling, playSound, SOUND_NAMES } from "../sound/sounds";
import { type Deficiency, feColorMatrix } from "../theme/colorBlind";
import { Shell } from "./Shell";

const TOKENS = [
  "--wood-900",
  "--wood-500",
  "--parch-100",
  "--gold-400",
  "--broth-300",
  "--broth-500",
  "--broth-900",
  "--ruby",
  "--p-yellow",
  "--p-blue",
  "--p-green",
  "--p-red",
  "--fort-before",
  "--fort-during",
];

/** A sample pot: chips from bubble 3 (droplet at 2), with the scoring bubble after the last one. */
const SAMPLE: PlacedChip[] = [
  { index: 3, color: "orange", value: 1 },
  { index: 4, color: "white", value: 2 },
  { index: 6, color: "green", value: 2 },
  { index: 7, color: "white", value: 1 },
  { index: 11, color: "blue", value: 4 },
  { index: 13, color: "red", value: 2 },
  { index: 14, color: "white", value: 3 },
  { index: 16, color: "yellow", value: 2 },
  { index: 17, color: "purple", value: 1 },
  { index: 18, color: "black", value: 1 },
];

/** Every chip kind; `labelled` rows use <Chip> (spoken names), the filtered copies are decorative. */
function ChipRow({
  size = 56,
  labelled = false,
}: {
  size?: number;
  labelled?: boolean;
}): ReactNode {
  const art = useArt();
  return (
    <div className="flex flex-wrap items-end gap-2">
      {CHIP_COLORS.flatMap((c) =>
        valuesOf(c).map((v) =>
          labelled ? (
            <Chip key={`${c}${v}`} color={c} value={v} size={size} />
          ) : (
            <svg key={`${c}${v}`} viewBox="-34 -34 68 68" width={size} height={size} aria-hidden>
              {art.chip({ color: c, value: v })}
            </svg>
          ),
        ),
      )}
    </div>
  );
}

function Sounds(): ReactNode {
  const { t } = useT();
  const [stop, setStop] = useState<(() => void) | null>(null);
  useEffect(() => () => stop?.(), [stop]);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="secondary"
        aria-pressed={stop !== null}
        onClick={() => {
          if (stop) {
            stop();
            setStop(null);
          } else setStop(() => playBubbling());
        }}
      >
        {t("sound.bubbling")}
      </Button>
      {SOUND_NAMES.map((name) => (
        <Button key={name} variant="secondary" onClick={() => playSound(name)}>
          {t(`sound.${name}` as StringKey)}
        </Button>
      ))}
    </div>
  );
}

const DEFICIENCIES: readonly Deficiency[] = ["protanopia", "deuteranopia", "tritanopia"];

export function GalleryPage(): ReactNode {
  const { t } = useT();
  const art = useArt();
  return (
    <Shell>
      <h2 className="m-0 text-center font-display text-3xl font-normal text-gold-300">
        {t("gallery.title")}
      </h2>
      <p className="m-0 text-center font-ui text-sm text-parch-200">
        {t("gallery.artPack", { id: art.id })}
      </p>
      <Panel title={t("settings.look")}>
        <LookChoice />
      </Panel>

      <Panel title={t("gallery.fonts")}>
        <p className="m-0 font-display text-3xl">{t("gallery.sampleTitle")}</p>
        <p className="m-0 mb-1 text-lg">{t("gallery.sampleBody")}</p>
        <p className="m-0 font-ui text-3xl font-extrabold italic">1 2 3 4 · 35 · 15</p>
      </Panel>

      <Panel title={t("gallery.colors")}>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {[...TOKENS, ...CHIP_COLORS.map((c) => `--chip-${c}`)].map((token) => (
            <div
              key={token}
              className="overflow-hidden rounded-lg bg-white/60 font-ui text-xs shadow"
            >
              <div className="h-10" style={{ background: `var(${token})` }} />
              <code className="block px-1.5 py-1 text-ink-600">{token}</code>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title={t("gallery.chips")}>
        <ChipRow labelled />
        <ul className="m-0 mt-3 grid list-none grid-cols-2 gap-1 p-0 font-ui text-sm sm:grid-cols-4">
          {CHIP_COLORS.map((c) => (
            <li key={c}>{t(`ingredient.${c}` as StringKey)}</li>
          ))}
        </ul>
      </Panel>

      <Panel title={t("gallery.chipsA11y")}>
        <p className="m-0 mb-3 font-body text-base">{t("gallery.chipsA11yNote")}</p>
        <svg width={0} height={0} aria-hidden className="absolute">
          {/* Colour-vision simulations (Machado et al. 2009), see theme/colorBlind.ts. */}
          {DEFICIENCIES.map((d) => (
            <filter key={d} id={`gallery-${d}`}>
              <feColorMatrix values={feColorMatrix(d)} />
            </filter>
          ))}
        </svg>
        <h3 className="m-0 mb-1 font-ui text-base font-extrabold">{t("gallery.greyscale")}</h3>
        <div className="mb-3 grayscale">
          <ChipRow size={44} />
        </div>
        {DEFICIENCIES.map((d) => (
          <div key={d} className="mb-3">
            <h3 className="m-0 mb-1 font-ui text-base font-extrabold">{t(`gallery.${d}`)}</h3>
            <div style={{ filter: `url(#gallery-${d})` }}>
              <ChipRow size={44} />
            </div>
          </div>
        ))}
      </Panel>

      <Panel title={t("gallery.icons")}>
        <div className="flex flex-wrap items-center gap-3">
          {ICON_NAMES.map((name) => (
            <Icon key={name} name={name} size={44} {...(name === "vp" ? { count: 3 } : {})} />
          ))}
          {PLAYER_COLORS.map((c) => (
            <Icon key={c} name="droplet" player={c} size={36} />
          ))}
          {PLAYER_COLORS.map((c) => (
            <Icon key={c} name="ratStone" player={c} size={36} />
          ))}
        </div>
        <h3 className="m-0 mt-4 mb-2 font-ui text-base font-extrabold">{t("gallery.die")}</h3>
        <div className="flex flex-wrap gap-2">
          {BONUS_DIE_FACES.map((face, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the die's faces are a fixed list
            <DieFace key={i} face={face} size={48} />
          ))}
        </div>
      </Panel>

      <Panel title={t("gallery.cauldron")}>
        <div className="mx-auto max-w-md">
          <Cauldron rim="blue" name="Ada" chips={SAMPLE} droplet={2} ratStone={9} scoring={19} />
        </div>
        <h3 className="m-0 mt-4 mb-2 font-ui text-base font-extrabold">{t("gallery.gauge")}</h3>
        <div className={`${art.surfaces.wood} flex flex-col gap-2 p-3`}>
          {(
            [
              [3, 7],
              [6, 7],
              [7, 7],
              [9, 7],
              [8, 9],
            ] as const
          ).map(([total, limit]) => (
            <WhiteGauge key={`${total}/${limit}`} total={total} limit={limit} />
          ))}
        </div>
        <h3 className="m-0 mt-4 mb-2 font-ui text-base font-extrabold">
          {t("gallery.cauldronMini")}
        </h3>
        <div className="flex flex-wrap gap-3">
          {PLAYER_COLORS.map((c, i) => (
            <Cauldron
              key={c}
              rim={c}
              name={c}
              variant="mini"
              chips={SAMPLE.slice(0, 3 + i * 2)}
              droplet={i}
              scoring={i === 3 ? "ladle" : null}
            />
          ))}
        </div>
      </Panel>

      <Panel title={t("gallery.tubes")}>
        <TubeRack position={4} player="green" />
      </Panel>

      <Panel title={t("gallery.score")}>
        <ScoreTrack
          players={[
            { name: "Ada", color: "blue", score: 0 },
            { name: "Bo", color: "red", score: 12 },
            { name: "Cy", color: "green", score: 49 },
            { name: "Di", color: "yellow", score: 63 },
          ]}
        />
      </Panel>

      <Panel title={t("gallery.fortunes")}>
        <div className="flex flex-wrap justify-center gap-3">
          {FORTUNES.map((f) => (
            <FortuneCard key={f.id} id={f.id} />
          ))}
        </div>
      </Panel>

      <Panel title={t("gallery.books")}>
        <div className="flex flex-wrap justify-center gap-4">
          {BOOKS.map((b) => (
            <RecipeBook key={b.id} book={b.id} />
          ))}
        </div>
      </Panel>

      <Panel title={t("gallery.sounds")}>
        <Sounds />
      </Panel>

      <Panel title={t("gallery.surfaces")}>
        <div className="grid grid-cols-2 gap-3">
          <div className={`${art.surfaces.wood} h-24`} />
          <div className={`${art.surfaces.parchment} h-24`} />
        </div>
      </Panel>

      <a href={href("home")} className="text-center font-ui font-extrabold text-gold-300">
        {t("app.toHome")}
      </a>
    </Shell>
  );
}
