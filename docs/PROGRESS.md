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

## 2026-12-18 — Phase 3 (base game: brewing)

**Done**
- **The base pack** (`packages/content/src/base/pack/`, exported as `basePack`):
  - setup: starting bags from the supply, 1 ruby each, the chosen books (orange, black side by player count, five set colours; yellow/purple held back by `colorAvailableFrom`);
  - steps: `rats`, `brew` (free) / `brewLockstep` ("stir the pot"), `extraIngredientEarly` / `redDecisions` / `extraIngredient`, and a minimal `roundEnd`;
  - effects: all placement-time books (blue, red, yellow sets 1–4), core brewing bookkeeping (`base-brew`), and the brewing fortune cards F03, F11, F12, F13, F22 (turned on per round; the deck itself is Phase 5). Evaluation-time books are registered empty until Phase 4.
- **Engine API v2** (additive; packs written for v1 that check explosions themselves should stop doing so):
  - the explosion check moved into the kernel's placement, with the `potExploded` event and the named hooks `potExploded` and `chipSettled`;
  - `placeDrawnChip(id)`, `runHook` on step contexts, the step `sync` hook;
  - lockstep steps accept side actions before a player commits, and a tick resolves as soon as everyone still waiting has committed.
- **Tests: 330 in total** (103 new: 96 in content, 7 in the engine). Every touched rule ID has named tests, including the rulebook examples:
  - Lukas: orange 1 → bubble 1, yellow 2 → 3, then a 1 → 4;
  - Nina: whites 2+3+1, then a white 2 → white total 8 explodes on bubble 9, scoring bubble 10;
  - Lukas: a blue 2 looks at a white 3 and a red 1 and places the red.
- **Acceptance:** a scripted brewing phase for 2, 3 and 4 players, free and lockstep, is identical across runs and through `replay`. A random-play property test (60 games per run with random books, house rules, bags and brewing cards) checks after every action that the state survives a JSON round trip, chips are conserved, every chip is in exactly one place, exploded ⇔ whites above the threshold, no look-ahead chips are left over, and replay matches.
- **Planted-bug check:** no explosion check → 15 failures; blue set 1 not returning chips → 3; the flask throwing the chip away → 1. "Flask on an exploded white" was not caught, because it can't happen: an exploded player is done, so the engine refuses the action anyway. The guard stays as a second line of defence.

**Deviations and decisions**
- **Explosion is in the engine after all** (Phase 2's note said content). Chips are also placed inside prompt answers (blue set 1, F22), where no step would see them, so the check has to run on every placement.
- **Flask and F11 are step actions, not prompts.** After a white that didn't explode, `useFlask` (and `snapBack` with F11) appear next to `draw`/`stop`; drawing again simply declines. This saves a question on every white chip.
- **Re-checked on the card photos:** F03 "rat invasion" has a **purple** background (resolves at round start), not blue. Fixed in RULES_SPEC and `fortunes.ts`. F22 says the player places a chip "if they want", so the pick is optional; RULES_SPEC now says so.
- **Blue set 2's "window" is called a "protection span" in code,** because the purity check bans the word `window` in engine/content files (it's the browser global).
- **New open questions OQ-21 to OQ-24** (edge cases with no rule text): implemented with the defaults listed in OPEN_QUESTIONS and awaiting the owner. They are not house-rule options yet.

**Known gaps (later phases)**
- No evaluation, shop or scoring yet (Phase 4). Rounds chain: brew → post-brew → round end → next round.
- The fortune deck, F07's choice and F08 "second chance" are Phase 5. F08 will need a hook in brewing; it can raise the threshold for its first five chips via `setThreshold`.
- Lamp effects (round 6 white chip) are Phase 4.

**Tips for Phase 4**
- Evaluation steps go between orders 50 and 899. `scoringSpace(lastIndex)` gives coins, VP and ruby; the last chip is `cauldron.at(-1)`, or the droplet/rat stone if the pot is empty.
- Blue set 2's protection is player data `blue2.protected` (`blue2Data(p).protected`).
- Fill in the empty book effects (`green-*`, `purple-*`, `black-*`) with a named hook, e.g. `evaluate`, and call it from step B with `ctx.runHook`.
- Use the harness in `packages/content/src/base/__tests__/harness.ts`: `setBag`, `rigDraws`, `draw`, `finishRound`, `withRoundEffects`.
