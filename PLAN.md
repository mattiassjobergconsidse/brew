# PLAN.md — Browser multiplayer "Quacks"-style bag-building game

> **Codename:** `brygd` (Swedish for "brew"). This is a placeholder; Phase 0 lets the owner pick the final name.
> **Audience:** autonomous coding agents, each running one session at a time, plus the human owner.
> **Rule for agents:** read the **Agent session protocol** below before doing anything.
> **Project root:** `C:\wamp64\www\brew` (Windows dev machine). All paths below are relative to it.
> **Revision 2 (2026-12-17):** rules and visual style verified against the owner's physical copy (Swedish edition, photos in `docs/images/`). The authoritative rule data now lives in **`docs/rules/RULES_SPEC.md`**, with unresolved points in **`docs/rules/OPEN_QUESTIONS.md`**. The binding visual direction is **`docs/design/STYLE_GUIDE.md`** + `docs/design/style-board.html`. Where this plan and those files disagree, **those files win**.

---

## Table of contents

1. Executive summary
2. Architecture decision (and why)
3. Tech stack
4. Repository layout
5. Engine design (the core of the expansion support)
6. Network protocol
7. UX and visual direction
8. IP / legal guardrails
9. Agent session protocol
9b. What the physical-copy review changed (revision 2)
10. Phases (the work list)
11. Human-input checklist
12. Plan change requests (agents append here)

---

## 1. Executive summary

- **One static web app** is hosted on **GitHub Pages**. It has no backend.
- **The host is a browser tab, not a server.** Player one opens the app (on their Android phone or any other device) and taps *Create game*. That tab runs the authoritative game engine *and* player one's own UI.
- **The host's screen shows a QR code.** Other players scan it with their phone camera, the app opens in their browser, and they connect **peer-to-peer (WebRTC data channels)** to the host.
- WebRTC needs a short "handshake" (signaling) to find peers. That runs over **public decentralized relays via the Trystero library**, so no server is needed. Once peers are connected, all game traffic flows directly between the phones.
- Your two proposed options therefore **merge into one design**. GitHub Pages only serves the files, and the "server" is player one's browser tab. A native Android server app is deliberately *not* chosen for v1 (see §2).
- **The game engine is a pure, deterministic TypeScript library.** It is a serializable state machine with seeded RNG and a content/plugin registry, so expansions slot in as content packs. It is fully unit-testable without any UI or network.
- **The network layer sits behind a `Transport` interface.** If P2P ever proves unreliable, a hosted relay (for example Cloudflare Durable Objects or PartyKit) can replace it without touching the engine or UI.

---

## 2. Architecture decision

### Options considered

| | A. Native Android app as server | **B. Browser-tab host + WebRTC P2P, static on GitHub Pages (chosen)** | C. Real backend (Cloudflare Durable Objects / PartyKit / Colyseus) |
|---|---|---|---|
| Install needed | Host must install an APK | None | None |
| Works for iPhone hosts | No (Android only) | Yes | Yes |
| Joiner experience | Browser loads `http://192.168.x.x` (an **insecure context**, so no service worker, Wake Lock, `crypto.randomUUID`, PWA) | `https://…github.io`, secure context, PWA-capable | Same as B |
| Works without internet | Yes (LAN only) | Needs internet for the ~1 s handshake. LAN P2P after that | Needs internet throughout |
| Code size | Kotlin + embedded HTTP/WebSocket server + web client | Web only | Web + server code + hosting account |
| Running cost | 0 | 0 (free public signaling, optional free TURN quota) | Usually free tier, but an account and ops |
| Reliability risks | Android kills background services; LAN client isolation | Host tab must stay in foreground; NAT on cellular needs TURN; public relays can be flaky | Lowest |

### Decision

**B**, with C as a documented fallback behind the same `Transport` interface.

### Known risks of B, and mitigations (all are tasks in the phases below)

1. **Host tab backgrounded or screen locked.** Android throttles or freezes background tabs.
   - Request the **Screen Wake Lock API** while a game is running.
   - **Persist** the authoritative state to IndexedDB after every action.
   - Clients auto-reconnect and reclaim their seat by token, so a host reload resumes the game exactly.
   - Optional later: host migration (Phase 18).
2. **Joiners on cellular data / carrier-grade NAT.** Direct P2P may fail. Mitigations:
   - Configure STUN plus an optional TURN fallback (for example Open Relay's free monthly quota, or the owner's own TURN). This is set at build time via env vars.
   - Recommend in the UI: "everyone on the same Wi-Fi works best."
3. **Wi-Fi with client isolation** (guest networks). Needs TURN; the UI shows a clear diagnostic.
4. **Public signaling relays down.** Trystero supports several strategies (Nostr, MQTT, BitTorrent, a self-hosted WebSocket relay, etc.). Make the strategy configurable and implement automatic fallback to a second strategy.
5. **App version mismatch** between host and joiner (service-worker caching). The handshake includes a build hash, and mismatched clients are told to reload.

---

## 3. Tech stack

Pin exact versions via the lockfile at bootstrap. Use the latest stable version of each at that time, and record the versions in `docs/ARCHITECTURE.md`.

| Concern | Choice | Notes |
|---|---|---|
| Language | **TypeScript** (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) | Everywhere |
| Package manager / monorepo | **pnpm workspaces** | Package boundaries keep agents from tangling layers |
| Build / dev server | **Vite** | `base` set for the GitHub Pages sub-path |
| UI | **React** (latest stable) | Most agent-familiar; DOM + SVG rendering is enough (no canvas engine needed) |
| Styling | **Tailwind CSS** + CSS custom properties for theme tokens | |
| Animation | **Motion** (`motion` package, formerly Framer Motion) | Chip flights, explosions, layout transitions |
| Client state | **Zustand** | Holds the latest `PlayerView` from the host plus local UI state |
| Engine immutability | **Immer** (`produce`) inside the engine | State must stay plain JSON |
| Message validation | **Zod** (or Valibot if bundle size matters) | Validate every network message at the boundary |
| P2P | **Trystero** (default strategy Nostr, fallback MQTT; check the README at bootstrap, since package names moved to `@trystero-p2p/*`) | Room password = secret from the QR URL fragment |
| QR rendering | `qrcode` (npm) | Joiners use their phone's camera app; no in-app scanner needed for v1 |
| Persistence | `idb-keyval` (IndexedDB) | Host snapshots, player token, settings |
| PWA | `vite-plugin-pwa` (Workbox) | Offline app shell, install prompt, update flow |
| i18n | Small typed dictionary module (`sv`, `en`), no heavy library | All UI strings keyed |
| Sound | Web Audio via `howler` (or a tiny custom wrapper) | Respect a mute toggle |
| Lint + format | **Biome** | One tool, fast; add a custom rule/grep check banning `Math.random`/`Date.now` in the engine |
| Unit tests | **Vitest** | |
| Property tests | **fast-check** | Engine invariants |
| E2E tests | **Playwright** (multiple browser contexts, BroadcastChannel transport) | |
| CI/CD | **GitHub Actions**: `check` on PRs; build + `actions/deploy-pages` on `main` | |
| Routing | Hash-based (`#/join?...`), no router library | GitHub Pages has no SPA fallback |

---

## 4. Repository layout

```
/
├─ PLAN.md                     ← this file (agents tick boxes here)
├─ AGENTS.md                   ← coding conventions & commands (created in Phase 0)
├─ docs/
│  ├─ ARCHITECTURE.md          ← living description of the system
│  ├─ PROGRESS.md              ← append-only session log
│  ├─ adr/                     ← architecture decision records (0001-*.md …)
│  ├─ images/                ← owner's photos of the physical game (reference only) — GITIGNORED, never committed
│  ├─ rules/
│  │  ├─ RULES_SPEC.md         ← verified rules + all data tables, in OUR OWN WORDS (exists, rev 2)
│  │  └─ OPEN_QUESTIONS.md     ← rule ambiguities + resolutions (exists, rev 2)
│  ├─ design/
│  │  ├─ STYLE_GUIDE.md        ← binding visual/audio direction (exists, rev 2)
│  │  └─ style-board.html      ← rendered concept board (exists, rev 2)
│  └─ testing/DEVICE_TEST.md   ← manual real-device test script
├─ packages/
│  ├─ engine/      ← pure TS: state, reducer, phase pipeline, RNG, plugin API. NO DOM, NO network.
│  ├─ content/     ← content packs: base/, herb-witches/, alchemists/ (data + effect code)
│  ├─ bots/        ← simple AI players (testing, simulation, optional seat filling)
│  ├─ protocol/    ← Zod schemas + types for network messages and PlayerView
│  └─ net/         ← Transport interface + implementations, HostRuntime, ClientRuntime
└─ apps/
   └─ web/         ← React app (lobby, game UI, PWA)
```

**Dependency rule:** `engine` ← `content` ← `bots`; `engine` ← `protocol` ← `net` ← `web`. The engine depends on nothing internal. Enforce this with package.json dependencies plus a CI check (for example `dependency-cruiser` or a simple script).

---

## 5. Engine design

### 5.1 Principles

1. **Pure and deterministic.** `(state, action) → (state', events)`. No I/O, no clocks, no `Math.random`.
2. **State is plain JSON**: no class instances, functions or Maps. It can be persisted, sent, diffed and replayed.
3. **Seeded RNG lives in state.** Use e.g. xoshiro128** with a 4×uint32 state. Every random draw advances it. Replays from `(setup, seed, actionLog)` must reproduce identical states. This is tested.
4. **Content is data plus effect handlers registered by ID.** State stores only IDs; handlers are looked up in the `ContentRegistry` passed into the engine.
5. **Simultaneity is first-class.** Brewing and parts of evaluation happen for all players at once. Each player has their own sub-state and pending prompt; a step completes when all players are `done`.
6. **Choices are prompts, not callbacks.** When an effect needs input (e.g. the blue chip's "pick one of these"), the engine stores a serializable `Prompt` on that player, including `{ effectId, resumeData }`. The answering action is routed back to the effect's `resolve()` handler.
7. **The engine emits domain events** (`ChipDrawn`, `ChipPlaced`, `PotExploded`, `RubyGained`, `DieRolled`, …). The UI animates from events and never infers them by diffing state.
8. **Views are redacted.** `viewFor(state, playerId)` hides secrets: RNG state, fortune deck order, and bag draw order (bags are always unordered multisets drawn uniformly at random). Bag *contents* (counts) are shown only if the setting `showBagContents` is on (OQ-9).
9. **Seat order is first-class.** The state holds `seatOrder` and `startPlayer`. It is used for left/right neighbours (black chips, F23), turn-ordered steps (evaluation B, D, E; F22) and start-player rotation.
10. **The supply is finite.** The state holds a `supply` of chip counts (R-COMP-2). Every gain or buy takes from it, and every return gives back to it. Conservation of chips is an invariant.
11. **Every chip has a location:** `bag` | `cauldron(index)` | `setAside` (red set 2, persists across rounds) | `lookahead` (blue set 1, transient) | `supply`.

### 5.2 Core API sketch (final shapes decided in Phase 2)

```ts
// packages/engine
export interface GameSetup {
  players: { id: PlayerId; name: string; color: SeatColor }[];
  contentPacks: PackId[];               // e.g. ['base', 'herb-witches']
  recipeBooks: Record<ChipColor, BookId>; // which effect variant per color
  options: GameOptions;                  // variants, beginner rules, show-odds, etc.
}

export function createGame(setup: GameSetup, registry: ContentRegistry, seed: Seed): GameState;
export function applyAction(state: GameState, action: Action, registry: ContentRegistry):
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; error: EngineError };
export function legalActions(state: GameState, player: PlayerId, registry: ContentRegistry): ActionDescriptor[];
export function viewFor(state: GameState, viewer: PlayerId | 'spectator'): PlayerView;
export function replay(setup: GameSetup, seed: Seed, log: Action[], registry: ContentRegistry): GameState;
```

### 5.3 Round pipeline (extensible)

The round is an **ordered list of `Step` definitions**, each with a stable `id` and an `order` number. Content packs can **insert, replace or wrap** steps.

```
lampEffect → fortune(before-round cards) → ratTails → brewing → postBrew(red-2 decisions, F22) → A bonusDie → B chipEffects → C ruby → D victoryPoints → E buy → F spendRubies → roundEnd(round-end cards F14/F16, return chips, rotate start player)
```

Steps D and E are one combined step per player, because an exploded player chooses **D or E** (R-EVAL-DE). Brewing has two modes: `free` (simultaneous, own pace) and `lockstep` ("stir the pot": round 9 always, rounds 1–8 by lobby setting, R-BREW-SYNC). In lockstep the step collects a `draw|stop` intent from every active player, then resolves all draws in one engine action.

```ts
interface StepDef {
  id: StepId; order: number;
  kind: 'auto' | 'simultaneous' | 'sequential';
  enter(ctx): void;               // set up per-player prompts or resolve automatically
  handle?(ctx, action): void;     // player actions during this step
  isComplete(ctx): boolean;
}
```

### 5.4 Plugin / content API

```ts
interface ContentPack {
  id: PackId;
  requires?: PackId[];
  chips?: ChipTypeDef[];           // color, values, prices, availability (from which round)
  effects?: ChipEffectDef[];       // (color, bookId) → hooks
  fortunes?: FortuneCardDef[];
  steps?: StepPatch[];             // insert/replace/wrap round steps
  playerComponents?: ComponentDef[]; // extra per-player state, e.g. witch cards
  setupHooks?: SetupHook[];
  scoringHooks?: ScoringHook[];
  maxPlayers?: number;
}

interface ChipEffectDef {
  color: ChipColor; book: BookId;
  onDraw?(ctx, chip): EffectResult;     // before placement (e.g. blue: look at N chips)
  onPlace?(ctx, chip): EffectResult;    // movement modifiers (e.g. red: extra spaces)
  afterPlace?(ctx, chip): EffectResult; // e.g. yellow: may return the previous white
  onEvaluate?(ctx): EffectResult;       // e.g. black/green/purple at evaluation
  resolve?(ctx, prompt, answer): EffectResult; // continue after a Prompt
}
```

`EffectResult` is either `done` or `prompt(Prompt)`. Hooks get a context object with safe mutators (`moveExtra(n)`, `gainRuby()`, `gainVP(n)`, `moveDroplet(n)`, `returnChipToBag(id)`, `rng`, `emit(event)`). They never touch state directly; this keeps effects testable and stops expansions from corrupting state.

### 5.5 Invariants (property-tested)

- The chip count per player (bag + cauldron + set-aside) only changes via buy, give or loss actions.
- White total > threshold ⇔ the player is exploded; no draws are allowed after exploding or stopping.
- RNG is only consumed through `ctx.rng`.
- Every state is JSON round-trip equal (`structuredClone`/JSON).
- **Chip conservation:** for each (colour, value), supply + all bags + cauldrons + set-aside + look-ahead = the R-COMP-2 total.
- Scoring bubble index = last chip index + 1, capped at the ladle (R-BREW-END).
- `replay(setup, seed, log)` equals the live state.
- No step completes while any player has an unresolved prompt.
- Scores are non-decreasing unless an explicit rule subtracts points.

---

## 6. Network protocol

### 6.1 Topology

A star: each client talks only to the host. The host runtime owns the engine. Player one's own UI connects to the host runtime through an **in-memory loopback transport**, so host and client code paths are identical.

### 6.2 Join URL / QR

```
https://<user>.github.io/<repo>/#/join?r=<roomId>&k=<roomSecret>
```

- `roomId`: 10 random base32 chars.
- `roomSecret`: 16+ random bytes, base64url. It is used as the Trystero room password, so signaling payloads are encrypted. The **fragment** (`#…`) is never sent to GitHub's servers.
- Show the room code as text too, for manual entry. **Implemented in Phase 8 as a 16-character join code** (`ABCD-EFGH-JKMN-PQRS`, 80 random bits): its first 10 characters are the `roomId` and the whole code is the `roomSecret`, so typing the code alone is enough to join (`newRoom`, `formatJoinCode`, `parseJoinCode` in `@brew/protocol`). The link carries the same two values.

### 6.3 Messages (Zod-validated, versioned)

```ts
// client → host
| { t:'hello', protocol: number, build: string, playerToken: string, name: string, color?: SeatColor }
| { t:'intent', seq: number, action: Action }
| { t:'lobby', change: LobbyChange }        // ready, name, color, seat
| { t:'lockstep', round: number, tick: number, choice: 'draw' | 'stop' }  // "stir the pot" commit
| { t:'ping', ts: number }

// host → client
| { t:'welcome', seat: PlayerId | null, lobby: LobbyView, lastSeq: number }
| { t:'reject', reason: 'version' | 'full' | 'started' | 'bad-secret' | 'kicked' | 'replaced' }
| { t:'lobby', lobby: LobbyView }           // any lobby change
| { t:'state', version: number, view: PlayerView, events: GameEvent[], actions: ActionDescriptor[] }
| { t:'ack', seq: number, ok: boolean, error?: EngineError }
| { t:'pong', ts: number }
```

Added in Phase 7 (implemented in `packages/protocol`): `welcome.lastSeq` (a reloaded client continues numbering its intents after it), the `lobby` broadcast, `state.actions` (the player's legal actions; clients can't compute them from a view), the reasons `kicked` and `replaced` (the same player connected from another device), and the host-only lobby change `kick`. `state.events` are redacted per player (`eventsFor`: others' unplaced draws are hidden).

- The host sends a **full redacted view** on every change. It is a few KB at most, so there is no diff logic to get wrong. Clients drop views with an older `version`.
- **Lockstep:** the host waits for a commit from every active player for the current `tick`, then resolves all draws in one engine action and broadcasts once. Nobody sees another player's draw before committing their own. The UI shows who has committed (not what).
- **Identity:** each device stores a random `playerToken` in localStorage. A reconnect with the same token reclaims the seat.
- **Host loop:** a single FIFO intent queue → `applyAction` → persist snapshot + action log to IndexedDB → broadcast views → ack.

---

## 7. UX and visual direction

**Binding:** `docs/design/STYLE_GUIDE.md` (tone, palette tokens, fonts, chip silhouettes, components, motion, sound, layout) and the rendered `docs/design/style-board.html`. In short:

- **Tone:** a cozy, mischievous apothecary at a medieval market fair. Warm wood, parchment and gold surround a cool, glowing teal cauldron with saturated chips.
- **Art:** SVG-first, ink-outlined, flat-shaded with a noise texture. All of it is our own: nothing is traced or imitated from the published art.
- **Fonts:** Fondamento (display), Alegreya (body), Alegreya Sans 800 italic (numbers), self-hosted via `@fontsource`.
- **Accessibility:** each chip colour has its own silhouette (lobe count) + pictogram + numeral.
- **Layout:** mobile portrait. Your cauldron large, a live strip of opponents' mini-cauldrons, separated Draw / Stop / Flask buttons.
- **Fortune cards:** violet frame = resolves before the round; sky blue = during or at the end of the round.

## 8. IP / legal guardrails (read before Phases 1, 9 and 16–17)

> Not legal advice. Summary of the working assumptions this plan uses.

- Game **mechanics** are generally not protected by copyright. The **name, artwork, card illustrations, and rulebook text** are.
- Therefore:
  - Never commit the publisher's rulebook, board photos or art. `docs/images/` is **gitignored** (a root `.gitignore` already exists with this entry).
  - Write all rules and card texts **in our own words** (`RULES_SPEC.md`, content files).
  - All art is original (Phase 9). Don't trace or imitate the published illustrations.
  - Use neutral IDs in code (`white`, `orange`, `green`…, not the publisher's ingredient names) and our own display names.
  - Do not use the published game's name or logo in the app title, PWA name or repo description. The owner chooses a title in Phase 0.
- If the owner later wants a public release, they should consider contacting the publisher (Schmidt Spiele / North Star Games).

---

## 9. Agent session protocol

Every agent session MUST follow this:

1. **Read** `PLAN.md` (this file), `AGENTS.md`, `docs/ARCHITECTURE.md`, and the last ~5 entries of `docs/PROGRESS.md`.
2. **Pick work:** the lowest-numbered phase whose status is not ✅ and whose dependencies are all ✅. Do **one phase per session**. If a phase is too large, complete a coherent subset, tick those boxes, and set status 🟡 *In progress* with a handoff note.
3. If the phase is marked 🧑 *needs human input* and the input is missing, **stop**. Write exactly what is needed under §11 and in `PROGRESS.md`, and end the session.
4. Work directly on **`main`** (owner's choice: no feature branches or pull requests). Keep commits small and conventional (`feat(engine): …`). Every push to `main` deploys to GitHub Pages, but only if `pnpm check` and `pnpm build` pass in CI; a failing push leaves the previous version live.
5. Before finishing, `pnpm check` (typecheck + lint + unit tests + boundary check) **must pass**. For UI phases, also run `pnpm build` and the e2e smoke test.
6. **Tick** completed checkboxes in this file and update the phase **Status** line.
7. **Append** to `docs/PROGRESS.md`: date, phase, what was done, deviations from plan, known issues, and tips for the next agent.
8. Update `docs/ARCHITECTURE.md` if structure or APIs changed. Record non-trivial decisions as an ADR in `docs/adr/`.
9. **Do not** rewrite earlier phases' acceptance criteria or delete unchecked items. Propose changes in §12.
10. **Never** commit secrets, rulebook files or copyrighted art. Never use `Math.random`/`Date.now` inside `packages/engine` or `packages/content`.
11. Only push when `pnpm check` (and, for UI phases, `pnpm build` + `pnpm e2e`) passes locally. After pushing, check that the **Deploy to GitHub Pages** workflow is green.

Status legend: ⬜ Not started · 🟡 In progress · ✅ Done · 🧑 Needs human input · ⛔ Blocked

---

## 9b. What the physical-copy review changed (revision 2)

The owner's copy is the **Swedish edition "Kvacksalvare"**. These facts were verified from it and supersede anything in revision 1:

- **Books:** orange (1 rule) and black (2-player side / 3–4-player side) are used every game. Green, blue, red, yellow and purple each have **4 sets** (double-sided books, set = bookmark count). **Yellow enters in round 2, purple in round 3.**
- **Data tables now exist** in `RULES_SPEC.md`: the full cauldron track (53 bubbles + ladle 35 coins/15 VP, verified identical on all 4 boards), the rat-tail gaps on the score track (23 per lap), the chip supply (216 chips), all set prices and effects, all 24 fortune cards, the test-tube variant, and the lamp (round) effects.
- **New mechanics the engine must support:**
  - finite chip supply;
  - fixed seat order with left/right neighbours and a rotating start player;
  - turn-ordered evaluation steps;
  - **lockstep "stir the pot" brewing** (round 9 mandatory);
  - red set 2 chips **set aside and saved across rounds**;
  - blue set 2 **protection windows**;
  - explosion-threshold modifiers;
  - "next chip ×2" (yellow set 2);
  - end-of-brew decisions before evaluation;
  - the **test-tube variant** board side (second droplet track);
  - "draw N, then return" fortune mini-actions (F01, F09, F22).
- **Corrections:**
  - Only the furthest non-exploded player(s) roll the bonus die (plus everyone who reaches the ladle without exploding).
  - The flask can't undo an exploding white.
  - Players may not look into their bag, so showing bag contents is a setting (OQ-9).
  - Rats start from round 2.
  - Each player starts with **1 ruby**.
  - Round 9 converts coins and rubies to VP.
- **All open questions are resolved** (owner accepted all defaults 2026-12-17; see `OPEN_QUESTIONS.md`, incl. "Verification against outside sources"). Each ambiguous rule is a **customisable house rule** with that default. Resolved so far: OQ-1 (green set 3 = 6/11/21, move by the green total, not doubled), OQ-2 (die faces), OQ-4, and OQ-19 (blue set 4 = 5/10/20). All photos are in.

---

## 10. Phases

> **Build order from here (owner, 2026-12-19):** Phase **12 → 14 → 18 → 19 → 13 → 15–17**. Phase 11b (TV mode) was moved up and is done. Notes:
> - Phase 18 runs before 13 except its Capacitor/TWA item, which needs 13's PWA work and waits for it. At the start of 18 the owner picks which extras to build.
> - Phases 16–17 need the expansions' rules and components; the owner has no physical copies. Phase 15 (framework hardening) can be done without them; 16–17 stay blocked until that material exists.

### Phase 0 — Bootstrap, tooling, CI/CD, deploy skeleton
**Status:** ✅ Done 2026-12-18 (`pnpm check` green on the owner's Windows PC; live at https://mattiassjobergconsidse.github.io/brew/) · **Depends on:** — · Repo and Pages are set up by the owner. Git on the dev machine is PortableGit (`C:\PortableGit\bin`, may need adding to PATH). The game title stays the codename "Brygd".

- [x] Repo exists (`github.com/mattiassjobergconsidse/brew`, branch `main`) with `.gitignore` (excludes `docs/images/`) and `.gitattributes` (LF line endings everywhere). Keep both; extend `.gitignore` as needed
- [x] Biome/editor config must use LF (`.editorconfig` with `end_of_line = lf`)
- [x] Verify that **nothing under `docs/images/` is tracked**; add a CI check that fails if any file under `docs/images/` is ever committed (`pnpm check:repo`)
- [x] Init pnpm workspace with `packages/{engine,content,bots,protocol,net}` and `apps/web` (empty but buildable)
- [x] Shared `tsconfig.base.json` (strict flags from §3); per-package tsconfigs with project references
- [x] Biome config; script `check:engine-purity` that fails on `Math.random`, `Date.now`, `window`, `document` in `packages/engine` and `packages/content`
- [x] Dependency-boundary check per §4
- [x] Vitest workspace config; one trivial test per package
- [x] Vite + React + Tailwind in `apps/web` with `base: '/brew/'` (site URL: `https://mattiassjobergconsidse.github.io/brew/`; Pages source is already set to **GitHub Actions**, so use `actions/upload-pages-artifact` + `actions/deploy-pages`, not the Jekyll/static templates); hash-based routing placeholder (`#/`, `#/join`, `#/game`, `#/gallery`)
- [x] `apps/web/src/theme/tokens.css` with **all tokens from STYLE_GUIDE §3** and the Tailwind theme mapped to them; fonts via `@fontsource/fondamento`, `@fontsource/alegreya`, `@fontsource/alegreya-sans`
- [x] Placeholder home page styled per the style board (wood background, parchment panel, gold "Brygd" title), as a smoke test of tokens and fonts
- [x] Root scripts: `dev`, `build`, `test`, `lint`, `typecheck`, `check` (all of them), `e2e`
- [x] GitHub Actions: `ci.yml` (on PR: install, check, build) and `deploy.yml` (on `main`: build + deploy to Pages)
- [x] Create `AGENTS.md` (commands, conventions, purity rules, how to add a content pack, "read RULES_SPEC + STYLE_GUIDE first"), `docs/ARCHITECTURE.md` (initial; copy the essentials of §§2–6 and 9b), `docs/PROGRESS.md`, `docs/adr/0001-browser-host-p2p.md`
- [x] Record pinned tool versions in ARCHITECTURE.md
- [x] Document the Windows dev setup (Node LTS, corepack/pnpm, PowerShell commands) in AGENTS.md. WAMP is **not** needed: Vite's dev server serves the app. Note that phones on the LAN can reach `vite --host` for testing

**Acceptance:** `pnpm check` and `pnpm build` are green locally (Windows) and in CI; the Pages URL shows the styled placeholder; a push to `main` redeploys; `docs/images/` is not in the repo.

---

### Phase 1 — Rules: owner review + content data encoding
**Status:** ✅ Done 2026-12-18 · **Depends on:** 0

- [x] `RULES_SPEC.md` written in our own words with rule IDs, from the owner's Swedish edition
- [x] Data tables: cauldron track, rat-tail gaps, chip supply, starting bag, lamp effects, all book sets (prices + effects), 24 fortune cards, test-tube track
- [x] `OPEN_QUESTIONS.md` with proposed defaults
- [x] The owner accepted all OQ defaults (2026-12-17); every ambiguous rule becomes a configurable house rule
- [x] OQ-2 die faces photographed and transcribed into the spec
- [x] All 16 recipe-book sides photographed and checked against the spec (all differences resolved by the owner)
- [x] Encode the tables as typed data in `packages/content/base/data/` (`track.ts`, `ratGaps.ts`, `supply.ts`, `books.ts`, `fortunes.ts`, `tubes.ts`, `lamps.ts`), plus `GameOptions.houseRules` with **every key, type and default from the table at the end of OPEN_QUESTIONS.md** (Zod schema + defaults object, tests asserting the defaults)
- [x] "Spec ↔ data" tests: track length 53 + ladle, coin/VP/ruby per index exactly as in the RULES_SPEC table, supply total 216 and per-colour totals, 23 rat gaps, 24 unique fortune IDs, 4 sets × 5 colours of prices
- [x] Rat-tail counting helper + tests, including the rulebook example (scores 16/17/19/20 → 2/1/0/leader) and wrap past 50

**Acceptance:** all data is encoded and tested; the house-rule schema matches OPEN_QUESTIONS.md exactly; no verbatim rulebook passages anywhere.

---

### Phase 2 — Engine core architecture
**Status:** ✅ Done 2026-12-18 · **Depends on:** 0 (can run in parallel with 1, using its data once it lands)

- [x] Types: `GameState`, `PlayerState`, `Chip` (`{id, color, value}`), `ChipLocation` (§5.1.11), `Supply`, `Cauldron`, `Prompt`, `Action`, `GameEvent`, `EngineError`, `PlayerView`, `GameOptions`
- [x] Seeded RNG (xoshiro128** or similar) in state; helpers `nextInt`, `pickIndex`, `shuffle`; seed from string. Bags are multisets; a draw = uniform random pick
- [x] `ContentRegistry` built from `ContentPack[]`, with validation (duplicate IDs, missing requirements)
- [x] Step pipeline runner per §5.3 with insert/replace/wrap patches; supports `auto`, `simultaneous`, `sequential (turn order)` and the `lockstep` brewing sub-mode
- [x] Seat order, start player, `leftOf`/`rightOf`, turn-order iterator
- [x] Prompt/resume mechanism per §5.1.6 with a generic `answerPrompt` action. Prompt kinds: `chooseOne(options)`, `chooseChipFrom(list, optional)`, `chooseNumber(min,max)`, `chooseSupplyChip(filter)`, `chooseCauldronChip(filter)`, `confirm`
- [x] Effect context with safe mutators (§5.4): `moveExtra`, `multiplyNextDistance`, `gainRuby`, `gainVP`, `moveDroplet` (respects the test-tube variant choice), `gainChipFromSupply`, `returnChipToBag`, `returnChipToSupply`, `setAside`, `setThreshold`, `emit`
- [x] `createGame`, `applyAction`, `legalActions`, `viewFor`, `replay`
- [x] A dummy content pack in tests proving that: a step can be inserted, a prompt can be raised and resolved, events are emitted, replay is identical, and lockstep resolves simultaneous draws deterministically
- [x] Property tests: JSON round-trip, replay determinism, RNG isolation, chip conservation

**Acceptance:** the engine API is stable and documented in ARCHITECTURE.md; ≥90% line coverage on core modules; no DOM or network imports.

---

### Phase 3 — Base game: brewing
**Status:** ✅ Done 2026-12-18 · **Depends on:** 1, 2

- [x] Setup per R-SETUP: starting bags from the supply, 1 ruby each, droplets at 0, full flasks, seat order, start player, book-set selection (yellow/purple held back)
- [x] Rats per R-RAT (from round 2), including F03 double tails and F07 forgo-for-rubies hooks
- [x] Draw and placement per R-BREW-2 and the R-BOOK modifiers, using the distance pipeline in RULES_SPEC §12 (honour OQ-16)
- [x] Explosion per R-BREW-4 with a threshold provider (default 7; yellow-3; F13; OQ-10 rule)
- [x] Flask per R-BREW-5 (not on an exploding white); F11 first-white return
- [x] Track end / ladle per R-BREW-END
- [x] Placement-time effects for **all 4 sets**: blue 1–4 (incl. the blue-2 window rules), red 1–4 (incl. red-2 set-aside persistence), yellow 1–4
- [x] Free and **lockstep** brewing modes (R-BREW-SYNC); round 9 forces lockstep
- [x] Post-brew step: red-2 decisions for every player (simultaneous), then F22 in turn order
- [x] Tests for each rule ID touched (named `R-…`), including every rulebook example (Lukas orange/yellow placement; Nina's explosion at white total 8; Lukas's blue-2 look-ahead)

**Acceptance:** a scripted test plays a brewing phase for 2, 3 and 4 players deterministically from a seed, in both modes; all rule tests are green.

---

### Phase 4 — Base game: evaluation, shop, round loop, end game
**Status:** ✅ Done 2026-12-18 · **Depends on:** 3

- [x] Lamp effects per R-ROUND-LAMP (yellow round 2, purple round 3, white 1 in round 6, round 9 rules)
- [x] Step A bonus die per R-EVAL-A (faces 1VP, 1VP, 2VP, ruby, droplet, orange chip; furthest non-exploded by index, ties all roll, ladle reachers roll, F15 rolls twice)
- [x] Step B evaluation effects for **all sets**: black (2p and 3–4p sides), green 1–4 (green-3: 6/11/21, move by the green total; OQ-11), purple 1–4, in turn order
- [x] Step C ruby (incl. F19); step D VP (incl. F20); explosion choice D **or** E (R-EVAL-DE; blue-2 protection overrides it)
- [x] Step E shop in turn order: 1 chip, or 2 of different colours; set prices; only books in play; supply-limited; leftover coins lost
- [x] Step F ruby spending (droplet / flask refill, repeatable); test-tube droplet choice in the variant
- [x] Round end: round-end fortune cards (F14, F16), chips back to bags, rat stones cleared, start player rotates left
- [x] Game end per R-END (round 9 conversion per OQ-7, tie-break on the furthest last-round cauldron)
- [x] Full-game scripted tests (2, 3, 4 players; standard and test-tube sides)

**Acceptance:** a full base game is playable end-to-end via the engine API in tests.

---

### Phase 5 — Base game: fortune deck, set presets, variant
**Status:** ✅ Done 2026-12-18 · **Depends on:** 4

- [x] All 24 fortune cards (RULES_SPEC §10) with ≥1 test each; P cards resolve at round start (simultaneous player choices), B cards hook into brewing or round end
- [x] "Draw N and return" mini-actions (F01, F09, F22) as reusable engine sub-flows
- [x] Setup presets: "First game" (all set 1), sets 2/3/4, and custom per colour; validation (black side chosen automatically by player count)
- [x] Test-tube variant (R-VAR-TUBE) fully wired, including OQ-8 defaults
- [x] Every house-rule key implemented in the engine, with ≥1 test for **both** its default and its alternative value

**Acceptance:** every content ID in the base pack is covered by ≥1 test; the coverage report lists no untested content.

---

### Phase 6 — Bots, simulation and engine hardening
**Status:** ✅ Done 2026-12-18 · **Depends on:** 5

- [x] `packages/bots`: `RandomBot` (random legal actions) and `HeuristicBot` (stops when explosion risk > X, buys by a simple value table, answers every prompt kind)
- [x] Simulation runner: N thousand seeded games with mixed bots, random sets, player counts 2–4, both board sides, lockstep on/off. Asserts all §5.5 invariants after every action
- [x] Fuzz: random (also illegal) actions must yield `EngineError`, never throw or corrupt state
- [x] Performance budget: `applyAction` < 1 ms median on a desktop; a full simulated game < 50 ms
- [x] CLI script `pnpm sim --games 1000` printing win rates, average scores, explosion rate and supply exhaustion frequency (sanity check)

**Acceptance:** 10,000 simulated games run with zero invariant violations (a smaller count in CI and the full count locally is acceptable).

---

### Phase 7 — Protocol and network runtimes
**Status:** ✅ Done 2026-12-18 · **Depends on:** 2 (can run in parallel with 3–6 against the dummy pack)

- [x] `packages/protocol`: Zod schemas for all §6.3 messages including `lockstep`; `PROTOCOL_VERSION`; build hash injected by Vite
- [x] `Transport` interface: `send(peer, msg)`, `broadcast(msg)`, `onMessage`, `onPeerJoin/Leave`, `close`
- [x] Implementations: `LoopbackTransport` (in-memory), `BroadcastChannelTransport` (multi-tab dev and e2e), `TrysteroTransport` (strategy configurable; fallback strategy on connect timeout; room password from the secret; ICE servers from env)
- [x] `HostRuntime`: lobby management (incl. **seat order**), intent queue, lockstep tick collection, engine calls, persistence (IndexedDB snapshot + action log), broadcast redacted views, reconnection by token, version reject
- [x] `ClientRuntime`: hello/handshake, state store updates, intent sending with seq/ack, auto-reconnect with backoff, connection-status signal
- [x] Host restore: reload the host tab → state restored from IndexedDB → same room re-joined → clients resume
- [x] Tests: host + 3 clients over loopback play a bot game (incl. a lockstep round 9); drop/rejoin a client mid-game; host restart mid-game

**Acceptance:** an integration test plays a full game through the runtimes and transports (no UI) with disconnect/reconnect injected.

---

### Phase 8 — Lobby and join flow (UI)
**Status:** ✅ Done 2026-12-19 (owner verified two phones on the deployed site) · **Depends on:** 7, 9 (only the layout primitives so far; the Phase 9 art isn't needed in the lobby)

- [x] Start screen: *Create game* / *Join with code* / language switch (sv default)
- [x] Host lobby: QR code + text code + copy-link; player list with connection dots; **seat order** (drag to reorder; start player random or chosen); settings (board side: standard/test-tube; set preset or custom per colour); a **"House rules" panel** listing every `houseRules` key with a one-line plain-language explanation (sv/en), the default marked "Standard", a *Reset to standard* button, and the last-used house rules remembered on the host device (IndexedDB). Clients see the active house rules (read-only) in the lobby and from the in-game menu; *Start* enabled with 2–4 ready players
- [x] Join page (from QR): name + colour (yellow/blue/green/red), *Ready*; clear errors (version mismatch → reload button; game full; game started)
- [x] Connection diagnostics panel (signaling strategy, P2P connected?, relayed via TURN?)
- [x] Wake Lock while hosting / in game; re-acquire on `visibilitychange`
- [x] "Keep this screen open" banner for the host; warning on `beforeunload`
- [x] All styled per STYLE_GUIDE

**Acceptance:** on the deployed Pages site, two phones on the same Wi-Fi can create and join a lobby and see each other.

---

### Phase 9 — Design system & assets (implements STYLE_GUIDE)
**Status:** ✅ Done 2026-12-19 · **Depends on:** 0, 1 · Style board ✅ approved by the owner 2026-12-17 (tone, palette, fonts, chip silhouettes per STYLE_GUIDE are fixed)

- [x] **Art-pack architecture** (STYLE_GUIDE §2): `ArtPack` interface + the default `basic` SVG pack; components render via the active pack, no direct asset imports in game code
- [x] `<Chip color value size>` generator: per-colour lobe silhouettes, original pictograms, numerals, ARIA labels (STYLE_GUIDE §5)
- [x] `<Cauldron>` generated from the track data (spiral, coin numbers, VP tags, ruby markers, ladle, player-colour rim; full and mini variants; scoring-bubble glow; white gauge)
- [x] `<TubeRack>` (variant), `<ScoreTrack>` (0–50, rat-tail markers from the data, seal lap), `<FortuneCard>` (violet/sky families), `<RecipeBook>` (prices + own-words effect summary, set bookmarks)
- [x] Icons: ruby, coin, VP tag, droplet, rat stone, flask (full/empty), bag, bonus die (faces: pumpkin, droplet→, ruby, 2, 1, 1), seal
- [x] Noise texture filters; wood and parchment surfaces
- [x] Sound set (CC0 or generated) + `docs/design/CREDITS.md`
- [x] Gallery route `#/gallery` showing every component and state (light check against the style board)

**Acceptance:** the gallery renders everything; WCAG AA contrast for text; the chip silhouettes are distinguishable in greyscale and a deuteranopia simulation; the result matches the approved style board.

---

### Phase 10 — Game UI: brewing
**Status:** ✅ Done 2026-12-19 (checked in emulated 360×640, 820×1180 and 1180×820; owner to try on real phones) · **Depends on:** 5, 8, 9

- [x] Game screen layout per STYLE_GUIDE §9: own cauldron, opponent strip, status bar (round, lamp, VP, rubies, flask)
- [x] Draw / Stop / Flask controls driven by `legalActions`
- [x] Lockstep UI: "stir!" banner, commit Draw/Stop, see who has committed, then a simultaneous reveal
- [x] Prompt UIs for every prompt kind (blue look-ahead pick, yellow-1 return, red-2 place/keep with a set-aside tray, F08 restart, F11, choose supply chip, choose cauldron chip, choose number)
- [x] White gauge with the current threshold; bag panel (if `showBagContents`)
- [x] Event-driven animations (draw → fly → place; explosion)
- [x] Waiting state: "X players still brewing" with live mini-cauldrons

**Acceptance:** a full brewing phase (free and lockstep) is playable on phones from 360×640 up to tablet size with no layout breakage.

---

### Phase 11 — Game UI: evaluation, shop, scoreboard, end screen
**Status:** ✅ Done 2026-12-19 (whole games played through the UI in two tabs; owner to play one on real phones) · **Depends on:** 10

- [x] Round start: lamp effect banner, fortune card reveal, P-card choices, rat-tail animation onto the rat stone
- [x] Evaluation A–F presented step by step, driven by events, with *skip animations*
- [x] Exploded-player choice (VP or shop); blue-2 protection shown
- [x] Shop: books in play with set prices and remaining supply, coin budget, 1–2 picks of different colours, confirm (turn-order indicator)
- [x] Ruby spending UI (droplet / flask / tube droplet in the variant)
- [x] Score track with rat-tail gaps; full scoreboard
- [x] Round 9 conversion screen; end screen with breakdown + tie-break explanation; *Play again* (same lobby)

**Acceptance:** a complete 9-round base game is playable by 2–4 real players over the network.

---

### Phase 11b — TV mode (table / spectator view)
**Status:** ✅ Done 2026-12-19 (owner to try on a real TV) · **Depends on:** 11 · *Moved here from Phase 18 at the owner's request (2026-12-19); numbered 11b so later phase numbers stay the same.*

A big screen (TV, laptop, tablet) at `#/table` follows the game without playing.

- [x] Joins with its own "TV" QR code / link from the lobby; takes no seat, doesn't count toward the 2–4 players, can join or rejoin at any time
- [x] Receives only spectator views and events (`viewFor(state, "spectator")`, `eventsFor(…, "spectator")`): no bag contents, look-ahead chips, prompts or lockstep commits of any player. The host must never send it a player view; a protocol test proves it
- [x] Landscape layout: all cauldrons large side by side, white gauges, score track, current fortune card, round/lamp, whose turn / who is still brewing; lockstep reveals and explosions animated for the room
- [x] Read-only: no controls; optional sound; wake lock keeps the screen on

**Acceptance:** during a real game a TV shows every player's cauldron and the scores live, and a protocol test proves it never receives anything a spectator may not see.

---

### Phase 12 — Polish: animation, sound, haptics, accessibility, i18n
**Status:** ✅ Done 2026-12-19 (owner signed off after a real play session) · **Depends on:** 11

- [x] All UI strings in `sv` and `en`; language persisted
- [x] Sound and haptics with settings toggles; respect `prefers-reduced-motion`
- [x] Accessibility: focus order, ARIA labels for chips ("green 2"), color-blind patterns verified with a simulator
- [x] Rules quick-reference screen (from our own RULES_SPEC wording) and per-chip effect tooltips for the selected books
- [x] Performance: Lighthouse mobile ≥ 90 performance, no jank during chip animation on a mid-range Android

**Acceptance:** the owner signs off after a real play session.

---

### Phase 13 — PWA and host robustness on Android
**Status:** 🟡 Built 2026-12-20; the owner runs `docs/testing/DEVICE_TEST.md` on real phones · **Depends on:** 8 (finish after 11)

- [x] `vite-plugin-pwa`: app shell cached, manifest (own name/icons), install prompt — our own small service worker instead (ADR 0002); manifest with Brygd's own cauldron icon (192/512, maskable); *Installera Brygd* on the start page (Android/desktop Chrome), an *Add to Home Screen* hint on iPhone
- [x] Update flow: new version available → prompt; never auto-reload mid-game — *En ny version av Brygd finns · Uppdatera*, only on pages outside a game; the version-mismatch screen's reload also switches to the new version
- [x] Host survives: screen-off/on, app switch and back, tab reload, brief Wi-Fi drop (verify persistence + reconnection paths) — e2e: host page paused (frozen) and back, host reload; integration: host network drop; fix: unanswered moves and lockstep choices are resent after 4 s
- [x] TURN fallback configured via env (`VITE_ICE_SERVERS` JSON) and documented; diagnostics show relayed vs direct — 2026-12-20: the owner found two phones on the same Wi-Fi can't connect; set up Metered Open Relay (free 20 GB/month, fixed credentials) as the secrets `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` (built in as `VITE_TURN_*`; no `VITE_ICE_SERVERS` needed). Verified by the owner the same day: same-Wi-Fi phones now connect
- [x] `docs/testing/DEVICE_TEST.md`: manual script (Android host + Android/iOS joiners; same Wi-Fi; one joiner on cellular; host backgrounding; guest Wi-Fi)

**Acceptance:** the DEVICE_TEST script passes on real devices (🧑 the owner runs it and records the results in PROGRESS.md).

---

### Phase 14 — End-to-end test suite
**Status:** ✅ Done 2026-12-19 (first `e2e.yml` run in GitHub Actions green) · **Depends on:** 11 · *The "3 client contexts" are 3 tabs in one browser context: BroadcastChannel only reaches tabs of the same profile. The "bots" are UI bots that play from what's on screen (`e2e/helpers.ts`).*

- [x] Playwright: 1 host + 3 client contexts via `BroadcastChannelTransport` (test build flag); full game with bots driving the UI actions
- [x] Tests: join flow, version mismatch, reconnect, host reload mid-game, exploded choice, shop
- [x] Mobile viewport projects (Pixel-class and iPhone-class)
- [x] Wire into CI (headless); upload traces on failure

**Acceptance:** the e2e suite is green in CI and runs in < 10 min.

---

### Phase 15 — Expansion framework hardening
**Status:** 🟡 Started 2026-12-20: golden replays recorded (the part that needs no rulebooks); the rest waits for the expansion rulebooks (owner) · **Depends on:** 6, 11

- [ ] Review the plugin API against the expansion rulebooks (Phase 1-style spec addenda: `RULES_SPEC_HERB_WITCHES.md`, `RULES_SPEC_ALCHEMISTS.md`, 🧑 expansion photos needed) and list the hooks required
- [ ] Add missing hook points (likely: per-player components, extra setup, new step types, extra board areas, scoring hooks, 5th player)
- [ ] Generic UI slots: extra per-player panels, extra step screens, prompt types are reusable
- [ ] Lobby: pack selection with dependency/compat checks; max players derived from packs
- [x] Compatibility tests: base-only games are unchanged (golden replays recorded before this phase must still match) — 12 complete base games (2–4 players × standard board, test-tube side, "stir the pot", random house rules; all four bot kinds) in `packages/bots/golden/`, checked by `pnpm check` and `pnpm golden`

**Acceptance:** golden replays still pass; ADR documents the final plugin API.

---

### Phase 16 — Expansion: The Herb Witches
**Status:** ⬜ blocked · **Depends on:** 15 · **🧑 Needs:** photos of the expansion's rulebook and components in `docs/images/herb-witches/` (the owner's current photos cover the base game only; as of 2026-12-19 the owner has no physical copy)

- [ ] Spec addendum in our own words (all components, e.g. 5th-player support, new abilities and cards; the exact list comes from the rulebook)
- [ ] Content pack `packages/content/herb-witches` with tests per content ID
- [ ] UI for new components and prompts; original art for new assets
- [ ] Simulation run including the pack (Phase 6 runner)

**Acceptance:** a full game with the pack plays end-to-end with 5 players over the network.

---

### Phase 17 — Expansion: The Alchemists
**Status:** ⬜ blocked · **Depends on:** 15 (independent of 16) · **🧑 Needs:** photos of the expansion's rulebook and components in `docs/images/alchemists/` (as of 2026-12-19 the owner has no physical copy)

- [ ] Spec addendum in our own words (exact components from the rulebook)
- [ ] Content pack `packages/content/alchemists` with tests per content ID
- [ ] UI + original art for new components
- [ ] Simulation run including the pack; combined run with Herb Witches if the rules allow combining

**Acceptance:** a full game with the pack plays end-to-end over the network.

---

### Phase 19 — Art upgrade: illustrated cartoon style
**Status:** ✅ Done 2026-12-20 (owner tried the looks in real games: fine). The owner approved look A (`docs/design/style-board-illustrated.html`), then chose to ship all three proposals (`docs/design/style-board-variants.html`) with B *Detaljerad* as the default · **Depends on:** 12 · **🧑 Needs:** the owner approves a new style board for the illustrated look

- [x] Produce an illustrated, more lifelike cartoon art pack (`apps/web/src/art/illustrated/`): chips, cauldron surface and rim, ladle, icons, card frames, backgrounds. Original art only (STYLE_GUIDE §1, IP rules §8) — three looks: *Illustrerad* (A), *Detaljerad* (B) and *Verklighetstrogen* (C); in these looks the page background is dark wooden planks with grain under a warm lamp (owner, 2026-12-19)
- [x] The new style board (`docs/design/style-board-illustrated.html`) is approved by the owner before full production (2026-12-19)
- [x] Pack switch in settings (`basic` / `illustrated`); `basic` stays as the low-bandwidth / accessibility fallback — *Utseende*: Enkel / Illustrerad / Detaljerad (default) / Verklighetstrogen
- [x] No game-logic or layout changes needed (if any are, fix the art-pack interface instead and record an ADR) — none were needed
- [x] Performance: total art payload budget agreed with the owner; lazy-load per screen; mid-range Android stays smooth — all vector, no images: the start page's JS grew from 433 to 484 kB (under Vite's 500 kB warning). At 4× CPU slowdown every look keeps 60 fps while drawing; a real mid-range Android check is the owner's

**Acceptance:** a full game looks right in both packs; the gallery shows every component in both.

---

### Phase 18 — Optional extras (pick as desired)
**Status:** ✅ Done 2026-12-19 (the two extras the owner picked); host migration added 2026-12-20 · **Depends on:** 11 (the Capacitor/TWA wrapper also needs 13) · *Built before 13 at the owner's request. On 2026-12-19 the owner picked "bots" and "history"; computer players are added by the host by hand and never take a seat by themselves. The other three items are not chosen for now and stay open.*

- [x] Host migration: if the host disappears for > N s, the client with the lowest seat promotes itself using the latest snapshot. Requires sending the RNG state to a designated backup client (accept the cheating trade-off among friends) — owner asked 2026-12-20; built: the successor gets backups (tokens hashed) and takes over after 20 s without the host; a returning old host rejoins as a player (ADR 0002)
- [x] Bots fill empty seats in online games — the host adds computer players (easy = random bot, medium = heuristic bot) in the lobby; they play on the host's device
- [ ] Hosted relay `Transport` (Cloudflare Durable Objects / PartyKit) as an alternative to P2P
- [x] Game history and stats in IndexedDB — `#/history`: each finished game on this device, plus played, wins, best, average, place and most bought ingredients
- [ ] Capacitor/TWA wrapper so the host can run as an installed Android app

---

## 11. Human-input checklist (owner)

| When | What | Status |
|---|---|---|
| Before Phase 0 | Photograph all base-game components | ✅ done 2026-12-17 (`docs/images/`) |
| Phase 0 | Create the GitHub repo from `C:\wamp64\www\brew`, enable Pages via Actions | ✅ done 2026-12-17 (`mattiassjobergconsidse/brew`, branch `main`, Pages source = GitHub Actions); title stays "Brygd" for now |
| Phase 1 | Answer `docs/rules/OPEN_QUESTIONS.md` | ✅ all defaults accepted 2026-12-17, made customisable |
| Phase 1 | 📷 All recipe-book sides (incl. green set 3) | ✅ done 2026-12-17 |
| Phase 1/4 | 📷 **OQ-2:** photos of all six faces of the bonus die | ✅ done 2026-12-17 (`docs/images/die/`) |
| Phase 9 | Sign off `docs/design/style-board.html` | ✅ approved 2026-12-17 |
| Phase 19 | Approve the illustrated look (✅ 2026-12-19: A approved, then A, B and C all shipped, B default); try the looks in a real game (✅ 2026-12-20) | ✅ |
| Phase 13 | Run the real-device test script (TURN relay ✅ 2026-12-20: same-Wi-Fi phones connect) | ⬜ |
| Phases 15–17 | Photos of the expansion rulebooks and components | ⬜ |

*Agents: when blocked, add a dated line here describing exactly what you need.*

---

## 12. Plan change requests

*Agents append proposals here (date, phase, proposal, reason). The owner accepts or rejects them by editing the plan.*
- **2026-12-18 (Phase 3):**
  - **Pulled forward:** a minimal `roundEnd` step (placed chips back to the bags) so rounds chain while there is no evaluation yet; Phase 4 extends it (F14, F16, lamps). F22's draw-up-to-5-and-pick flow is done, which covers that card's part of Phase 5's "draw N and return" item.
  - **Phase 5 must:** have F07 grant its rubies itself and write player data `ratTailsForgone` (the rats step reads it); F08 needs its own brewing hook (not built yet).
  - **New open questions:** OQ-21 to OQ-24 (edge cases found while building brewing) are implemented with proposed defaults and await the owner's confirmation (`OPEN_QUESTIONS.md`).
- **2026-12-18 (Phase 4):**
  - **New house rule** `blackTieRequiresChip` (OQ-25, default `false` = the book's literal text: 0 = 0 counts as equal on the black 2-player side). Added in the engine, protocol and OPEN_QUESTIONS together.
  - **New open question** OQ-26 (empty cauldron's scoring bubble), implemented with a proposed default.
  - **Phase 5 must:** add the fortune step at order 20 (before rats at 30); F23 still needs its own hook (the left neighbour gains a value-2 chip on explosion: use the `potExploded` hook). F14, F15, F16, F19 and F20 are done as round effects.
- **2026-12-18 (Phase 5):**
  - **"Draw N and return" sub-flows** live in the content package (`pack/chips.ts`: `drawToLookahead`, `returnLookahead`) rather than the engine; F01, F09 and F22 share them. The engine already has every primitive they need.
  - **Engine additions (additive, API stays 2):** `bookInPlay(color)` (shops always need the book on the table; house rule `gainsRequireBookInPlay` now only affects free gains, which fixes a latent bug), book-set validation in `createGame`.
  - **Coverage gate extended:** `packages/content` must have 100 % function coverage (plus 95 % lines/statements, 85 % branches) in `pnpm check`.
  - **New open questions** OQ-27 to OQ-30 (fortune-card edge cases), implemented with proposed defaults.
