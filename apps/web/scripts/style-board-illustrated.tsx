/**
 * Renders docs/design/style-board-illustrated.html from the real art packs, so
 * the board shows exactly what the app would draw (Phase 19).
 * Run: pnpm --filter @brew/web style-board
 */
import { writeFileSync } from "node:fs";
import type { ChipColor, ChipValue, PlayerColor } from "@brew/engine";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { basicPack } from "../src/art/basic";
import { ArtDefs, ArtProvider } from "../src/art/context";
import { illustratedPack } from "../src/art/illustrated";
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
const NAMES: Record<ChipColor, string> = {
  white: "Vit · bär",
  orange: "Orange · pumpa",
  green: "Grön · spindel",
  blue: "Blå · fågelskalle",
  red: "Röd · flugsvamp",
  yellow: "Gul · rotgubbe",
  purple: "Lila · irrbloss",
  black: "Svart · nattfjäril",
};
const ICONS: IconName[] = ["ruby", "coin", "vp", "droplet", "flaskFull", "flaskEmpty", "bag"];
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

/** Render in a pack. Each pack's defs go once at the top of the page. */
function render(art: ArtPack, el: () => ReactElement): string {
  return renderToStaticMarkup(<ArtProvider pack={art}>{el()}</ArtProvider>);
}
const defsOf = (art: ArtPack) =>
  renderToStaticMarkup(
    <ArtProvider pack={art}>
      <ArtDefs />
    </ArtProvider>,
  );

const chipRow = (c: ChipColor) => (
  <span className="row">
    {([1, 2, 4] as ChipValue[]).map((v) => (
      <Chip key={v} color={c} value={v} size={64} />
    ))}
  </span>
);

const potOf = (size: number) => (
  <Cauldron rim="red" name="Ada" chips={POT} droplet={3} ratStone={6} scoring={24} size={size} />
);

const minis = () => (
  <span className="row">
    {(["yellow", "blue", "green", "red"] as PlayerColor[]).map((p) => (
      <Cauldron key={p} rim={p} name={p} chips={POT.slice(0, 5)} variant="mini" size={110} />
    ))}
  </span>
);

const icons = () => (
  <span className="row">
    {ICONS.map((n) => (
      <Icon key={n} name={n} {...(n === "vp" ? { count: 2 } : {})} size={56} />
    ))}
    <Icon name="droplet" player="blue" size={56} />
    <Icon name="droplet" player="yellow" size={56} />
  </span>
);

const ill = illustratedPack;
const chipsGrid = COLORS.map(
  (c) =>
    `<figure class="chip">${render(ill, () => chipRow(c))}<figcaption>${NAMES[c]}</figcaption></figure>`,
).join("");
const compareChips = COLORS.map(
  (c) =>
    `<div class="pair">${render(basicPack, () => <Chip color={c} value={2} size={56} />)}${render(ill, () => <Chip color={c} value={2} size={56} />)}</div>`,
).join("");
const bytes = (s: string) => `${Math.round(Buffer.byteLength(s) / 102.4) / 10} kB`;
const potHtml = render(ill, () => potOf(520));

const html = `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brygd style board: illustrated</title>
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
.wrap{max-width:1100px;margin:0 auto;padding:28px 18px 60px}
h1{font-family:Fondamento,serif;font-size:48px;margin:0;color:var(--gold-400);text-shadow:0 2px 0 var(--gold-800),0 4px 10px rgba(0,0,0,.5)}
.sub{color:var(--parch-200);font-style:italic;margin:4px 0 22px}
.parch{background:var(--parch-100);border-radius:14px;padding:22px 26px;margin:0 0 22px;box-shadow:0 6px 18px rgba(30,15,5,.45),inset 0 0 60px rgba(160,120,60,.35)}
h2{font-family:Fondamento,serif;font-weight:400;font-size:28px;margin:0 0 12px;color:var(--wood-900)}
p,li{line-height:1.45}
.row{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.chip{margin:0;text-align:center;font:500 14px 'Alegreya Sans',sans-serif;color:var(--ink-600)}
.pair{display:flex;gap:6px;padding:6px;border-radius:10px;background:var(--parch-200)}
.dark{background:var(--wood-900);border-radius:12px;padding:14px}
.pot{display:flex;flex-wrap:wrap;gap:22px;align-items:flex-start}
.pot>div:first-child{flex:1 1 360px;max-width:520px}
.pot>div:last-child{flex:1 1 260px}
small{color:var(--ink-600)}
</style>
</head>
<body>${defsOf(basicPack)}${defsOf(ill)}<div class="wrap">
<h1>Brygd · illustrerad stil</h1>
<p class="sub">Förslag för fas 19 · ritat av appens egen kod (art pack <code>illustrated</code>) · allt är egen grafik</p>

<section class="parch">
<h2>Vad är nytt?</h2>
<ul>
<li><b>Polletter</b> ser ut som tjocka papp­brickor: kant, fasad ram, ljus som faller uppifrån vänster och skuggade bilder. Samma form (antal "bubblor" i kanten per färg), samma bild och siffra på samma plats som nu, så färgblinda och vana spelare känner igen dem.</li>
<li><b>Kitteln</b> har en metallkant i spelarens färg med nitar, en järnkant och en glänsande buljong med virvlar och skum. Bubblorna är blanka kulor.</li>
<li><b>Ikoner</b> är skuggade versioner av dagens.</li>
<li>Allt är fortfarande <b>vektor (SVG)</b>, inga bilder att ladda ner. Det håller appen snabb och skarp på alla skärmar. Den enkla stilen finns kvar som val i inställningarna.</li>
</ul>
</section>

<section class="parch">
<h2>Ingredienser</h2>
<div class="grid">${chipsGrid}</div>
<h2 style="margin-top:18px">Före och efter</h2>
<p><small>Vänster: dagens enkla stil. Höger: illustrerad.</small></p>
<div class="row">${compareChips}</div>
<p style="margin-top:14px"><small>Polletterna på mörkt bord:</small></p>
<div class="dark">${render(ill, () => (
  <span className="row">
    {COLORS.map((c) => (
      <Chip key={c} color={c} value={1} size={48} />
    ))}
  </span>
))}</div>
</section>

<section class="parch">
<h2>Kitteln</h2>
<div class="pot">
<div>${potHtml}</div>
<div>
<p>En kittel mitt i spelet: droppen på 3, råttstenen på 6 och poängbubblan 24 med guldglöd.</p>
<p>Motspelarnas små kittlar (utan siffror och nitar, så de är lätta att rita):</p>
${render(ill, minis)}
<p style="margin-top:14px">Som jämförelse, dagens kittel:</p>
<div style="max-width:240px">${render(basicPack, () => potOf(240))}</div>
</div>
</div>
</section>

<section class="parch">
<h2>Ikoner</h2>
${render(ill, icons)}
<p style="margin-top:10px"><small>Dagens:</small></p>
${render(basicPack, icons)}
</section>

<section class="parch">
<h2>Inte med än</h2>
<p>Provröret, poängbanan, spådomskorten, receptböckerna, tärningen och sigillet ritas i samma stil när du godkänt den här riktningen. Bakgrunden (träbordet) kan också få mer liv, till exempel plankor med ådring och en varm lampa.</p>
<p><small>Storlek: allt på den här sidan ritas av ungefär 5 kB (komprimerad) extra kod, inga bildfiler. Fullt utritad stil blir troligen 15–25 kB.</small></p>
</section>
</div></body></html>
`;

const out = new URL("../../../docs/design/style-board-illustrated.html", import.meta.url);
writeFileSync(out, html);
console.log(`wrote ${out.pathname} (${bytes(html)})`);
