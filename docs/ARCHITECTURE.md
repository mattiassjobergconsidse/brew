# ARCHITECTURE.md — living system description

> Keep this file current. When structure, APIs or tool versions change, update it in the same session. Decisions with trade-offs get an ADR in `docs/adr/`.
> **Status:** Phase 2 done: the engine core (state, RNG, steps, prompts, effects, views, replay) is built and tested with a made-up test game. Phase 3 implements the real base-game rules on top of it.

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
| `@brew/engine` | Pure, deterministic engine: serialisable state, seeded RNG, step pipeline, prompts, events, `viewFor` redaction, plugin API (`PLAN.md` §5) | core complete (see §4): `types.ts`, `rng.ts`, `seats.ts`, `registry.ts`, `contexts.ts`, `kernel.ts`, `engine.ts`, `prompts.ts`, `view.ts`, plus `domain.ts` and `houseRules.ts` |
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

## 4. Engine (implemented in Phase 2)

### 4.1 Public API (`@brew/engine`)

```ts
const registry = buildRegistry([basePack /*, expansions… */]); // validates packs once
const state = createGame(setup, registry, seed);               // or createGameWithEvents
const r = applyAction(state, action, registry);                 // { ok, state, events } | { ok: false, error }
legalActions(state, playerId, registry);                         // what a player may do now
viewFor(state, playerId | "spectator", registry);                // redacted PlayerView
replay(setup, seed, actionLog, registry);                        // rebuild a game exactly
```

- **Pure:** no call mutates its input. States are frozen (Immer), and a rejected action returns an error with nothing changed.
- `ENGINE_API_VERSION = 1`.

### 4.2 State (all plain JSON; `types.ts`)

- **Game:** `rng` (xoshiro128** state), `round`, `status`, `step`, `seatOrder`, `startPlayer`, `options` (house rules, board side, recipe-book sets), and `data` (pack-owned, never shown in views).
- **Supply:** `supply` (counts keyed `"white-1"`), `initialSupply`, `removed`.
- **Chips:** `chips` holds a record for every chip outside the supply, keyed by ID (`c1`, `c2`, …).
- **Effects:** `activeEffects` (all game) and `roundEffects` (this round only).
- **Per player:** score, rubies, droplet, tube, flask, prompts, pack data, and chips in `bag` (kept sorted by ID, so draws are reproducible), `cauldron` (placement order with bubble index), `setAside` and `lookahead`.
- **Round-scoped player fields** are reset by the engine at the start of every round: rat stone, exploded, stopped, threshold settings, next-distance multiplier.

### 4.3 Round pipeline (`registry.ts`, `engine.ts`)

- Packs contribute `StepDef`s with an `order` number; later packs can `replace` or `wrap` a step by ID. The registry sorts the steps and rejects duplicate IDs, shared orders and patches of unknown steps.
- Each round runs every step whose `appliesTo(ctx)` is true, in order. After the last step the start player passes left; after the final round the game finishes.
- **Step kinds:**
  - `auto`: finishes right after `enter`, unless it raised prompts.
  - `simultaneous`: players act in any order.
  - `sequential`: players act one at a time in turn order, with an `onTurn` hook.
  - `lockstep`: players commit a choice each tick (hidden from others), then `onCommits` resolves everyone's choices together.
- A step completes when every involved player is done **and** no prompt is open anywhere.

### 4.4 Prompts (`prompts.ts`)

- **Kinds:** `chooseOne`, `chooseChipFrom`, `chooseNumber`, `chooseSupplyChip`, `chooseCauldronChip`, `confirm`.
- Prompts queue per player, and only the oldest can be answered. While one is open, the player can't take step actions.
- The engine validates every answer, then routes it to its owner: an effect's `resolve`, a step's `onPrompt`, or a system handler (the test-tube droplet choice).

### 4.5 Effects and contexts (`contexts.ts`, `kernel.ts`)

- **Effects:** an `EffectDef` (recipe book, fortune card, expansion rule) has `onDraw`, `modifyPlacement`, `afterPlace`, `resolve` and named `hooks`. Every active effect's hook runs for every chip, and the hook checks the chip itself.
- **Kernel:** content code changes the game only through contexts (`StepContext`, `EffectContext`, `DrawContext`, `PlacementContext`, `SetupContext`). These are implemented by the **kernel**, the only code that mutates state. Each mutator emits its event and applies the relevant house rule:
  - ruby cap (`rubySupply`);
  - book availability (`gainsRequireBookInPlay`);
  - chip returns (`returnedChipsGoTo`);
  - threshold combining (`thresholdCombine`);
  - what yellow set 2 doubles (`doubleAppliesTo`);
  - test-tube overflow and chip bonuses (`tubeOverflow`, `tubeChipsIgnoreBookAvailability`).
- **Placement:** start = last chip index, or the rat stone, or the droplet. Distance = value × multiplier + extras, or `(value + extras) × multiplier` under the other house-rule setting. The index is capped at the board's last bubble.

### 4.6 Views (`view.ts`)

Built from a whitelist, so new state is hidden unless added on purpose.
- **Hidden from everyone:** the RNG state, the seed, pack data, step data, and what was committed in lockstep (only who committed is shown).
- **Hidden from other players:** a player's prompts, look-ahead chips and bag contents. Your own bag is shown as counts, only if `showBagContents` is on.

### 4.7 Testing approach

- `src/__tests__/miniBrew.ts` is a small **made-up** game. It covers every step kind, an inserted step and a wrapped step, effects with prompts, placement modifiers and test tubes. It is **not** the real rules.
- **Property tests** (`properties.test.ts`, fast-check) play hundreds of random legal games and check after every action:
  - the state survives a JSON round trip;
  - chips are conserved and each chip is in exactly one place;
  - scores never decrease;
  - replay gives the identical state;
  - the RNG is isolated.
- The property tests were mutation-checked: planted bugs in the supply, in chip locations and in ID generation were each caught.
- `fc.assert` must be **awaited** (fast-check 5 resolves asynchronously; without `await`, failures only show up as "unhandled errors" while the test reports as passed).
- **Coverage gate:** `pnpm check` runs `vitest --coverage`. The engine must keep ≥ 90 % lines, statements and functions, and ≥ 85 % branches. Currently about 98 % lines and 98 % functions.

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
| Engine coverage ≥ 90 % | `@vitest/coverage-v8` thresholds | `pnpm test:coverage` (part of `pnpm check`) |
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
| Immer (engine) | 11.2.15 (Phase 2) |
| fast-check | 5.0.1 (Phase 2; `import * as fc`, and `await fc.assert`) |
| @vitest/coverage-v8 | 5.1.2 (Phase 2) |

**GitHub Actions** (latest majors at bootstrap): `actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`.
