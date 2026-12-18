# ADR 0001: Browser-tab host with WebRTC peer-to-peer, static hosting on GitHub Pages

- **Status:** Accepted (2026-12-16, confirmed 2026-12-18 at Phase 0)
- **Deciders:** the owner, with the planning agent

## Context

The owner wants to play a browser version of a bag-building board game on phones around a table. One player's Android phone should act as the "server", and the others join by scanning a QR code. There is no budget or wish to run a backend.

## Options

1. **Native Android app as server:**
   - Joiners would load the game from `http://192.168.x.x`. That is an insecure context, so they get no service worker, Wake Lock, `crypto.randomUUID` or PWA support.
   - Only Android phones could host, and the host must install an APK.
   - It needs Kotlin code as well as the web client.
2. **Browser tab as host + WebRTC P2P, static site on GitHub Pages:**
   - No install, any device can host, and everyone gets a secure HTTPS origin.
   - It needs internet only for the short signalling handshake.
3. **Hosted relay backend** (Cloudflare Durable Objects / PartyKit / Colyseus): the most reliable, but it needs an account, ops and server code.

## Decision

**Option 2.**
- Player one's tab runs the authoritative engine. Clients connect over WebRTC data channels, with signalling via Trystero over public relays.
- All networking sits behind a `Transport` interface, so option 3 can be added later without touching the engine or UI.

## Consequences

- The host tab must stay in the foreground. Mitigations:
  - the Wake Lock API;
  - persisting state to IndexedDB after every action;
  - clients auto-reconnect and reclaim their seat by token;
  - optional host migration later (Phase 18).
- Joiners on cellular data or on Wi-Fi with client isolation may need a TURN relay, configurable at build time.
- Public signalling relays can be flaky, so the strategy is configurable with automatic fallback.
- Host and joiners must run the same build: a version and build-hash check happens at handshake.
