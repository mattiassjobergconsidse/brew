# Credits

Everything the app shows or plays is either made for this project or used under an open licence. Nothing comes from the published board game: no scans, traced art, card texts or names.

## Art

- **All drawings** (chips, pictograms, cauldron, icons, bonus-die faces, test tubes, score track, cards, recipe books) are original SVG made for this project, in `apps/web/src/art/basic/` (the `basic` art pack). They follow the approved style board (`docs/design/style-board.html`).
- **Textures** (paper grain, wood) are generated at runtime with SVG `feTurbulence` noise and CSS gradients. There are no image files.

## Fonts

All are self-hosted through `@fontsource` and licensed under the **SIL Open Font License 1.1**.

| Font | Designer |
|---|---|
| Fondamento | Astigmatic |
| Alegreya | Juan Pablo del Peral, Huerta Tipográfica |
| Alegreya Sans | Juan Pablo del Peral, Huerta Tipográfica |

## Sounds

- **All sounds are synthesized in code** with the Web Audio API (`apps/web/src/sound/sounds.ts`): oscillators and filtered noise. There are no recorded or downloaded audio files, so there's nothing to license.
- If recorded sounds are added later, they must be **CC0** (or similarly free). List each one here with its source URL, author and licence.

## Libraries

Runtime and build dependencies are listed with exact versions in the `package.json` files. Their licences come with their packages in `node_modules`.
