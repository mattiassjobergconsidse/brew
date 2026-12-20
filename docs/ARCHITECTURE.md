# ARCHITECTURE.md — living system description

> Keep this file current. When structure, APIs or tool versions change, update it in the same session. Decisions with trade-offs get an ADR in `docs/adr/`.
> **Status:** Phase 9 done (art packs, game components, sounds, gallery). Phase 8 done (lobby and join flow, verified on two phones). Phase 5 completed the base game is complete in the engine. A full game (9 rounds, 2–4 players, both board sides, any book sets) plays from setup to a ranked finish: the shuffled fortune deck with all 24 cards, lamps, rats, brewing (free and "stir the pot"), every recipe book, evaluation A–F with the shop, round end and game end. All 19 house rules are implemented and tested both ways. Phase 6 added bots, a simulation runner that checks every §5.5 invariant after every action, engine fuzzing and a performance budget (§4.9). Phase 7 added the protocol and network runtimes (§5). Phase 8 adds the lobby and join UI.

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
| `@brew/content` | Content packs (base first, expansions later): data tables + effect handlers | base data in `src/base/data/`; the playable **base pack** in `src/base/pack/` (a full game except the fortune deck; see §4.8) |
| `@brew/bots` | Random and heuristic bots for tests, simulation, seat filling | `RandomBot`, `HeuristicBot`, the simulation runner, invariant checks and junk-action fuzzing; `pnpm sim` CLI in `cli/` (see §4.9) |
| `@brew/protocol` | Zod schemas for network messages, `PlayerView` types, `PROTOCOL_VERSION` | all §6.3 messages, lobby types, room codes and join links, house rules (see §5.1) |
| `@brew/net` | `Transport` interface + Loopback / BroadcastChannel / Trystero transports, `HostRuntime`, `ClientRuntime` | complete for Phase 7 (see §5.2); the UI comes in Phase 8 |
| `@brew/web` | React UI, hash routing, theme, art packs, PWA | skeleton: home, join/game placeholders, `#/gallery` token check; `src/build.ts` (build ID) |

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

## 4. Engine (Phase 2; extended in Phase 3)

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
- `ENGINE_API_VERSION = 2` (Phase 3: explosion check in placement, `placeDrawnChip`, `runHook` on step contexts, step `sync`, lockstep side actions).
- **Actions from outside are untrusted** (Phase 6). `applyAction` first checks the action's shape (an object with a string `player`, a known `type`, the right fields, JSON-only values via `isJsonValue`, nesting ≤ 8) and returns `MALFORMED_ACTION` otherwise. Player IDs are looked up as own keys only, so `"__proto__"` or `"constructor"` is `UNKNOWN_PLAYER`. A rejected action never throws.
- **Read-only helpers** (Phase 6, for UIs and bots): `whiteTotal(state, player)`, `explosionThreshold(state, player)` and `combineThresholds(settings, rule)`; the kernel uses the same function, so they always agree.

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
  - `lockstep`: players commit a choice each tick (hidden from others), then `onCommits` resolves everyone's choices together. The engine resolves the tick as soon as every involved player who isn't done has committed, even if the last one became done through a prompt answer rather than a commit. Before committing, players may also take the step's side actions (`actions`/`onAction`), e.g. using the flask.
- **`sync(ctx)`** is called on the current step every time the engine settles (after any action, including prompt answers handled by effects). Steps use it to react to changes made elsewhere, e.g. mark a player done once an effect exploded their pot.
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
- **Placement order** (`placeChip`): placement modifiers → place → every effect's `afterPlace` → **explosion check** (white total > threshold: sets `exploded`, emits `potExploded`, runs the named hook `potExploded`) → named hook `chipSettled`. The explosion check is in the kernel, not in a step, because chips are also placed inside prompt answers (blue set 1, F22) where no step sees them.
- **`placeDrawnChip(id)`** runs the on-draw hooks for a chip already in the look-ahead area, then places it unless a hook prevented it (so a red chosen from blue set 1's look-ahead is still set aside under red set 2). `drawAndPlace()` = `drawChip()` + `placeDrawnChip()`.
- **`runHook(name, player, arg)`** is available on step contexts too, so steps can call named effect hooks (the brew step calls `brewStart`).
- **`moveCauldronChip(id, steps)`** (Phase 4, additive) moves a placed chip forward (green set 3) and emits `chipMoved`.
- **`placeChip(id, { noExplosion, skipChipEffects })`**: `noExplosion` skips the explosion check for that chip; `skipChipEffects` runs no placement modifiers or after-place effects for it. F22 uses both (fortune-card draws carry no risk, and the placed chip's own action isn't carried out).
- **`bookInPlay(color)`** vs **`colorAvailable(color)`** (Phase 5): the first says whether the book is on the table (the shop uses it); the second whether a colour may be *gained for free* (house rule `gainsRequireBookInPlay`).
- **`createGame`** rejects book sets other than 1–4.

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
- `src/phase3.test.ts` tests the Phase 3 engine additions directly against the mini game.
- **Coverage gate:** `pnpm check` runs `vitest --coverage`. Since Phase 5 the content package is included too, with 100 % function coverage required, and `contentIds.test.ts` checks that every effect, step and fortune card is named in a test. The engine must keep ≥ 90 % lines, statements and functions, and ≥ 85 % branches. Currently about 99 % lines and 99 % functions. Since Phase 6 the bots package is included too.

### 4.8 The base pack (`packages/content/src/base/pack/`, Phases 3–4)

| Order | Step | Kind | What it does |
|---|---|---|---|
| 10 | `lamp` | auto | R-ROUND-LAMP: round 6 white 1 for everyone; `lamp` events for the UI |
| 20 | `fortune` | auto | Reveals the next card (`fortuneRevealed` event). Purple cards resolve here, with prompts every player answers at once; blue cards (and F03) become round effects |
| 30 | `rats` | auto | From round 2: rat stones (R-RAT), F03 doubles tails, F07 hook via player data `ratTailsForgone` |
| 40 | `brew` | simultaneous | Free brewing: `draw`, `stop`, side actions `useFlask`, `snapBack` (F11), `returnSetAside` |
| 41 | `brewLockstep` | lockstep | "Stir the pot" (last round, or house rule `lockstepRounds1to8`): commits `draw`/`stop`; same side actions |
| 44 / 46 | `extraIngredientEarly` / `extraIngredient` | sequential | F22, before or after the red decisions (house rule `extraIngredientTiming`): `extraDraw` 0–5, then an optional pick |
| 45 | `redDecisions` | simultaneous | Red set 2: `placeSetAside`, `returnSetAside`, `keepSetAside` |
| 47 | `explosionGift` | auto | F23: each explosion's left neighbour picks a value-2 chip |
| 48 | `evalStart` | auto | R-EVAL-0: fixes each player's scoring position (player data `scoring`) |
| 50 | `bonusDie` | auto | A: furthest unexploded pot(s) and ladle reachers roll (house rule `bonusDieTieBreak`; F15 twice) |
| 60 | `chipEffects` | sequential | B: named hook `evaluate` on the black, green and purple books; prompts hold the turn |
| 70 | `rubyBubble` | auto | C: ruby bubble → ruby (F19 +1 ruby, F20 +2 VP) |
| 80 | `scoreAndShop` | sequential | D + E per player: VP, then `buy` (0–2 chips, different colours); exploded pots `chooseVP`/`chooseShop`; final round: coins → VP |
| 90 | `spendRubies` | simultaneous | F: `buyDroplet`, `refillFlask`, `doneRubies` (not in the final round) |
| 900 | `roundEnd` | auto | Named hook `roundEnd` (F14, F16), then placed chips back to the bags |
| 950 | `gameEnd` | auto | Final round only: rubies → VP, ranking in game data `result` and a `gameResult` event |

- **Effects:** `base-brew` (core bookkeeping: which white the flask/F11 may return, the "set aside since last placement" flag for yellow set 1), one effect per recipe book with the book's ID (`blue-1`, `green-3`, `black-34p`, …; evaluation-time books in `effects/evaluation.ts`), and the fortune cards that act during a round: F03, F11, F12, F13, F14, F15, F16, F19, F20, F22.
- **Shop helpers** (exported for UI and bots): `bookFor`, `shopPrice`, `affordablePurchases`, `scoringSpaceOf`, `bonusDieRollers`.
- **Fortune deck** (`pack/fortune.ts`): setup shuffles the 24 cards into game data `fortune`; one handler per card (`FORTUNE_HANDLER_IDS`). `fortuneStepWith(pick)` builds the step with another card source (tests use it). Shared chip helpers in `pack/chips.ts`: `gainableKinds` (OQ-3; never white, OQ-29), `nextValue`, `drawToLookahead`, `returnLookahead`.
- **Book presets** (`pack/presets.ts`): `BOOK_PRESETS` (first game = all set 1; sets 2, 3, 4) and `booksFor(preset, custom)`.
- **Per-player data** (`PlayerState.data`, typed helpers in `playerData.ts`): `brew` (flask/F11 offer, first white, flags), `blue2` (protection span and `protected`), `scoring` (last index, start, must choose D or E), `ratTails`, `ratTailsForgone`.
- **IDs** of steps, effects, actions, prompt topics and data keys live in `pack/ids.ts`. They are stored in game state, so renaming one needs a state migration.
- **Tests:** rule tests per area (`setup`, `rats`, `brew`, `books`, `lockstep`, `postBrew`, `evaluation`), the Phase 3 acceptance test and a random-play property test over whole games (`scripted.test.ts`), and the Phase 4 acceptance test (`fullGame.test.ts`: complete games for 2–4 players on both board sides). The harness (`__tests__/harness.ts`) can **rig draws**: it searches for an RNG state whose next picks select the chips a test names, so scripted tests draw exactly the chips they want by the engine's own rules. A test-only pack (`test-hooks`) replaces the fortune step so tests reveal exactly the card they plan, and can set scores, rubies, droplets and bags at a round's start (`RoundPlan`). `playRound`, `finishRound`, `playUntil` and `stopAll` play through evaluation with plain choices.

### 4.9 Bots and simulation (`packages/bots`, Phase 6)

- **Bot contract** (`types.ts`): `decide({ state, player, actions, registry })` returns one of the legal actions. A bot reads only what its player could know: public state, its own bag contents and its own prompts; never the RNG state, the fortune deck or other players' prompts. Each bot has its own seeded `Rng` (`botRng`), so bot play is deterministic. `packages/bots/src` is under the purity check like the engine.
- **`RandomBot`** (`random.ts`): a uniformly random legal action with a random valid answer; "draw" weighted ×3 so pots fill. For supply-chip prompts it picks anything the filter allows, including kinds a card didn't offer, to exercise that path.
- **`HeuristicBot`** (`heuristic.ts`, option `riskLimit`): stops brewing when the chance that the next draw explodes the pot (`explosionRisk`) is above the limit; always uses F11, the flask when within 3 of the threshold; buys the purchase worth most by `chipWorth` plus a seeded per-bot taste for colours (so every colour gets bought); refills the flask, then buys droplet steps; answers every prompt kind with a rule per topic. The simulation uses three settings: `cautious` 0.15, `heuristic` 0.25, `bold` 0.4.
- **Simulation** (`sim.ts`): `gameConfig(seed, i, options)` makes game *i* (2–4 players, random book sets, random board side, lockstep on/off, optionally every house rule random from `HOUSE_RULES_META`, a bot kind per seat). `runGame(config, options)` plays it; a random player among those who can act moves next. After every action it runs `checkTransition` (`invariants.ts`, the §5.5 invariants plus range checks), and at the end replays the log and compares. With `fuzzRate` it sends junk actions (`fuzz.ts`) in between: non-objects, prototype keys, wrong types, non-JSON values, random names and payloads; anything thrown is a violation, anything accepted is checked like a real move. `runSimulation` aggregates win rates, scores, explosion rate, supply exhaustion and timing; `formatReport` prints them.
- **Invariant exceptions, by design:** "exploded ⇔ whites above the threshold" is skipped under F08 (a player may continue over the limit, OQ-30); "scoring position = last chip" is checked exactly only when no book changes the pot after evaluation starts (green 3 moves the last chip, purple 2 and 4 take chips out); otherwise no chip may lie beyond the scoring position.
- **CLI:** `pnpm sim --games 1000` (`cli/sim.ts`, run with `tsx`; options in `cli/args.ts` or `pnpm sim --help`). Exit code 1 on any violation. `--no-check` times play without the checks.
- **Performance:** profiling found Immer proxy overhead in chip reads and in round-end bag refills. The kernel now caches chip records (they never change once created) and reads pre-existing ones from the un-drafted state, draws splice the bag directly, and `returnPlacedChipsToBag` rebuilds the bag in one go. Median `applyAction` ≈ 0.07 ms; a whole bot game ≈ 28 ms (budget 50 ms). `pnpm perf` checks the budget (exit code 1 when over). It isn't part of `pnpm check`: timing under coverage with every test file in parallel was several times slower than real play and made a stopwatch test flaky. `cli/perf.test.ts` tests the budget check itself.

## 5. Network (Phase 7; design in `PLAN.md` §6)

- **Star topology:** each client talks only to the host. The host's own UI is a normal `ClientRuntime` on an in-memory loopback, so host and client code paths are the same.
- **Join URL:** `#/join?r=<roomId>&k=<roomSecret>`. The secret is in the fragment, so it never reaches a server, and it doubles as the signalling password. Helpers in `@brew/protocol` (`room.ts`): `newRoomId`, `newRoomSecret` (randomness passed in), `joinUrl`, `parseJoinFragment`, `normaliseRoomId` for hand-typed codes.

### 5.1 `@brew/protocol`

- Zod schemas for every message (`messages.ts`), the lobby (`lobby.ts`: `LobbyView`, `LobbySettings`, `LobbyChange`, `DEFAULT_LOBBY_SETTINGS`) and house rules. `parseClientMessage` / `parseHostMessage` return null for anything malformed; runtimes drop such messages.
- `PROTOCOL_VERSION` plus the **build ID** (`__BRYGD_BUILD__`, injected by `apps/web/vite.config.ts`: the commit in CI, one ID per dev-server start; read through `apps/web/src/build.ts`) are checked in the hello.
- Views and events from the host are only shape-checked at the top level (the host is the authority); actions from clients are checked by the schema and again by the engine.

### 5.2 `@brew/net`

| File | What |
|---|---|
| `transport.ts` | `Transport` (`self`, `send`, `broadcast`, `onMessage`, `onPeerJoin`, `onPeerLeave`, `peers`, `close`), `Emitter`, `wireCopy` |
| `loopback.ts` | `LoopbackNetwork`: in-memory, async, in-order delivery as JSON copies; `disconnect`/`reconnect` for tests |
| `broadcastChannel.ts` | Tabs of one browser; channel name includes the secret; hello/here/bye envelopes |
| `trystero.ts` | WebRTC via Trystero 0.27 (`@trystero-p2p/*`): password = secret, `identity: "none"`, TURN from the app's env (`turnConfig`). The host joins every strategy; a client falls back to the next after `connectTimeoutMs` (default 8 s) without a peer. `diagnostics()` for Phase 8 |
| `trysteroStrategies.ts` | `loadDefaultStrategies()`: Nostr, then MQTT, imported on demand |
| `combine.ts` | `combineTransports([network, loopback])`: one transport for the host, peer IDs prefixed by index |
| `host.ts` | `HostRuntime` (below) |
| `client.ts` | `ClientRuntime` (below) |
| `store.ts` | `HostSnapshot`; `MemoryHostStore`, `IndexedDbHostStore` (database `brygd`, store `hosts`, key `roomId`) |
| `timers.ts` | Injectable clock and timers (`realTimers`; tests use `__tests__/manualTimers.ts`) |

- **HostRuntime:** one FIFO queue (`idle()` resolves when it's empty). A hello with the wrong protocol or build is rejected with `version`; a known player token reclaims its seat (an older connection of the same player gets `replaced`); a new one gets the next ID (`p1`, `p2`, …) and a free colour, or `full`/`started`. Name, colour and ready come from each player; seat order, settings, `kick` and start only from the host's own player (`hostToken`). Start needs 2–4 players, all ready with a colour; the seed comes from `randomBytes`. Each intent: `applyAction` → persist → per-player `state` (view, redacted events, legal actions) → ack. Acks are remembered (8 per player), so a retried intent gets its original answer and is never applied twice; `welcome.lastSeq` lets a reloaded client continue numbering. `lockstep` messages are applied as `commit` actions only for the current round and tick. `HostRuntime.restore` replays the saved log and refuses a snapshot whose state doesn't match it. A failing save is reported in `status.saveError`; the game goes on.
- **ClientRuntime:** says hello to every peer that appears and repeats it with backoff (500 ms → 8 s) until welcomed or rejected; only the welcoming peer's messages count afterwards. `act(action)` fills in the seat, sends an intent with the next sequence number and resolves with the ack (a commit becomes a `lockstep` message and resolves with the next view). Pending intents are re-sent after a reconnect. Pings every 3 s; no word from the host for 12 s, or the host's peer leaving, means `reconnecting`. `snapshot` holds status, reject reason, seat, lobby, view, version, legal actions, last events and pending count; `subscribe` for UIs.
- **Tests:** `integration.test.ts` (Phase 7 acceptance: a 4-device bot game to the end including the lockstep round 9, drop/rejoin with a move sent while offline, a second device replacing the first, host restart from the store; every client's actions must equal `legalActions` before each move, and no client may ever see another player's unplaced draw), `runtime.test.ts` (lobby rules, rejections, acks, lockstep ticks, backoff, timeouts, persistence including IndexedDB through `fake-indexeddb`), `transports.test.ts` (all transports, Trystero with a fake `joinRoom`).
- `@brew/net` tests may import `@brew/content` and `@brew/bots` (declared as devDependencies; runtime code may not). `scripts/check-boundaries.mjs` enforces this.

## 6. Web app

- **Routing:** hash-based, implemented in `apps/web/src/router.ts` (`#/`, `#/host`, `#/join`, `#/game`, `#/gallery`; `href(route, params)` and `navigate`). There is no router library, because GitHub Pages has no SPA fallback.
- **Theme:** `apps/web/src/theme/tokens.css` holds the design tokens from STYLE_GUIDE §3. `index.css` maps them into Tailwind v4 utilities via `@theme inline`, and defines the `.parchment` and `.gold-title` component classes. Layout primitives (buttons, panels, dots, notices) are in `src/components/ui.tsx`.
- **Fonts:** self-hosted through `@fontsource` (Fondamento, Alegreya, Alegreya Sans), so they work offline.
- **Art** (Phase 9, STYLE_GUIDE §2): every visual component takes data props only and draws through the active **art pack** (`src/art/types.ts`: `ArtPack`; `useArt()`, `ArtProvider`, `ArtDefs` in `src/art/context.tsx`). The default `basic` pack (`src/art/basic/`) is flat SVG ported from the approved style board. Each piece has a fixed logical box: a chip ±34 (outline radius 28, numeral at 15,12), icons and die faces ±20, the cauldron radius 230, a tube ±20×±50, a score tile ±18. Positions on the cauldron come from `src/art/layout.ts` (`spiralLayout`: 53 bubbles on an even Archimedean spiral plus the ladle), never from the pack. An illustrated pack (Phase 19) implements the same interface. A test swaps in a fake pack and checks that every component draws only through it.
- **Game components** (`src/game/`): `Chip` (spoken "{name} {value}"), `Icon` and `DieFace`, `Cauldron` (full or mini; chips, droplet, rat stone, scoring glow; a spoken summary), `WhiteGauge` (calm / warning one below the limit / danger at it / exploded; a hidden `<meter>` for screen readers), `TubeRack`, `ScoreTrack` (tiles 0–50, rats at the rat-tail gaps, seal side per player), `FortuneCard` and `RecipeBook` (texts in our own words from i18n: `fortune.<id>.name/.text`, `book.<id>`). Ingredient names come from STYLE_GUIDE §8 (`ingredient.<colour>`).
- **Surfaces:** `.parchment` and `.wood-surface` (CSS gradients plus SVG `feTurbulence` noise, no images). **Sounds** (`src/sound/sounds.ts`) are synthesized with the Web Audio API: plop, cork, explosion, coin, ruby, die, fanfare and a bubbling loop; no audio files (see `docs/design/CREDITS.md`). Phase 12 hooks them to game events and adds a volume setting.
- **Gallery** (`#/gallery`, loaded on demand): every component and state, the chips in greyscale and with a deuteranopia filter, and buttons for the sounds.
- **i18n** (`src/i18n/`): `sv.ts` (default) and `en.ts` with the same keys (the type and a test enforce it, including matching `{placeholders}`); `useT()` gives `t(key, vars)` and re-renders on a switch; the choice is kept in localStorage. Every house rule has `hr.<key>.title`, `.help` and a label per enum value.

### 6.1 Lobby and join flow (Phase 8)

- **Session** (`src/session/session.ts`): one module-level session (host or player) outside React, so it survives page changes; `useSession()` reads it. `startHosting` makes a room with `newRoom` (or resumes a saved one), runs a `HostRuntime` on `combineTransports([network, loopback])` and joins it as a `ClientRuntime` over the loopback. `joinRoom` runs a `ClientRuntime` on the network transport. Pages render `client.snapshot` (`useClientSnapshot`).
- **Transports:** WebRTC through Trystero by default (`loadDefaultStrategies`, app ID = the site's address, TURN from `VITE_TURN_URLS`/`VITE_TURN_USERNAME`/`VITE_TURN_CREDENTIAL` at build time; `deploy.yml` passes repository secrets `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` if set). With `net=tabs` in the route's query, BroadcastChannel instead: tabs of one browser form a room, for development and the e2e tests; the invite link passes the mode on.
- **Identity** (`identity.ts`): a player token in localStorage (per tab in sessionStorage with `net=tabs`), and the last name and colour. A joined room is noted in sessionStorage, so a reloaded join page rejoins by itself.
- **Pages:** `HomePage` (create, join with the 16-character code, resume the room this device hosts, language switch), `HostPage` (name and colour, then the lobby; `#/host?r=…&k=…` after a reload resumes from IndexedDB), `JoinPage` (from the QR code: name and colour, then the lobby; clear errors for every reject reason, a reload button for "version").
- **Lobby** (`src/lobby/`): `LobbyScreen` for both roles. Host: `InvitePanel` (QR code drawn from `uqr`'s matrix as one SVG path, the typed code, copy/share link), `PlayerList` with drag-to-reorder (pointer events on a handle) plus up/down buttons and remove, `SettingsPanel` (board side, book preset or a custom set per colour, start player), `HouseRulesPanel` (every rule, its explanation, "Standard" marked, reset), and a sticky *Start* button enabled by `canStart`. Players see the same panels read-only, with a *Ready* toggle. `DiagnosticsPanel`: status, signaling strategy (+ fallbacks), connected devices, and per peer whether the route is direct or relayed through TURN (`routeOf`, from `getStats()`), plus whether the screen is kept awake. Pure helpers are in `lobby/model.ts` and `lobby/reorder.ts`.
- **Host device:** `useWakeLock` (re-acquired on `visibilitychange`), a "keep this screen open" banner and a `beforeunload` warning; the last-used house rules are kept in IndexedDB (`brygd-prefs`) and used for the next room.
- After the start, `HostPage` and `JoinPage` switch to the game table (`useInGame`) on the same URL, so a reload rejoins straight into the game.

### 6.2 Game table (Phase 10)

- **`src/game/screen/`**: `GameScreen` renders only the client snapshot (`view`, `actions`, `events`). Nothing is enabled on a client-side guess: Draw/Stop/Flask/F11, set-aside returns, lockstep commits, prompts and step actions all come from the host's legal actions (`model.ts`: `brewControls`, `openPrompt`, `otherActions`).
- **Layout** (STYLE_GUIDE §9): `StatusBar` (lamp + round, start player, VP, rubies, flask, menu), `OpponentStrip` (live mini cauldrons with a state badge; tap → `OpponentDialog`), your cauldron sized to the free height, the `WhiteGauge` with the player's own threshold, then the action area. From `md` up a side panel holds the fortune card, score track and bag (`showBagContents`); on phones they are in the menu sheet (with language, sound and diagnostics).
- **Steps:** free brewing → `ControlBar`; "stir the pot" → the same buttons send commits, a `StirBanner` shows "n of m have chosen", the badge "has chosen" marks others, and the reveal is one update in which every chip animates at once; `redDecisions` → `RedDecisionsPanel` with the set-aside tray; F22 → `ExtraIngredientPanel`; evaluation and shop → see 6.3; `OtherStepPanel` (generic buttons) remains only as a fallback for step actions a future pack adds without a screen. Waiting covers unfinished players and anyone answering a prompt.
- **Prompts:** `PromptSheet` has one UI per prompt kind; wording per topic lives in `prompts.ts` (`promptCopy`, `optionLabel`), fortune prompts show the card's name and text. Unknown topics still work with a plain "Choose".
- **Motion and sound** (`fx.ts`, `index.css`): `Cauldron` takes `fresh` bubble indexes (from `chipPlaced`/`chipMoved` events) and plays the arc + splash; an explosion shakes the pot, puffs smoke, dims it and vibrates; sounds (plop, explode, cork, gem, coin) per event for your own board, switchable in the menu (`brygd.sound`). `prefers-reduced-motion` gets fades only.
- **Engine additions for the client:** `PublicPlayerView.threshold` (the explosion limit in effect) and `PlayerView.packs` (each pack's public `view` hook; the base pack shows `{ fortune }`). F08's "can't explode" limit (999) shows as a note instead of a gauge (`SAFE_LIMIT`).

### 6.3 Evaluation, shop and end (Phase 11)

- **Table data** (`packages/content/src/base/pack/view.ts`, `baseTableView` → `PlayerView.packs.base`): the fortune card, rat tails this round, each pot's scoring space (from the start of evaluation to the round's end; with `mustChoose` and blue-2 `protected`), the step D/E phase per player, prices of the books in play and the final result. Only public facts; the deck stays hidden (tests in `view.test.ts`).
- **Round log** (`game/screen/table.ts`): the client keeps this round's events with the step they happened in (`appendLog`, reset on `roundStarted`), and `evaluationStory` sorts them into sections A, B, C, D–E, F and the final conversion. It only knows what this device saw (a reload starts an empty story).
- **Screens:** `RoundBanner` (lamp, fortune card, rat tails; closes itself after 8 s), `EvaluationPanel` (where each pot scores, then the story line by line, newest lines staggered; *skip animations* is remembered in `brygd.skipAnimations`; folded while you have something to do), `ChoicePanel` (exploded: VP or shop), `ShopPanel` (books in play with prices and supply; picks are checked against the host's `buy` payloads with `toggleKind`; the recipe books on request; round 9's coins → VP), `RubyPanel`, `Scoreboard` (side panel / menu), `EndScreen` (places, winner, last pot, rubies → VP, tie-break note, *Play again* for the host). The cauldrons glow at their scoring bubble (`scoringOf`), and the rat stone hops in each round.
- **Play again:** lobby change `playAgain` (host only, game finished) clears the game, keeps players, seats and settings, and un-readies everyone but the host; clients drop the old view when the lobby says `started: false`.

### 6.4 TV mode (Phase 11b)

- **Protocol:** a TV sends `watch` (protocol + build, no token or name) instead of `hello`. The host keeps such peers in `spectators`: they get `welcome` with `seat: null`, every lobby update, and states built with `viewFor(state, "spectator")`, `eventsFor(events, "spectator")` and no actions. Anything else they send but `ping` is ignored. `LobbyView.watchers` counts them (shown to the players).
- **Client:** `ClientRuntime` option `role: "spectator"`; in the app `watchRoom()` makes a `TvSession` (`kind: "tv"`).
- **Web:** `#/table?r=…&k=…` (`TablePage`, lazy-loaded). Before the start it shows the join QR code, the code and the players; then a landscape table (`TableScreen`): a board per player (cauldron sized with a size container, gauge, VP, rubies, flask, set-aside, state badge, scoring glow, arrival/explosion animations), a status line, the fortune card, scoreboard + score track and the evaluation story; the round banner and the end screen. Sound is off until switched on; wake lock and a full-screen button.
- **Invites:** `tvLink()` = the join link at `#/table`; `TvInvite` (QR + copy + watcher count) is in the lobby's invite panel and in the game menu, so a TV can join at any time.
- **Proof:** `integration.test.ts` captures every raw message a TV receives during a whole bot game and checks there's never a player view, prompt, look-ahead, bag or unplaced draw in it.

### 6.5 Polish (Phase 12)

- **Settings** (`src/settings/settings.ts`): sound, vibration, less motion and skipping the scoring animations, per device in localStorage (keys `brygd.*`; old "on"/"off" values still read). `useSetting`/`setSetting`; `vibrate()` respects the switch. Less motion = the switch **or** the system's `prefers-reduced-motion`; it sets `reduce-motion` on `<html>`, and all game motion CSS keys off that class (fades only). `SettingsPanel` is on the start page, in the game menu (and `tv` variant without vibration).
- **Help** (`src/help/Help.tsx`): the rules in brief (`src/rules/quickRef.ts`, our own words from RULES_SPEC, sv/en with the same sections), this game's ingredients (tap → its recipe book; yellow/purple marked "from round N"), the house rules that differ from standard, and every recipe book on `#/rules`. In the game: the **?** button next to the menu.
- **Errors** from the engine are shown in the player's language (`error.<code>`).
- **Accessibility:** axe-core scans in e2e (`e2e/axe.ts`, used by `a11y.spec.ts` and the full-game test for the shop and the end screen); sheets take focus, close on Escape and return focus (`useDialog`); scrolling side panels are keyboard-reachable; notices are opaque so they stay readable on wood; badge/switch colours checked in `contrast.test.ts`. Colour blindness: `theme/colorBlind.ts` (Machado et al. 2009) drives the gallery's three simulated views and a test that every pair of chip colours that look alike under a deficiency still differs in silhouette and pictogram.
- **Performance:** the start page loads no engine or network code (host, join, game table, rules, TV and gallery are lazy chunks; the lobby preloads the game table). Lighthouse mobile: start page and rules 100. Chip animations measured at 4× CPU throttling: steady 16.7 ms frames.

### 6.6 Browser tests (Phase 14)

- **Where:** `apps/web/e2e/`, Playwright against the production build (`vite preview`), test transport `net=tabs` (BroadcastChannel between tabs of one browser context).
- **Helpers** (`helpers.ts`): `createRoom`, `join`, `startGame({ players, lockstep })`, `chipCount` (from the cauldron's spoken label) and a **UI bot** (`botMove`, `playToEnd`) that plays a tab only through visible buttons, with a seeded random generator. Styles: *greedy* (draws until the pot explodes) and *careful* (stops after 2–5 chips).
- **Suites:** smoke, lobby (incl. taken names/colours), computer players (`bots.spec.ts`), game (free brewing, stir the pot, a whole 2-player game with the shop checks and play again, a whole 4-player bot game), TV, accessibility (axe), resilience (version mismatch, player reload, host reload).
- **Projects:** Pixel 7, iPhone 14 (in Chromium) and desktop. Tests tagged `@long` (whole games) run on desktop only.
- **Version mismatch:** only in the test transport, a link's `&build=…` makes a joining client report another build (`clientBuild`), so the "other version" screen can be tested.
- **CI:** `.github/workflows/e2e.yml` on pushes to main, pull requests and by hand; 1 retry and 2 workers in CI; traces and screenshots of failures are uploaded as the `playwright-traces` artifact.

### 6.7 Computer players and history (Phase 18)

- **Computer players:** only the host adds them, in the lobby (`lobby/AddBot.tsx`, level *Lätt* = `createRandomBot`, *Medel* = `createHeuristicBot`). The lobby change `addBot` gives the seat a free colour, a unique name ("Dator 1", …) and `bot: level` in `LobbyPlayer`; a kick removes it. They never fill seats by themselves.
- **Who moves them:** the `HostRuntime` (option `botMove`, given by `computerPlayers(roomId)` in `session.ts`). After every commit it looks for computer seats with legal actions and, after `botDelayMs` (900 ms), queues their move like any other intent. An illegal answer falls back to "stop". The computer seats are stored with the room, so a host reload keeps them playing.
- **History:** `history/history.ts` stores one `GameRecord` per finished game in IndexedDB (`brygd-history`/`games`, at most 200, newest first); the id is room + final scores, so several tabs of one device save it once. `statsOf` makes the numbers; purchases are counted from my own `chipGained` events during the shop (`history/bought.ts`, sessionStorage). TV screens save nothing. `#/history` is linked from the start page and the end screen.

### 6.8 Looks (Phase 19)

- **Packs:** `art/basic` and, in `art/illustrated/`, `illustratedPack` (A), `detailedPack` (B, builds on A) and `lifelikePack` (C, builds on A). All are SVG/HTML only; shared gradients and filters are in each pack's defs with a prefix per look (`basic-`, `ill-`, `dt-`, `ll-`).
- **Chips** reuse one outline per colour (`<path id="ill-blob-{color}">` in the defs, drawn with `<use>`), so a chip is small in the page.
- **Choosing:** `settings.ts` keeps the look (`brygd.look`, default `detailed`); `<ChosenArt>` at the app root provides the pack, and `<AllArtDefs/>` mounts every look's definitions once so previews of other looks (the settings, the gallery) draw too.
- **Page background:** `applyLook()` puts the look on `<html data-look>`; `index.css` gives every look but `basic` the planks-and-lamp background (pure CSS gradients plus an inline SVG noise for the grain).
- **Tests:** `art/looks.test.tsx` draws every piece in every look and fails if any `url(#…)`/`href="#…"` points at an id that isn't defined, or if ids clash.
- **Style boards** are rendered from the packs by `apps/web/scripts/style-board-*.tsx` (`pnpm --filter @brew/web style-board`).

### 6.9 Installable app and host robustness (Phase 13)

- **PWA:** `public/manifest.webmanifest` and `public/icons/` (own cauldron icon). `sw/sw.js` → `dist/sw.js` via the `brygd-sw` plugin in `vite.config.ts` (build id + file list). Pages network-first (4 s) with the cached page offline; files cache-first with `ignoreVary`. `src/pwa/pwa.ts`: registration (production only), update checks on visibility and every 30 min, `applyUpdate()`, the install prompt; `PwaUi.tsx`: `UpdateNotice` (only on home/rules/history/gallery, never in a game) and `InstallOffer` (start page). ADR 0002.
- **Lost messages:** `ClientRuntime` resends an unanswered intent, and a lockstep choice the view doesn't show yet, after `resendMs` (4 s). The host answers repeated intents with the original ack; the engine refuses a second lockstep commit.
- **Tests:** e2e `pwa.spec.ts` (manifest, offline start), `resilience.spec.ts` (host paused/frozen and back; reloads); integration "the host's network drops"; manual `docs/testing/DEVICE_TEST.md`.

### 6.10 Host migration (Phase 18)

- `@brew/net/migration.ts`: `hashToken`, `makeBackup` (snapshot without state, tokens hashed), `adoptBackup` (replay, own token in clear, host flag, `epoch + 1`).
- `HostRuntime`: `successor()` (first connected person in seat order who isn't the host or a computer player), backups to the successor (`backupDelayMs`, 2 s), `LobbyView.successor/epoch`, `takeover {epoch}` to joining peers, `onSuperseded` when a newer host speaks; tokens matched in clear or by hash.
- `ClientRuntime`: keeps the latest `backup`; `onTakeover(backup)` after `takeoverAfterMs` (20 s) without the host during a game, if it's the successor; ignores welcomes from a lower epoch.
- App (`session.ts`): `takeOverHosting` (adopt → save → `startHosting({resume, tookOver})` → `#/host`), `yieldHosting` (forget the room → `joinRoom(…, "replaced")` → `#/join`); `HandoverNote` shown once in the game screen. ADR 0002.

## 7. Quality gates

| Gate | Tool | Where |
|---|---|---|
| Lint + format | Biome | `pnpm lint` |
| Types | TypeScript `tsc -b` (strict) | `pnpm typecheck` |
| Engine purity | `scripts/check-engine-purity.mjs` | `pnpm check:purity` |
| Package boundaries | `scripts/check-boundaries.mjs` | `pnpm check:boundaries` |
| No copyrighted photos in git | `scripts/check-repo.mjs` | `pnpm check:repo` |
| Unit tests | Vitest (root `vitest.config.ts`, one project for packages and one for web) | `pnpm test` |
| Engine coverage ≥ 90 % | `@vitest/coverage-v8` thresholds (engine, content, bots) | `pnpm test:coverage` (part of `pnpm check`) |
| Golden replays | 12 recorded complete base games (`packages/bots/golden/`) replayed with today's code: same result, same events, same final state (fingerprints of canonical JSON) | `pnpm test` (`cli/golden.test.ts`); `pnpm golden` |
| Simulation | 100 seeded bot games with every invariant checked and junk actions fuzzed (`sim.test.ts`); the full 10,000-game run is local | `pnpm test`; `pnpm sim --games 10000` |
| E2E | Playwright against `vite preview` (phone + desktop): smoke tests and the lobby flow in two tabs (`net=tabs`) | `pnpm e2e` (local for now; joins CI in Phase 14). Set `PW_CHROMIUM_EXECUTABLE` to use an installed Chrome |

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
| tsx | 4.23.16 (Phase 6; runs `pnpm sim`) |
| @trystero-p2p/nostr, @trystero-p2p/mqtt | 0.27.0 (Phase 7; Trystero split into per-strategy packages in 0.27) |
| fake-indexeddb | 6.2.9 (Phase 7, tests only) |
| uqr | 0.1.3 (Phase 8, QR code matrix) |

**GitHub Actions** (latest majors at bootstrap): `actions/checkout@v7`, `pnpm/action-setup@v6`, `actions/setup-node@v7`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5`, `actions/deploy-pages@v5`.
