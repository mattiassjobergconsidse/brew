# STYLE_GUIDE.md — Visual & audio direction (binding for all UI phases)

> ✅ Style board approved by the owner 2026-12-17.

Visual reference: `docs/design/style-board.html`. Open it in a browser; it renders the palette, type, chip silhouettes, a cauldron generated from the real track data, icons and card frames.
Source material studied: the owner's photos in `docs/images/` (cover, boards, chips, cards, books). Those photos are **reference only** and are never shipped, traced or committed.

---

## 1. Tone

**"Cozy, mischievous apothecary at a medieval market fair."** The physical game is a warm, detailed, painterly world of timber houses, striped market awnings, candle-lit brass lamps, parchment and gold calligraphy. The playing surface itself is a **cool teal, bubbling broth** in a coloured metal cauldron.

Our version keeps that **contrast**: warm surroundings, a cool and glowing play area, and saturated chips that pop like sweets. It should feel hand-made, but on a phone it has to read instantly.

Do:
- Use warm wood, parchment, brass and gold around the game area.
- Give the cauldron a soft-glowing teal surface with subtle bubbles.
- Use ink-outlined pictograms, as in a herbalist's sketchbook.
- Add gentle steam, bubbling and wobble micro-animations.
- Add tasteful humour (the chip that explodes your pot gets a comic puff and a groan).

Don't:
- Copy, trace or closely imitate any published illustration, character, logo or the "Kvacksalvare"/"Quacks" wordmark.
- Use photo-realism or 3D renders.
- Use neon colours, flat corporate UI or glassmorphism.
- Hide information behind art: numbers always win.

## 2. Art technique (what agents can actually produce)

> **Planned upgrade (owner, 2026-12-18):** the first art pass (SVG, simple shapes) is deliberately basic. A later phase will move to a **more lifelike, cartoonish illustrated style**, closer in richness to the physical game but still our own art. Every visual component must therefore be **art-swappable**:
> - Each component (`<Chip>`, `<Cauldron>`, icons, cards, backgrounds) takes data props only and renders through an **art pack** (`apps/web/src/art/<pack>/`).
> - Game code never imports SVG paths or image files directly; it asks the active art pack.
> - Art packs may be pure SVG (the default `basic` pack) or raster/illustrated (PNG/WebP sprites, layered images) without any change to game or layout code.
> - Layout uses fixed logical sizes and anchor points (e.g. the chip centre, the numeral position, the bubble centres from the track data), so new art drops into the same slots.

- **SVG-first**, flat-shaded vector with one highlight and one shadow tone per shape.
- 1.2–2 px ink outlines in `--ink-900`.
- Paper and wood texture comes from SVG `feTurbulence` noise overlays (opacity ≤ 0.35), not bitmaps.
- Pictograms are simple and drawable in under 30 path commands.
- Optional later upgrade: commission or generate painterly raster art behind the same component APIs. The UI must never depend on the art being raster.

## 2b. The looks (Phase 19, owner 2026-12-19)

The player picks the look under *Inställningar → Utseende*; it is kept on the device.

| Look | Pack id | What it is |
|---|---|---|
| Enkel | `basic` | The original flat SVG: the light, high-contrast fallback |
| Illustrerad (A) | `illustrated` | Shaded card tokens (edge, bevelled rim, lit face), a riveted metal cauldron, glossy bubbles, glass tubes, carved card frames, leather books |
| **Detaljerad (B, default)** | `detailed` | A plus a printed dotted border and engraving hatches on chips, finer pictogram details, an engraved cauldron band, herbs and steam in the broth, sparkles, gilded corners on cards and books |
| Verklighetstrogen (C) | `lifelike` | No ink outlines: paper grain and edge light on chips (SVG lighting filters), hammered metal, a liquid sheen, see-through bubbles, textured paper and leather |

**Page background** (A, B, C; owner 2026-12-19): dark planks (`--wood-plank`) with seams and vertical grain, a warm lamp glow from above and a darker vignette at the sides and bottom. The lamp's brightest light is `--wood-lamp`, checked for text contrast; the light does not flicker (a full-page animation would repaint the whole screen on phones). *Enkel* keeps the original background.

Rules for every look: same slots and anchors as `basic`, same lobe count and pictogram per colour (colour-blind safety), numbers always readable, original art only. Previews: `docs/design/style-board-illustrated.html` and `style-board-variants.html` (`pnpm --filter @brew/web style-board`).

## 3. Palette (CSS custom properties; the source of truth is `apps/web/src/theme/tokens.css`)

| Token | Hex | Use |
|---|---|---|
| `--wood-900` / `--wood-700` / `--wood-500` | #3b2516 / #6b4428 / #9e744a | Table, frames, page background |
| `--parch-100` / `--parch-200` / `--parch-300` | #f6ecd6 / #ead8b4 / #d2bb98 | Panels, cards, VP tags |
| `--ink-900` / `--ink-600` | #3a2a1c / #6b5640 | Text, outlines / secondary text |
| `--gold-300` / `--gold-400` / `--gold-600` / `--gold-800` | #f5cf7a / #ecb254 / #b8862b / #7a5514 | Titles, coins, highlights |
| `--broth-100…900` | #e3f1ea · #a9d3c2 · #6fae98 · #3f7f6c · #244c41 | Cauldron surface and bubbles |
| `--ruby` / `--ruby-hi` | #c8102e / #ff6b7d | Rubies, ruby bubbles |
| Chip colours `--chip-*` | white #e9eef0 · orange #e07b2a · green #4f9a4a · blue #4a86b8 · red #d0333a · yellow #e8c63a · purple #a24d9a · black #2f2935 | Ingredient chips |
| Player colours `--p-*` | yellow #e2b324 · blue #2c4fa8 · green #2f8a46 · red #c0262b | Cauldron rim, droplet, rat stone, score marker |
| Fortune `--fort-before` / `--fort-during` | #8a5bc0 / #3f93cf | Card frame family (functional colour coding, see §6) |

How these were derived: sampled from the component photos, corrected for the warm room light, and saturation raised.
- Text on parchment must meet WCAG AA (ink on parch-100 is about 12:1).
- White numerals on chips get a dark 1 px stroke for contrast on yellow and white chips.
- A 5th player colour (for The Herb Witches) is set in Phase 16 from that box. Don't guess it.

> **Phase 9 addition:** `--wood-600` (`#7f5a38`) is the top of the page background instead of `--wood-500`. Header text on the lighter wood fell below WCAG AA (e.g. the subtitle at 3.0:1). The look is otherwise unchanged; `apps/web/src/theme/contrast.test.ts` checks every text colour pair.

## 4. Typography (Google Fonts, OFL, self-hosted via `@fontsource` so they work offline)

| Role | Font | Notes |
|---|---|---|
| Display | **Fondamento** | Titles, round banners, card names, the logo wordmark. Gold fill + `--gold-800` drop shadow for the logo |
| Body | **Alegreya** (400/700/italic) | Rules, card text, dialogs. Full Swedish å ä ö support |
| Numbers & UI | **Alegreya Sans** 800 italic for numerals; 500 for UI labels | Chip values, coins, VP, buttons |

Minimum sizes on a phone: body 16 px, chip numerals ≥ 14 px rendered, buttons 18 px.

## 5. Ingredient chips

- **Silhouette per colour** is an accessibility requirement: lobed "bubble" outlines with a distinct lobe count.

  | Colour | white | orange | green | blue | red | yellow | purple | black |
  |---|---|---|---|---|---|---|---|---|
  | Lobes | 6 | 8 | 4 | 5 | 7 | 3 | 9 | 2 |

- **Pictogram** (original drawings) on the left, **numeral** on the lower right:

  | Colour | Pictogram |
  |---|---|
  | white | cluster of pale berries |
  | orange | pumpkin |
  | green | cross-backed spider |
  | blue | bird skull |
  | red | spotted toadstool |
  | yellow | root creature |
  | purple | ghostly wisp |
  | black | moth |

- **Numeral colour:** white chips use a dark numeral; all others use a white numeral with a dark stroke.
- **One generator component** `<Chip color value size />` renders every chip; there are no per-chip image files.
- **ARIA label:** "{colour name} {value}" in the current language.

## 6. Boards & components

- **Cauldron:**
  - Top-down, generated from `R-TRACK` data as an even Archimedean spiral: bubble 0 in the centre, 53 bubbles, then the **ladle** (35 coins / 15 VP) at the handle.
  - Each bubble shows its coin number (white italic numeral), a parchment VP tag (from bubble 6 on) and a small ruby marker for ruby bubbles.
  - The rim and handle take the player colour.
  - The same component works full-size (own board) and mini (opponent strip).
  - The scoring bubble gets a gold glow ring; the white-total gauge sits under the cauldron.
- **Test-tube rack** (variant): 13 tubes under the cauldron, contents per R-VAR-TUBE.
- **Score track:** parchment tiles 0–50 around a market-scene panel, with small original rat drawings marking the rat-tail gaps (R-RAT-3) and a seal lap marker.
- **Fortune cards:** a crystal-ball "orb" holding the card text, with a parchment ribbon for the name.
  - **Violet** frame = resolves at round start.
  - **Sky-blue** frame = applies this round / at round end.
  - This colour coding mirrors the physical game's functional distinction and helps players. The art itself is our own.
- **Recipe-book panel:** an open-book frame per colour showing price per value and a short effect summary in our own words. The bookmark count 1–4 indicates the set.
- **Icons:** ruby (faceted red gem), coin (gold disc), VP (parchment tag), droplet (wooden disc + drop glyph in player colour), rat stone (wooden disc + rat glyph), flask (round bottle, full/empty state), bag (dark cloth pouch), bonus die (cream d6, black line icons: pumpkin, droplet + arrow, ruby, VP tag "2", VP tag "1" ×2), seal (wax seal 0/50).

## 7. Motion & sound

- **Draw:** the bag wobbles (150 ms), then the chip arcs into its bubble (350 ms, ease-out) with a small splash ring.
- **White gauge:** fills; at threshold − 1 it pulses amber, at the threshold it pulses red.
- **Explosion:** a 250 ms screen shake, a green-grey smoke puff, the chips jump, the pot dims. Haptic `navigator.vibrate([60,40,120])` on Android.
- **Ruby / VP / coin gains:** the icon flies to its counter.
- **Lockstep ("stir the pot"):** everyone's bags shake together and all chips are revealed together.
- Respect `prefers-reduced-motion`: fades only, no shake.
- **Sound** (CC0 or generated): bubbling loop (low volume), soft "plop" on place, a cork pop on flask use, a comic "fwump" on explosion, coin clink, gem chime, die rattle, a fanfare on the win.

## 8. Naming & language

- The app title stays the **codename "Brygd"** until the owner picks a final title. Never use "Kvacksalvare" or "Quacks of Quedlinburg" in the UI, manifest or repo description.
- **Ingredient display names** use common nouns:

  | Code ID | sv | en |
  |---|---|---|
  | `white` | Smällbär | Snapberry |
  | `orange` | Pumpa | Pumpkin |
  | `green` | Korsspindel | Garden spider |
  | `blue` | Korpskalle | Raven skull |
  | `red` | Flugsvamp | Fly agaric |
  | `yellow` | Alruna | Mandrake |
  | `purple` | Spökessens | Ghost essence |
  | `black` | Dödskallefjäril | Death's-head moth |

  The owner may rename these.
- Fortune card names and texts are **our own wording** (`RULES_SPEC.md` §10 IDs + i18n strings).
- Languages: Swedish (default) and English.

## 9. Layout (portrait phone first)

```
┌──────────────────────────────┐
│ Round 4 · 🔥 · ⭐ 23 · 💎 2 · ⚗  │  status bar
│ [opp][opp][opp] mini-cauldrons │  live strip, tap to enlarge
│                                │
│        YOUR CAULDRON           │  ~60% of the height
│     (spiral, glowing broth)    │
│   white gauge ▓▓▓▓▓░░ 5/7      │
│ [ Flask ]  [  DRAW  ]  [Stop]  │  big thumb targets, Stop separated
└──────────────────────────────┘
```

Tablets and landscape get a side panel for the score track and fortune card.
