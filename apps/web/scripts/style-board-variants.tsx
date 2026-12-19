/**
 * Renders docs/design/style-board-variants.html: the approved illustrated look
 * (A) next to two proposals, more detailed (B) and more lifelike (C), all
 * drawn by the real art packs (Phase 19).
 * Run: pnpm --filter @brew/web style-board
 */
import { writeFileSync } from "node:fs";
import type { ChipColor, PlayerColor } from "@brew/engine";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArtDefs, ArtProvider } from "../src/art/context";
import { illustratedPack } from "../src/art/illustrated";
import { detailedPack } from "../src/art/illustrated/detailed";
import { lifelikePack } from "../src/art/illustrated/lifelike";
import type { ArtPack, IconName } from "../src/art/types";
import { Cauldron, type PlacedChip } from "../src/game/Cauldron";
import { Chip } from "../src/game/Chip";
import { Icon } from "../src/game/Icon";

const COLORS: ChipColor[] = [
  "white",
  "orange",
  "green",
  "blue",
  "red",
  "yellow",
  "purple",
  "black",
];
const ICONS: IconName[] = ["ruby", "coin", "vp", "droplet", "flaskFull", "bag"];
const POT = (
  [
    [3, "white", 1],
    [5, "orange", 1],
    [7, "red", 2],
    [10, "green", 1],
    [11, "white", 3],
    [14, "blue", 2],
    [18, "yellow", 4],
    [19, "white", 2],
    [22, "purple", 1],
    [23, "black", 1],
  ] as const
).map(([index, color, value]) => ({ index, color, value })) as PlacedChip[];

const VARIANTS: { key: string; title: string; note: string; pack: ArtPack }[] = [
  {
    key: "A",
    title: "A · Illustrerad (godkänd)",
    note: "Den du godkände: skuggade brickor, nitad kittel, blanka bubblor.",
    pack: illustratedPack,
  },
  {
    key: "B",
    title: "B · Mer detaljerad",
    note: "Samma stil plus tryckt innerkant och gravyrskuggning på brickorna, finare detaljer i bilderna, graverat band på kitteln, örter och ånga i buljongen och glitter på bubblorna.",
    pack: detailedPack,
  },
  {
    key: "C",
    title: "C · Mer verklighetstrogen",
    note: "Inga tuschkonturer. Brickorna får papperskorn och ljus som fångas i kanten, kanten blir hamrad metall, buljongen får ljusreflexer som en vätska och bubblorna blir genomskinliga. Bygger på SVG-filter, som är tyngre att rita: måste provas på en vanlig Android-telefon innan det kan väljas.",
    pack: lifelikePack,
  },
];

function render(art: ArtPack, el: () => ReactElement): string {
  return renderToStaticMarkup(<ArtProvider pack={art}>{el()}</ArtProvider>);
}
const defsOf = (art: ArtPack) =>
  renderToStaticMarkup(
    <ArtProvider pack={art}>
      <ArtDefs />
    </ArtProvider>,
  );

const chipRow =
  (size: number, colors = COLORS) =>
  () => (
    <span className="row">
      {colors.map((c, i) => (
        <Chip key={c} color={c} value={((i % 4) + 1) as 1 | 2 | 3 | 4} size={size} />
      ))}
    </span>
  );
const pot = (size: number) => () => (
  <Cauldron rim="blue" name="Bo" chips={POT} droplet={3} ratStone={6} scoring={24} size={size} />
);
const mini = (rim: PlayerColor) => () => (
  <Cauldron rim={rim} name={rim} chips={POT.slice(0, 5)} variant="mini" size={96} />
);
const icons = () => (
  <span className="row">
    {ICONS.map((n) => (
      <Icon key={n} name={n} {...(n === "vp" ? { count: 2 } : {})} size={52} />
    ))}
  </span>
);

const columns = (body: (v: (typeof VARIANTS)[number]) => string) =>
  `<div class="cols">${VARIANTS.map((v) => `<div class="col"><h3>${v.title}</h3>${body(v)}</div>`).join("")}</div>`;

const html = `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brygd style board: three looks</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Fondamento&family=Alegreya:ital,wght@0,400;0,700;1,400&family=Alegreya+Sans:ital,wght@0,500;0,800;1,800&display=swap" rel="stylesheet">
<style>
:root{
  --wood-900:#3b2516;--wood-700:#6b4428;--wood-600:#7f5a38;--wood-500:#9e744a;
  --parch-100:#f6ecd6;--parch-200:#ead8b4;--parch-300:#d2bb98;
  --ink-900:#3a2a1c;--ink-600:#6b5640;
  --gold-300:#f5cf7a;--gold-400:#ecb254;--gold-600:#b8862b;--gold-800:#7a5514;
  --broth-100:#e3f1ea;--broth-300:#a9d3c2;--broth-500:#6fae98;--broth-700:#3f7f6c;--broth-900:#244c41;
  --ruby:#c8102e;--ruby-hi:#ff6b7d;
  --chip-white:#e9eef0;--chip-orange:#e07b2a;--chip-green:#4f9a4a;--chip-blue:#4a86b8;
  --chip-red:#d0333a;--chip-yellow:#e8c63a;--chip-purple:#a24d9a;--chip-black:#2f2935;
  --p-yellow:#e2b324;--p-blue:#2c4fa8;--p-green:#2f8a46;--p-red:#c0262b;
}
*{box-sizing:border-box}
body{margin:0;font-family:Alegreya,serif;color:var(--ink-900);
  background:repeating-linear-gradient(90deg,rgba(0,0,0,.10) 0 2px,transparent 2px 23px),linear-gradient(180deg,var(--wood-600),var(--wood-700) 60%,var(--wood-900));background-attachment:fixed}
.wrap{max-width:1280px;margin:0 auto;padding:28px 18px 60px}
h1{font-family:Fondamento,serif;font-size:44px;margin:0;color:var(--gold-400);text-shadow:0 2px 0 var(--gold-800),0 4px 10px rgba(0,0,0,.5)}
.sub{color:var(--parch-200);font-style:italic;margin:4px 0 22px}
.parch{background:var(--parch-100);border-radius:14px;padding:20px 22px;margin:0 0 22px;box-shadow:0 6px 18px rgba(30,15,5,.45),inset 0 0 60px rgba(160,120,60,.35)}
h2{font-family:Fondamento,serif;font-weight:400;font-size:28px;margin:0 0 12px;color:var(--wood-900)}
h3{font-family:Fondamento,serif;font-weight:400;font-size:21px;margin:0 0 8px;color:var(--wood-900)}
p,li{line-height:1.45}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:16px}
.col{background:var(--parch-200);border-radius:12px;padding:12px}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.dark{background:var(--wood-900);border-radius:10px;padding:10px;margin-top:8px}
small{color:var(--ink-600)}
</style>
</head>
<body>${VARIANTS.map((v) => defsOf(v.pack)).join("")}<div class="wrap">
<h1>Brygd · tre utseenden</h1>
<p class="sub">Fas 19 · A är godkänd · B och C är förslag · ritat av appens egen kod · allt är egen grafik</p>

<section class="parch">
<h2>Skillnaden i korthet</h2>
${columns((v) => `<p>${v.note}</p>`)}
</section>

<section class="parch">
<h2>Ingredienser i spelstorlek</h2>
${columns((v) => `${render(v.pack, chipRow(44))}<div class="dark">${render(v.pack, chipRow(44))}</div>`)}
</section>

<section class="parch">
<h2>Ingredienser på nära håll</h2>
${columns((v) => render(v.pack, chipRow(118, ["orange", "red", "blue", "black"])))}
</section>

<section class="parch">
<h2>Kitteln</h2>
${columns((v) => `${render(v.pack, pot(380))}<div class="row" style="margin-top:8px">${render(v.pack, mini("yellow"))}${render(v.pack, mini("green"))}${render(v.pack, mini("red"))}</div>`)}
</section>

<section class="parch">
<h2>Ikoner</h2>
${columns((v) => render(v.pack, icons))}
</section>

<section class="parch">
<h2>Att tänka på</h2>
<ul>
<li><b>Läsbarhet:</b> ju mer detaljer, desto mer måste siffrorna och formerna fortfarande synas direkt på en liten telefon. Kolla raden "spelstorlek" ovan.</li>
<li><b>Prestanda:</b> A och B ritas med vanliga färgtoningar och är lätta. C använder ljusfilter som kostar mer, särskilt med många brickor i kitteln. C behöver ett test på en mellanklass-Android; vid behov kan brickorna förritas till bilder när spelet startar.</li>
<li>Det går också att blanda, till exempel brickorna från B och kitteln från C.</li>
</ul>
</section>
</div></body></html>
`;

const out = new URL("../../../docs/design/style-board-variants.html", import.meta.url);
writeFileSync(out, html);
console.log(`wrote ${out.pathname} (${Math.round(Buffer.byteLength(html) / 1024)} kB)`);
