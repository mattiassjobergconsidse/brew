# OPEN_QUESTIONS.md — rule ambiguities (all resolved)

> **2026-12-18 (after Phase 5):** the owner accepted the OQ-27 to OQ-30 defaults; research then confirmed OQ-28 and corrected OQ-29 (no white chips) and OQ-30 (no early explosion under F08), and found that the F22 chip's own action isn't carried out (OQ-24). F23's working ID is now `F23-explosion-gift`.
>
> **2026-12-18 (Phase 5):** OQ-27 to OQ-30 added (fortune-card edge cases), implemented with the default shown, awaiting the owner.
>
> **2026-12-18 (after Phase 4):** the owner accepted the defaults of OQ-21 to OQ-24. Online research found no official rulings for OQ-21 to OQ-23, but a rulebook clarification for OQ-24: chips drawn by fortune cards carry no risk, so an F22 chip no longer explodes the pot.
>
> **2026-12-18 (Phase 4):** OQ-25 (black chips 0 = 0, now a house rule) and OQ-26 (empty cauldron) added.
>
> **2026-12-18:** OQ-21 to OQ-24 are new edge cases found while building brewing (Phase 3). They are implemented with the default shown and await the owner's confirmation; none is a house-rule option yet.
>
> **2026-12-17: the owner accepted all proposed defaults.** Every OQ below that isn't a fixed component fact (OQ-1, OQ-2, OQ-4, OQ-19) becomes a **house-rule option**: the engine implements it as a `GameOptions` flag with the listed default, and the host can change it in the lobby (see PLAN Phase 8, "House rules"). Option keys are listed in the table at the end of this file.

Status: 🧑 = needs the owner (a photo or a house-rule decision). ✅ = resolved (write the answer + source).
Until resolved, the engine implements each as a `GameOptions` flag using the **proposed default** below, and the UI shows nothing special.

| # | Topic | What is unclear | What's needed | Proposed default |
|---|---|---|---|---|
| OQ-1 ✅ | Green set 3 (R-BOOK-GREEN-3) | (a) Price: the book prints 6/11/21; the quick reference's 18 is a misprint. (b) The "green × 2" icon on the book | — | **Resolved by the owner 2026-12-17:** price **6/11/21**; the last chip moves by the **green total (× 1)**, as the text says. The icon is ignored |
| OQ-2 ✅ | Bonus die (R-EVAL-A) | Face distribution | — | **Resolved from photos `docs/images/die/` (2026-12-17):** 1 VP ×2, 2 VP ×1, 1 ruby ×1, droplet +1 ×1, orange chip ×1 |
| OQ-3 ✅ | "Any chip" gains (F02, F05, F06, F23, F24, green-2, the tubes) | Are you limited to colours whose book is in play (yellow before round 2, purple before round 3)? What if the supply is empty? | Owner decision | Only in-play colours and only while supply lasts; if nothing is possible, nothing is gained |
| OQ-4 ✅ | Ruby bubble owner | Solved from the boards: in each same-number pair, the second (further) bubble has the ruby | — | — |
| OQ-5 ✅ | Purple set 4 / set 2 | Where does the swapped-out (purple-4) or returned (purple-2) chip go? | Owner decision (the rulebook says "to the general supply" for purple-2) | Back to the supply |
| OQ-6 ✅ | Ruby supply | Is the 20-ruby limit meant as a hard cap? | Owner decision | Unlimited (the components aren't meant as a limit) |
| OQ-7 ✅ | Round 9 | Can ingredients still be bought in round 9, or does step E only buy VP? Do exploded players choose "VP vs coins-for-VP"? | Owner decision | E buys VP only (5 coins = 1 VP). An exploded player chooses D **or** E as usual. Rubies → VP in F |
| OQ-8 ✅ | Test-tube variant | Moving past the last tube? Yellow/purple bonuses before their book is in play? | Owner decision | The droplet stops at tube 12; further moves are lost. Chip bonuses are always allowed (supply permitting) |
| OQ-9 ✅ | Bag visibility | The rules forbid looking **into** the bag. The bag's contents can still be worked out (bought chips − placed chips) | Owner decision | Setting "Show bag contents" defaults **on** (counts only, never the order) |
| OQ-10 ✅ | F13 vs yellow-3 | Is the threshold 9, or 9+1/+2 when both apply? | Owner decision | Take the **highest** applicable threshold (no stacking) |
| OQ-11 ✅ | Green-3 vs bonus die | Green-3 moves the last chip in step B, after the bonus die (step A) has been decided. Does the moved chip change the scoring bubble for C–E? | Owner decision | Yes for C, D and E; the die result stands |
| OQ-12 ✅ | F22 timing | Does "extra ingredient" happen before or after red-2 decisions, and before step A? | Owner decision | After all red-2 decisions, before step A, in turn order |
| OQ-13 ✅ | "Lila" vs "gredelin" | F02 says "lila bricka" (lilac chip). Presumably this is purple (gredelin) | Owner confirm | Purple |
| OQ-14 ✅ | F08 restart | Does "start over" reset the white total, flask use, and set-aside red chips? | Owner decision | **Updated after research:** the first 5 chips drawn for this card **cannot explode the pot** (official clarification in the Herb Witches rulebook). Restarting returns the placed chips to the bag; the flask state is kept; set-aside reds stay aside. If you continue instead, normal explosion checks apply from chip 6 on |
| OQ-15 ✅ | F21 ties | If several players share the fewest VP | Owner decision | All tied players gain a green 1 (matches F04's "player(s)"). House rule `fortuneTiesAllGain` applies to F21 only; F04 and F09 say "player(s)", so ties there always all gain |
| OQ-16 ✅ | Distance modifiers | Order when an additive bonus and yellow-2's doubling apply to the same chip | Owner decision | **Updated after research:** yellow-2 doubles **only the printed value** of the next placed chip; additive bonuses are added afterwards, not doubled. A red chip set aside by red-2 does not use up the doubling (community consensus quoting the German almanac) |
| OQ-17 ✅ | Blue-1 drawn white | If you place a white from the blue look-ahead and explode, can the flask be used? | Owner decision | Same rules as a normal draw (flask only if no explosion) |
| OQ-19 ✅ | Blue set 4 price (R-BOOK-BLUE-4) | The printed book says 5/10/19; the quick-reference text says 5/10/20 | — | **Resolved by the owner 2026-12-17: 5/10/20** |
| OQ-20 ✅ | F01 lucky deal: upgrading whites | Can a white chip be swapped for a higher white? | Owner decision | No: only coloured ingredients can be upgraded, and pumpkins have no higher value (community consensus; the Herb Witches rulebook says such upgrades don't apply to pumpkins) |
| OQ-18 ✅ | Lockstep in rounds 1–8 | The rulebook allows it optionally | Owner decision | Lobby setting, default **off** (round 9 is always lockstep) |
| OQ-21 ✅ | Blue set 2 "the next 1/2/4 chips" (R-BOOK-BLUE-2) | Do drawn chips that aren't placed count (a red set aside by red set 2, chips looked at and returned by blue set 1)? | Owner accepted default 2026-12-18 | **Implemented:** only **placed** chips count. Research: the Swedish quick reference says "next time you *place* a chip"; the English almanac says "next drawn chips", and one forum answer reads that as counting set-aside reds. No official ruling found |
| OQ-22 ✅ | Blue set 1 with other books (R-BOOK-BLUE-1) | (a) Under red set 2, is a red chosen from the look-ahead set aside? (b) Are the unchosen chips returned before the chosen one's own effect? | Owner accepted default 2026-12-18 | **Implemented:** (a) yes, (b) yes. Research: the almanac only says a chosen chip's own bonus "can also be carried out immediately"; nothing found on these interactions |
| OQ-23 ✅ | F11 "first white chip you draw" | Does a white that is only looked at and returned use it up? Can it be used later? | Owner accepted default 2026-12-18 | **Implemented:** the first white **placed**, right after it is drawn. Research: the English card reads "In this round, you may put the first white chip you draw back into the bag"; no ruling found on timing |
| OQ-24 ✅ | F22 placement | Is the chosen chip placed directly, even under red set 2? Can it explode the pot? Is its own action carried out? Can the flask save it? | Owner accepted default 2026-12-18; corrected twice after research | **Implemented:** placed directly (red 2 doesn't set it aside); **never explodes the pot** and **its own action is not carried out**: the Herb Witches rulebook's fortune-card clarification says card draws "do not involve any risk" and "the action of the chip placed with the 'Overpowering Ingredient' card is not carried out"; no flask |
| OQ-25 🧑 | Black, 2-player side (R-BOOK-BLACK-2P) | "Equal number of black chips → droplet +1": does 0 = 0 count? | Owner decision | **Implemented (Phase 4) as house rule `blackTieRequiresChip`, default `false`:** the book's text has no minimum, so 0 = 0 counts. Turn it on to require at least one black chip |
| OQ-26 🧑 | Empty cauldron | A player who stops before placing any chip: where is the scoring bubble? | Owner confirm | **Implemented (Phase 4):** the bubble right after the start position (droplet, or rat stone if placed), as if the start marker were the last chip |
| OQ-27 ✅ | F23 payout timing | When does the left neighbour get the value-2 chip, and what if several pots explode? | Owner accepted default 2026-12-18 | **Implemented:** after brewing (before evaluation), once per explosion. Research: nothing official found |
| OQ-28 ✅ | F01 when declining | The card gives a green 1 "if none can be upgraded". What if an upgrade is possible but the player declines? | Owner accepted default 2026-12-18 | **Implemented:** nothing. **Confirmed** by the English card text: "You may trade in 1 of them … If you can't make a trade, take 1 green 1-chip" |
| OQ-29 ✅ | "Any chip" and white chips | Do "any value-2 chip" (F06, F23) and "any value-1 chip" (F24) include white chips? | Owner accepted a default 2026-12-18; **corrected after research** | **Implemented: no.** Setup guides agree the white chips are set aside, not put in the general supply piles, so free "any chip" gains never offer whites (changed 2026-12-18; they were offered before) |
| OQ-30 ✅ | F08 going over the limit early | With the first five chips protected (OQ-14), what if the whites go over the limit before chip 5? | Owner accepted a default 2026-12-18; **corrected after research** | **Implemented:** the official clarification says card draws "cannot cause the pot to explode, even if the white chips in the pot exceed the explosion limit". So the choice still comes after chip 5; continuing over the limit explodes on the next placed chip; stopping or starting over doesn't explode (changed 2026-12-18: before, the choice came at once and continuing exploded immediately) |

---

## Verification against outside sources (researched 2026-12-17)

Sources checked:
- the official English base rulebook (Schmidt Spiele, 2024 PDF);
- the English ingredient almanac;
- the official Herb Witches rulebook (its base-game clarifications);
- RulesPal's FAQ, which grades each answer by source (designer ruling / rulebook / community consensus on BoardGameGeek).

| OQ | Verdict | What the sources say |
|---|---|---|
| OQ-1 | ✅ Confirmed | The English almanac lists green set 3 at 6/11/21, with no doubling: add up the green values and move the last chip that far |
| OQ-3 | ✅ Confirmed (official) | The English rulebook: yellow/purple from cards only once that book is out; an ingredient with no chips left can't be bought. Free gains from an empty supply aren't covered → keep "nothing gained" |
| OQ-5 | ❓ Not found | Neither the almanac nor the FAQ says where swapped/returned purple-effect chips go → keep "to the supply" |
| OQ-6 | ⚠ Contested | The rulebook is silent. One BGG poster relays (second-hand) that the designer said rubies are limited to the box; others track extras with tokens. Keep "unlimited" or switch to 20; your call |
| OQ-7 | ✅ Confirmed (designer ruling) | Round 9: no ingredient buying; VP are bought at 5 coins or 2 rubies each. Designer ruling (BGG, 2018): an exploded player must still choose the pot's VP **or** coin-bought VP; rubies → VP are unaffected |
| OQ-8 | ❓ Not found | Nothing official about the end of the test-tube track → keep the default |
| OQ-9 | — | House preference; the rulebook only says you may never look into the bag |
| OQ-10 | ✅ Confirmed (community + publisher rep) | Yellow-3 sets the limit **to** a value and doesn't add; it never goes above 9 and never lowers an existing limit, so it doesn't stack with the "limit 9" card |
| OQ-11 | ✅ Confirmed (community consensus) | Green-3 resolves in step B, after the bonus die; it changes your scoring space but not who rolled |
| OQ-12 | ❓ Not found | No ruling on the "extra ingredient" timing → keep the default |
| OQ-13 | — | Swedish wording only; nothing to verify |
| OQ-14 | ⚠ Default updated | Official (Herb Witches rulebook): chips drawn because of "A Second Chance" can't make your pot explode. Edge cases are unconfirmed |
| OQ-15 | ❓ Not found | No ruling on ties for the "fewest VP" card → keep "all tied players" |
| OQ-16 | ⚠ Default changed | Yellow-2 doubles only the next chip's printed value (community consensus citing the German almanac). Changed from "bonus then ×2" to "value ×2, then bonuses" |
| OQ-17 | ❓ Not found | Flask rules are general (only the last drawn white, never on an explosion) → keep "same as a normal draw" |
| OQ-18 | ✅ Confirmed | The rulebook makes simultaneous drawing optional in rounds 1–8 |
| OQ-20 | New | Added from the research (white chips can't be upgraded by F01) |

**Noted, not changed:** some English how-to guides claim a bonus-die tie goes to the player who **started closest to the centre**. Your Swedish rulebook and the FAQ say all tied players roll. RULES_SPEC keeps the rulebook version.

---

## Printed books: all 16 sides checked (photos 2026-12-17 19:23–19:25, `docs/images/ingrediensböcker/`)

| Colour | Set 1 | Set 2 | Set 3 | Set 4 |
|---|---|---|---|---|
| Blue | 5/10/19 ✅ | 5/10/19 ✅ | 4/8/14 ✅ | printed 5/10/19; owner decided **5/10/20** (OQ-19 ✅) |
| Green | 4/8/14 ✅ | 6/11/18 ✅ | **6/11/21** as printed (OQ-1 ✅; the quick reference's 18 is a misprint; move = green total × 1) | 4/8/14 ✅ |
| Red | 6/10/16 ✅ | 4/8/14 ✅ | 5/9/15 ✅ | 7/11/17 ✅ |
| Yellow | 8/12/18 ✅ | 9/13/19 ✅ | 8/12/18 ✅ | 8/12/18 ✅ |
| Purple | 9 ✅ | 12 ✅ | 10 ✅ | 11 ✅ |

Black: 2-player side 10 ✅, 3–4-player side 10 ✅. Orange: 3 ✅.
✅ = the printed book's price **and** effect match RULES_SPEC (paraphrased from the quick reference).

---

## House-rule option keys (engine `GameOptions.houseRules`, default = accepted)

| OQ | Key | Type / values | Default |
|---|---|---|---|
| OQ-3 | `gainsRequireBookInPlay` | boolean | `true` |
| OQ-5 | `returnedChipsGoTo` | `'supply' \| 'removed'` | `'supply'` |
| OQ-6 | `rubySupply` | `'unlimited' \| number` | `'unlimited'` |
| OQ-7 | `finalRoundShop` | `'vpOnly' \| 'vpAndIngredients'` | `'vpOnly'` |
| OQ-8 | `tubeOverflow` | `'stop' \| 'overflowToCauldron'` | `'stop'` |
| OQ-8 | `tubeChipsIgnoreBookAvailability` | boolean | `true` |
| OQ-9 | `showBagContents` | boolean | `true` |
| OQ-10 | `thresholdCombine` | `'max' \| 'stack'` | `'max'` |
| OQ-11 | `green3MovesScoringSpace` | boolean | `true` |
| OQ-12 | `extraIngredientTiming` | `'afterRedDecisions' \| 'beforeRedDecisions'` | `'afterRedDecisions'` |
| OQ-14 | `secondChanceFirstFiveSafe` | boolean | `true` |
| OQ-15 | `fortuneTiesAllGain` | boolean | `true` |
| OQ-16 | `doubleAppliesTo` | `'printedValue' \| 'totalDistance'` | `'printedValue'` |
| OQ-17 | `flaskOnLookaheadChips` | boolean | `true` |
| OQ-18 | `lockstepRounds1to8` | boolean | `false` |
| OQ-20 | `fortuneUpgradeWhites` | boolean | `false` |
| (rulebook) | `bonusDieTieBreak` | `'allRoll' \| 'closestStartRolls'` | `'allRoll'` |
| OQ-25 | `blackTieRequiresChip` | boolean | `false` |

OQ-13 (lilac = purple) is a translation fact, not an option.

**`tubeOverflow` values:** `'stop'` means steps past the last tube are lost. `'overflowToCauldron'` means those steps move the cauldron droplet instead. The second value was named `wrapBonusless` until 2026-12-18 and was renamed because it had never been defined.
