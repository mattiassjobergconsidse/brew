/**
 * Phase 10: the game screen's model and components, rendered from real engine
 * states (base pack) and checked for what the player can see and do.
 */
import { basePack, STEP, TOPIC } from "@brew/content";
import {
  type Action,
  applyAction,
  buildRegistry,
  createGame,
  type GameEvent,
  type GameSetup,
  type GameState,
  legalActions,
  type PlayerView,
  type Prompt,
  viewFor,
} from "@brew/engine";
import type { ClientSnapshot } from "@brew/net";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, translate } from "../../i18n";
import type { Session } from "../../session/session";
import { ControlBar, SetAsideTray } from "./Controls";
import { soundsFor } from "./fx";
import { GameScreen } from "./GameScreen";
import {
  brewControls,
  brewState,
  cauldronChoices,
  chipLookup,
  explodedNow,
  fortuneTopic,
  freshPlacements,
  kindsIn,
  openPrompt,
  opponentsOf,
  stepMode,
  stillActive,
  supplyChoices,
} from "./model";
import { OpponentStrip } from "./Opponents";
import { PromptSheet } from "./PromptSheet";
import { optionLabel, promptCopy } from "./prompts";
import { lampText } from "./StatusBar";
import { ExtraIngredientPanel, OtherStepPanel, StirBanner, WaitingBanner } from "./StepPanels";

const REG = buildRegistry([basePack]);
const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
  translate("en", key, vars);

function setup(players = 2, lockstep = false): GameSetup {
  const all: GameSetup["players"] = [
    { id: "ann", name: "Ann", color: "yellow" },
    { id: "bo", name: "Bo", color: "blue" },
    { id: "cy", name: "Cy", color: "green" },
  ];
  return {
    players: all.slice(0, players),
    startPlayer: "ann",
    packs: ["base"],
    options: { houseRules: { lockstepRounds1to8: lockstep } },
  };
}

/** Answer fortune prompts with the first option until brewing starts. */
function toBrewing(state: GameState): GameState {
  let s = state;
  for (let guard = 0; guard < 20 && s.step && !s.step.id.startsWith("brew"); guard++) {
    const player = s.seatOrder.find((p) => (s.players[p]?.prompts.length ?? 0) > 0);
    if (!player) break;
    const prompt = s.players[player]?.prompts[0] as Prompt;
    const answer =
      prompt.kind === "chooseOne" || prompt.kind === "chooseNumber"
        ? prompt.kind === "chooseNumber"
          ? prompt.min
          : 0
        : prompt.kind === "confirm"
          ? false
          : null;
    s = must(s, { type: "answerPrompt", player, prompt: prompt.id, answer });
  }
  return s;
}

function must(state: GameState, action: Action): GameState {
  const r = applyAction(state, action, REG);
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return r.state;
}

function withEvents(state: GameState, action: Action): { state: GameState; events: GameEvent[] } {
  const r = applyAction(state, action, REG);
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`);
  return { state: r.state, events: [...r.events] };
}

const freeGame = () => toBrewing(createGame(setup(), REG, "phase10"));

function snapshotFor(state: GameState, player: string, events: GameEvent[] = []): ClientSnapshot {
  return {
    status: "connected",
    rejectReason: null,
    seat: player,
    lobby: null,
    view: viewFor(state, player, REG),
    version: 3,
    actions: legalActions(state, player, REG),
    events,
    pending: 0,
  };
}

function fakeSession(snapshot: ClientSnapshot): Session {
  return {
    kind: "player",
    room: { roomId: "ROOM", secret: "SECRET" },
    net: "tabs",
    client: {
      snapshot,
      subscribe: () => () => {},
      act: async () => ({ ok: true }),
    },
    diagnostics: async () => ({ net: "tabs", strategies: [], peers: [], fallbacks: 0, routes: [] }),
    close() {},
  } as unknown as Session;
}

afterEach(() => setLanguage("sv"));

describe("model", () => {
  it("free brewing: draw and stop come from the legal actions", () => {
    const s = freeGame();
    expect(s.step?.id).toBe(STEP.brew.id);
    const view = viewFor(s, "ann", REG);
    expect(stepMode(view)).toBe("free");
    const c = brewControls(legalActions(s, "ann", REG));
    expect(c).toMatchObject({ draw: true, stop: true, flask: false, commit: [] });
    expect(stillActive(view).map((p) => p.id)).toEqual(["ann", "bo"]);
    expect(brewState(view, view.players[0] as never)).toBe("brewing");
  });

  it("a draw lands in the cauldron and is reported as fresh", () => {
    const { state, events } = withEvents(freeGame(), { type: "step", player: "ann", name: "draw" });
    const fresh = freshPlacements(events, "ann");
    expect(fresh).toHaveLength(1);
    const view = viewFor(state, "bo", REG);
    expect(view.players[0]?.cauldron.map((c) => c.index)).toContain(fresh[0]);
    expect(freshPlacements(events, "bo")).toEqual([]);
    expect(chipLookup(view, events).size).toBeGreaterThan(0);
  });

  it("stopping marks the player done and leaves the others brewing", () => {
    const s = must(freeGame(), { type: "step", player: "ann", name: "stop" });
    const view = viewFor(s, "ann", REG);
    expect(stillActive(view).map((p) => p.id)).toEqual(["bo"]);
    expect(brewState(view, view.players[0] as never)).toBe("stopped");
    expect(brewControls(legalActions(s, "ann", REG)).draw).toBe(false);
  });

  it("an explosion is detected from the events and shown as exploded", () => {
    let s = freeGame();
    let exploded: GameEvent[] = [];
    for (let i = 0; i < 40 && !s.players["ann"]?.exploded; i++) {
      const r = withEvents(s, { type: "step", player: "ann", name: "draw" });
      s = r.state;
      exploded = r.events;
      const p = s.players["ann"]?.prompts[0];
      if (p)
        s = must(s, {
          type: "answerPrompt",
          player: "ann",
          prompt: p.id,
          answer: p.kind === "confirm" ? false : null,
        });
    }
    expect(s.players["ann"]?.exploded).toBe(true);
    expect(explodedNow(exploded, "ann")).toBe(true);
    const view = viewFor(s, "bo", REG);
    expect(brewState(view, view.players[0] as never)).toBe("exploded");
    expect(soundsFor(exploded, "ann")).toContain("explode");
    expect(soundsFor(exploded, "ann")).not.toContain("plop");
  });

  it("lockstep: commits instead of draw/stop actions; who committed is public", () => {
    const s = toBrewing(createGame(setup(2, true), REG, "phase10"));
    expect(s.step?.id).toBe(STEP.brewLockstep.id);
    expect(stepMode(viewFor(s, "ann", REG))).toBe("lockstep");
    expect(brewControls(legalActions(s, "ann", REG)).commit).toEqual(["draw", "stop"]);
    const after = must(s, { type: "commit", player: "ann", payload: "draw" });
    const view = viewFor(after, "bo", REG);
    expect(view.step?.committed).toEqual(["ann"]);
    expect(brewState(view, view.players[0] as never)).toBe("committed");
    // Bo commits: the tick resolves and both see the chip.
    const r = withEvents(after, { type: "commit", player: "bo", payload: "draw" });
    expect(freshPlacements(r.events, "ann")).toHaveLength(1);
    expect(freshPlacements(r.events, "bo")).toHaveLength(1);
  });

  it("opponents are listed in seat order after the viewer", () => {
    const s = toBrewing(createGame(setup(3), REG, "seats"));
    expect(opponentsOf(viewFor(s, "bo", REG)).map((p) => p.id)).toEqual(["cy", "ann"]);
  });

  it("supply and cauldron choices follow the prompt filter", () => {
    const view = viewFor(freeGame(), "ann", REG);
    const greens = supplyChoices(view, { colors: ["green"] });
    expect(greens.length).toBeGreaterThan(0);
    expect(greens.every((k) => k.color === "green" && k.count > 0)).toBe(true);
    expect(cauldronChoices(view, {})).toEqual([]);
    expect(kindsIn({ "white-2": 1, "orange-1": 0, "white-1": 4 })).toEqual([
      { color: "white", value: 1, count: 4 },
      { color: "white", value: 2, count: 1 },
    ]);
  });

  it("parses fortune prompt topics", () => {
    expect(fortuneTopic("F05-rats-blessing/choice")).toEqual({
      card: "F05-rats-blessing",
      question: "choice",
    });
    expect(fortuneTopic(TOPIC.blue1Choose)).toBeNull();
  });
});

describe("prompt wording", () => {
  const prompt = (topic: string, spec: Partial<Prompt> = {}): Prompt =>
    ({
      id: "p1",
      kind: "confirm",
      owner: { kind: "system", handler: "dropletTarget" },
      topic,
      data: null,
      ...spec,
    }) as Prompt;

  it("every content prompt topic has its own title", () => {
    const fallback = t("prompt.title");
    const topics: string[] = [
      ...Object.values(TOPIC).flatMap((v) => (typeof v === "string" ? [v] : [])),
      "droplet/target",
      TOPIC.fortune("F05-rats-blessing", "choice"),
      TOPIC.fortune("F01-lucky-deal", "upgrade"),
      TOPIC.fortune("F07-good-start", "forgo"),
      TOPIC.fortune("F23-explosion-gift", "chip"),
    ];
    for (const topic of topics) {
      const copy = promptCopy(t, prompt(topic));
      expect(copy.title, topic).not.toBe(fallback);
    }
    expect(promptCopy(t, prompt("unknown/topic")).title).toBe(fallback);
  });

  it("option labels: colours as ingredients, known words, numbers, zero as none", () => {
    const p = prompt(TOPIC.purple2Exchange, { kind: "chooseOne", options: [0, 1, 2] } as never);
    expect(optionLabel(t, p, 0)).toBe("None");
    expect(optionLabel(t, p, 2)).toBe("2");
    expect(optionLabel(t, prompt(TOPIC.green2Pick), "green")).toBe("Garden spider");
    expect(optionLabel(t, prompt(TOPIC.secondChanceDecide), "restart")).toBe("Start again");
    expect(optionLabel(t, prompt("x"), "mystery")).toBe("mystery");
  });
});

describe("components", () => {
  const view = (): PlayerView => viewFor(freeGame(), "ann", REG);

  it("renders the game table for a brewing player", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(
      <GameScreen session={fakeSession(snapshotFor(freeGame(), "ann"))} />,
    );
    expect(html).toContain("Round 1 of 9");
    expect(html).toContain(">Draw<");
    expect(html).toContain(">Stop<");
    expect(html).toContain("Show Bo&#x27;s cauldron");
    expect(html).toContain("Ann&#x27;s cauldron");
    expect(html).toContain("Snapberries 0 of 7");
  });

  it("shows the waiting state once you've stopped", () => {
    setLanguage("en");
    const s = must(freeGame(), { type: "step", player: "ann", name: "stop" });
    const html = renderToStaticMarkup(<GameScreen session={fakeSession(snapshotFor(s, "ann"))} />);
    expect(html).toContain("Bo is still brewing");
    expect(html).toContain("You have stopped drawing.");
    expect(html).not.toContain(">Draw<");
  });

  it("lockstep shows the stir banner and the commit count", () => {
    setLanguage("en");
    const s = must(toBrewing(createGame(setup(2, true), REG, "phase10")), {
      type: "commit",
      player: "bo",
      payload: "stop",
    });
    const html = renderToStaticMarkup(<GameScreen session={fakeSession(snapshotFor(s, "ann"))} />);
    expect(html).toContain("Stir the pot!");
    expect(html).toContain("1 of 2 have chosen");
    expect(html).toContain("Has chosen");
  });

  it("an open prompt replaces the controls", () => {
    setLanguage("en");
    const s = freeGame();
    const snap = snapshotFor(s, "ann");
    const p: Prompt = {
      id: "p9",
      kind: "confirm",
      owner: { kind: "effect", effect: "yellow-1" },
      topic: TOPIC.yellow1ReturnWhite,
      data: null,
    };
    const html = renderToStaticMarkup(
      <GameScreen
        session={fakeSession({ ...snap, actions: [{ type: "answerPrompt", prompt: p }] })}
      />,
    );
    expect(html).toContain("Mandrake: put the snapberry back?");
    expect(html).toContain("Yes, into the bag");
    expect(html).not.toContain(">Draw<");
    expect(openPrompt([{ type: "answerPrompt", prompt: p }])).toBe(p);
  });

  it("prompt sheet: one UI per prompt kind", () => {
    setLanguage("en");
    const v = view();
    const chips = new Map([["c1", { id: "c1", color: "red" as const, value: 1 as const }]]);
    const render = (spec: Partial<Prompt>, topic = "x") =>
      renderToStaticMarkup(
        <PromptSheet
          prompt={
            { id: "p", owner: { kind: "step", step: "s" }, topic, data: null, ...spec } as Prompt
          }
          view={v}
          chips={chips}
          busy={false}
          onAnswer={() => {}}
        />,
      );
    expect(
      render({ kind: "chooseChipFrom", chips: ["c1"], optional: true }, TOPIC.blue1Choose),
    ).toContain("Fly agaric 1");
    expect(render({ kind: "chooseNumber", min: 0, max: 3 })).toContain(">3<");
    expect(
      render({ kind: "chooseOne", options: ["continue", "restart"] }, TOPIC.secondChanceDecide),
    ).toContain("Start again");
    expect(
      render({ kind: "chooseSupplyChip", filter: { values: [2] }, optional: false }),
    ).toContain("×");
    expect(render({ kind: "chooseCauldronChip", filter: {}, optional: true })).toContain("None");
    const fortune = render(
      { kind: "chooseOne", options: ["vp", "removeWhite"] },
      "F18-in-good-time/choice",
    );
    expect(fortune).toContain(t("fortune.F18-in-good-time.name"));
    expect(fortune).toContain("Pick an option");
  });

  it("controls follow the legal actions", () => {
    setLanguage("en");
    const off = renderToStaticMarkup(
      <ControlBar
        controls={{
          draw: false,
          stop: true,
          flask: false,
          snapBack: true,
          returnable: [],
          commit: [],
        }}
        busy={false}
        lockstep={false}
        chosen={null}
        bagSize={0}
        flaskFull
        onDraw={() => {}}
        onStop={() => {}}
        onFlask={() => {}}
        onSnapBack={() => {}}
      />,
    );
    expect(off).toContain("The bag is empty");
    expect(off).toContain("Back in the bag");
    expect(off).toMatch(/<button[^>]*disabled=""[^>]*aria-pressed|<button[^>]*disabled=""/);
    const tray = renderToStaticMarkup(
      <SetAsideTray
        chips={[{ id: "r", color: "red", value: 2 }]}
        returnable={["r"]}
        busy={false}
        onReturn={() => {}}
        onPlace={() => {}}
      />,
    );
    expect(tray).toContain("Put Fly agaric 2 in the bag");
    expect(tray).toContain("Place Fly agaric 2");
  });

  it("banners and step panels", () => {
    setLanguage("en");
    expect(renderToStaticMarkup(<WaitingBanner names={["Bo", "Cy"]} />)).toContain(
      "2 players still brewing",
    );
    expect(renderToStaticMarkup(<StirBanner done={1} total={3} chosen="draw" />)).toContain(
      "You chose to draw.",
    );
    expect(
      renderToStaticMarkup(
        <ExtraIngredientPanel counts={[0, 1, 2]} busy={false} title="X" onDraw={() => {}} />,
      ),
    ).toContain("Draw 2");
    const other = renderToStaticMarkup(
      <OtherStepPanel
        actions={[
          { type: "step", name: "chooseVP" },
          { type: "step", name: "buy", payloads: [[], [{ color: "orange", value: 1 }]] },
          { type: "step", name: "buyDroplet" },
        ]}
        chips={new Map()}
        busy={false}
        onAct={() => {}}
      />,
    );
    expect(other).toContain("Take victory points");
    expect(other).toContain("Buy nothing");
    expect(other).toContain("Buy: Pumpkin 1");
    expect(other).toContain("Move the droplet (2 rubies)");
  });

  it("the opponent strip shows each opponent's state", () => {
    setLanguage("en");
    const s = must(freeGame(), { type: "step", player: "bo", name: "stop" });
    const v = viewFor(s, "ann", REG);
    const html = renderToStaticMarkup(
      <OpponentStrip view={v} players={opponentsOf(v)} events={[]} version={1} onOpen={() => {}} />,
    );
    expect(html).toContain("Show Bo&#x27;s cauldron");
    expect(html).toContain(">Done<");
  });

  it("the lamp text names each round's effect", () => {
    expect(lampText(t, 1)).toBe("Lamp 1: nothing special");
    expect(lampText(t, 2)).toBe("Lamp 2: Mandrake enters play");
    expect(lampText(t, 6)).toBe("Lamp 6: everyone gains a Snapberry 1");
    expect(lampText(t, 9)).toContain("final round");
  });
});
