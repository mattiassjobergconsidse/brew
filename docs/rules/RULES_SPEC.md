# RULES_SPEC.md — Base game rules (our own words)

> **Source:** owner's Swedish edition ("Kvacksalvare", Schmidt Spiele / Brädspel.se), photographed in `docs/images/` (gitignored, never committed).
> Transcribed and verified 2026-12-17 from: the rulebook (8 pages), the ingredient-book quick reference ("Lathund", 4 pages), **all 16 printed recipe-book sides**, the 6 bonus-die faces, 4 cauldron boards (front + test-tube variant side), the score board, all 24 fortune cards, and the chips and markers.
> **Everything is paraphrased.** Do not paste rulebook text into the repo.
> Items marked **⚠ OQ-n** were ambiguous. All are now **resolved with the owner-accepted default** (`OPEN_QUESTIONS.md`), and each is a **configurable house rule** (`GameOptions.houseRules`; keys listed at the end of OPEN_QUESTIONS). Engine code reads the option and never hard-codes the default.

Rule IDs (`R-…`) are stable and must be referenced from tests.

---

## 0. Glossary (Swedish edition term → code ID)

| Code ID | Swedish (edition) | English working name | Notes |
|---|---|---|---|
| `white` | Smällbär (vit) | Snapberry | Can make the pot explode |
| `orange` | Pumpa (brandgul) | Pumpkin | No effect |
| `green` | Korsspindel (grön) | Garden spider | |
| `blue` | Korpskalle (blå) | Raven skull | |
| `red` | Flugsvamp (röd) | Fly agaric | |
| `yellow` | Alruna (gul) | Mandrake | |
| `purple` | Spökessens (gredelin/lila) | Ghost essence | |
| `black` | Dödskallefjäril (svart) | Death's-head moth | |
| `droplet` | Droppe | Droplet | Your cauldron start marker |
| `ratStone` | Råttmarkör | Rat stone | Catch-up start marker |
| `flask` | Flaska | Flask | One-shot "undo white" |
| `scoringBubble` | Poängbubbla | Scoring bubble | First empty bubble after your last chip |
| `seal` | Sigill 0/50 | Seal | Score-track lap marker |
| `fortune` | Spådomskort | Fortune card | |
| `book` | Ingrediensbok | Recipe book | |
| `set` | Uppsättning 1–4 | Book set 1–4 | Count the bookmarks on the book edge |

UI display names are decided in `docs/design/STYLE_GUIDE.md` §8.

---

## 1. Components (R-COMP)

- **R-COMP-1 Players:** 2–4. Player colours (board rim and wooden markers): yellow, blue, green, red.
- **R-COMP-2 Chip supply (finite; 216 chips):**

  | Colour | Value 1 | Value 2 | Value 3 | Value 4 | Total |
  |---|---|---|---|---|---|
  | white | 20 | 8 | 4 | – | 32 |
  | green | 15 | 10 | – | 13 | 38 |
  | blue | 14 | 10 | – | 10 | 34 |
  | red | 12 | 8 | – | 10 | 30 |
  | yellow | 13 | 6 | – | 10 | 29 |
  | purple | 15 | – | – | – | 15 |
  | black | 18 | – | – | – | 18 |
  | orange | 20 | – | – | – | 20 |

  The box also has 3 spare white chips (1/2/3) as replacements. These are not used digitally.
- **R-COMP-3** 20 rubies (⚠ OQ-6: is the ruby supply finite?), 1 bonus die, 24 fortune cards, 4 bags, 4 flasks, 4 seals (0/50), 1 round marker (flame), 4 score markers, 4 rat stones, 8 droplets (4 are only for the test-tube variant).
- **R-COMP-4 Recipe books:**
  - Orange (1 book, single rule, used every game).
  - Black (1 book, used every game). One side is for 2 players, the other for 3–4 players.
  - Green, blue, red, yellow and purple: 2 double-sided books each, giving **4 sets** per colour. A set is identified by the number of bookmarks on the book (1–4).
  - The first game uses set 1 (marked with a red frame in the component overview). Afterwards the rulebook recommends sets 2, 3 and 4 in order, and allows mixing sets freely.

---

## 2. Setup (R-SETUP)

- **R-SETUP-1** Pick a start player (physical rule: whoever last cooked in a pot; digitally the host picks, or it's random). The fortune deck is shuffled and placed face down in front of the start player.
- **R-SETUP-2** Lay out the orange and black books (black side by player count). Choose a set (1–4) for green, blue and red, and lay those out. Yellow and purple books of the chosen set are **held back**: yellow becomes available before round 2, purple before round 3 (R-ROUND-LAMP).
- **R-SETUP-3** The round marker goes on lamp 1. The score markers go on their colour's seal (score 0).
- **R-SETUP-4** Each player gets:
  - their cauldron board (standard side up; for the variant see §9);
  - their droplet on bubble **0**;
  - a full flask;
  - their rat stone off-board;
  - **1 ruby**.
- **R-SETUP-5 Starting bag (9 chips):** white 1 ×4, white 2 ×2, white 3 ×1, orange 1 ×1, green 1 ×1. These come from the supply.
- **R-SETUP-6 Seating order** matters (black-chip neighbours, start-player rotation, turn order in evaluation). The lobby must fix a seat order. "Left" = next seat clockwise.

---

## 3. Round structure (R-ROUND)

The game has **9 rounds**. Each round runs in this order:

1. **Lamp effect** for this round (R-ROUND-LAMP), applied before anything else. Round 9's lamp is the exception (see below).
2. **Fortune card** (R-FORT): the start player reveals the top card. Purple-background cards resolve now. Blue-background cards apply during the round or at its end.
3. **Rats** (R-RAT), from round 2 onwards.
4. **Brewing**: simultaneous (R-BREW).
5. **Evaluation**, steps A–F (R-EVAL).
6. **Round end:** all placed chips (and returned set-aside chips) go back into each player's bag, together with chips bought this round. Rat stones are removed. The start player passes to the left (the fortune deck moves with them). The round marker moves to the next lamp.

- **R-ROUND-LAMP** (from the score board):

  | Round | Lamp effect |
  |---|---|
  | 1 | none |
  | 2 | Yellow book enters play (yellow can be bought and gained from now on) |
  | 3 | Purple book enters play |
  | 4, 5 | none |
  | 6 | Every player adds one **white 1** from the supply to their bag |
  | 7, 8 | none |
  | 9 | Final round: synchronised drawing ("stir the pot", R-BREW-SYNC). At the end of the round, convert coins and rubies to VP (R-END-2) |

- **R-ROUND-AVAIL** Fortune cards or effects that grant a yellow or purple chip only apply once that colour's book is in play (⚠ OQ-3 for "any chip of value X").

---

## 4. Rats (R-RAT)

- **R-RAT-1** From round 2, after the fortune card resolves: every player except the leader(s) counts the **rat tails** printed on the score track between their score and the leader's score.
- **R-RAT-2** They place their rat stone that many bubbles **past their droplet**. The first chip this round is placed counting from the rat stone instead of the droplet.
- **R-RAT-3 Rat-tail gaps** (a tail sits between score spaces *a* and *a+1*). There are 23 per lap:
  `1|2, 4|5, 7|8, 10|11, 12|13, 14|15, 16|17, 18|19, 20|21, 22|23, 24|25, 26|27, 28|29, 30|31, 32|33, 34|35, 36|37, 38|39, 40|41, 42|43, 44|45, 46|47, 48|49`
  - No tail between 50 and 1, or between 0 (seal) and 1.
  - Count the tails crossed going from your score up to the leader's score.
  - Scores past 50 wrap; the gap list repeats each lap.
  - Verified against the rulebook example: with scores 16, 17, 19 and 20, the counts are 2, 1, 0 and leader.
- **R-RAT-4** The rat stone only changes the start position for this round. It is not a chip and has no value.

---

## 5. Brewing (R-BREW)

- **R-BREW-1** All players brew **simultaneously**, each at their own pace. Players may never look into their bag (⚠ OQ-9: how much bag information the UI shows).
- **R-BREW-2 Placement:** draw one random chip from your own bag and place it a number of bubbles **equal to its value** after the previous chip. The first chip counts from your droplet or rat stone. Skipped bubbles stay empty. Placement modifiers are in R-BOOK and R-FORT.
- **R-BREW-3** After each placed chip, you choose whether to draw again or stop. Stopping is allowed at any time.
- **R-BREW-4 Explosion:** if the **sum of the values of white chips in your cauldron** exceeds the threshold (default **7**, so 8 or more explodes), the pot explodes.
  - The chip that caused it is still placed.
  - You may not draw any more chips.
  - Coloured chips never count toward explosion.
  - Effects of placed chips and fortune cards still apply after an explosion.
  - Threshold modifiers: yellow set 3, and the fortune card "life of luxury" (raises it to 9).
- **R-BREW-5 Flask:**
  - **When:** if the chip you just drew is white and it did **not** explode your pot, you may use a full flask to put that chip back in the bag. A white chip that explodes the pot cannot be saved.
  - **Afterwards:** the flask flips to empty, and you may keep drawing.
  - **Refill:** in step F, for 2 rubies, or for free via a fortune card.
- **R-BREW-6 End of brewing:** brewing ends when every player has stopped or exploded. Before evaluation starts, red set 2 decisions are made (R-BOOK-RED-2), along with fortune "extra ingredient" draws (⚠ OQ-12 for their timing).
- **R-BREW-SYNC "Stir the pot"** (mandatory in round 9; optional by group agreement in rounds 1–8):
  - The start player calls the draw, and every still-active player draws one chip at the same time.
  - A player who doesn't want to continue stops instead of drawing.
  - This repeats until every player has stopped or exploded.
  - The point is that nobody gains by waiting to see what the others do.
- **R-BREW-END Track end:** the cauldron's last bubble has index 52 (printed 33). If your last chip lands on or past it, it is placed on the last bubble and your scoring position is the **ladle**: 35 coins and 15 VP, no ruby.
  - Everyone who reaches the ladle **without exploding** rolls the bonus die.

---

## 6. Cauldron track data (R-TRACK)

The scoring bubble is the first bubble **after** the last placed chip (index + 1). Its printed number = **coins**, its tag = **VP**, and R marks a **ruby** space. Bubbles 0–5 have no VP tag (0 VP).

Verified on the yellow board at full resolution and spot-checked on the red, green and blue boards; all four are identical. Where two bubbles share a printed number, the **second** one (further from the centre) has the ruby.

| idx | coins | VP | ruby | | idx | coins | VP | ruby | | idx | coins | VP | ruby |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 0 | 0 | | | 18 | 16 | 4 | | | 36 | 25 | 9 | R |
| 1 | 1 | 0 | | | 19 | 17 | 4 | | | 37 | 26 | 9 | |
| 2 | 2 | 0 | | | 20 | 17 | 4 | R | | 38 | 26 | 10 | |
| 3 | 3 | 0 | | | 21 | 18 | 4 | | | 39 | 27 | 10 | |
| 4 | 4 | 0 | | | 22 | 18 | 5 | | | 40 | 27 | 10 | R |
| 5 | 5 | 0 | R | | 23 | 19 | 5 | | | 41 | 28 | 11 | |
| 6 | 6 | 1 | | | 24 | 19 | 5 | R | | 42 | 28 | 11 | R |
| 7 | 7 | 1 | | | 25 | 20 | 5 | | | 43 | 29 | 11 | |
| 8 | 8 | 1 | | | 26 | 20 | 6 | | | 44 | 29 | 12 | |
| 9 | 9 | 1 | R | | 27 | 21 | 6 | | | 45 | 30 | 12 | |
| 10 | 10 | 2 | | | 28 | 21 | 6 | R | | 46 | 30 | 12 | R |
| 11 | 11 | 2 | | | 29 | 22 | 7 | | | 47 | 31 | 12 | |
| 12 | 12 | 2 | | | 30 | 22 | 7 | R | | 48 | 31 | 13 | |
| 13 | 13 | 2 | R | | 31 | 23 | 7 | | | 49 | 32 | 13 | |
| 14 | 14 | 3 | | | 32 | 23 | 8 | | | 50 | 32 | 13 | R |
| 15 | 15 | 3 | | | 33 | 24 | 8 | | | 51 | 33 | 14 | |
| 16 | 15 | 3 | R | | 34 | 24 | 8 | R | | 52 | 33 | 14 | R |
| 17 | 16 | 3 | | | 35 | 25 | 9 | | | **ladle** | **35** | **15** | – |

Spiral geometry (for the UI): 4 rings from the centre.
- Ring 1: idx 0–5.
- Ring 2: idx 6–14.
- Ring 3: idx 15–28.
- Ring 4: idx 29–52.
- Then the ladle, at the handle.

---

## 7. Evaluation (R-EVAL)

The steps are printed left to right on the score board as A–F. "In turn order" means starting with the start player and going clockwise.

- **R-EVAL-0** Each player's scoring bubble is fixed when evaluation starts. (⚠ OQ-26: an empty pot scores from the bubble after its start position.) Green set 3 can still move the last chip (⚠ OQ-11).
- **R-EVAL-A Bonus die:**
  - Among players whose pot did **not** explode, the one with the **furthest** scoring bubble rolls. "Furthest" means highest index; equal printed numbers are ranked by index. On a tie, all tied players roll.
  - Exploded players never roll.
  - **Faces** (6-sided die, verified from photos, OQ-2 ✅): 1 VP, 1 VP, 2 VP, 1 ruby, droplet +1, add an orange 1 chip to your bag (from the supply).
  - Each face has probability 1/6, so 1 VP comes up 2/6 of the time.
- **R-EVAL-B Chip effects**, in turn order: black, green and purple effects of the chosen sets (R-BOOK). Exploded players get them too.
- **R-EVAL-C Ruby:** every player whose scoring bubble shows a ruby gains 1 ruby, exploded or not.
- **R-EVAL-D VP:** gain the scoring bubble's VP, in turn order.
- **R-EVAL-E Buy:**
  - In turn order, spend the scoring bubble's coins on **1 chip, or 2 chips of different colours**. Prices are per set (R-BOOK).
  - Only colours whose book is in play can be bought, and only while the supply lasts.
  - Leftover coins are lost.
  - Bought chips go into the bag at round end.
- **R-EVAL-DE Explosion penalty:** a player whose pot exploded must choose **either D or E**, not both (unless blue set 2 protects them).
- **R-EVAL-F Rubies:** any number of times, each player may spend 2 rubies to move their droplet 1 step, or 2 rubies to refill their flask. The droplet stays moved for all later rounds.
- **R-EVAL-ROUND9** In round 9, step E buys **VP instead of chips**: 5 coins = 1 VP. Also 2 rubies = 1 VP, as many times as affordable. ⚠ OQ-7: whether ingredient buying is still allowed in round 9, and how F interacts with it.

---

## 8. Recipe books (R-BOOK)

Prices are listed as value 1 / value 2 / value 4.

**Placement-time effects** (blue, red, yellow) happen immediately when the chip is placed. **Evaluation-time effects** (green, purple, black) happen in step B. Effects are generally **optional**: you may decline an effect you can't or don't want to use.

### Orange (always)
- **R-BOOK-ORANGE** Costs 3 (value 1 only). No effect.

### Black (always; cost 10, value 1 only)
- **R-BOOK-BLACK-2P** Compare the number of black chips in your cauldron with your opponent's.
  - Equal: move your droplet 1. (⚠ OQ-25: the book has no minimum, so 0 = 0 counts by default; house rule `blackTieRequiresChip`.)
  - More: move your droplet 1 **and** gain 1 ruby.
- **R-BOOK-BLACK-34P** Compare with your left and right neighbours.
  - More than one of them: move your droplet 1.
  - More than both: move your droplet 1 and gain 1 ruby.

### Blue — raven skull
- **R-BOOK-BLUE-1** (5/10/19)
  - When placed, draw 1/2/4 more chips (equal to the blue chip's value).
  - You may place **one** of them following the normal rules; its own effect triggers.
  - Return the rest, or all of them, to the bag.
- **R-BOOK-BLUE-2** (5/10/19) Protection window.
  - If the pot explodes while placing one of the next 1/2/4 chips after this blue chip, you get **both** VP and coins in evaluation. You still can't roll the die.
  - **Overlapping windows:** windows don't stack. The best active one applies.
  - **Exact rulebook cases:** a 4 placed right after a 2 covers only the next 4 chips. A 2 placed right after a 4 covers only the next 3 chips.
- **R-BOOK-BLUE-3** (4/8/14) If the blue chip lands on a ruby bubble, gain 1 ruby immediately. Its value doesn't matter.
- **R-BOOK-BLUE-4** (5/10/20, owner decision OQ-19 ✅; the printed book says 19 for value 4) If the blue chip lands on a ruby bubble, immediately gain VP equal to its value (1/2/4).

### Red — fly agaric
- **R-BOOK-RED-1** (6/10/16) Extra movement based on the orange chips already in your cauldron: +1 if you have 1–2, +2 if you have 3 or more. Their position doesn't matter.
- **R-BOOK-RED-2** (4/8/14) Set aside instead of placing.
  - A drawn red chip goes **beside** the cauldron.
  - After you stop (voluntarily or by explosion), choose for each set-aside red chip: place it now (normal placement, continuing from your last chip) or keep it for a later round.
  - Kept chips can be used at the end of any later round's brewing.
  - You may return set-aside chips to the bag at any time.
  - Evaluation waits until all players have decided.
- **R-BOOK-RED-3** (5/9/15) If the chip placed immediately before is white, the red chip moves extra steps equal to that white chip's value.
- **R-BOOK-RED-4** (7/11/17) While at least one red chip is in your cauldron, each white **1** moves 2 steps instead of 1.
  - Extra reds add nothing more.
  - White 2s and 3s are unaffected.
  - White chips keep their value for explosion.

### Yellow — mandrake (available from round 2)
- **R-BOOK-YELLOW-1** (8/12/18) If the yellow chip is placed **directly after** a white chip (the white was the immediately previous draw), you may return that white chip to the bag. Its bubble stays empty and the yellow stays where it is.
- **R-BOOK-YELLOW-2** (9/13/19) The **next** chip you draw after placing a yellow moves double its distance. The yellow's own value doesn't matter.
- **R-BOOK-YELLOW-3** (8/12/18) The explosion threshold rises from 7 to 8 with your first yellow in the cauldron, and to 9 from your third. The yellow's value doesn't matter.
- **R-BOOK-YELLOW-4** (8/12/18) Your 1st, 2nd and 3rd yellow chips move +1, +2 and +3 extra respectively. Later yellows get nothing extra; the yellow's value doesn't matter.

### Green — garden spider (step B; "the last two" = the last and second-to-last placed chips)
- **R-BOOK-GREEN-1** (4/8/14) 1 ruby for each green chip among your last two placed chips. Value doesn't matter, and greens deeper in the cauldron don't count.
- **R-BOOK-GREEN-2** (6/11/18) For each green among the last two, add a chip from the supply to your bag:
  - green 1 → orange 1;
  - green 2 → blue 1 **or** red 1;
  - green 4 → yellow 1 **or** purple 1.
- **R-BOOK-GREEN-3** (6/11/21 as printed on the book; OQ-1 ✅) If your white total is **exactly 7**, sum the values of **all** green chips in your cauldron and move your **last chip** (any colour) that many steps further. **Not doubled:** the book's "green × 2" icon is ignored (owner decision, OQ-1 ✅).
- **R-BOOK-GREEN-4** (4/8/14) For each green among the last two, you may pay 1 ruby to move your droplet 1. Each green can be used once, so at most 2 moves for 2 rubies.

### Purple — ghost essence (available from round 3; value 1 only; step B)
- **R-BOOK-PURPLE-1** (9) Count the purple chips in your cauldron.
  - 1: 1 VP.
  - 2: 1 VP + 1 ruby.
  - 3 or more: 2 VP + droplet 1.
  - Nothing extra for 4+. You may choose a lower tier.
- **R-BOOK-PURPLE-2** (12) Return purple chips from your cauldron **to the supply** in exchange for one of these:
  - 1 purple: a black 1 chip + 1 VP + 1 ruby;
  - 2 purple: a green 1 + a blue 2 + 3 VP + droplet 1;
  - 3 purple: a yellow 4 + 6 VP + 1 ruby + droplet 2.

  Only one exchange per round: you can't split 4 purples into the 2-chip bonus twice. You don't have to return all of them.
- **R-BOOK-PURPLE-3** (10) Each purple chip scores VP by its bubble's **printed number**: 0–9 → 0; 10–19 → 1; 20–29 → 2; 30+ → 3.
- **R-BOOK-PURPLE-4** (11) Upgrades based on purple count.
  - 1 purple: swap one value-1 chip in your cauldron for the same colour's value 2.
  - 2 purple: swap a value 2 → value 4.
  - 3+ purple: swap a value 1 → value 4.
  - Upgraded chips go straight into the bag. The tiers don't combine, but you may pick a lower tier.
  - ⚠ OQ-5: what happens to the swapped-out chip and the supply.

---

## 9. Variant — test-tube side (R-VAR-TUBE)

- **R-VAR-TUBE-1** Use the back side of the cauldron boards. A second droplet starts on the leftmost (empty) test tube.
- **R-VAR-TUBE-2** Whenever you get to move your droplet (fortune cards, chip effects, the bonus die, rubies), choose which droplet moves: the cauldron one or the test-tube one.
- **R-VAR-TUBE-3** The test-tube droplet moves one tube right per step. The bonus on the new tube triggers **immediately**:

  | Tube | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|
  | Bonus | start | 1 ruby | 1 VP | blue 1 chip | 2 VP | black 1 chip | 2 VP | red 2 chip | 3 VP | purple 1 chip | 3 VP | yellow 4 chip | 4 VP |

  Chip bonuses go straight into the bag. ⚠ OQ-8: what happens past tube 12; whether yellow/purple chips can be gained before their book is in play; supply exhaustion.
- **R-VAR-TUBE-4** The explosion rules are unchanged, even though that side doesn't print the reminder.

---

## 10. Fortune cards (R-FORT) — 24 cards, each unique

**P** = purple background (resolves at round start). **B** = blue background (applies during the round or at its end). Names are our own working IDs.

| ID | Type | Effect (paraphrased) |
|---|---|---|
| `F01-lucky-deal` | P | Each player draws 4 chips from their bag. They may swap one of them for the next-higher value of the same colour; if none can be upgraded, they take a green 1. White chips can't be upgraded (⚠ OQ-20). Return the chips to the bag |
| `F02-choose-carefully` | P | Each player chooses: droplet +2, **or** take a purple chip (⚠ OQ-3, OQ-13) |
| `F03-rat-invasion` | P | This round, rat tails count double (purple background; re-checked on the card photo 2026-12-18) |
| `F04-charity` | P | The player(s) with the fewest rubies gain 1 ruby |
| `F05-rats-blessing` | P | Each player chooses: any value-4 chip, **or** 1 VP per rat tail they receive this round |
| `F06-hard-choice` | P | Each player chooses: a black chip, **or** any value-2 chip, **or** 3 rubies |
| `F07-good-start` | P | Each player chooses: use the rat stone normally, **or** forgo 1–3 of their rat tails for the same number of rubies |
| `F08-second-chance` | B | After placing your first 5 chips, you may either continue or start over from the beginning (only once). Start over = return the placed chips to the bag. The first 5 chips can't explode the pot (official clarification; ⚠ OQ-14 for the remaining details). Even if the whites go over the limit among them, they don't explode the pot; the choice still comes after chip 5, and continuing over the limit explodes on the next placed chip (OQ-30) |
| `F09-least-gets-most` | P | Everyone draws 5 chips. The player(s) with the lowest total value get a blue 2; everyone else gets 1 ruby. Return the chips to the bag |
| `F10-pot-fills` | P | Each player moves their droplet 1 |
| `F11-snap-back` | B | This round you may return the **first** white chip you draw to the bag |
| `F12-pumpkin-party` | B | This round, every orange chip moves 1 extra step |
| `F13-life-of-luxury` | B | This round the explosion threshold is 9 instead of 7 (⚠ OQ-10: interaction with yellow set 3) |
| `F14-perfect-balance` | B | At round end, if your white chips total exactly 7, move your droplet 1 |
| `F15-double-luck` | B | Everyone who rolls the bonus die this round rolls twice |
| `F16-magic-potion` | B | At round end, every flask is refilled for free |
| `F17-roll-the-die` | P | Every player rolls the bonus die once and takes the result |
| `F18-in-good-time` | P | Each player chooses: 4 VP, **or** remove one white 1 from their bag (to the supply) |
| `F19-glitter` | B | If your scoring bubble shows a ruby at round end, take 1 extra ruby |
| `F20-lucky-streak` | B | If your scoring bubble shows a ruby at round end, gain 2 extra VP, even if your pot exploded |
| `F21-beginners-bonus` | P | The player with the fewest VP gains a green 1 (⚠ OQ-15: ties) |
| `F22-extra-ingredient` | B | Everyone who finished without exploding may draw up to 5 chips from their bag and, **if they want**, place 1 of them, in turn order starting with the start player. Return the rest. Fortune-card draws carry no risk: the placed chip **never explodes** the pot, and **its own action is not carried out** (OQ-24) (⚠ OQ-12: timing; wording re-checked on the card photo 2026-12-18) |
| `F23-explosion-gift` | B | If your pot explodes this round, the player to your left gains any value-2 chip (OQ-27: paid after brewing, once per explosion; OQ-29: never a white chip) |
| `F24-fair-trade` | P | Each player may trade 1 ruby for any value-1 chip except purple or black |

General rule: "any chip of value X" can only be taken in colours that exist at that value, whose book is in play, and which are still in the supply (⚠ OQ-3), and never white: white chips are set aside at setup, not put in the supply piles (OQ-29).

---

## 11. Game end (R-END)

- **R-END-1** After round 9's evaluation, the game ends.
- **R-END-2** Final conversion: 5 coins → 1 VP and 2 rubies → 1 VP, as often as affordable (see R-EVAL-ROUND9).
- **R-END-3** Highest score wins. **Tie-break:** the tied player whose cauldron was furthest in the last round wins (highest scoring-bubble index). If still tied, they share the win.
- **R-END-4** Scores beyond 50 use the seal flip. Digitally, keep absolute scores.

---

## 12. Effect timeline cheat-sheet (for engine authors)

1. Draw, then **on-draw** effects: red-2 sets the chip aside; blue-1 starts its look-ahead.
2. Compute the distance: start from the chip's printed value; if yellow-2's doubling is pending, double that printed value (OQ-16). Then add the chip-type modifiers (red-1, red-3, yellow-4) and the global modifiers (red-4 for white-1s, fortune F12 for orange).
3. Place the chip, then **after-place** effects: yellow-1 return-white, blue-3/4 ruby-bubble rewards, blue-2 window update.
4. **Explosion check** with the current threshold (in the engine kernel, after every placement, so it also covers chips placed inside effects such as blue set 1 and F22).
5. If the chip was white and didn't explode: offer the flask, and fortune F11 if it's the first white.
6. Draw again, or stop.
7. After all players stop: red-2 decisions, then F22. Then evaluation A–F.

Phase 3 edge-case interpretations (OQ-21 to OQ-24, awaiting owner confirmation): blue set 2 counts placed chips only; a red chosen from a blue set 1 look-ahead is set aside under red set 2, and the unchosen chips go back first; F11 applies to the first white placed; an F22 chip is placed directly and never explodes the pot.
