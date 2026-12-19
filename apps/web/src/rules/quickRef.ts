/**
 * The rules quick reference (PLAN.md Phase 12), in our own words from
 * docs/rules/RULES_SPEC.md — never the publisher's rulebook text. Each section
 * is a title and a few short points. Ingredient effects come from the recipe
 * books' own strings (`book.*`), shown next to these sections in the app.
 */
import type { Language } from "../i18n";

export interface RuleSection {
  /** Stable ID (for links and tests). */
  readonly id: string;
  readonly title: string;
  readonly points: readonly string[];
}

const SV: readonly RuleSection[] = [
  {
    id: "goal",
    title: "Målet",
    points: [
      "Brygg i nio rundor och samla flest segerpoäng.",
      "Varje runda drar du ingredienser ur din påse och lägger dem i kitteln. Ju längre kitteln räcker, desto mer får du – men för många smällbär får grytan att explodera.",
    ],
  },
  {
    id: "round",
    title: "En runda",
    points: [
      "Lampan: rundans särskilda händelse. Alrunan kommer in i spelet i runda 2, spökessensen i runda 3, alla får ett smällbär 1 i runda 6, och runda 9 är sista rundan.",
      "Spådomskortet: ett nytt kort varje runda. Vissa gäller direkt, andra under rundan eller i slutet av den.",
      "Råttorna (från runda 2), sedan bryggningen och till sist värderingen A–F.",
      "När rundan är slut går alla chips tillbaka i påsarna, tillsammans med det du köpt. Startspelaren går vidare till nästa spelare.",
    ],
  },
  {
    id: "rats",
    title: "Råttor",
    points: [
      "Från runda 2 får alla som ligger efter ledaren råttsvansar: lika många som svansarna på poängbanan mellan sin egen poäng och ledarens.",
      "Råttstenen läggs så många bubblor framför droppen, och rundans första chip räknas därifrån.",
    ],
  },
  {
    id: "brew",
    title: "Bryggning",
    points: [
      "Alla brygger samtidigt i sin egen takt. Dra ett chip i taget och lägg det lika många bubblor fram som dess värde, räknat från förra chipet (det första räknas från droppen eller råttstenen).",
      "Efter varje chip väljer du: dra igen eller stanna. Du får stanna när du vill.",
      "Grytan exploderar när smällbären (de vita) tillsammans är värda mer än gränsen, normalt 7. Det chip som fick den att explodera ligger kvar, men du får inte dra mer. Andra färger räknas aldrig.",
      "Flaskan: har du just dragit ett smällbär som inte fick grytan att explodera får du lägga tillbaka det i påsen om flaskan är full. Då töms flaskan.",
      "Hamnar sista chipet på eller förbi sista bubblan räknas sleven: 35 mynt och 15 segerpoäng.",
    ],
  },
  {
    id: "stir",
    title: "Rör i grytan",
    points: [
      "I runda 9 (och i alla rundor om ni valt den husregeln) drar alla samtidigt: var och en väljer dra eller stanna, och chipsen visas när alla har valt.",
      "Ingen vinner på att vänta och se vad de andra gör.",
    ],
  },
  {
    id: "eval",
    title: "Värdering A–F",
    points: [
      "Poängbubblan är bubblan direkt efter ditt sista chip. Den visar mynt, segerpoäng och ibland en rubin.",
      "A · Bonustärningen: den som kommit längst utan att explodera slår (vid lika slår alla de). Alla som når sleven utan att explodera slår också.",
      "B · Ingredienseffekter: svart, grön och lila enligt receptböckerna, i turordning. Gäller även exploderade grytor.",
      "C · Rubin: visar poängbubblan en rubin får du en, även om grytan exploderade.",
      "D · Segerpoäng från poängbubblan.",
      "E · Handla för poängbubblans mynt: ett chip, eller två chips i olika färger. Mynt som blir över försvinner.",
      "F · Rubiner: för 2 rubiner flyttar du droppen ett steg (det gäller resten av spelet) eller fyller flaskan. Så många gånger du har råd.",
    ],
  },
  {
    id: "explode",
    title: "Om grytan exploderar",
    points: [
      "Du väljer antingen segerpoängen (D) eller att handla (E), inte båda.",
      "Du slår aldrig bonustärningen, men rubiner och ingredienseffekter får du ändå.",
    ],
  },
  {
    id: "end",
    title: "Slutet",
    points: [
      "I runda 9 blir mynten segerpoäng: 5 mynt ger 1 poäng. Era husregler avgör om man också får köpa ingredienser.",
      "När spelet slutar ger varje par rubiner 1 segerpoäng.",
      "Flest poäng vinner. Vid lika vinner den som kom längst i grytan i sista rundan; är det också lika delar ni segern.",
    ],
  },
];

const EN: readonly RuleSection[] = [
  {
    id: "goal",
    title: "The goal",
    points: [
      "Brew for nine rounds and collect the most victory points.",
      "Each round you draw ingredients from your bag into your cauldron. The further your pot gets, the more you earn – but too many snapberries make it explode.",
    ],
  },
  {
    id: "round",
    title: "A round",
    points: [
      "The lamp: the round's special event. The mandrake enters play in round 2, the ghost essence in round 3, everyone gains a snapberry 1 in round 6, and round 9 is the final round.",
      "The fortune card: a new card every round. Some apply at once, others during the round or at its end.",
      "The rats (from round 2), then brewing, and finally scoring A–F.",
      "When the round ends, all chips go back into the bags along with anything bought. The start player passes to the next player.",
    ],
  },
  {
    id: "rats",
    title: "Rats",
    points: [
      "From round 2, everyone behind the leader gets rat tails: as many as the tails on the score track between their score and the leader's.",
      "The rat stone goes that many bubbles ahead of the droplet, and the round's first chip counts from there.",
    ],
  },
  {
    id: "brew",
    title: "Brewing",
    points: [
      "Everyone brews at the same time, at their own pace. Draw one chip at a time and place it as many bubbles on as its value, counting from the previous chip (the first counts from the droplet or the rat stone).",
      "After each chip you choose: draw again or stop. You may stop whenever you like.",
      "The pot explodes when the snapberries (the white chips) together are worth more than the limit, normally 7. The chip that made it explode stays, but you can't draw any more. Other colours never count.",
      "The flask: if you just drew a snapberry that didn't make the pot explode, you may put it back in the bag if your flask is full. The flask then empties.",
      "If your last chip lands on or past the last bubble, the ladle scores: 35 coins and 15 victory points.",
    ],
  },
  {
    id: "stir",
    title: "Stir the pot",
    points: [
      "In round 9 (and every round if you chose that house rule) everyone draws at once: each player chooses draw or stop, and the chips are shown when everyone has chosen.",
      "Nobody gains by waiting to see what the others do.",
    ],
  },
  {
    id: "eval",
    title: "Scoring A–F",
    points: [
      "Your scoring bubble is the bubble right after your last chip. It shows coins, victory points and sometimes a ruby.",
      "A · Bonus die: whoever got furthest without exploding rolls (all of them on a tie). Everyone who reaches the ladle without exploding rolls too.",
      "B · Ingredient effects: black, green and purple as the recipe books say, in turn order. Exploded pots get them too.",
      "C · Ruby: if your scoring bubble shows a ruby you gain one, even if your pot exploded.",
      "D · Victory points from the scoring bubble.",
      "E · Shop with the scoring bubble's coins: one chip, or two chips of different colours. Leftover coins are lost.",
      "F · Rubies: for 2 rubies you move your droplet one step (it stays for the rest of the game) or refill your flask. As often as you can afford.",
    ],
  },
  {
    id: "explode",
    title: "If your pot explodes",
    points: [
      "You choose either the victory points (D) or shopping (E), not both.",
      "You never roll the bonus die, but you still get rubies and ingredient effects.",
    ],
  },
  {
    id: "end",
    title: "The end",
    points: [
      "In round 9 coins become victory points: 5 coins give 1 point. Your house rules decide whether you may also buy ingredients.",
      "When the game ends, every two rubies give 1 victory point.",
      "Most points wins. On a tie, whoever got furthest in their pot in the final round wins; if that's equal too, you share the win.",
    ],
  },
];

export const QUICK_REFERENCE: Readonly<Record<Language, readonly RuleSection[]>> = {
  sv: SV,
  en: EN,
};
