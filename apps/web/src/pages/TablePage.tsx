/**
 * #/table?r=…&k=… — TV mode (PLAN.md Phase 11b). A big screen joins the room
 * as a spectator: no seat, only the spectator view (no bags, look-ahead chips,
 * prompts or lockstep choices), nothing to click in the game. Landscape: every
 * cauldron large side by side, the score track, the fortune card and the
 * evaluation story. Before the start it shows the join QR code for players.
 */

import type { FortuneId } from "@brew/content";
import type { GameEvent, PlayerColor, PlayerView, PublicPlayerView } from "@brew/engine";
import { formatJoinCode, parseJoinFragment, type RoomRef } from "@brew/protocol";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { QrCode } from "../components/QrCode";
import { Button, ColorDot, Notice, Panel } from "../components/ui";
import { Cauldron } from "../game/Cauldron";
import { Chip } from "../game/Chip";
import { FortuneCard } from "../game/FortuneCard";
import { Icon } from "../game/Icon";
import { ScoreTrack } from "../game/ScoreTrack";
import { EvaluationPanel } from "../game/screen/Evaluation";
import { setSoundOn, useGameFx, useSoundOn } from "../game/screen/fx";
import {
  brewState,
  explodedNow,
  freshPlacements,
  stepMode,
  stillActive,
} from "../game/screen/model";
import { StateBadge } from "../game/screen/Opponents";
import { EndScreen, RoundBanner, Scoreboard } from "../game/screen/RoundPanels";
import { lampText } from "../game/screen/StatusBar";
import {
  appendLog,
  EMPTY_LOG,
  inEvaluation,
  type RoundLog,
  scoringOf,
  tableOf,
} from "../game/screen/table";
import { WhiteGauge } from "../game/WhiteGauge";
import { type Translate, useT } from "../i18n";
import { inviteLink } from "../lobby/model";
import { href } from "../router";
import { netModeFrom } from "../session/config";
import { useClientSnapshot, useWakeLock } from "../session/hooks";
import { type TvSession, useSession, watchRoom } from "../session/session";

/** One line on what the table is doing now. */
export function tableStatus(t: Translate, view: PlayerView): string {
  const mode = stepMode(view);
  const active = stillActive(view);
  if (mode === "lockstep")
    return t("tv.stir", {
      done: view.step?.committed.length ?? 0,
      total: active.length,
    });
  if (mode === "free") {
    if (active.length === view.players.length) return t("tv.brewing");
    if (active.length === 1) return t("game.waitingOne", { name: active[0]?.name ?? "" });
    return t("game.waiting", { count: active.length });
  }
  if (inEvaluation(view)) {
    const turn = view.step?.turn;
    const name = view.players.find((p) => p.id === turn)?.name;
    return name ? `${t("tv.scoring")} · ${t("shop.turn", { name })}` : t("tv.scoring");
  }
  return t("game.between");
}

function PlayerBoard({
  view,
  player,
  events,
  version,
  scoring,
}: {
  view: PlayerView;
  player: PublicPlayerView;
  events: readonly GameEvent[];
  version: number;
  scoring: number | "ladle" | null;
}): ReactNode {
  const { t } = useT();
  const exploding = explodedNow(events, player.id);
  return (
    <article
      aria-label={player.name}
      className="flex min-h-0 min-w-0 flex-col items-center gap-2 rounded-2xl bg-wood-900/60 p-2 text-parch-100"
      data-testid="tv-player"
    >
      <header className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1.5 font-ui text-2xl font-extrabold">
          <ColorDot color={player.color as PlayerColor} label="" size={5} />
          {player.name}
          {view.startPlayer === player.id ? (
            <span className="rounded-full bg-gold-400 px-2 text-sm text-wood-900">
              {t("game.startShort")}
            </span>
          ) : null}
        </span>
        <StateBadge state={brewState(view, player)} />
      </header>
      <div
        key={exploding ? `boom-${version}` : "calm"}
        className={`flex min-h-0 w-full flex-1 items-center justify-center [container-type:size] ${exploding ? "pot-shake" : ""}`}
      >
        <div className={`aspect-square w-[min(100cqw,100cqh)] ${player.exploded ? "pot-dim" : ""}`}>
          <Cauldron
            rim={player.color as PlayerColor}
            name={player.name}
            chips={player.cauldron}
            droplet={player.droplet}
            ratStone={player.ratStone}
            fresh={freshPlacements(events, player.id)}
            freshKey={version}
            scoring={scoring}
            ratKey={view.round}
          />
        </div>
      </div>
      <div className="w-full max-w-sm">
        <WhiteGauge total={player.whiteTotal} limit={player.threshold} />
      </div>
      <ul className="m-0 flex list-none items-center gap-4 p-0 font-ui text-2xl font-extrabold">
        <li className="flex items-center gap-1">
          <Icon name="vp" size={32} count={player.score} />
          <span aria-hidden>{player.score}</span>
        </li>
        <li className="flex items-center gap-1">
          <Icon name="ruby" size={30} label={t("game.rubies", { count: player.rubies })} />
          <span aria-hidden>{player.rubies}</span>
        </li>
        <li>
          <Icon
            name={player.flaskFull ? "flaskFull" : "flaskEmpty"}
            size={32}
            player={player.color as PlayerColor}
          />
        </li>
      </ul>
      {player.setAside.length > 0 ? (
        <section className="flex flex-wrap items-center gap-1" aria-label={t("game.setAside")}>
          {player.setAside.map((c) => (
            <Chip key={c.id} color={c.color} value={c.value} size={28} />
          ))}
        </section>
      ) : null}
    </article>
  );
}

function FullscreenButton(): ReactNode {
  const { t } = useT();
  const el = globalThis.document?.documentElement as
    | (HTMLElement & { requestFullscreen?: () => Promise<void> })
    | undefined;
  if (!el?.requestFullscreen) return null;
  return (
    <Button variant="secondary" onClick={() => void el.requestFullscreen?.().catch(() => {})}>
      {t("tv.fullscreen")}
    </Button>
  );
}

export function TableScreen({ session }: { session: TvSession }): ReactNode {
  const { t } = useT();
  const snap = useClientSnapshot(session.client);
  useWakeLock(true);
  const sound = useSoundOn();
  useGameFx(snap.version, snap.events, "all");
  const [log, setLog] = useState<RoundLog>(EMPTY_LOG);
  const [banner, setBanner] = useState<number | null>(null);
  const closeBanner = useCallback(() => setBanner(null), []);
  const logged = useRef(0);
  useEffect(() => {
    const v = snap.view;
    if (!v || logged.current === snap.version) return;
    logged.current = snap.version;
    setLog((l) => appendLog(l, snap.events, snap.version, v.step?.id ?? "", v.round));
    if (snap.events.some((e) => e.type === "roundStarted" || e.type === "gameStarted"))
      setBanner(v.round);
  }, [snap.version, snap.events, snap.view]);

  const lobby = snap.lobby;
  const view = snap.view;

  if (snap.status === "rejected")
    return (
      <div className="mx-auto max-w-xl p-6">
        <Notice tone="error">{t(`reject.${snap.rejectReason ?? "version"}`)}</Notice>
      </div>
    );
  if (!lobby)
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <p className="parchment m-0 p-6 font-ui text-2xl" role="status">
          {t("tv.connecting")}
        </p>
      </div>
    );

  if (!lobby.started || !view) {
    const link = inviteLink(session.room, session.net, globalThis.location?.href ?? "");
    return (
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center gap-6 p-6 md:flex-row">
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="gold-title m-0 text-7xl">Brygd</h1>
          <p className="m-0 font-ui text-2xl text-parch-100" role="status">
            {t("tv.lobby")}
          </p>
          <Panel title={t("tv.join")}>
            <div className="flex flex-col items-center gap-2">
              <QrCode value={link} label={t("tv.join")} size={260} />
              <p className="m-0 font-ui text-3xl font-extrabold tracking-wider text-wood-900">
                {formatJoinCode(session.room)}
              </p>
            </div>
          </Panel>
        </div>
        <Panel title={t("lobby.players", { count: lobby.players.length, max: lobby.maxPlayers })}>
          <ul className="m-0 flex list-none flex-col gap-2 p-0 font-ui text-2xl">
            {lobby.players.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <ColorDot color={p.color} label="" size={5} />
                <span className="flex-1 font-extrabold">{p.name}</span>
                <span className="text-lg">{p.ready ? t("tv.ready") : t("tv.notReady")}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    );
  }

  const table = tableOf(view);
  const finished = view.status === "finished";
  const n = view.players.length;
  return (
    <div className="flex h-dvh flex-col gap-3 p-3 lg:p-4">
      <header className="flex items-center gap-3 rounded-2xl bg-wood-900/90 px-4 py-2 text-parch-100">
        <Icon name="lamp" size={40} label={lampText(t, view.round)} />
        <h1 className="m-0 whitespace-nowrap font-display text-3xl font-normal">
          {t("game.round", { round: view.round, rounds: view.rounds })}
        </h1>
        <p className="m-0 flex-1 truncate font-ui text-xl" role="status" data-testid="tv-status">
          {finished ? t("end.title") : tableStatus(t, view)}
        </p>
        <Button variant="secondary" aria-pressed={sound} onClick={() => setSoundOn(!sound)}>
          {t(sound ? "game.soundOn" : "game.soundOff")}
        </Button>
        <FullscreenButton />
      </header>
      {snap.status === "reconnecting" ? (
        <Notice tone="warn">{t("join.reconnecting")}</Notice>
      ) : null}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[1fr_22rem]">
        {finished ? (
          <div className="mx-auto w-full max-w-2xl overflow-y-auto">
            <EndScreen
              view={view}
              table={table}
              rubyVP={{}}
              isHost={false}
              onPlayAgain={() => {}}
            />
          </div>
        ) : (
          <section
            className={`grid min-h-0 gap-3 ${n <= 2 ? "grid-cols-2" : n === 3 ? "grid-cols-3" : "grid-cols-2 xl:grid-cols-4"}`}
            aria-label={t("game.opponents")}
          >
            {view.players.map((p) => (
              <PlayerBoard
                key={p.id}
                view={view}
                player={p}
                events={snap.events}
                version={snap.version}
                scoring={scoringOf(table, p.id)}
              />
            ))}
          </section>
        )}
        <aside
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be reachable by keyboard
          tabIndex={0}
          aria-label={t("board.title")}
          className="flex min-h-0 flex-col gap-3 overflow-y-auto [&>*]:shrink-0"
        >
          {table?.fortune ? (
            <div className="mx-auto">
              <FortuneCard id={table.fortune as FortuneId} />
            </div>
          ) : null}
          <section className="parchment p-3">
            <Scoreboard players={view.players} />
            <div className="mt-3" />
            <ScoreTrack
              players={view.players.map((p) => ({
                name: p.name,
                color: p.color as PlayerColor,
                score: p.score,
              }))}
            />
          </section>
          {table && (inEvaluation(view) || finished) ? (
            <EvaluationPanel view={view} table={table} log={log} version={snap.version} />
          ) : null}
        </aside>
      </div>
      {banner === view.round && !finished ? (
        <RoundBanner view={view} table={table} onClose={closeBanner} />
      ) : null}
    </div>
  );
}

export function TablePage({ params }: { params: URLSearchParams }): ReactNode {
  const { t } = useT();
  const session = useSession();
  const net = netModeFrom(params);
  const room: RoomRef | null = parseJoinFragment(
    `/join?r=${params.get("r") ?? ""}&k=${params.get("k") ?? ""}`,
  );
  const mine =
    session?.kind === "tv" && room && session.room.roomId === room.roomId ? session : null;
  const started = useRef<string | null>(null);
  useEffect(() => {
    if (!room || mine || started.current === room.roomId) return;
    started.current = room.roomId;
    void watchRoom(room, net);
  });
  if (!room)
    return (
      <div className="mx-auto max-w-xl p-6">
        <Panel>
          <Notice tone="error">{t("tv.badLink")}</Notice>
          <a href={href("home")} className="mt-4 inline-block font-ui font-extrabold text-gold-800">
            {t("app.toHome")}
          </a>
        </Panel>
      </div>
    );
  if (!mine)
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <p className="parchment m-0 p-6 font-ui text-2xl" role="status">
          {t("tv.connecting")}
        </p>
      </div>
    );
  return <TableScreen session={mine} />;
}
