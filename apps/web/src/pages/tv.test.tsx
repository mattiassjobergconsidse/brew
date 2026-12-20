/** Phase 11b: the TV / table screen renders the spectator view only. */
import { basePack, STEP } from "@brew/content";
import {
  applyAction,
  buildRegistry,
  createGame,
  type GameSetup,
  type GameState,
  viewFor,
} from "@brew/engine";
import type { ClientSnapshot } from "@brew/net";
import { DEFAULT_LOBBY_SETTINGS, type LobbyView } from "@brew/protocol";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, translate } from "../i18n";
import { inviteLink, tvLink } from "../lobby/model";
import { TvInvite, WatchersNote } from "../lobby/TvInvite";
import type { TvSession } from "../session/session";
import { TableScreen, tableStatus } from "./TablePage";

const REG = buildRegistry([basePack]);
const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
  translate("en", key, vars);
const ROOM = { roomId: "ABCDEFGHJK", secret: "ABCDEFGHJKMNPQRS" };

const SETUP: GameSetup = {
  players: [
    { id: "p1", name: "Ada", color: "red" },
    { id: "p2", name: "Bo", color: "blue" },
  ],
  startPlayer: "p1",
  packs: ["base"],
  options: { houseRules: { showBagContents: true } },
};

function brewing(): GameState {
  let s = createGame(SETUP, REG, "tv");
  for (let i = 0; i < 10 && s.step?.id !== STEP.brew.id; i++) {
    const id = s.seatOrder.find((p) => (s.players[p]?.prompts.length ?? 0) > 0);
    const prompt = id ? s.players[id]?.prompts[0] : undefined;
    if (!id || !prompt) break;
    const answer =
      prompt.kind === "chooseOne"
        ? 0
        : prompt.kind === "chooseNumber"
          ? prompt.min
          : prompt.kind === "confirm"
            ? false
            : null;
    const r = applyAction(s, { type: "answerPrompt", player: id, prompt: prompt.id, answer }, REG);
    if (!r.ok) throw new Error(r.error.message);
    s = r.state;
  }
  return s;
}

const lobby = (started: boolean): LobbyView => ({
  players: [
    { id: "p1", name: "Ada", color: "red", ready: true, connected: true, host: true, bot: null },
    { id: "p2", name: "Bo", color: "blue", ready: false, connected: true, host: false, bot: null },
  ],
  settings: DEFAULT_LOBBY_SETTINGS,
  started,
  minPlayers: 2,
  maxPlayers: 4,
  watchers: 1,
  successor: null,
  epoch: 0,
});

function session(snap: Partial<ClientSnapshot>): TvSession {
  const snapshot: ClientSnapshot = {
    status: "connected",
    rejectReason: null,
    seat: null,
    lobby: null,
    view: null,
    version: 4,
    actions: [],
    events: [],
    pending: 0,
    ...snap,
  };
  return {
    kind: "tv",
    room: ROOM,
    net: "tabs",
    client: { snapshot, subscribe: () => () => {} },
    diagnostics: async () => ({ net: "tabs", strategies: [], peers: [], fallbacks: 0, routes: [] }),
    close() {},
  } as unknown as TvSession;
}

afterEach(() => setLanguage("sv"));

describe("TV mode", () => {
  it("the TV link is the join link opened at #/table", () => {
    const page = "https://x.github.io/brew/#/host";
    expect(tvLink(ROOM, "p2p", page)).toBe(
      inviteLink(ROOM, "p2p", page).replace("#/join?", "#/table?"),
    );
    expect(tvLink(ROOM, "tabs", page)).toMatch(/#\/table\?r=ABCDEFGHJK&k=.*&net=tabs$/);
  });

  it("before the start: the join QR code, the code and the players", () => {
    setLanguage("en");
    const html = renderToStaticMarkup(<TableScreen session={session({ lobby: lobby(false) })} />);
    expect(html).toContain("Waiting for the game to start");
    expect(html).toContain("Scan to join as a player");
    expect(html).toContain("Ada");
    expect(html).toContain("Not ready");
  });

  it("in the game: every cauldron, the scoreboard, no controls and no secrets", () => {
    setLanguage("en");
    const s = brewing();
    const view = viewFor(s, "spectator", REG);
    expect(view.you).toBeNull();
    const html = renderToStaticMarkup(
      <TableScreen session={session({ lobby: lobby(true), view })} />,
    );
    expect(html).toContain("Round 1 of 9");
    expect(html).toContain("Everyone is brewing");
    expect(html).toContain("Ada&#x27;s cauldron");
    expect(html).toContain("Bo&#x27;s cauldron");
    expect(html).toContain("Scoreboard");
    expect(html).not.toContain('data-testid="draw"');
    expect(html).not.toContain("In your bag");
  });

  it("status line: stir the pot, waiting, scoring", () => {
    const s = brewing();
    const view = viewFor(s, "spectator", REG);
    expect(tableStatus(t, view)).toBe("Everyone is brewing");
    const stopped = applyAction(s, { type: "step", player: "p1", name: "stop" }, REG);
    if (!stopped.ok) throw new Error("stop");
    expect(tableStatus(t, viewFor(stopped.state, "spectator", REG))).toBe("Bo is still brewing");
  });

  it("invite: TV QR on request and the watcher count", () => {
    setLanguage("en");
    expect(renderToStaticMarkup(<WatchersNote count={2} />)).toContain(
      "2 TVs are showing the game",
    );
    expect(renderToStaticMarkup(<WatchersNote count={0} />)).toBe("");
    expect(renderToStaticMarkup(<TvInvite room={ROOM} net="tabs" watchers={1} />)).toContain(
      "One TV is showing the game",
    );
  });
});
