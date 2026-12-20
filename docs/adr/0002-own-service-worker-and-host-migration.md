# ADR 0002: Our own small service worker; host migration through a successor's backup

- **Status:** Accepted (2026-12-20, Phases 13 and 18)
- **Deciders:** the owner (asked for Phase 13 and host migration), with the implementing agent

## 1. Service worker without `vite-plugin-pwa`

**Context.** PLAN Phase 13 named `vite-plugin-pwa`. It supports Vite 8, but it brings Workbox's build toolchain (many transitive dependencies) for what we need: cache this build's files, and switch versions only when the player agrees — never mid-game.

**Decision.** `apps/web/sw/sw.js` (≈70 lines) is turned into `dist/sw.js` by a small plugin in `vite.config.ts` that fills in the build id and the list of files (the build's own files plus the Latin font subsets; other subsets are cached on first use).

- Pages: network first (4 s), the cached page offline. A fresh visit therefore gets the newest version, which keeps players on the same build (the host rejects other builds).
- Files: cache first (content-hashed), stored as fetched. Lookups use `ignoreVary` (servers answer `Vary: Origin`, and module scripts are requested with an Origin header the cached copies lack).
- A new version waits until the page sends `SKIP_WAITING`; the app shows "Uppdatera" only on pages outside a game.

**Consequences.** One file of our own to maintain; no Workbox. The e2e test `pwa.spec.ts` checks the manifest and an offline start.

## 2. Host migration

**Context.** If the host's phone dies or leaves, the game was lost (players could only wait). The owner asked for another phone to take over (PLAN Phase 18), accepting that the backup's holder could in principle cheat.

**Decision.**
- During a game the host picks a **successor**: the first connected person (not the host, not a computer player) in seat order, shown to all in `LobbyView.successor`.
- The host sends only the successor a **backup** (at most every 2 s, and at once when the successor changes): the saved snapshot without the game state (it is replayed from the log), with every device token replaced by its SHA-256 hash. The successor can recognise players but not pose as them. It does hold the seed (the accepted trade-off).
- If the successor's device hears nothing from the host for **20 s** during a game, it adopts the backup (`adoptBackup`: its own token in clear, it is the host, `epoch + 1`), saves it like a host's own snapshot and hosts the room. The other players are already retrying hello to every peer and find the new host; tokens are matched by hash.
- **Two hosts never coexist for long:** the new host tells every peer that joins `takeover {epoch}`; an older host that hears it stops, forgets the room and rejoins as a player. Players ignore a welcome from a host with a lower epoch.

**Consequences.** New protocol fields (`successor`, `epoch`) and messages (`backup`, `takeover`); `HostSnapshot.epoch`. Moves in flight are resent (a lost message is resent after 4 s anyway); moves the old host applied after its last backup are lost (at most ~2 s of play).
