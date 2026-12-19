/**
 * Phase 11: evaluation story, shop, rubies, scoreboard and end screen, from
 * real base-pack games played with plain choices.
 */
import { basePack, STEP } from "@brew/content";
import {
  type Action,
  applyAction,
  buildRegistry,
  createGame,
  type GameEvent,
  type GameSetup,
  type GameState,
  legalActions,
  type Prompt,
  viewFor,
} from "@brew/engine";
import type { ClientSnapshot } from "@brew/net";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, translate } from "../../i18n";
import type { Session } from "../../session/session";
import { EvaluationPanel, setSkipAnimations, storyLine } from "./Evaluation";
import { GameScreen } from "./GameScreen";
import { EndScreen, RoundBanner, Scoreboard, tieNotes } from "./RoundPanels";
import {
  ChoicePanel,
  purchasesFrom,
  RubyPanel,
  type ShopKind,
  ShopPanel,
  toggleKind,
} from "./Shop";
import {
  appendLog,
  bookIdFor,
  EMPTY_LOG,
  evaluationStory,
  inEvaluation,
  type RoundLog,
  scoringOf,
  tableOf,
} from "./table";

const REG = buildRegistry([basePack]);
const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
  translate("en", key, vars);

const SETUP: GameSetup = {
  players: [
    { id: "ann", name: "Ann", color: "yellow" },
    { id: "bo", name: "Bo", color: "blue" },
  ],
  startPlayer: "ann",
  packs: ["base"],
};

function answerFor(p: Prompt): unknown {
  switch (p.kind) {
    case "chooseOne":
      return 0;
    case "chooseNumber":
      return p.min;
    case "confirm":
      return false;
    case "chooseSupplyChip":
    case "chooseChipFrom":
    case "chooseCauldronChip":
      return p.optional ? null : p.kind === "chooseChipFrom" ? p.chips[0] : null;
  }
}

/** One plain action: answer prompts, draw twice then stop, take VP, buy nothing, keep rubies. */
function plain(s: GameState): Action | null {
  for (const id of s.seatOrder) {
    const prompt = s.players[id]?.prompts[0];
    if (prompt)
      return {
        type: "answerPrompt",
        player: id,
        prompt: prompt.id,
        answer: answerFor(prompt) as never,
      };
    const acts = legalActions(s, id, REG);
    if (acts.length === 0) continue;
    const names = acts.flatMap((a) => (a.type === "step" ? [a.name] : []));
    const placed = s.players[id]?.cauldron.length ?? 0;
    if (acts.some((a) => a.type === "commit"))
      return { type: "commit", player: id, payload: placed < 2 ? "draw" : "stop" };
    if (names.includes("draw") && placed < 2) return { type: "step", player: id, name: "draw" };
    for (const [name, payload] of [
      ["stop", undefined],
      ["keepSetAside", undefined],
      ["extraDraw", 0],
      ["chooseVP", undefined],
      ["buy", []],
      ["doneRubies", undefined],
    ] as const)
      if (names.includes(name))
        return { type: "step", player: id, name, ...(payload !== undefined ? { payload } : {}) };
  }
  return null;
}

interface Run {
  state: GameState;
  /** Every update's events, as one client would get them. */
  updates: GameEvent[][];
}

function playUntil(
  state: GameState,
  until: (s: GameState) => boolean,
  updates: GameEvent[][] = [],
): Run {
  let s = state;
  for (let i = 0; i < 3000 && !until(s); i++) {
    const action = plain(s);
    if (!action) throw new Error(`stuck in ${s.step?.id}`);
    const r = applyAction(s, action, REG);
    if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
    s = r.state;
    updates.push([...r.events]);
  }
  return { state: s, updates };
}

function logOf(run: Run, viewer = "ann"): RoundLog {
  let log = EMPTY_LOG;
  run.updates.forEach((events, i) => {
    log = appendLog(log, events, i + 1, "", run.state.round);
  });
  void viewer;
  return log;
}

function snapshot(state: GameState, player: string, events: GameEvent[] = []): ClientSnapshot {
  return {
    status: "connected",
    rejectReason: null,
    seat: player,
    lobby: null,
    view: viewFor(state, player, REG),
    version: 7,
    actions: legalActions(state, player, REG),
    events,
    pending: 0,
  };
}

const session = (snap: ClientSnapshot, kind: "host" | "player" = "player"): Session =>
  ({
    kind,
    room: { roomId: "R", secret: "S" },
    net: "tabs",
    client: {
      snapshot: snap,
      subscribe: () => () => {},
      act: async () => ({ ok: true }),
      lobbyChange() {},
    },
    diagnostics: async () => ({ net: "tabs", strategies: [], peers: [], fallbacks: 0, routes: [] }),
    close() {},
  }) as unknown as Session;

afterEach(() => {
  setLanguage("sv");
  setSkipAnimations(false);
});

const atShop = () =>
  playUntil(createGame(SETUP, REG, "p11"), (s) => s.step?.id === STEP.scoreAndShop.id);

describe("table data and the round log", () => {
  it("scoring positions appear at evaluation, with the glow index", () => {
    const run = atShop();
    const view = viewFor(run.state, "ann", REG);
    expect(inEvaluation(view)).toBe(true);
    const table = tableOf(view);
    const s = table?.scoring?.["ann"];
    expect(s).toBeDefined();
    expect(scoringOf(table, "ann")).toBe(s?.space.kind === "ladle" ? "ladle" : s?.space.index);
    expect(scoringOf(tableOf(viewFor(createGame(SETUP, REG, "x"), "ann", REG)), "ann")).toBeNull();
  });

  it("the log follows steps and starts over each round", () => {
    const run = atShop();
    const log = logOf(run);
    expect(log.round).toBe(1);
    const story = evaluationStory(log);
    // Bonus die rolled by someone (the furthest unexploded pot), in section A.
    expect(story.A.some((e) => e.event.type === "custom")).toBe(true);
    const next = appendLog(log, [{ type: "roundStarted", round: 2, startPlayer: "bo" }], 99, "", 2);
    expect(next.round).toBe(2);
    expect(next.entries).toHaveLength(1);
  });

  it("story lines in words", () => {
    const view = viewFor(createGame(SETUP, REG, "x"), "ann", REG);
    const line = (event: GameEvent, step = "bonusDie") =>
      storyLine(t, view, { step, event, version: 1 });
    expect(line({ type: "vpGained", player: "bo", amount: 3 })).toBe("Bo: +3 victory points");
    expect(
      line({ type: "custom", name: "bonusDieRolled", player: "ann", data: { face: 0 } }),
    ).toMatch(/^Ann rolls the bonus die: /);
    expect(
      line(
        { type: "chipGained", player: "ann", chip: "c9", color: "orange", value: 1 },
        "scoreAndShop",
      ),
    ).toBe("Ann buys Pumpkin 1");
    expect(line({ type: "rubiesChanged", player: "ann", delta: -2 })).toBe("Ann: rubies −2");
    expect(line({ type: "stepStarted", step: "x" })).toBeNull();
  });

  it("recipe book ids for the books in play", () => {
    const view = viewFor(createGame(SETUP, REG, "x"), "ann", REG);
    expect(bookIdFor(view, "orange")).toBe("orange");
    expect(bookIdFor(view, "black")).toBe("black-2p");
    expect(bookIdFor(view, "green")).toMatch(/^green-[1-4]$/);
    expect(bookIdFor(view, "white")).toBeNull();
  });
});

describe("shop selection", () => {
  const legalSet = (purchases: ShopKind[][]) =>
    new Set(
      purchases.map((p) =>
        p
          .map((k) => `${k.color}-${k.value}`)
          .sort()
          .join("|"),
      ),
    );
  const o1: ShopKind = { color: "orange", value: 1 };
  const g1: ShopKind = { color: "green", value: 1 };
  const g2: ShopKind = { color: "green", value: 2 };
  const legal = legalSet([[], [o1], [g1], [g2], [o1, g1]]);

  it("adds a second colour, swaps a same-colour pick, removes on a second tap", () => {
    expect(toggleKind([], o1, legal)).toEqual([o1]);
    expect(toggleKind([o1], g1, legal)).toEqual([o1, g1]);
    // orange + green 2 is too expensive: green 2 alone.
    expect(toggleKind([o1], g2, legal)).toEqual([g2]);
    expect(toggleKind([o1, g1], g2, legal)).toEqual([g2]);
    expect(toggleKind([o1, g1], o1, legal)).toEqual([g1]);
  });

  it("reads purchases from the buy payloads", () => {
    expect(purchasesFrom([[], [{ color: "orange", value: 1 }], "x"])).toEqual([[], [o1]]);
    expect(purchasesFrom(undefined)).toEqual([]);
  });

  it("the shop panel offers what the host allows, at the book prices", () => {
    setLanguage("en");
    const run = atShop();
    const turn = run.state.step?.involved[run.state.step.turn] as string;
    const view = viewFor(run.state, turn, REG);
    const table = tableOf(view);
    if (!table) throw new Error("no table");
    const buy = legalActions(run.state, turn, REG).find(
      (a) => a.type === "step" && a.name === "buy",
    );
    const purchases = purchasesFrom(buy?.type === "step" ? buy.payloads : []);
    const html = renderToStaticMarkup(
      <ShopPanel
        view={view}
        table={table}
        coins={table.scoring?.[turn]?.space.coins ?? 0}
        purchases={purchases}
        coinsToVP={false}
        busy={false}
        onBuy={() => {}}
        onCoinsToVP={() => {}}
      />,
    );
    expect(html).toMatch(/Pumpkin 1.*3 coins.*left/);
    expect(html).toContain("Buy nothing");
    expect(html).toContain("Total: 0 of");
  });
});

describe("panels", () => {
  it("exploded choice, rubies, scoreboard", () => {
    setLanguage("en");
    expect(
      renderToStaticMarkup(
        <ChoicePanel coins={9} vp={2} busy={false} onVP={() => {}} onShop={() => {}} />,
      ),
    ).toContain("Shop for 9 coins");
    const rubies = renderToStaticMarkup(
      <RubyPanel rubies={3} actions={["buyDroplet", "doneRubies"]} busy={false} onAct={() => {}} />,
    );
    expect(rubies).toContain("Move the droplet one step (2 rubies)");
    expect(rubies).not.toContain("Refill the flask");
    const view = viewFor(createGame(SETUP, REG, "x"), "ann", REG);
    expect(renderToStaticMarkup(<Scoreboard players={view.players} />)).toContain("Scoreboard");
  });

  it("the round banner shows the lamp, the fortune card and rat tails", () => {
    setLanguage("en");
    const s = createGame(SETUP, REG, "x");
    const view = viewFor(s, "ann", REG);
    const html = renderToStaticMarkup(
      <RoundBanner view={view} table={tableOf(view)} onClose={() => {}} />,
    );
    expect(html).toContain("Round 1");
    expect(html).toContain("Lamp 1: nothing special");
    expect(html).toContain("To the cauldron!");
  });

  it("evaluation panel tells sections A–C with new lines animated (or not, when skipped)", () => {
    setLanguage("en");
    const run = atShop();
    const view = viewFor(run.state, "ann", REG);
    const table = tableOf(view);
    if (!table) throw new Error("no table");
    const log = logOf(run);
    const version = run.updates.length;
    const html = renderToStaticMarkup(
      <EvaluationPanel view={view} table={table} log={log} version={version} />,
    );
    expect(html).toContain("A · Bonus die");
    expect(html).toContain("rolls the bonus die");
    expect(html).toContain("C · Ruby bubbles");
    expect(html).toContain("log-line");
    setSkipAnimations(true);
    expect(
      renderToStaticMarkup(
        <EvaluationPanel view={view} table={table} log={log} version={version} />,
      ),
    ).not.toContain("log-line");
  });

  it("the game screen shows the shop to the shopper and who shops to the others", () => {
    setLanguage("en");
    const run = atShop();
    const turn = run.state.step?.involved[run.state.step.turn] as string;
    const other = turn === "ann" ? "bo" : "ann";
    const shopper = renderToStaticMarkup(
      <GameScreen session={session(snapshot(run.state, turn))} />,
    );
    expect(shopper).toMatch(/Shopping|Your pot exploded/);
    const waiting = renderToStaticMarkup(
      <GameScreen session={session(snapshot(run.state, other))} />,
    );
    expect(waiting).toContain(`${turn === "ann" ? "Ann" : "Bo"} is shopping`);
    expect(waiting).toContain("Scoring");
  });

  it("a whole game ends with the result, tie notes and play again for the host", () => {
    setLanguage("en");
    const run = playUntil(createGame(SETUP, REG, "p11-end"), (s) => s.status === "finished");
    const view = viewFor(run.state, "ann", REG);
    const table = tableOf(view);
    expect(table?.result).toHaveLength(2);
    const host = renderToStaticMarkup(
      <GameScreen session={session(snapshot(run.state, "ann"), "host")} />,
    );
    expect(host).toContain("The game is over");
    expect(host).toContain("Play again");
    expect(host).toMatch(/wins!|shared win/);
    const player = renderToStaticMarkup(
      <GameScreen session={session(snapshot(run.state, "bo"))} />,
    );
    expect(player).not.toContain("Play again");
    expect(player).toContain("The host can start a new game");
    const end = renderToStaticMarkup(
      <EndScreen
        view={view}
        table={table}
        rubyVP={{ ann: 2 }}
        isHost={false}
        onPlayAgain={() => {}}
      />,
    );
    expect(end).toContain("rubies → 2 pts");
  });

  it("tie notes: decided by the pot, or shared", () => {
    expect(
      tieNotes([
        { player: "a", score: 5, place: 1 },
        { player: "b", score: 5, place: 2 },
      ]),
    ).toEqual({ broken: true, shared: false });
    expect(
      tieNotes([
        { player: "a", score: 5, place: 1 },
        { player: "b", score: 5, place: 1 },
      ]),
    ).toEqual({ broken: false, shared: true });
  });
});
