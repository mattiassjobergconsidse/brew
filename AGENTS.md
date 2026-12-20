# AGENTS.md — how to work in this repo

Read this before changing anything. Then follow the **Agent session protocol** in `PLAN.md` §9.

## 1. Read first (every session)

1. `PLAN.md`: the phase list. Do the lowest-numbered phase that is not done and whose dependencies are done.
2. `docs/ARCHITECTURE.md`: how the system fits together (keep it current).
3. The last ~5 entries of `docs/PROGRESS.md`: what the previous session did and left for you.
4. `docs/rules/RULES_SPEC.md`: **the** game rules and data tables (rule IDs `R-…`). `docs/rules/OPEN_QUESTIONS.md` holds the house-rule options and their defaults.
5. `docs/design/STYLE_GUIDE.md`: the binding visual direction, before any UI work.

## 2. Commands

All commands run from the repo root.

| Command | What it does |
|---|---|
| `pnpm install` | Install everything (first time and after pulling) |
| `pnpm dev` | Dev server at http://localhost:5173/brew/ |
| `pnpm --filter @brew/web dev:lan` | Same, reachable from phones on your Wi-Fi (`http://<your-PC-IP>:5173/brew/`) |
| `pnpm check` | **Must pass before you finish:** lint + typecheck + purity + boundaries + repo hygiene + unit tests |
| `pnpm test` / `pnpm test:watch` | Unit tests (Vitest) only |
| `pnpm test:coverage` | Tests with the engine coverage gate (part of `pnpm check`) |
| `pnpm format` | Auto-fix formatting and import order (Biome) |
| `pnpm build` | Production build into `apps/web/dist` |
| `pnpm preview` | Serve the production build at http://localhost:4173/brew/ |
| `pnpm e2e` | Playwright smoke tests (builds first). One-time setup: `pnpm --filter @brew/web exec playwright install chromium` |
| `pnpm sim --games 1000` | Bot games with every invariant checked after every action; prints win rates, scores, explosion rate, supply exhaustion and timing (`pnpm sim --help` for options; exit code 1 on a violation) |
| `pnpm perf` | Performance budget: 200 untimed-check games, exit code 1 if the median `applyAction` ≥ 1 ms or the median game ≥ 50 ms. Run it on a quiet machine, not inside `pnpm check` |

## 3. Windows dev setup (owner's machine)

- **Node.js ≥ 22** (the owner uses Node 26 from a zip in `C:\Development\node-v26.15.1-win-x64`, on PATH; CI uses the version in `.nvmrc`).
- **pnpm 10.28.0:** `npm install -g pnpm@10.28.0`. Node 25+ no longer ships corepack, so don't rely on `corepack enable`.
- **PowerShell script policy:** run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` once. If Node came from a downloaded zip, also unblock it: `Get-ChildItem <node folder> -Recurse | Unblock-File`. Without these, `npm`/`pnpm` fail with "running scripts is disabled".
- **Git** is PortableGit at `C:\PortableGit\bin`. If `git` isn't found in PowerShell, add that folder to the user PATH.
- WAMP is **not** needed; Vite serves the app. The project lives in `C:\wamp64\www\brew` only for convenience.
- Line endings are LF everywhere (`.gitattributes`, `.editorconfig`). Set `git config core.autocrlf false` in this repo.

## 4. Repository layout and dependency rule

```
packages/engine    pure game engine (state, reducer, RNG, plugin API)
packages/content   content packs: base/, later herb-witches/, alchemists/
packages/bots      AI players
packages/protocol  network message schemas, PlayerView
packages/net       transports, HostRuntime, ClientRuntime
apps/web           React app (UI, PWA)
scripts/           repo check scripts (plain Node, cross-platform)
```

Allowed internal dependencies (enforced by `pnpm check:boundaries`):

| Package | May import |
|---|---|
| `@brew/engine` | nothing internal |
| `@brew/content` | engine |
| `@brew/bots` | engine, content |
| `@brew/protocol` | engine |
| `@brew/net` | engine, protocol |
| `@brew/web` | engine, content, protocol, net, bots |

- **Test-only exception:** `@brew/net` tests (`*.test.ts`, `__tests__/`) may import `@brew/content` and `@brew/bots`, declared as `devDependencies`, so the runtimes can be tested with real games. Runtime code may not.
- Import other packages by name (`@brew/engine`), never by relative path.
- Declare every internal dependency in that package's `package.json` as `"workspace:*"`, plus a matching `references` entry in its `tsconfig.json`.
- Internal packages export TypeScript source directly (`"exports": { ".": "./src/index.ts" }`); there is no per-package build step.

## 5. Purity rules (engine, content and bots)

`packages/engine`, `packages/content` and `packages/bots/src` must be **pure and deterministic** (bots too, so a seed always replays the same game; the `pnpm sim` CLI in `packages/bots/cli` may use Node). `pnpm check:purity` fails on:
- `Math.random`, `crypto.getRandomValues`, `crypto.randomUUID`: use the seeded RNG stored in game state;
- `Date.now`, `new Date`, `performance.now`: no clocks;
- `window`, `document`, `localStorage`, `indexedDB`, `fetch(`: no DOM or I/O.

Also, by design (code review, not a script):
- Game state is plain JSON: no classes, Maps, Sets or functions inside state.
- Effects never mutate state directly; they use the effect-context mutators (`PLAN.md` §5.4).
- Every ambiguous rule reads its `GameOptions.houseRules` key. Never hard-code a house-rule default.

## 6. Coding conventions

- **TypeScript strict** with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` (`tsconfig.base.json`). No `any`; use `unknown` and narrow.
- **Formatting and lint:** Biome (`biome.json`): 2-space indent, LF, 100 columns, double quotes. Run `pnpm format` before committing. Markdown is not formatted by Biome; keep docs tidy by hand.
- **Rules data** lives in `packages/content/src/<pack>/data/`. Spec-sync tests compare it with `RULES_SPEC.md` (and the house rules with `OPEN_QUESTIONS.md`), so change the doc and the data together.
- **Property tests** use fast-check 5: `import * as fc from "fast-check"` and always `await fc.assert(...)` inside an `async` test. Otherwise failures are reported as unhandled errors while the test shows as passed.
- **Tests** live next to code as `*.test.ts`. Name rule tests after their rule ID, e.g. `it("R-BREW-4: explodes when whites exceed the threshold", …)`.
- **UI strings:** Swedish is the default language. From Phase 8 on, all strings go through the i18n dictionaries (sv + en). Never hard-code new user-facing text after that.
- **Styling:** use the design tokens (`apps/web/src/theme/tokens.css`) via Tailwind utilities (`bg-wood-900`, `text-gold-400`, `font-display`, …). No raw hex colours in components.
- **Art:** components render through the active **art pack** (STYLE_GUIDE §2). Game code never imports SVG or image assets directly; a richer illustrated pack replaces the basic one later.
- **Commits:** small, conventional (`feat(engine): …`, `fix(web): …`, `docs: …`, `chore: …`).

## 7. Engine rules of thumb

- **Change state only through contexts.** Content code (steps, effects) receives a `StepContext` or an `EffectContext` and never edits `GameState` directly. If you need a new kind of change, add a method to the kernel (`packages/engine/src/kernel.ts`), so it emits an event and respects house rules.
- **Reject a player action** by throwing `RuleViolation(code, message)`. Throw a plain `Error` only for programming mistakes.
- **Keep it JSON.** Store anything a step or effect needs to remember in `ctx.setStepData` or `setData` as JSON.
- **Randomness** goes through `ctx.rng` only.
- **Don't check explosions yourself.** The kernel does it on every placement (`potExploded` event and hook). Steps mark exploded players done in their `sync` hook.
- **Words the purity check bans** match anywhere in engine/content source, comments included: e.g. `window`, `document`, `fetch(`. Pick another word (blue set 2's "window" is a "protection span").
- **Scripted rule tests:** use `packages/content/src/base/__tests__/harness.ts`. `setBag` gives a player exact chips, `rigDraws` makes the engine draw them in the order you name (`brewChips` does both), `stopAll` ends brewing, `playUntil`/`finishRound` play on with plain choices.
- **Every content function must run in a test** (coverage threshold on `packages/content`), and every effect, step and fortune-card ID must be named in a test (`contentIds.test.ts`). New content comes with its tests.
- **Fortune cards in tests:** plan them with `playRound(state, { fortune: "F05-rats-blessing", scores, rubies, droplets, bags })`; the test-only pack reveals exactly that card at the next round's start.
- **Rigging draws pins the RNG.** After `rigDraws`/`brewChips`, later random events (the bonus die) come from the rigged state; reseed with `edit(s, d => { d.rng = seedRng("…") })` if a test needs variety.
- **After any rule change, run a simulation:** `pnpm sim --games 1000` (standard rules) and `pnpm sim --games 500 --house-rules random --fuzz 0.2`. A violation prints the game seed (`sim#42`); `runGame(gameConfig("sim", 42, options))` reproduces it exactly. If a new rule legitimately breaks an invariant (like F08 and "exploded ⇔ over the limit"), narrow the check in `packages/bots/src/invariants.ts` and document why there.
- **New prompts and steps need bot support:** `HeuristicBot` answers unknown topics with a generic rule per prompt kind and falls back to the first legal option for unknown steps, so games won't stall, but add a sensible rule. `sim.test.ts` fails if the bots never meet a known prompt topic.
- **Hot paths read through Immer drafts slowly.** In the kernel, read chips with `k.chip(id)` (cached) and avoid many small splices on draft arrays; build the new array and assign it once.

## 7b. Network rules of thumb (Phase 7 on)

- **Every message is validated** with the Zod schemas in `@brew/protocol` before use; add a schema (and a parse test) for any new message or field, and bump `PROTOCOL_VERSION` for incompatible changes.
- **The host is the only authority.** Clients send intents; the host applies them, so a client can never act for another seat (the host checks `action.player`).
- **Never send the full state:** only `viewFor` per player and `eventsFor` per player. If you add an event that reveals hidden information (a draw, a card), redact it in `eventsFor` and add a test.
- **Test the lobby in one browser with `net=tabs`:** `#/?net=tabs` makes rooms over BroadcastChannel, so several tabs are several players (each tab gets its own token). WebRTC needs HTTPS (Trystero's encryption uses `crypto.subtle`), so real phones are tested on the deployed site, not on `pnpm dev:lan` over plain HTTP.
- **Browser tests:** build on `e2e/helpers.ts` (rooms, joining, the UI bot); tag whole-game tests `@long` (desktop only). The e2e suite runs in GitHub Actions on every push to main (`e2e.yml`).
- **Settings and motion:** read device settings with `useSetting`; never use `motion-safe:`/`prefers-reduced-motion` directly in new CSS — key motion off the `reduce-motion` class (`settings.ts`). New screens get an axe `scan()` in e2e.
- **Game screen:** render from the client snapshot only and drive every button from the legal actions; give new prompt topics wording in `game/screen/prompts.ts` + i18n (a test checks every content topic has a title). Browser tests: tabs in one context only animate in the front tab, so `bringToFront()` before screenshots.
- **Never draw directly in game code:** use the components in `apps/web/src/game/` or `useArt()`; new drawings go into the art pack (`apps/web/src/art/basic/`) behind the `ArtPack` interface, at fixed logical sizes, and get a section in the gallery (`#/gallery`).
- **Scrolling sheets:** a `flex flex-col overflow-y-auto` container must also have `[&>*]:shrink-0`, or its panels get squeezed and cut off on short phones (this bit us twice). `clippedPanels()` in `e2e/helpers.ts` checks a dialog.
- **Golden replays (Phase 15):** `packages/bots/golden/*.json` are 12 recorded base games. If `cli/golden.test.ts` or `pnpm golden` fails, your change altered the base game: fix the change. Only re-record (`pnpm golden --record`) when the owner has decided the base rules should change, and say so in PROGRESS. New content behind a pack the base game doesn't load must never change them.
- **Host migration (Phase 18):** anything new in the host's saved snapshot must also survive `makeBackup`/`adoptBackup` (tokens are hashed there; the state is replayed). Never send a token in clear to another player.
- **Four looks (Phase 19):** a new drawing needs a version in every pack (`basic`, `illustrated`, and `detailed`/`lifelike` if they change it); prefix new gradient/filter ids per look and add them to that look's defs — `looks.test.tsx` catches missing or clashing ids.
- **New text colours:** add the pair to `apps/web/src/theme/contrast.test.ts` (WCAG AA).
- **All UI text goes through `t()`** (`apps/web/src/i18n/`): add the key to `sv.ts` and `en.ts`; tests check both have the same keys and placeholders and that no string names the published game.
- **Computer players run on the host** (`HostOptions.botMove`): never move a bot from a client, and keep bots out of the engine's state (they are lobby seats with `bot` set).
- **Runtime tests use fake time and the loopback:** `ManualTimers` (`packages/net/src/__tests__/manualTimers.ts`) and `settle()` to let messages arrive; `await host.idle()` to wait for the host's queue.

## 8. How to add a content pack (from Phase 2 on)

1. Create `packages/content/src/<pack-id>/` exporting a `ContentPack` (`PLAN.md` §5.4).
2. Put data tables in `data/*.ts`, transcribed from that pack's RULES_SPEC addendum (our own words only).
3. Register effects by `(color, book)` ID; a hook returns `done` or a `Prompt`.
4. Add ≥1 test per content ID, plus a simulation run (Phase 6 runner).
5. Export the pack from `packages/content/src/index.ts`.

## 9. Hard rules

- **Never commit `docs/images/`.** They are the owner's photos of the copyrighted physical game. `pnpm check:repo` and CI enforce it.
- Never paste rulebook text or publisher art into the repo, and never use the published game's name or logo in the app.
- Never commit secrets (TURN credentials and the like go in GitHub secrets or local `.env` files, which are gitignored).
- Don't change earlier phases' acceptance criteria. Propose changes in `PLAN.md` §12.
