# Device test (Phase 13)

A manual check on real phones, for what browser tests can't cover: real
Wi-Fi and mobile networks, Android putting the host's page to sleep, and
installing the app. Run it after a deploy, then write the results in
`docs/PROGRESS.md` (date, phones, pass/fail per step, notes).

## You need

- **Host:** an Android phone with Chrome.
- **Joiners:** at least two more phones — ideally one Android and one iPhone.
- Your normal Wi-Fi, and mobile data on one joiner.
- 20–30 minutes.

Before you start, open the site on every phone and reload once, so all run
the latest version.

## 1. Install the app (host and iPhone)

| # | Do | Expected |
|---|----|----------|
| 1.1 | On the Android host, open the start page | An **Installera Brygd** button (it may take a few seconds to appear) |
| 1.2 | Tap it and accept | Brygd is on the Home Screen with the cauldron icon |
| 1.3 | Open Brygd from the Home Screen | Opens full screen, without the browser's address bar |
| 1.4 | On the iPhone, open the start page in Safari | A hint: *tap Share → Add to Home Screen*; doing so adds Brygd with the icon |
| 1.5 | Turn on flight mode on the host, then open Brygd from the Home Screen | The start page still opens (the app works offline; a game needs the network) |
| 1.6 | Turn flight mode off again | — |

## 2. Joining

| # | Do | Expected |
|---|----|----------|
| 2.1 | Host (installed app): *Skapa spel* | The lobby with a QR code |
| 2.2 | Android joiner on the **same Wi-Fi** scans the QR code and joins | Joins within ~15 s; in *Anslutning* the route says direct or relayed (TURN) |
| 2.3 | iPhone joiner on **mobile data** (Wi-Fi off) joins | Joins; the route is typically relayed or direct |
| 2.4 | Optional: a phone on a **guest Wi-Fi** joins | Joins via the relay (TURN) |
| 2.5 | Host adds a computer player, everyone is ready, start | The game starts on every phone |

## 3. The host's phone is put away

| # | Do | Expected |
|---|----|----------|
| 3.1 | During round 1, press the host's **power button** (screen off) for ~10 s, then unlock | Brygd is back; the game continues; joiners may briefly see *Tappade kontakten – försöker igen* and then carry on |
| 3.2 | Host: switch to another app (e.g. the camera) for ~30 s, then back | As 3.1 |
| 3.3 | While the host is away (3.1 or 3.2), a joiner taps *Dra* | Their chip appears once the host is back (no tap needed again) |
| 3.4 | Host: switch away for **2 minutes**, then back | The game continues; joiners reconnect on their own within ~30 s |
| 3.5 | Host: pull down and **reload** the page (or close and reopen the app) | The game comes back where it was; joiners reconnect |

## 4. A network drop

| # | Do | Expected |
|---|----|----------|
| 4.1 | Host: turn Wi-Fi **off for ~10 s**, then on | Joiners show *Tappade kontakten* and then reconnect; the game continues |
| 4.2 | A joiner: turn Wi-Fi off for ~10 s, then on | That joiner reconnects to the same seat; others carry on |
| 4.3 | A joiner: reload the page mid-round | Back in the same seat with the same chips |

## 4b. The host's phone is gone (host migration)

| # | Do | Expected |
|---|----|----------|
| 4b.1 | Mid-game, note the first player in the player list who isn't the host or a computer player | That player's phone is the successor (it gets the host's backups) |
| 4b.2 | Host: turn on **flight mode** (or close Brygd) and keep it off | Joiners show *Tappade kontakten*; after ~20–30 s the successor's phone says *din telefon har tagit över som värd* |
| 4b.3 | The others carry on playing | Everyone reconnects to the new host by themselves; the game continues where it was |
| 4b.4 | The old host: flight mode off, open Brygd again | It says *en annan telefon tog över som värd* and carries on as a player in its seat |

## 5. Updates

| # | Do | Expected |
|---|----|----------|
| 5.1 | After a new deploy, leave a game open on a phone | **No** update notice and no reload during the game |
| 5.2 | Go back to the start page | *En ny version av Brygd finns* with *Uppdatera*; tapping it reloads into the new version |

## 6. Finish

| # | Do | Expected |
|---|----|----------|
| 6.1 | Play to the end of the game (or at least through a shop) | End screen on every phone; the game is under *Tidigare spel och statistik* on each phone |
| 6.2 | Note the phones and browser versions used | — |

## Results

Write in `docs/PROGRESS.md`:

```
## YYYY-MM-DD — Device test (Phase 13)
Phones: Pixel 7 (Chrome 1xx, host, installed), iPhone 15 (Safari, mobile data), …
1 Install: pass / fail — notes
2 Joining: …
3 Put away: …
4 Network drop: …
5 Updates: …
6 Finish: …
```
