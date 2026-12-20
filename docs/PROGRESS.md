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

## 2026-12-18 — Phase 4 (base game: evaluation, shop, round loop, end game)

**Done**
- **Evaluation A–F** as base-pack steps (orders 48–90, see ARCHITECTURE §4.8):
  - fixed scoring positions;
  - bonus die: furthest unexploded pot(s) plus ladle reachers; house rule `bonusDieTieBreak`; F15 rolls twice;
  - step B in turn order through the named hook `evaluate`;
  - ruby bubble with F19/F20;
  - D + E per player: VP, then the shop. Exploded pots choose D or E unless blue set 2 protected them. In the final round, coins become VP (house rule `finalRoundShop`);
  - F: droplet steps and flask refills for 2 rubies; on the test-tube side the player picks the droplet.
- **Every evaluation book** (all sets): black (2- and 3–4-player sides), green 1–4, purple 1–4, with prompts for every choice (green 2 colour, green 4 rubies, purple 1 tier, purple 2 exchange, purple 4 tier and chip).
- **Lamps** (round 6 white 1; announcements for yellow/purple), **round end** (F14, F16 via the `roundEnd` hook) and **game end** (rubies → VP, ranking with the furthest-pot tie-break, shared places). The ranking is in game data `result` plus a `gameResult` event.
- **Engine:** `moveCauldronChip` (green set 3) with a `chipMoved` event. Additive; API version stays 2.
- **Tests: 383 in total** (53 new: 48 in content, 3 in the engine, 2 from the new house rule's sync and validation tests).
  - Named rule tests for every R-EVAL rule, every evaluation book and the lamps.
  - **Phase 4 acceptance:** complete games for 2, 3 and 4 players on both board sides, played by a script through `legalActions`. They finish with a ranking, are deterministic and replay exactly; half the seats play boldly, so pots explode.
  - The random-play property test now plays **whole games** (40 per run), checking the invariants after every action.
- **Planted-bug check:** six bugs, all caught (shop allowing two of a colour, exploded pots getting D and E, exploded pots rolling, rubies → VP without paying, green counting every green, purple 4 not returning the old chip).

**Deviations and decisions**
- **Re-checked on your quick-reference photos:**
  - Purple sets 2 and 4 match the spec (returned chips go to the general supply; lower tiers allowed).
  - The black 2-player side says "equal number → droplet" with no minimum. That became house rule `blackTieRequiresChip` (OQ-25, default off = literal text).
  - Blue set 2 says "the next time you *place* a chip", which supports OQ-21.
- **D and E run per player in one sequential step** (VP, then shop, then the next player), because an exploded pot chooses between them. The order of VP gains doesn't affect anything, and the shop is still in turn order.
- **Bought chips go into the bag immediately** rather than at round end. Nothing draws between step E and the round end, so it makes no difference.
- **Step F is skipped in the final round;** the game end converts rubies to VP (R-END-2).
- **OQ-26 (new):** an empty pot scores from the bubble after its start position.

**Known gaps (Phase 5)**
- The fortune deck (step at order 20) and the cards not yet built: F01, F02, F04–F10, F17, F18, F21, F23, F24. F23 can use the `potExploded` hook.
- Setup presets ("first game", sets 2/3/4) and the full house-rule coverage item.

**Tips for Phase 5**
- `addRoundEffect(id)` turns a card on for the round. The effects in `pack/effects/fortunes.ts` show the patterns: a marker read by a step, a `modifyPlacement`, a `brewStart` hook, a `roundEnd` hook.
- F07 must write player data `ratTailsForgone` (the rats step reads it) and grant its rubies itself; `ratTailsThisRound(game, player)` gives the count.
- The full-game script in `fullGame.test.ts` is a good starting point for Phase 6 bots.

## 2026-12-18 — After Phase 4: open questions OQ-21 to OQ-24

- The owner accepted the defaults of OQ-21 to OQ-24 and asked for an online check.
- **OQ-24 corrected:** the English rulebook's fortune-card clarification says chips drawn by a card carry no risk. The F22 chip is therefore now placed with the new engine option `placeChip(chip, { noExplosion: true })` (additive, API stays 2); before, it could explode the pot. Tests updated; the random-play invariant "exploded ⇔ whites above the threshold" now applies during brewing only.
- **OQ-21 to OQ-23:** no official rulings found, so the defaults stay. Of note for OQ-21: the English almanac says "drawn chips" where the Swedish quick reference says "place". The owner can make it a house rule if wanted.
- Also removed an unused helper in `effects/evaluation.ts` (a Biome warning).
- **Test timeout fix:** the whole-game property test took over 5 s (Vitest's default limit) on the owner's Windows PC with coverage on. It now has an explicit 60 s limit and plays 25 games per run (was 40); the full-game acceptance tests have a 30 s limit. Tip for agents: give any test that plays whole games an explicit timeout.

## 2026-12-18 — Phase 5 (base game: fortune deck, set presets, variant)

**Done**
- **The fortune deck:** setup shuffles all 24 cards; the `fortune` step (order 20) reveals one per round.
  - Purple cards resolve at once, with questions every player answers at the same time (F01, F02, F05, F06, F07, F18, F24 ask; F04, F09, F10, F17, F21 don't).
  - Blue cards, and F03, become round effects. New: F08 "second chance" (continue or start over after 5 chips; the first five can't explode) and F23 (paid out in a new `schadenfreude` step after brewing).
- **Shared "draw N, look, return" helpers** (`pack/chips.ts`) for F01, F09 and F22, plus `gainableKinds` for every "any chip" choice (OQ-3).
- **Book presets:** "first game" (all set 1), sets 2/3/4, and custom per colour. The engine now rejects sets outside 1–4; the black side still follows the player count.
- **Test-tube variant:** fully covered by tests, including every tube's reward and both OQ-8 house rules.
- **All 19 house rules** have a test of the default **and** the alternative value, in one table (`houseRules.test.ts`), with a guard that fails if a new key arrives without cases.
- **Acceptance:**
  - The coverage gate now includes `packages/content`, with **100 % of functions** required. It found three untested paths, which now have tests.
  - `contentIds.test.ts` checks that every effect, step and fortune card is named in a test, and fails on a made-up ID.
- **Tests: 482 in total** (98 new: 97 in content, 1 in the engine). The random-play property test now also reveals random fortune cards in rounds 2–9.
- **Planted-bug check:** six bugs, all caught (F23 paying the wrong neighbour, F07 not lowering the rat stone, F24 free trades, F08 start-over keeping chips, F09 rewarding the highest total, F01 offering unupgradable chips).

**Bugs found and fixed**
- **The shop used the free-gain check:** with house rule `gainsRequireBookInPlay` off, the shop would have sold yellow chips in round 1. New engine method `bookInPlay` (the book is on the table) is used by the shop; `colorAvailable` stays for free gains.
- **The deck shuffle was thrown away** (`Rng.shuffle` returns a new array). Caught by the deck test before it shipped.
- **The scripted full games always declined supply-chip choices,** which is illegal for mandatory ones (F05, F06, F23). They hadn't hit such a card yet; the scripts now pick a valid chip.

**Decisions (new open questions, implemented with proposed defaults)**
- OQ-27: F23 pays out after brewing, once per explosion.
- OQ-28: F01 gives the green 1 only when nothing can be upgraded.
- OQ-29: "any chip" includes whites unless the card excludes them.
- OQ-30: under F08, whites going over the limit early bring the choice at once.
- House rule `fortuneTiesAllGain` applies to F21 only (F04 and F09 say "player(s)").

**Tips for Phase 6**
- `fullGame.test.ts` has a working scripted strategy over `legalActions`, including answers for every prompt kind; a good start for the bots.
- Card prompts arrive in the `fortune` step; bots must answer them before anything else (the engine enforces this).

## 2026-12-18 — After Phase 5: research on OQ-27 to OQ-30

- The owner accepted the defaults of OQ-27 to OQ-30 and asked for an online check. Results:
  - **OQ-28 confirmed** by the English card text ("If you can't make a trade, take 1 green 1-chip").
  - **OQ-29 corrected:** white chips are set aside at setup, not put in the supply piles, so "any chip" gains (F06, F23, F24, F05) never offer whites. `gainableKinds` excludes white.
  - **OQ-30 corrected:** the official clarification says fortune-card draws "cannot cause the pot to explode, even if the white chips in the pot exceed the explosion limit". F08's choice now always comes after chip 5. Continuing over the limit explodes on the next placed chip; stopping or starting over doesn't.
  - **OQ-27:** nothing official found; the default stays.
  - **OQ-24 extended:** the same clarification says the F22 chip's own action is not carried out. New engine option `placeChip(chip, { skipChipEffects: true })` (additive, API stays 2); F22 uses it.
- **Renamed** the F23 working ID from "schadenfreude" to `F23-explosion-gift` (step `explosionGift`, game data `explosionGift`). The old name was a loanword, not the card's printed name; printed names stay out of the app. No saved games exist yet, so no migration is needed.
- New tests (white chips never offered; F22 chip without its action; F08 over the limit), each checked by undoing its fix. 484 tests.

## 2026-12-18 — Phase 6 (bots, simulation and engine hardening)

**Done**
- **Bots** (`packages/bots/src`):
  - `RandomBot`: random legal actions and answers.
  - `HeuristicBot`: stops brewing when the chance of exploding on the next draw is above its `riskLimit`; buys by a value table plus a seeded taste per bot; answers every prompt kind, with a rule per topic.
  - Bots are deterministic from their seed and are now under the purity check.
- **Simulation runner** (`sim.ts`): seeded games with mixed bots, random book sets, 2–4 players, both board sides, lockstep on/off, and optionally every house rule random.
  - After **every action** it checks the §5.5 invariants (`invariants.ts`). At the end it replays the log and compares.
  - A violation names the game seed, so `runGame(gameConfig(seed, i))` reproduces it.
- **Fuzzing** (`fuzz.ts`): junk actions between the real ones. These are non-objects, prototype keys as player IDs, unknown types, non-JSON values, and random names, prompt IDs and payloads. A throw counts as a violation; an accepted junk action is checked like any move.
- **`pnpm sim --games 1000`** (`packages/bots/cli`, run with the new dev dependency `tsx` 4.23.16): prints win rates per bot, average and winning scores, explosion rate, supply exhaustion and timing. It exits with 1 on a violation; see `--help` for options.
- **Engine hardening** (API stays 2, all additive):
  - `applyAction` rejects malformed actions with the new error code `MALFORMED_ACTION` instead of throwing.
  - Player IDs are matched as own keys, so `"__proto__"` and `"constructor"` are unknown players.
  - New read-only helpers `whiteTotal`, `explosionThreshold`, `combineThresholds` and `isJsonValue`.
- **Performance:** the kernel caches chip records and reads pre-existing ones outside the Immer draft. Draws splice the bag directly, and the round end rebuilds the bag in one go. A whole bot game went from ≈ 38 ms to ≈ 28 ms median.

**Acceptance** (`pnpm sim`, in the build workspace):
- **10,000 games, standard rules** (`--games 10000 --seed accept`): **0 invariant violations**, every game finished.
  - Win rates: heuristic 47.5 %, cautious 41.6 %, bold 40.9 %, random 3.8 %.
  - Explosion rate 27.6 % of pots. Orange 1 ran out in 14 % of games, green 1 in 5 %.
  - `applyAction` median 0.057 ms (p99 0.30 ms); a game median 28.8 ms (p95 46.5 ms). Budgets: 1 ms and 50 ms.
- **2,000 games with every house rule random and 20 % junk actions** (`--house-rules random --fuzz 0.2 --seed fuzz2k`): **0 violations**. Of 143,948 junk actions, 749 were legal by chance and applied.
- In CI, `sim.test.ts` plays 100 such games (60 standard, 40 random rules with fuzzing). It also checks that the heuristic bots meet every known prompt topic.
- **Tests: 575** (91 new). The coverage gate now includes `packages/bots/src`.

**Checks that the checks work** (each planted, seen to fail, then reverted):
- The simulation caught an explosion check off by one ("whites 8 > threshold 7 but not exploded") and a scoring position off by one.
- The fuzzer crashes the engine if either hardening fix is removed: `TypeError` on `"constructor"` as a player, and on `null` actions.
- The engine tests catch a stale chip cache, an unsorted bag after the round end, and prototype-key chip IDs.
- `invariants.test.ts` plants 17 kinds of state corruption and expects each to be reported.

**Invariant exceptions** (by design, documented in `invariants.ts`):
- F08 lets a player continue over the limit (OQ-30).
- The scoring position is compared exactly with the last chip only when no book changes the pot during evaluation. Green 3 moves the last chip; purple 2 and purple 4 take chips out. Otherwise the check is "no chip beyond the scoring position".

**Notes for later phases**
- Bot win rates are a sanity check, not a balance study: the bots are simple. The random bot losing ~96 % of seats shows the heuristics matter.
- **Phase 7:** a host can drive bots through `legalActions` → `bot.decide` → `applyAction`, as `runGame` does. The loopback integration test can reuse `createHeuristicBot`.
- **Phase 18 (bots fill seats):** bots read the full state today. Before using them online, decide whether they should run on `viewFor` output, so they can't see hidden information.

## 2026-12-18 — Phase 7 (protocol and network runtimes)

**Done**
- **`@brew/protocol`:**
  - Zod schemas for every §6.3 message, including `lockstep`.
  - Lobby types (`LobbyView`, `LobbySettings`, `LobbyChange`).
  - Room IDs, room secrets and the join link (`joinUrl`, `parseJoinFragment`, hand-typed code normalisation).
  - The app's **build ID** is injected by Vite (`__BRYGD_BUILD__`, read through `apps/web/src/build.ts`) and checked in every hello.
- **Protocol additions** (written into PLAN §6.3):
  - `welcome.lastSeq`, so a reloaded client keeps numbering its moves after the last one the host has.
  - A `lobby` broadcast, sent on every lobby change.
  - `state.actions`: the player's legal actions, since a client can't compute them from a view.
  - Reject reasons `kicked` and `replaced`.
  - A host-only `kick` change.
- **Engine:** new `eventsFor(events, viewer)`. Another player's draw is hidden unless the chip was placed, so look-ahead draws (blue set 1, F01, F09, F22) stay private. Additive; the API stays 2.
- **`@brew/net`:**
  - **Transports:** a `Transport` interface plus loopback, BroadcastChannel (the channel name includes the secret) and Trystero 0.27 (`@trystero-p2p/nostr` and `@trystero-p2p/mqtt`). `combineTransports` gives the host one interface over several transports.
  - **Trystero setup:** the room password is the secret and identity is "none". The host joins every strategy; a client falls back from Nostr to MQTT after 8 s without a peer. TURN servers come from the app's environment, and `diagnostics()` is ready for Phase 8.
  - **`HostRuntime`:**
    - Lobby with seat order, settings, kick and start.
    - A FIFO queue: apply → persist → redacted views → ack.
    - Intent de-duplication by sequence number, and lockstep ticks checked by round and tick.
    - Reclaiming a seat by token, version rejects, and a snapshot plus action log after every change (`IndexedDbHostStore`).
    - `HostRuntime.restore` after a reload: it replays the log and checks it against the saved state.
  - **`ClientRuntime`:**
    - Hello with backoff, and an `act()` that resolves with the host's ack.
    - Pending moves are re-sent after a reconnect.
    - Ping and timeout (3 s / 12 s), and a connection status: connecting, connected, reconnecting, rejected or closed.
- **Boundary rule:** `@brew/net` *tests* may use `@brew/content` and `@brew/bots`, declared as devDependencies. `check-boundaries.mjs` enforces it.

**Acceptance** (`integration.test.ts`):
- **A full game over the loopback:** a host and four devices, one of them the host's own UI, play to the end with heuristic bots through the runtimes, including the "stir the pot" round 9. Before every move, each client's legal actions equal the engine's. At the end, every view equals `viewFor` of the host's state, and the saved log replays to the final state.
- **Drop and rejoin:** a client drops mid-game and taps "stop" while offline. It reconnects with its token, and the move is applied exactly once.
- **Lost ack:** a second device takes over the seat; the first is told `replaced`, and a retried intent gets its original ack. A "reloaded" client continues the numbering.
- **Host restart:** the host restarts mid-game from its saved snapshot. All clients resume and the game finishes.
- A lockstep test shows that a commit reveals *who* committed, not *what*, and that stale ticks are ignored.
- **Tests: 621** (46 new, plus protocol tests rewritten). The coverage gate now includes `packages/protocol` and `packages/net` (net ≈ 99 % lines).

**Checks that the checks work** (each planted, seen to fail, then reverted):
- Sending unredacted events.
- No intent de-duplication.
- No stale-tick check.
- No "replaced" notice.
- The client not re-sending pending moves.

**Notes for Phase 8**
- **Host page:** `createTrysteroTransport({ mode: "host", strategies: await loadDefaultStrategies(), … })`, combined with a `LoopbackNetwork` for the host's own `ClientRuntime`. Use `new HostRuntime({ …, store: new IndexedDbHostStore() })`, or `HostRuntime.restore` when `store.latest()` holds a game.
- **Join page:** `createTrysteroTransport({ mode: "client", … })` and a `ClientRuntime`. The player token lives in localStorage; the UI renders `client.snapshot`.
- **Building in a BroadcastChannel option:** an e2e test can run several tabs that way without WebRTC.
- **pnpm build scripts:** pnpm 10 blocks install scripts by default, and warned about esbuild's (esbuild came in with `tsx` in Phase 6). That script only checks esbuild's native binary for the platform. `pnpm-workspace.yaml` now allows it (`onlyBuiltDependencies: [esbuild]`). Any future package that needs an install script must be added there deliberately.
- **Flaky timing test removed from `pnpm check`:** on the owner's PC the Phase 6 stopwatch test measured a 186 ms median game (budget for the test: 150 ms). That run used coverage instrumentation, and the 45 test files ran in parallel; a plain run is ≈ 29 ms. The budget is now checked by a separate command, `pnpm perf` (200 games without invariant checks; exit code 1 over budget). `cli/perf.test.ts` now tests the budget logic deterministically.
- **Not tested here:** Trystero over real relays and WebRTC. Unit tests use a fake `joinRoom`; the first real check is Phase 8's acceptance (two phones on the same Wi-Fi).

## 2026-12-19 — Phase 8 (lobby and join flow)

**Done**
- **Start screen:**
  - *Create game*, *Join* with a typed code, and *Resume* for a room this device hosts (from IndexedDB).
  - Svenska/English switch (Swedish by default, remembered).
- **Typed join code:** the room code for manual entry is a **16-character join code** (`ABCD-EFGH-JKMN-PQRS`, 80 random bits).
  - The first 10 characters are the room ID; the whole code is the room secret (Trystero password). So the code alone is enough to join, and the QR link carries the same values.
  - Before this, a typed code would have needed a 22-character secret as well. PLAN §6.2 is updated; see `newRoom`, `formatJoinCode` and `parseJoinCode` in `@brew/protocol`.
- **Host lobby:**
  - The QR code (drawn from `uqr`'s matrix), the code, and copy/share for the link.
  - Players in seat order with connection dots: drag by the handle or use ▲▼, and ✕ removes a player.
  - Settings: start player (random or chosen), board side, and a book preset or a custom set per colour.
  - **House rules panel:** all 19 rules, each with a one-line explanation in Swedish and English. "Standard" is marked and *Reset to standard* is available. The last-used rules are remembered on the host device (IndexedDB `brygd-prefs`) and used for the next room.
  - *Start* is enabled with 2–4 ready players, each with their own colour.
- **Join page (from the QR code):**
  - Name and colour, then the lobby with a *Ready* toggle. Settings and house rules are shown read-only.
  - Clear errors for every reject reason, with a *Reload* button for "version", plus "connecting …" with a hint after 8 s.
  - A reloaded join page rejoins by itself (the token keeps the seat).
- **Connection diagnostics panel:** status, signaling strategy (and fallbacks), connected devices, and for each peer whether the route is direct or relayed through TURN (`getStats()`), plus whether the screen is kept awake.
- **Host device:** Wake Lock while hosting and in a game (re-acquired on `visibilitychange`), a "keep this screen open" banner, and a `beforeunload` warning.
- **i18n module:** `apps/web/src/i18n` (sv/en). Tests check that both languages have the same keys and placeholders, that every house rule and value has text, and that no string names the published game. This caught the Phase 0 welcome line "Välkommen, kvacksalvare!", now "Välkommen, brygdmästare!".
- **TURN servers:** read at build time from `VITE_TURN_URLS`, `VITE_TURN_USERNAME` and `VITE_TURN_CREDENTIAL`. `deploy.yml` passes the repository secrets `TURN_URLS`, `TURN_USERNAME` and `TURN_CREDENTIAL` when they are set; without them, Trystero's public STUN servers are used.
- **Network package:**
  - `HostOptions.initialSettings`, so a new room can start from the remembered house rules.
  - `TrysteroTransport.peerConnections()` for the diagnostics panel.

**Tests**
- **Unit tests: 648** (24 new). They cover:
  - i18n completeness;
  - lobby model (presets, rule values and labels, start conditions, invite link, reordering);
  - config, identity and storage failures;
  - direct-vs-relay detection on Chrome-, Safari- and Firefox-style stats;
  - the join code.
- **E2E: 10 passing** (phone + desktop), run locally with `PW_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome pnpm e2e`. The lobby flow uses two tabs over BroadcastChannel (`net=tabs`):
  - create, join by the QR link, a house rule change seen by the player, ready, start;
  - seat reordering seen by the player;
  - language switch, invalid code, bad link.
- Screenshots of the start screen, host lobby and player lobby on a Pixel 7 viewport were checked by eye against STYLE_GUIDE (wood, parchment, gold, fonts).

**Acceptance ✅ (2026-12-19):** the owner deployed this build and two phones connected through the Pages site. Background, as written before that check: "two phones on the same Wi-Fi can create and join a lobby on the deployed site". This build hasn't been tested over real WebRTC: the workspace can't reach the signaling relays. It needs HTTPS (Trystero encrypts with `crypto.subtle`), so it must be tested on GitHub Pages, not on `pnpm dev:lan` over plain HTTP. If phones don't connect, the *Connection* panel at the bottom of the lobby shows how far they got.

**Notes**
- Phase 8 listed Phase 9 (art) as a dependency. The lobby only needs the layout primitives in `components/ui.tsx`, so Phase 9 can follow without changes here.
- Wake Lock and the clipboard need HTTPS too (fine on Pages).

## 2026-12-19 — Phase 9 (design system and assets)

**Done**
- **Art-pack architecture** (STYLE_GUIDE §2):
  - The `ArtPack` interface, with `useArt()`, `ArtProvider` and `ArtDefs`, and the default `basic` pack (flat SVG ported from the approved style board).
  - Each piece has a fixed logical box. Positions come from `art/layout.ts`, so a later illustrated pack fits the same slots.
  - A test renders every component with a fake pack and finds only the fake's drawings.
- **Components** (`apps/web/src/game/`):
  - `Chip`: 8 colours × their values. Each has its own lobe count, an original pictogram, a numeral, and an ARIA label like "Korsspindel 2" / "Garden spider 2".
  - `Icon`: ruby, coin, VP tag, droplet and rat stone in player colours, full and empty flask, bag, die, seal 0 and 50.
  - `DieFace`: all six faces.
  - `Cauldron`, generated from the track data: a spiral of 53 bubbles with coins, VP tags and ruby markers, the ladle, the player-colour rim, chips, the droplet and the rat stone, and the scoring-bubble glow. There is a mini variant without numbers.
  - `WhiteGauge`: amber one below the limit, red at it, "exploded" above.
  - `TubeRack` (13 tubes), and `ScoreTrack` (0–50 with a rat at each of the 23 rat-tail gaps and the seal side).
  - `FortuneCard`: violet or sky-blue family, with a crystal-ball text and a name ribbon.
  - `RecipeBook`: prices with chip art, the effect, and set bookmarks.
- **Texts in our own words, Swedish and English:** names for all 24 fortune cards plus their texts; effects for all 22 recipe books; ingredient names from STYLE_GUIDE §8; and icon, die and accessibility labels. The fortune names are new (for example "Grytan stiger" / "Rising broth"); none are the printed names, and the owner may rename them.
- **Surfaces:** `.wood-surface` (planks + noise) next to `.parchment`.
- **Sounds:** plop, cork, explosion, coin, ruby, die, fanfare and a bubbling loop, all synthesized with the Web Audio API, with no audio files. They are documented in the new `docs/design/CREDITS.md` together with the fonts (SIL OFL).
- **Gallery** (`#/gallery`): every component and state, the chips in greyscale and with a deuteranopia filter, the sounds, and the surfaces. It is loaded on demand, so it isn't in the main bundle.

**Acceptance**
- **Gallery:** it renders everything. This is checked by unit tests (static rendering) and by a new e2e test that also requires no console errors.
- **Contrast (WCAG AA):** `theme/contrast.test.ts` checks 18 text colour pairs from `tokens.css`. The check found that the subtitle (3.0:1) and the gold title on the lighter top of the page background failed. A new token, `--wood-600` (`#7f5a38`), is now the top of the background (noted in STYLE_GUIDE §3).
  - The fortune timing label now sits on a parchment pill. The violet frame alone gave 2.8:1.
- **Chips without colour:** every colour has a different lobe count, which a test enforces. The gallery shows the chips in greyscale and with a deuteranopia simulation (Viénot/Brettel/Mollon matrix); screenshots were checked by eye.
- **Style board:** the chips, cauldron, icons and cards are the style board's drawings, ported to components.
- **Tests: 685** (37 new); **E2E: 12**.

**Notes**
- **Main bundle:** about 495 kB (153 kB gzip), with the art pack and i18n included. Phase 13 can split further if needed.
- **Sounds:** not yet hooked to game events. That, a volume setting and `prefers-reduced-motion` handling for animation are Phase 12.

## 2026-12-19 — Phase 10 (game UI: brewing)

**Done**
- **Game table** (`apps/web/src/game/screen/`), shown on the host and join pages as soon as the game starts:
  - status bar: lamp with the round's effect, round, start player, VP, rubies, flask, menu;
  - live opponent strip of mini cauldrons with a state badge (brewing / done / exploded / has chosen); tap for a full-size view;
  - your cauldron sized to the screen, with the white gauge at your own threshold;
  - tablets and landscape get a side panel (fortune card, score track, bag); phones have them in the menu with language, sound and diagnostics.
- **Controls from the legal actions:** Draw (bag count), Stop kept apart, Flask, F11 "back in the bag", set-aside tray.
- **Stir the pot:** banner, the same buttons commit, "n of m have chosen", others marked "has chosen", one simultaneous reveal.
- **Prompts:** one sheet per kind (chip from a set, yes/no, one of, number, supply chip, cauldron chip) with wording per topic: blue-1, yellow-1, F22, F08 continue/restart, droplet target, green/purple books, all fortune questions.
- **Other steps:** red set-aside decisions (place / back in the bag / keep the rest), F22 draw count, and a generic panel for evaluation, shop and rubies so a whole game can already be clicked through until Phase 11.
- **Waiting:** "Bo is still brewing" / "2 players still brewing", larger mini cauldrons while you wait; also waits for players answering a prompt.
- **Motion and sound:** chip arc + splash on every placement (all chips together on a lockstep reveal), bag wobble, explosion shake + smoke + dim + vibration, sounds per event, reduced-motion fades.
- **Engine:** `PublicPlayerView.threshold`; `ContentPack.view` hook → `PlayerView.packs` (base: the fortune card on the table; the deck stays hidden).
- **Art:** new icons `lamp` and `stir` in the basic pack (in the gallery).

**Checks**
- Tests: **706** (21 new): model, prompt wording for every content topic, renders of the table in free, waiting, lockstep and prompt states, content view data.
- E2E: **16** (new `game.spec.ts`: free brewing with a live opponent view, and stir the pot with hidden commits then a simultaneous reveal; the lobby test now ends on the game table). Ran repeatedly without flakes.
- Screenshots at 360×640, 820×1180 and 1180×820: no layout breakage.

**Owner request**
- TV mode moved from Phase 18 to a new **Phase 11b** (after Phase 11), specified in PLAN.md.

**Notes for the next agent (Phase 11)**
- Replace `OtherStepPanel` with real evaluation/shop/ruby screens; `stepMode` returns `"other"` for those steps.
- Rubies/VP "fly to counter" animations and the bubbling loop are left for Phases 11–12.

## 2026-12-19 — Phase 11 (game UI: evaluation, shop, scoreboard, end screen)

**Done**
- **Round start banner:** round, lamp effect, the fortune card, rat tails per player (hidden while a fortune card is still asking, since they're counted after it). The rat stone hops onto the cauldron.
- **Evaluation A–F as a story** from the events: bonus die faces, ingredient effects, ruby bubbles, VP and purchases, rubies, and the final ruby conversion; new lines appear one by one, *skip animations* switch (remembered). Each pot's scoring bubble glows; "exploded: points or shopping" and "protected by the raven skull" are marked.
- **Exploded choice** (VP or shop), **shop** (books in play with prices and supply left, up to two picks of different colours, total vs. budget, buy / buy nothing, recipe books on request, round 9 coins → VP), **turn indicator** ("Bo is shopping"), **ruby spending** (droplet / flask / done).
- **Scoreboard** next to the score track; **end screen** with places, winner(s), final pot and ruby VP, tie-break explanation, and **Play again** (same lobby).
- **Content:** `baseTableView` (public table data) replaces the Phase 10 fortune-only view hook.
- **Network:** lobby change `playAgain`; the client clears the old game when the lobby reopens.
- Sounds: the bonus die rattles, a fanfare at the end.

**Checks**
- Tests: **723** (17 new): table view (content), play again over the loopback after a full bot game (net), the round log and story, shop selection rules, every new panel and the game screen in shop / waiting / finished states (web).
- E2E: **17** (new: a whole 9-round game clicked through in two tabs, the end screen, *Play again* back to the lobby and a new start).
- Screenshots at 360×640 and 1180×820. On small phones the evaluation story and the shop take most of the screen; the story folds while you act.

**Notes for the next agent**
- The story only covers events this device saw: after a reload mid-evaluation it starts empty (the scores themselves are always right).
- Phase 11b (TV mode) is next per the owner's request; `viewFor(state, "spectator")` and `baseTableView` already give it everything it needs.

## 2026-12-19 — Phase 11b (TV mode)

**Done**
- A TV / laptop / tablet opens the **TV link** (`#/table?…`, from the lobby's invite panel or the game menu, any time) and watches without a seat.
- **Host side:** new `watch` message; spectators get only `viewFor(…, "spectator")`, spectator-redacted events and no actions; their lobby changes and intents are ignored; the lobby shows how many TVs watch.
- **TV screen:** before the start the join QR code, code and players; in the game every cauldron large side by side with gauge, VP, rubies, flask, state and scoring glow, a status line ("Bo is still brewing", "Stir the pot! 2 of 4 have chosen", "Scoring · Di is shopping"), fortune card, scoreboard, score track, evaluation story, round banner and end screen. Sound off by default; full-screen button; keeps the screen awake.

**Checks**
- Net test: a TV joins in the lobby and a second one mid-game; every raw message they receive through a whole bot game is checked for secrets; they can't start the game or act; leaving updates the count.
- Web tests for the TV link, lobby, table and status line; e2e `tv.spec.ts` (TV link from the lobby, no seat taken, live chip on the TV, status line).
- Screenshots at 1920×1080 (4 players).

## 2026-12-19 — Fixes after owner testing

- **Unique names:** the host makes names unique in a room (a second "Bo" joins as "Bo 2", case and spaces ignored) and ignores a rename to a taken name.
- **Join form knows the lobby:** before joining, the page *peeks* at the lobby (new `peek` message; the host answers with the lobby and keeps no record, so no seat and no TV count). Taken colours are greyed out and can't be picked; a taken name shows an error and blocks "Join". The peek's connection is handed to the session when joining, so the room is never joined twice.
- **Recipe books in the shop could not be scrolled to:** the action area is a scrolling flex column and its parchment panels (overflow hidden) shrank instead of overflowing. Its children no longer shrink; the full-game e2e now opens the books and checks nothing is clipped.

## 2026-12-19 — Phase 12 (polish: settings, help, accessibility, performance)

**Done**
- **Settings** (start page, game menu): language, sound, vibration, less motion (also follows the system setting) and "skip animations in scoring". A short buzz when it's your move outside brewing; the explosion buzz respects the switch.
- **Help**: a **?** button in the game opens *Ingredients in this game* (tap one for its recipe book), *Your house rules* and *Rules in brief*. `#/rules` (linked at the top of every page) has the rules in brief and every recipe book.
- **i18n**: engine errors translated; the gallery's font samples moved into the dictionaries.
- **Accessibility**: axe-core (WCAG 2/2.1 A+AA) on start, rules, gallery, host form, lobby, join form, TV lobby and table, round banner, game table, menu, help, shop and end screen — all clean. Fixed on the way: low-contrast badges and switches, translucent notices on dark backgrounds, an opponent button whose label hid its visible text, shop items likewise, scroll regions without keyboard access, sheets without focus handling. Three colour-blind simulations in the gallery plus a test that confusable colours always differ in shape and picture.
- **Performance**: start page 433 kB JS (was 590 kB, no size warning); Lighthouse mobile 100 on start and rules (gallery 91, a developer page); chip animation frames steady at 16.7 ms with 4× CPU throttling.

**Checks**
- Tests: **750**; e2e: **25** (new `a11y.spec.ts`).

**Waiting for the owner**
- Phase 12's acceptance is the owner's sign-off after a real play session (incl. how it feels on a mid-range Android phone).

## 2026-12-19 — Phase 14 (end-to-end test suite)

**Done**
- **UI bots** (`e2e/helpers.ts`): play a tab only through what's on screen, with a fixed random seed; greedy (draws until it explodes) or careful.
- **New tests:** a whole 4-player game played by bots (checks that explosions, the exploded choice, shopping with a purchase, rubies and evaluation all happened, every tab agrees on the result, and a bag grew); version mismatch; a player's tab reloading mid-game; the host's tab reloading mid-game (game restored from the device, the other player reconnects by himself). The 2-player whole game now uses the bots too.
- **Projects:** Pixel 7, iPhone 14 (Chromium) and desktop; whole games (`@long`) on desktop only.
- **CI:** new workflow `e2e.yml` (push to main, pull requests, manual), headless Chromium, traces uploaded on failure.
- `clientBuild`: in the test transport only, `&build=…` in a link pretends to be another version.

**Checks**
- `pnpm check` (750 tests) and **47 e2e tests** (3 projects) green locally in 7.3 min on 2 cores with 1 worker; the 4-player game takes 2.5 min.

**Waiting for the owner**
- Push, then check the "E2E" run in GitHub Actions: acceptance is green there in under 10 minutes.

## 2026-12-19 — Phase 18 (optional extras: computer players, history)

**Done**
- **Computer players:** the host taps *Lägg till datorspelare* in the lobby and picks *Lätt* or *Medel*. Seats are never filled automatically. The computer gets a free colour and a name ("Dator 1", …), shows a "Dator · Medel" badge, can be removed like any player, plays with a short pause on the host's device, and keeps playing after the host reloads.
- **History and stats:** each finished game is saved on the device (IndexedDB). `#/history` (link on the start page and end screen) shows games played, wins, win rate, best and average score, average place and your most bought ingredients, plus a list of games; it can be cleared.
- Protocol: `LobbyPlayer.bot`, lobby change `addBot` (host only). Net: `HostOptions.botMove`/`botDelayMs`. Web now depends on `@brew/bots`; new dev dependency `fake-indexeddb` for the history tests.

**Checks**
- `pnpm check`: **758** tests; e2e: **50** passed (new `bots.spec.ts`, history check in the 2-player game, axe scans of the lobby with a computer and the history page).

**Not chosen (still open in PLAN)**
- Host migration, hosted relay, Capacitor/TWA (that one waits for Phase 13).

## 2026-12-19 — Owner confirmations

- **Phase 12** signed off by the owner after a real play session → ✅.
- **Phase 14**: the first "E2E" run in GitHub Actions is green → ✅.

## 2026-12-19 — Phase 19 (illustrated looks)

**Done**
- Style board for the illustrated look approved by the owner (A); two more looks drawn for comparison (B more detailed, C more lifelike). The owner chose to ship all three, with B as the default.
- **Settings → Utseende:** Enkel, Illustrerad, Detaljerad (default), Verklighetstrogen, each shown with a chip in that look; kept on the device; also in the gallery.
- Every piece is drawn in every look: chips, icons, die faces, cauldron and bubbles, ladle, test tubes, score tiles, rat, fortune cards, recipe books. Same slots and shapes as before; no game or layout code changed.
- All vector, no image files. Start page JS 433 → 484 kB. At 4× CPU slowdown all looks keep 60 fps while drawing chips.
- `pnpm --filter @brew/web style-board` regenerates `docs/design/style-board-illustrated.html` and `style-board-variants.html` from the real packs.

**Checks**
- `pnpm check`: **767** tests (new `looks.test.tsx`); e2e: **56** passed (new `looks.spec.ts` with an axe scan), 9.7 min locally — longer than before because the default look draws more.

**Waiting for the owner**
- Try the looks in a real game, especially *Verklighetstrogen* on a mid-range Android phone.

## 2026-12-19 — Phase 19 follow-up (wood and lamp; status bar fix)

**Done**
- **Page background** in the illustrated looks: dark wooden planks with grain and seams, lit by a warm lamp from above with darker edges. All header text still passes WCAG AA (measured on the rendered page: subtitle 6.5:1, links 5.5:1, title 4.1:1); new tokens `--wood-plank` and `--wood-lamp` are in the contrast test.
- **Bug fixed:** the game's top bar was wider than a phone when you were the start player (the "Start" badge), so phones zoomed the whole page out. This was also why the iPhone accessibility e2e test failed now and then. The Start marker now sits on the lamp's corner, the bar is tighter, and below 370 px the round reads "1/9" (screen readers still hear "Runda 1 av 9"). New e2e test: the game screen fits 360 px for both players.

**Checks**
- `pnpm check`: **772** tests; e2e: **59** passed (9.7 min locally); the once-flaky iPhone test passed 8 of 8 runs.

## 2026-12-20 — Same-Wi-Fi connection problem; TURN relay

**Found by the owner:** two phones on the same Wi-Fi could not connect; with one phone on mobile data they could. Likely cause: the network blocks phone-to-phone traffic (client isolation), or the router can't loop traffic back to its own network while the browsers hide local addresses.

**Done**
- The owner created a free Metered Open Relay account (20 GB/month, fixed username/password). The relay goes in the repository secrets `TURN_URLS` (`turn:global.relay.metered.ca:80`, `…:80?transport=tcp`, `…:443`, `turns:…:443?transport=tcp`), `TURN_USERNAME`, `TURN_CREDENTIAL`; `deploy.yml` builds them in. No code change: Trystero adds the relay after its default STUN servers, so phones connect directly when they can.
- The join screen's "taking a while" text (after 8 s) now lists tips: host screen open and on; same Wi-Fi/guest networks → switch one phone to mobile data; reload and scan again. New e2e test.

**Checks**
- `pnpm check`: **772** tests; the new e2e test passes on all three projects.

**Waiting for the owner**
- After the next deploy, two phones on the same Wi-Fi should connect; the lobby's connection details should say the route is relayed (TURN).

## 2026-12-20 — Relay confirmed; clipped panels in phone sheets

- **Relay works:** the owner confirmed same-Wi-Fi phones now connect (PLAN Phase 13 TURN item ticked).
- **Bug fixed (owner's screenshots):** in the game menu on a phone, *Inställningar*, *Visa spelet på en TV* and *Anslutning* were squeezed and cut off instead of the menu scrolling. Same cause as the recipe books earlier: a scrolling flex column lets its children shrink. Fixed with `[&>*]:shrink-0` on the menu, the help sheet, the opponent dialog, the round banner, the evaluation list and the TV page's side column. New e2e check (`clippedPanels`): on a 360×640 phone no panel in the menu or the help sheet is cut off; it fails on the old code with exactly those three panels.
- **Shop label:** "10 kvar" under a chip meant how many are left in the supply, which read like coins next to the budget. Now "10 kvar i lådan" / "10 left in the box".
- **Blue chip check (owner asked):** the chips the blue shows are drawn exactly like normal draws: uniformly at random from the bag (`drawChip` → `rng.pickIndex`, xoshiro128** with rejection sampling; each game's seed is 12 random bytes from `crypto.getRandomValues`). Empirically, over 200,000 draws from a 9-chip start bag a 1-white came up 44.3 % of the time vs. 4/9 = 44.4 %. Seeing 1-whites often is expected: they are 4 of the 9 start chips.
- **Checks:** `pnpm check` 772 tests; e2e **62** passed (10.6 min locally).

## 2026-12-20 — Phase 19 done; Phase 13 (installable app, host robustness); host migration (Phase 18)

**Owner:** Phase 19 looks fine in real games (done). Phase 15–17 wait. From Phase 18's remaining extras: host migration now; the others wait.

**Phase 13 — done in code, waiting for the device test**
- **Installable app:** manifest + Brygd's own cauldron icon; our own small service worker (ADR 0002) caches the app, so it starts offline once loaded; pages are fetched fresh when online so players stay on the same version. *Installera Brygd* on the start page (Android/desktop Chrome); an *Add to Home Screen* hint on iPhone.
- **Updates:** *En ny version av Brygd finns · Uppdatera* — only outside a game, never a reload mid-game.
- **Bug found and fixed:** a move or a "stir the pot" choice lost on the way (the connection stays up but a message vanishes, e.g. while the host's page is frozen) left that player waiting forever. Unanswered moves are now resent after 4 s; the host answers repeats with its original ack, so nothing happens twice.
- **Host robustness tests:** e2e host page paused (as Android freezes hidden tabs) and back — 12/12 runs; integration: the host's network drops and comes back.
- **`docs/testing/DEVICE_TEST.md`:** the manual script for real phones (install, joining on Wi-Fi/mobile data, screen off, app switch, reload, network drop, host migration, updates).

**Host migration (Phase 18)**
- During a game, the first connected person in seat order who isn't the host (or a computer player) is the *successor* and gets the host's backups (tokens hashed, no game state; at most every 2 s). If the host is silent for 20 s, the successor's phone takes over, says so, and the others reconnect by themselves. An old host that comes back is told and rejoins as a player in its seat (`epoch`). ADR 0002.
- Tests: integration (whole game with a takeover in round 2 and the old host returning), runtime (backup routing, epochs, lobby-time no-takeover), protocol; e2e `@long` (host tab closed mid-game → Bo's tab takes over, Cyrillia reconnects, play goes on).

## 2026-12-20 — Phase 15 started: golden replays

**Done**
- 12 complete base games recorded in `packages/bots/golden/` (setup, seed, every action, one per line): 2, 3 and 4 players × the standard board, the test-tube side, "stir the pot" (lockstep) and random house rules, with all four bot kinds and varied recipe books.
- Each replays with today's code and must give the same final scores and rubies, the same events along the way and the same final state (fingerprints of canonical JSON, so reordering fields isn't a change); the engine's `replay()` must agree with step-by-step play. Runs in `pnpm check` (`packages/bots/cli/golden.test.ts`) and as `pnpm golden`; `pnpm golden --record` re-records (owner decision only, see AGENTS).
- Proof it catches changes: moving one score-track space's points by 1 made 10 of the 12 games fail (changed scores, refused moves); restored, all 12 match.
- Biome skips the recorded files (generated data, laid out for readable diffs).

**Checks**
- `pnpm check`: **800** tests.

**Waiting:** the rest of Phase 15 (hooks, UI slots, pack selection) needs the expansion rulebooks.
