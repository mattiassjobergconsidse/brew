# PROGRESS.md — session log (append-only, newest at the bottom)

Each session adds one entry: date, phase, what was done, deviations from the plan, known issues, tips for the next agent.

---

## 2026-12-16 → 2026-12-17 — Planning (before Phase 0)

- Wrote `PLAN.md`: architecture (browser-tab host + WebRTC P2P on GitHub Pages), tech stack, engine and network design, phases 0–19.
- Verified every rule and data table against the owner's physical Swedish copy (photos in the gitignored `docs/images/`):
  - all 16 recipe-book sides, the bonus die, 4 cauldron boards, the score track, 24 fortune cards, the chips;
  - results in `docs/rules/RULES_SPEC.md`.
- Rule ambiguities were researched against official and community sources. The owner accepted all defaults and made them customisable house rules (`docs/rules/OPEN_QUESTIONS.md`).
- Visual direction set and approved: `docs/design/STYLE_GUIDE.md` + `style-board.html`.
- Repo created (`mattiassjobergconsidse/brew`, branch `main`). GitHub Pages source = GitHub Actions.

## 2026-12-18 — Phase 0 (bootstrap, tooling, CI/CD, deploy skeleton)

**Done**
- pnpm workspace with `packages/{engine,content,bots,protocol,net}` and `apps/web`. Each package has a placeholder export and a test.
- TypeScript 7 strict (`tsconfig.base.json`), project references, root `tsc -b`.
- Biome (lint + format; Markdown excluded), `.editorconfig` (LF).
- Repo check scripts (all three verified to fail when violated):
  - `scripts/check-engine-purity.mjs`;
  - `check-boundaries.mjs` (package.json deps **and** imports, including side-effect imports);
  - `check-repo.mjs` (`docs/images/` never tracked).
- Vitest root config with `packages` and `web` projects. 11 tests, including the hash router.
- `apps/web`:
  - Vite 8 + React 19 + Tailwind 4, `base: '/brew/'`;
  - design tokens from STYLE_GUIDE §3 mapped into Tailwind;
  - self-hosted fonts;
  - hash router (`#/`, `#/join`, `#/game`, `#/gallery`);
  - styled placeholder home page;
  - a `#/gallery` page showing fonts and the colour tokens.
- Playwright smoke tests (phone + desktop) against `vite preview`; 4 passing locally.
- GitHub Actions: `ci.yml` (PRs and non-main branches) and `deploy.yml` (main → check, build, deploy to Pages).
- `AGENTS.md` (+ `CLAUDE.md` pointer), `docs/ARCHITECTURE.md` with pinned versions, `docs/adr/0001-browser-host-p2p.md`.
- Owner request recorded: the art will later move to a more lifelike, cartoonish illustrated style.
  - STYLE_GUIDE §2 now requires **swappable art packs**.
  - PLAN Phase 9 has an art-pack architecture task.
  - New **Phase 19** covers the illustrated art upgrade.

**Deviations / notes**
- Tool majors are newer than the plan assumed: TypeScript 7 (native compiler), Vite 8, Vitest 5, Biome 2.6. All verified working together.
- Biome 2.6 formats Markdown. It is excluded on purpose (`!**/*.md`), because it would rewrite PLAN.md tables and numbering.
- Biome's `useLiteralKeys` rule is off: it conflicts with TS `noPropertyAccessFromIndexSignature` (`process.env["CI"]`).
- The purity check also bans `new Date`, `performance.now`, `crypto.*` randomness, `localStorage`, `indexedDB` and `fetch(`, beyond the four APIs the plan lists.
- E2E is not in CI yet (Phase 14 wires it in). `playwright.config.ts` honours `PW_CHROMIUM_EXECUTABLE` for environments without the Playwright browser download.
- Verified in a Linux sandbox on Node 22. CI and the owner use Node 24 (`.nvmrc`).

**Open for the owner**
- Run `pnpm install` and `pnpm check` once on Windows to confirm (acceptance criterion: "green locally on Windows").
- After the first push to `main`, check that the **Deploy to GitHub Pages** workflow succeeds and that the site shows the placeholder.

**Next:** Phase 1, encoding the RULES_SPEC tables as typed data plus the house-rule schema. Phase 2 (engine core) can run in parallel.

### 2026-12-18 — Phase 0 confirmed by the owner

- `pnpm check` is green on the owner's Windows PC (Node 26, pnpm 10.28.0 installed via npm), including the repo-hygiene check.
- Pushed as `d15cb5c`. The Pages site is live at https://mattiassjobergconsidse.github.io/brew/.
- **Workflow decision:** work directly on `main` (no branches or PRs). PLAN §9 is updated. CI on `main` = the deploy workflow, which runs `pnpm check` + `pnpm build` before deploying.
- Windows lessons, now in AGENTS.md §3:
  - corepack is gone in Node 25+;
  - PowerShell needs the RemoteSigned policy plus `Unblock-File` on a zip-installed Node;
  - **`.npmrc` vs `.nvmrc`** are easy to mix up (`.nvmrc` must contain only the Node major version, e.g. `24`).
- Kept pnpm at 10.28.0 on purpose (pnpm 12 exists; upgrading is a deliberate, separate change).

## 2026-12-18 — Phase 1 (rules data encoding)

**Done**
- `@brew/engine`:
  - `domain.ts`: chip colours and values, set colours, book sets, player colours, the 9 rounds, explosion threshold 7.
  - `houseRules.ts`: the `HouseRules` type, `DEFAULT_HOUSE_RULES`, `HOUSE_RULES_META` (source + value shape per option, for validation and the future lobby UI), `withDefaultHouseRules`, and `GameOptions`.
- `@brew/content` base data in `src/base/data/`:
  - `track.ts`: 53 bubbles, ladle, rings, `scoringSpace()`;
  - `ratTails.ts`: 23 gaps per lap;
  - `supply.ts`: 216 chips, starting bag, 1 starting ruby, `valuesOf()`;
  - `books.ts`: orange, both black sides, 4 sets × 5 colours; prices, timing, rule IDs, own-words summaries; availability rounds;
  - `fortunes.ts`: 24 cards with timing;
  - `tubes.ts`, `lamps.ts`, `bonusDie.ts`, `rewards.ts`;
  - `rules/ratTails.ts`: `ratTailsBetween` / `ratTailsForAll`, with wrap past 50 and the F03 multiplier.
- `@brew/protocol`: Zod 4 `houseRulesSchema` (strict) and `parseHouseRules()` (fills defaults, rejects unknown keys).
- Tests: 132 in total.
  - The spec-sync tests read RULES_SPEC.md and OPEN_QUESTIONS.md directly.
  - Each table was **mutation-checked**: planting one wrong value in the track, rat gaps, supply, a book price, a fortune timing or a tube made the tests fail.
- `check:purity` now also bans Node built-ins in engine and content outside `*.test.ts`.

**Notes for the next agent**
- Book prices map is keyed by chip value (`{1: 5, 2: 10, 4: 19}`); white has no book.
- `COLOR_AVAILABLE_FROM` (yellow 2, purple 3) and `LAMPS` encode R-ROUND-LAMP; gains of yellow/purple before then are governed by house rule `gainsRequireBookInPlay`.
- `scoringSpace(lastChipIndex)` already handles the ladle (R-BREW-END).
- Player-facing texts are **not** in the data (only developer summaries). They go into i18n dictionaries from Phase 8.

**Next:** Phase 2 (engine core: state model, seeded RNG, step pipeline, prompts, events, `viewFor`, replay).

## 2026-12-18 — Phase 2 (engine core)

**Done**
- **`@brew/engine` core** (API version 1):
  - `types.ts`: state, chips, players, prompts, actions, events, errors, setup, options, `Reward`;
  - `rng.ts`: xoshiro128** seeded via cyrb128; `int` without modulo bias; `shuffle`;
  - `seats.ts`;
  - `registry.ts`: `ContentPack`, `StepDef`, `EffectDef`, `buildRegistry` with validation;
  - `contexts.ts` (the interfaces content code uses) and `kernel.ts` (the only state mutator);
  - `prompts.ts` (answer validation) and `view.ts` (whitelist redaction);
  - `engine.ts`: `createGame`, `createGameWithEvents`, `applyAction`, `legalActions`, `replay`, `chipCensus`, `chipLocationsConsistent`.
- **All four step kinds** work, including **lockstep** with hidden commits, plus step insert, replace and wrap; prompt queues and routing; and effects with draw, placement and after-place hooks and named hooks.
- **Every house rule the core touches is implemented and tested in both settings:** `rubySupply`, `gainsRequireBookInPlay`, `returnedChipsGoTo`, `thresholdCombine`, `doubleAppliesTo`, `tubeOverflow`, `tubeChipsIgnoreBookAvailability`, `showBagContents`.
- **227 tests in total.** The engine covers about 98 % of lines and functions; the coverage gate (≥ 90 %) is now part of `pnpm check`.
- The **property tests** were mutation-checked with three planted bugs (supply not decremented, chip left in two places, hidden global ID counter). All three were caught.

**Deviations and decisions**
- **House-rule value renamed:** `tubeOverflow: "wrapBonusless"` → `"overflowToCauldron"` (steps past the last tube move the cauldron droplet). The old value had never been defined. Changed in the engine, protocol and OPEN_QUESTIONS together, with a note in the doc.
- `GameOptions` moved from `houseRules.ts` to `types.ts` and now also holds `boardSide` and `books`. `Reward` moved to the engine; content re-exports it.
- `createGame` returns the state as planned; `createGameWithEvents` also returns the setup events.
- Lockstep, explosion and the start-player rotation:
  - The engine core handles **lockstep mechanics only**. Explosion is a rule, so it lives in content (Phase 3); the kernel provides `whiteTotal()` and `threshold()`.
  - The start player passing left at round end is built into the core (R-ROUND applies to every pack).
- **Important lesson:** fast-check 5's `fc.assert` must be awaited, otherwise failures don't fail the test. Found by mutation testing; documented in AGENTS.md.

**Notes for Phase 3**
- Implement the base game as a `ContentPack` in `packages/content/src/base/pack.ts`:
  - `board`: `trackLastIndex: 52`, `tubes: TUBES`;
  - `supply` from SUPPLY;
  - `colorAvailableFrom` from COLOR_AVAILABLE_FROM;
  - `setup`: starting bags, 1 ruby each, activate the chosen books;
  - steps with orders that leave gaps (e.g. 100, 200, …) so expansions can insert steps.
- **Brewing** = a `simultaneous` step with actions `draw`, `stop` and `flask` in free mode. In round 9, or when `lockstepRounds1to8` is on, use the `lockstep` kind: either two step definitions with `appliesTo`, or one step that wraps both.
- Use `player.drawAndPlace()`. Explosion check: `whiteTotal() > threshold()`.
