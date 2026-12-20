/**
 * The game table (PLAN.md Phase 10, STYLE_GUIDE §9): status bar, the live
 * opponent strip, your cauldron with the white gauge, and the controls for the
 * current step. Renders the client snapshot only; the host decides what's legal.
 * Tablets and landscape get a side panel with the score track, fortune card
 * and bag; on phones they are in the menu sheet.
 */
import { ACTION, type FortuneId, STEP } from "@brew/content";
import type { Json, PlayerColor, PlayerId, PublicPlayerView } from "@brew/engine";
import type { IntentResult } from "@brew/net";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SettingsPanel } from "../../components/SettingsPanel";
import { Button, Notice } from "../../components/ui";
import { useDialog } from "../../components/useDialog";
import { GameHouseRules, GameIngredients, QuickReference } from "../../help/Help";
import { addBought, takeBought } from "../../history/bought";
import { recordOf, saveGame } from "../../history/history";
import { hasKey, useT } from "../../i18n";
import { DiagnosticsPanel } from "../../lobby/DiagnosticsPanel";
import { TvInvite } from "../../lobby/TvInvite";
import { useClientSnapshot, useLeaveWarning, useWakeLock } from "../../session/hooks";
import type { Session } from "../../session/session";
import { vibrate } from "../../settings/settings";
import { Cauldron } from "../Cauldron";
import { Chip } from "../Chip";
import { FortuneCard } from "../FortuneCard";
import { ScoreTrack } from "../ScoreTrack";
import { WhiteGauge } from "../WhiteGauge";
import { ControlBar, SetAsideTray } from "./Controls";
import { EvaluationPanel } from "./Evaluation";
import { useGameFx } from "./fx";
import {
  brewControls,
  type Commit,
  chipLookup,
  explodedNow,
  freshPlacements,
  kindsIn,
  openPrompt,
  opponentsOf,
  otherActions,
  stepMode,
  stillActive,
} from "./model";
import { OpponentDialog, OpponentStrip } from "./Opponents";
import { PromptSheet } from "./PromptSheet";
import { EndScreen, RoundBanner, Scoreboard } from "./RoundPanels";
import { ChoicePanel, purchasesFrom, RubyPanel, ShopPanel } from "./Shop";
import { StatusBar } from "./StatusBar";
import {
  ExtraIngredientPanel,
  OtherStepPanel,
  RedDecisionsPanel,
  StirBanner,
  WaitingBanner,
} from "./StepPanels";
import { appendLog, EMPTY_LOG, inEvaluation, type RoundLog, scoringOf, tableOf } from "./table";

function SidePanel({
  players,
  fortune,
  bag,
}: {
  players: readonly PublicPlayerView[];
  fortune: FortuneId | null;
  bag: Readonly<Record<string, number>> | null;
}): ReactNode {
  const { t } = useT();
  return (
    <div className="flex flex-col gap-3">
      {fortune ? (
        <div className="mx-auto">
          <FortuneCard id={fortune} />
        </div>
      ) : null}
      <section className="parchment p-3">
        <h2 className="m-0 mb-2 font-display text-xl font-normal text-wood-900">
          {t("board.title")}
        </h2>
        <Scoreboard players={players} />
        <div className="mt-3" />
        <ScoreTrack
          players={players.map((p) => ({
            name: p.name,
            color: p.color as PlayerColor,
            score: p.score,
          }))}
        />
      </section>
      {bag ? (
        <section className="parchment p-3" aria-label={t("game.bagTitle")}>
          <h2 className="m-0 mb-2 font-display text-xl font-normal text-wood-900">
            {t("game.bagTitle")}
          </h2>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {kindsIn(bag).map((k) => (
              <li key={`${k.color}-${k.value}`} className="flex items-center gap-0.5 font-ui">
                <Chip color={k.color} value={k.value} size={32} shadow={false} />
                <span>×{k.count}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function GameScreen({ session }: { session: Session }): ReactNode {
  const { t } = useT();
  const snap = useClientSnapshot(session.client);
  const isHost = session.kind === "host";
  const wakeLock = useWakeLock(true);
  useLeaveWarning(isHost);
  const view = snap.view;
  const meId = snap.seat;
  const { shaking } = useGameFx(snap.version, snap.events, meId);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [noteClosed, setNoteClosed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const menuClose = useDialog<HTMLButtonElement>(menuOpen, () => setMenuOpen(false));
  const helpClose = useDialog<HTMLButtonElement>(helpOpen, () => setHelpOpen(false));
  const [enlarged, setEnlarged] = useState<PlayerId | null>(null);
  const [chosen, setChosen] = useState<{ key: string; choice: Commit } | null>(null);
  const [log, setLog] = useState<RoundLog>(EMPTY_LOG);
  const [banner, setBanner] = useState<number | null>(null);
  const closeBanner = useCallback(() => setBanner(null), []);

  // Keep this round's events for the evaluation story; open the banner when a round starts.
  // A short buzz when it's your move outside brewing (a question, the shop, rubies).
  const nudgeKey = (() => {
    const p = openPrompt(snap.actions);
    if (p) return `prompt-${p.id}`;
    const brewingOnly: readonly string[] = [
      ACTION.draw,
      ACTION.stop,
      ACTION.useFlask,
      ACTION.snapBack,
      ACTION.returnSetAside,
    ];
    const step = otherActions(snap.actions).filter((a) => !brewingOnly.includes(a.name));
    return step.length > 0 ? `step-${snap.view?.round}-${snap.view?.step?.id}` : null;
  })();
  useEffect(() => {
    if (nudgeKey) vibrate(30);
  }, [nudgeKey]);

  const logged = useRef(0);
  const logRef = useRef<RoundLog>(EMPTY_LOG);
  useEffect(() => {
    const v = snap.view;
    if (!v || logged.current === snap.version) return;
    logged.current = snap.version;
    const next = appendLog(logRef.current, snap.events, snap.version, v.step?.id ?? "", v.round);
    logRef.current = next;
    setLog(next);
    // What this player bought, for the game history (Phase 18).
    for (const e of next.entries)
      if (
        e.version === snap.version &&
        e.step === STEP.scoreAndShop.id &&
        e.event.type === "chipGained" &&
        e.event.player === snap.seat
      )
        addBought(session.room.roomId, e.event.color);
    if (snap.events.some((e) => e.type === "roundStarted" || e.type === "gameStarted"))
      setBanner(v.round);
  }, [snap.version, snap.events, snap.view, snap.seat, session.room.roomId]);

  // Save the finished game in this device's history, once (Phase 18).
  const saved = useRef<string | null>(null);
  useEffect(() => {
    const v = snap.view;
    if (v?.status !== "finished" || session.kind === "tv") return;
    const record = recordOf(
      session.room.roomId,
      v,
      tableOf(v),
      snap.lobby?.players ?? [],
      takeBought(session.room.roomId),
      Date.now(),
    );
    if (saved.current === record.id) return;
    saved.current = record.id;
    void saveGame(record).catch(() => {});
  }, [snap.view, snap.lobby, session.kind, session.room.roomId]);

  const act = useCallback(
    (p: Promise<IntentResult>) =>
      void p.then((r) => {
        if (r.ok) return setError(null);
        // Engine errors in the player's language; anything else as sent.
        const key = `error.${r.error?.code ?? ""}`;
        setError(hasKey(key) ? t(key) : (r.error?.message ?? "?"));
      }),
    [t],
  );
  const step = useCallback(
    (name: string, payload?: Json) =>
      act(
        session.client.act({
          type: "step",
          player: meId ?? "",
          name,
          ...(payload !== undefined ? { payload } : {}),
        }),
      ),
    [act, session.client, meId],
  );

  const chips = useMemo(
    () => (view ? chipLookup(view, snap.events) : new Map()),
    [view, snap.events],
  );
  const tickKey = view?.step ? `${view.round}:${view.step.id}:${view.step.tick}` : "";
  // A new tick clears the local lockstep choice.
  useEffect(() => {
    setChosen((c) => (c && c.key !== tickKey ? null : c));
  }, [tickKey]);

  if (!view || !meId) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <p className="parchment m-0 p-6 font-ui text-lg" role="status">
          {t("join.connecting")}
        </p>
      </div>
    );
  }

  const me = view.players.find((p) => p.id === meId) ?? null;
  const opponents = opponentsOf(view);
  const mode = stepMode(view);
  const controls = brewControls(snap.actions);
  const prompt = openPrompt(snap.actions);
  const busy = snap.pending > 0;
  const table = tableOf(view);
  const finished = view.status === "finished";
  const fortune = (table?.fortune ?? null) as FortuneId | null;
  const evaluating = inEvaluation(view) && table !== null;
  const names = otherActions(snap.actions).map((a) => a.name);
  const myScoring = table?.scoring?.[meId] ?? null;
  const bag = view.you?.bag ?? null;
  // Others still busy: unfinished in this step, or answering a prompt (e.g. a fortune card's).
  const turn = view.step?.turn ?? null;
  const waitingOn = view.players.filter(
    (p) =>
      p.id !== meId &&
      (p.hasOpenPrompt || (turn ? p.id === turn : stillActive(view).some((q) => q.id === p.id))),
  );
  const iAmActive = stillActive(view).some((p) => p.id === meId);
  const brewing = mode === "free" || mode === "lockstep";
  const enlargedPlayer = view.players.find((p) => p.id === enlarged) ?? null;

  const commit = (choice: Commit) => {
    setChosen({ key: tickKey, choice });
    act(session.client.act({ type: "commit", player: meId, payload: choice }));
  };

  // ── The bottom area: what this player does now ──
  let actionArea: ReactNode;
  const tray = me ? (
    <SetAsideTray
      chips={me.setAside}
      returnable={controls.returnable}
      busy={busy}
      onReturn={(c) => step(ACTION.returnSetAside, c)}
      {...(mode === "redDecisions" && iAmActive
        ? { onPlace: (c: string) => step(ACTION.placeSetAside, c) }
        : {})}
    />
  ) : null;
  if (view.status === "finished") {
    const rubyVP: Record<string, number> = {};
    for (const e of log.entries)
      if (e.step === STEP.gameEnd.id && e.event.type === "vpGained")
        rubyVP[e.event.player] = (rubyVP[e.event.player] ?? 0) + e.event.amount;
    actionArea = (
      <EndScreen
        view={view}
        table={table}
        rubyVP={rubyVP}
        isHost={isHost}
        onPlayAgain={() => session.client.lobbyChange({ kind: "playAgain" })}
      />
    );
  } else if (prompt) {
    actionArea = (
      <PromptSheet
        prompt={prompt}
        view={view}
        chips={chips}
        busy={busy}
        onAnswer={(answer) =>
          act(session.client.act({ type: "answerPrompt", player: meId, prompt: prompt.id, answer }))
        }
      />
    );
  } else if (brewing && me && iAmActive && !me.exploded) {
    actionArea = (
      <>
        {tray}
        <ControlBar
          controls={controls}
          busy={busy}
          lockstep={mode === "lockstep"}
          chosen={chosen?.key === tickKey ? chosen.choice : null}
          bagSize={me.bagSize}
          flaskFull={me.flaskFull}
          onDraw={() => (mode === "lockstep" ? commit("draw") : step(ACTION.draw))}
          onStop={() => (mode === "lockstep" ? commit("stop") : step(ACTION.stop))}
          onFlask={() => step(ACTION.useFlask)}
          onSnapBack={() => step(ACTION.snapBack)}
        />
      </>
    );
  } else if (mode === "redDecisions" && iAmActive) {
    actionArea = (
      <RedDecisionsPanel done={false} busy={busy} onKeep={() => step(ACTION.keepSetAside)}>
        {tray}
      </RedDecisionsPanel>
    );
  } else if (mode === "extraIngredient" && otherActions(snap.actions).length > 0) {
    const extra = otherActions(snap.actions).find((a) => a.name === ACTION.extraDraw);
    actionArea = (
      <ExtraIngredientPanel
        title={t("fortune.F22-extra-ingredient.name")}
        counts={(extra?.payloads ?? []).filter((n): n is number => typeof n === "number")}
        busy={busy}
        onDraw={(n) => step(ACTION.extraDraw, n)}
      />
    );
  } else if (names.includes(ACTION.chooseVP) && myScoring) {
    actionArea = (
      <ChoicePanel
        coins={myScoring.space.coins}
        vp={myScoring.space.vp}
        busy={busy}
        onVP={() => step(ACTION.chooseVP)}
        onShop={() => step(ACTION.chooseShop)}
      />
    );
  } else if (names.includes(ACTION.buy) && myScoring && table) {
    actionArea = (
      <ShopPanel
        key={`shop-${view.round}`}
        view={view}
        table={table}
        coins={myScoring.space.coins}
        purchases={purchasesFrom(
          otherActions(snap.actions).find((a) => a.name === ACTION.buy)?.payloads,
        )}
        coinsToVP={names.includes(ACTION.coinsToVP)}
        busy={busy}
        onBuy={(chips) => step(ACTION.buy, chips as unknown as Json)}
        onCoinsToVP={() => step(ACTION.coinsToVP)}
      />
    );
  } else if (names.includes(ACTION.doneRubies) && me) {
    actionArea = (
      <RubyPanel rubies={me.rubies} actions={names} busy={busy} onAct={(n) => step(n)} />
    );
  } else if (mode === "other" && otherActions(snap.actions).length > 0) {
    actionArea = (
      <OtherStepPanel
        actions={otherActions(snap.actions)}
        chips={chips}
        busy={busy}
        onAct={(name, payload) => step(name, payload)}
      />
    );
  } else {
    actionArea = (
      <>
        {me?.exploded && brewing ? (
          <p role="status" className="parchment m-0 px-4 py-3 font-body text-base">
            <strong className="font-ui text-ruby">{t("game.exploded")}</strong>{" "}
            {t("game.explodedNote")}
          </p>
        ) : me?.stopped && brewing ? (
          <p className="m-0 text-center font-ui text-base text-parch-100">{t("game.stopped")}</p>
        ) : null}
        {brewing ? tray : null}
        {waitingOn.length > 0 ? (
          brewing ? (
            <WaitingBanner names={waitingOn.map((p) => p.name)} />
          ) : (
            <p
              role="status"
              className="m-0 rounded-xl bg-wood-900/80 px-3 py-2 text-center font-ui text-base text-parch-100"
            >
              {turn && view.step?.id === STEP.scoreAndShop.id
                ? t("shop.turn", { name: waitingOn[0]?.name ?? "" })
                : t("game.waitingFor", { names: waitingOn.map((p) => p.name).join(", ") })}
            </p>
          )
        ) : (
          <p role="status" className="m-0 text-center font-ui text-base text-parch-100">
            {t("game.between")}
          </p>
        )}
      </>
    );
  }

  const menu = (
    <span className="flex items-center gap-1.5">
      <button
        type="button"
        aria-expanded={helpOpen}
        aria-label={t("help.button")}
        onClick={() => setHelpOpen(true)}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-wood-700 font-display text-2xl text-parch-100"
      >
        ?
      </button>
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-label={t("game.menu")}
        onClick={() => setMenuOpen((o) => !o)}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-wood-700 text-parch-100"
      >
        <svg aria-hidden viewBox="0 0 24 24" width={22} height={22}>
          <path
            d="M4 6h16M4 12h16M4 18h16"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </span>
  );

  const waitingIdle = brewing && !iAmActive && !prompt;
  const lockstepCount = view.step
    ? view.step.involved.filter((p) => !view.step?.done.includes(p))
    : [];

  return (
    <div className="mx-auto flex h-dvh max-w-6xl flex-col md:flex-row md:gap-4 md:px-4">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-2 pb-2 md:px-0">
        <StatusBar view={view} me={me} menu={menu} />
        {snap.status === "reconnecting" ? (
          <Notice tone="warn">{t("join.reconnecting")}</Notice>
        ) : null}
        {session.note && !noteClosed ? (
          <Notice tone="info">
            <span className="flex items-start gap-2">
              <span className="flex-1">{t(`handover.${session.note}`)}</span>
              <button
                type="button"
                className="min-h-11 min-w-11 font-ui font-extrabold"
                aria-label={t("game.close")}
                onClick={() => setNoteClosed(true)}
              >
                ×
              </button>
            </span>
          </Notice>
        ) : null}
        {mode === "lockstep" && me && iAmActive ? (
          <StirBanner
            done={view.step?.committed.length ?? 0}
            total={lockstepCount.length}
            chosen={chosen?.key === tickKey ? chosen.choice : null}
          />
        ) : null}
        {finished ? null : (
          <OpponentStrip
            view={view}
            players={opponents}
            events={snap.events}
            version={snap.version}
            size={waitingIdle ? 120 : 84}
            scoringOf={(id) => scoringOf(table, id)}
            onOpen={(p) => setEnlarged(p.id)}
          />
        )}
        {me && !finished ? (
          <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
            <div
              className={`relative flex min-h-0 w-full flex-1 items-center justify-center ${shaking ? "pot-shake" : ""}`}
            >
              <div
                className={`aspect-square h-full max-h-full max-w-full ${me.exploded ? "pot-dim" : ""}`}
                data-testid="my-cauldron"
              >
                <Cauldron
                  rim={me.color as PlayerColor}
                  name={me.name}
                  chips={me.cauldron}
                  droplet={me.droplet}
                  ratStone={me.ratStone}
                  fresh={freshPlacements(snap.events, me.id)}
                  freshKey={snap.version}
                  scoring={scoringOf(table, me.id)}
                  ratKey={view.round}
                />
              </div>
              {shaking && explodedNow(snap.events, me.id) ? (
                <div aria-hidden className="smoke-puff absolute inset-[15%] rounded-full" />
              ) : null}
            </div>
            {evaluating ? null : (
              <div className="w-full max-w-md rounded-lg bg-wood-900/40 px-2 py-1">
                <WhiteGauge total={me.whiteTotal} limit={me.threshold} />
              </div>
            )}
          </main>
        ) : finished ? null : (
          <div className="flex-1" />
        )}
        {error ? (
          <Notice tone="error">
            {t("game.error", { error })}{" "}
            <button type="button" className="underline" onClick={() => setError(null)}>
              {t("game.close")}
            </button>
          </Notice>
        ) : null}
        <div
          className={`flex flex-col gap-2 overflow-y-auto [&>*]:shrink-0 ${finished ? "min-h-0 flex-1" : "max-h-[62dvh]"}`}
          data-testid="action-area"
        >
          {evaluating && table && view.status !== "finished" ? (
            <EvaluationPanel
              view={view}
              table={table}
              log={log}
              version={snap.version}
              compact={!!prompt || names.length > 0}
            />
          ) : null}
          {actionArea}
          {view.status === "finished" && table ? (
            <EvaluationPanel view={view} table={table} log={log} version={snap.version} compact />
          ) : null}
        </div>
      </div>
      <aside
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be reachable by keyboard
        tabIndex={0}
        aria-label={t("board.title")}
        className="hidden w-80 shrink-0 overflow-y-auto py-2 md:block"
      >
        <SidePanel players={view.players} fortune={fortune} bag={bag} />
      </aside>

      {menuOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("game.menu")}
          className="fixed inset-0 z-40 flex justify-end bg-wood-900/70"
        >
          <div className="sheet-in flex h-full w-full max-w-sm flex-col gap-3 overflow-y-auto bg-wood-700 p-3 [&>*]:shrink-0">
            <div className="flex items-center justify-end gap-2">
              <Button ref={menuClose} variant="secondary" onClick={() => setMenuOpen(false)}>
                {t("game.close")}
              </Button>
            </div>
            <div className="parchment p-3">
              <SettingsPanel />
            </div>
            <div className="md:hidden">
              <SidePanel players={view.players} fortune={fortune} bag={bag} />
            </div>
            {session.kind === "tv" ? null : (
              <div className="parchment p-3">
                <TvInvite
                  room={session.room}
                  net={session.net}
                  watchers={snap.lobby?.watchers ?? 0}
                />
              </div>
            )}
            {isHost ? <Notice tone="warn">{t("lobby.keepOpen")}</Notice> : null}
            <DiagnosticsPanel session={session} status={snap.status} wakeLock={wakeLock} />
          </div>
        </div>
      ) : null}
      {helpOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("help.button")}
          className="fixed inset-0 z-40 flex justify-end bg-wood-900/70"
          data-testid="help"
        >
          <div className="parchment sheet-in flex h-full w-full max-w-md flex-col gap-5 overflow-y-auto rounded-none p-4 [&>*]:shrink-0">
            <div className="flex justify-end">
              <Button ref={helpClose} variant="secondary" onClick={() => setHelpOpen(false)}>
                {t("game.close")}
              </Button>
            </div>
            <GameIngredients view={view} limit={me?.threshold ?? 7} />
            <GameHouseRules rules={view.houseRules} />
            <QuickReference />
          </div>
        </div>
      ) : null}
      {banner === view.round && view.status === "playing" ? (
        <RoundBanner view={view} table={table} onClose={closeBanner} />
      ) : null}
      {enlargedPlayer ? (
        <OpponentDialog
          view={view}
          player={enlargedPlayer}
          scoring={scoringOf(table, enlargedPlayer.id)}
          onClose={() => setEnlarged(null)}
        />
      ) : null}
    </div>
  );
}
