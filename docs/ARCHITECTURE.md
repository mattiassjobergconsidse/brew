# ARCHITECTURE.md — living system description

> Keep this file current. When structure, APIs or tool versions change, update it in the same session. Decisions with trade-offs get an ADR in `docs/adr/`.
> **Status:** Phase 1 done: base-game data tables and house rules are encoded and tested. The engine reducer arrives in Phase 2.

## 1. Big picture

- **Brygd** is a static web app on GitHub Pages (`https://mattiassjobergconsidse.github.io/brew/`). There is no backend.
- **Player one's browser tab is the host.** It runs the authoritative game engine and also player one's own UI.
- Other players scan a QR code and connect **peer-to-peer over WebRTC** (Trystero handles the signalling handshake; TURN is an optional fallback).
- The host sends each player a redacted view of the game state. Players send back intents (actions).
- Rationale and alternatives: `docs/adr/0001-browser-host-p2p.md`.

```
 ┌──────────── host phone (browser tab) ────────────┐      ┌──── other phones ────┐
 │  apps/web UI ──loopback──► HostRuntime (net)     │◄────►│  apps/web UI         │
 │                             │ applyAction()      │WebRTC│  ClientRuntime (net) │
 │                             ▼                    │      └──────────────────────┘
 │                   engine + content packs         │
 │                   (pure, deterministic)          │
 │                   IndexedDB snapshot + action log│
 └──────────────────────────────────────────────────┘
```

## 2. Packages

| Package | Role | Status |
|---|---|---|
| `@brew/engine` | Pure, deterministic engine: serialisable state, seeded RNG, step pipeline, prompts, events, `viewFor` redaction, plugin API (`PLAN.md` §5) | vocabulary (`domain.ts`: colours, values, sets, rounds) + house rules (`houseRules.ts`: type, defaults, metadata, `GameOptions`) |
| `@brew/content` | Content packs (base first, expansions later): data tables + effect handlers | base data in `src/base/data/` (track, rat tails, supply + starting bag, books, fortunes, tubes, lamps, bonus die) + `rules/ratTails.ts` |
| `@brew/bots` | Random and heuristic bots for tests, simulation, seat filling | placeholder |
| `@brew/protocol` | Zod schemas for network messages, `PlayerView` types, `PROTOCOL_VERSION` | `houseRulesSchema` + `parseHouseRules` (Zod 4) |
| `@brew/net` | `Transport` interface + Loopback / BroadcastChannel / Trystero transports, `HostRuntime`, `ClientRuntime` | placeholder |
| `@brew/web` | React UI, hash routing, theme, art packs, PWA | skeleton: home, join/game placeholders, `#/gallery` token check |

The dependency rule is in `AGENTS.md` §4 and is enforced by `scripts/check-boundaries.mjs`.
Internal packages export TypeScript source directly; Vite and Vitest compile it. `tsc -b` type-checks via project references (declarations go to the gitignored `dist-types/`).

## 3. Rules data and documentation sync

- `docs/rules/RULES_SPEC.md` and `OPEN_QUESTIONS.md` are the **source of truth** for rules and house rules.
- **Spec-sync tests** read those documents at test time and compare them with the code:
  - `packages/content/src/base/specSync.test.ts` covers the track, rat-tail gaps, supply, book prices and rule IDs, the fortune IDs and timings, and the test tubes.
  - `packages/engine/src/houseRules.test.ts` covers the house-rule keys, defaults, sources and allowed values.
- If a document and the code disagree, `pnpm check` fails. Change both together, and log why in PROGRESS.md.
- Spec tests may use Node built-ins (`node:fs`). In `engine` and `content`, Node built-ins are allowed **only in `*.test.ts`**; `check:purity` enforces this.
- **House rules exist in three places**, kept in sync by tests:
  - the engine type and defaults (`@brew/engine`);
  - the network validation (`@brew/protocol`, Zod);
  - the doc table (`OPEN_QUESTIONS.md`).

## 4. Engine design (target, from `PLAN.md` §5)

- `(state, action) → (state', events)`. State is plain JSON, including the RNG state. Replaying `(setup, seed, actionLog)` must reproduce the exact state.
- **Round pipeline:**

  ```
  lampEffect → fortune → ratTails → brewing (free | lockstep) → postBrew
    → A bonusDie → B chipEffects → C ruby → D/E victory points or buy → F rubies → roundEnd
  ```

- Content packs add or patch steps, chip effects, fortune cards, per-player components and scoring hooks.
- Player choices are serialisable `Prompt`s that are resumed through `answerPrompt`.
- **First-class concepts:**
  - seat order and start player;
  - finite chip supply;
  - chip locations: bag / cauldron / set-aside / look-ahead / supply;
  - house rules (`GameOptions.houseRules`, see `docs/rules/OPEN_QUESTIONS.md`).

## 5. Network design (target, from `PLAN.md` §6)

- **Star topology:** each client talks only to the host. The host's own UI uses an in-memory loopback transport.
- **Join URL:** `#/join?r=<roomId>&k=<roomSecret>`. The secret is in the fragment, so it never reaches a server, and it doubles as the signalling password.
- **Messages:** validated with Zod and versioned with `PROTOCOL_VERSION` plus the build hash. The host always sends a **full redacted view**, never diffs.
- **Persistence:** the host persists a snapshot and action log after every action, so a reloaded host tab resumes the game and clients reclaim their seats by token.

## 6. Web app

- **Routing:** hash-based, implemented in `apps/web/src/router.ts` (`#/`, `#/join`, `#/game`, `#/gallery`). There is no router library, because GitHub Pages has no SPA fallback.
- **Theme:** `apps/web/src/theme/tokens.css` holds the design tokens from STYLE_GUIDE §3. `index.css` maps them into Tailwind v4 utilities via `@theme inline`, and defines the `.parchment` and `.gold-title` component classes.
- **Fonts:** self-hosted through `@fontsource` (Fondamento, Alegreya, Alegreya Sans), so they work offline.
- **Art:** rendered through swappable **art packs** (planned in Phase 9; STYLE_GUIDE §2). The `basic` SVG pack comes first, and an illustrated cartoon pack is planned for Phase 19.

## 7. Quality gates

| Gate | Tool | Where |
|---|---|---|
| Lint + format | Biome | `pnpm lint` |
| Types | TypeScript `tsc -b` (strict) | `pnpm typecheck` |
| Engine purity | `scripts/check-engine-purity.mjs` | `pnpm check:purity` |
| Package boundaries | `scripts/check-boundaries.mjs` | `pnpm check:boundaries` |
| No copyrighted photos in git | `scripts/check-repo.mjs` | `pnpm check:repo` |
| Unit tests | Vitest (root `vitest.config.ts`, one project for packages and one for web) | `pnpm test` |
| Smoke E2E | Playwright against `vite preview` (phone + desktop) | `pnpm e2e` (local for now; joins CI in Phase 14) |

**CI:** `.github/workflows/ci.yml` runs `check` and `build` on pull requests and non-main branches. `.github/workflows/deploy.yml` runs `check` and `build` on `main`, then deploys `apps/web/dist` to GitHub Pages.

## 8. Pinned tool versions (Phase 0, 2026-12-18)

Exact versions are pinned in the `package.json` files (`.npmrc` sets `save-exact=true`); `pnpm-lock.yaml` locks the rest.

| Tool | Version |
|---|---|
| Node.js | 24 LTS (`.nvmrc`; ≥ 22 supported) |
| pnpm | 10.28.0 (`packageManager`) |
| TypeScript | 7.1.2 (native compiler) |
| Vite | 8.4.4 |
| @vitejs/plugin-react | 6.3.1 |
| React / React DOM | 19.3.1 |
| Tailwind CSS (+ @tailwindcss/vite) | 4.3.5 |
| Biome | 2.6.11 |
| Vitest | 5.1.2 |
| Playwright | 1.66.1 |
| @fontsource (fondamento, alegreya, alegreya-sans) | 5.3.1 |
| Zod (protocol) | 4.6.7 (added in Phase 1) |

**GitHub Actions** (latest majors at bootstrap): `actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`.
