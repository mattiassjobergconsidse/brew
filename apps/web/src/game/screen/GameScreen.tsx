/**
 * The game table (PLAN.md Phase 10, STYLE_GUIDE §9): status bar, the live
 * opponent strip, your cauldron with the white gauge, and the controls for the
 * current step. Renders the client snapshot only; the host decides what's legal.
 * Tablets and landscape get a side panel with the score track, fortune card
 * and bag; on phones they are in the menu sheet.
 */
import { ACTION, BASE_PACK_ID, type FortuneId } from "@brew/content";
import type { Json, PlayerColor, PlayerId, PublicPlayerView } from "@brew/engine";
import type { IntentResult } from "@brew/net";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { LanguageSwitch } from "../../components/LanguageSwitch";
import { Button, Notice } from "../../components/ui";
import { useT } from "../../i18n";
import { DiagnosticsPanel } from "../../lobby/DiagnosticsPanel";
import { href } from "../../router";
import { useClientSnapshot, useLeaveWarning, useWakeLock } from "../../session/hooks";
import type { Session } from "../../session/session";
import { Cauldron } from "../Cauldron";
import { Chip } from "../Chip";
import { FortuneCard } from "../FortuneCard";
import { ScoreTrack } from "../ScoreTrack";
import { WhiteGauge } from "../WhiteGauge";
import { ControlBar, SetAsideTray } from "./Controls";
import { setSoundOn, useGameFx, useSoundOn } from "./fx";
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
import { StatusBar } from "./StatusBar";
import {
  ExtraIngredientPanel,
  OtherStepPanel,
  RedDecisionsPanel,
  StirBanner,
  WaitingBanner,
} from "./StepPanels";

/** The fortune card on the table this round (the base pack's public view data). */
function fortuneOf(packs: Readonly<Record<string, Json>>): FortuneId | null {
  const data = packs[BASE_PACK_ID] as { fortune?: string | null } | undefined;
  return (data?.fortune as FortuneId | undefined) ?? null;
}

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
          {t("game.score")}
        </h2>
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
  const sound = useSoundOn();
  const view = snap.view;
  const meId = snap.seat;
  const { shaking } = useGameFx(snap.version, snap.events, meId);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [enlarged, setEnlarged] = useState<PlayerId | null>(null);
  const [chosen, setChosen] = useState<{ key: string; choice: Commit } | null>(null);

  const act = useCallback(
    (p: Promise<IntentResult>) =>
      void p.then((r) => setError(r.ok ? null : (r.error?.message ?? "?"))),
    [],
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
  const fortune = fortuneOf(view.packs);
  const bag = view.you?.bag ?? null;
  // Others still busy: unfinished in this step, or answering a prompt (e.g. a fortune card's).
  const waitingOn = view.players.filter(
    (p) => p.id !== meId && (p.hasOpenPrompt || stillActive(view).some((q) => q.id === p.id)),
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
    actionArea = (
      <section className="parchment p-4">
        <h2 className="m-0 mb-1 font-display text-2xl font-normal text-wood-900">
          {t("game.over")}
        </h2>
        <p className="m-0 mb-3 font-body text-base">{t("game.overNote")}</p>
        <a href={href("home")} className="font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </section>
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
              {t("game.waitingFor", { names: waitingOn.map((p) => p.name).join(", ") })}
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
        {mode === "lockstep" && me && iAmActive ? (
          <StirBanner
            done={view.step?.committed.length ?? 0}
            total={lockstepCount.length}
            chosen={chosen?.key === tickKey ? chosen.choice : null}
          />
        ) : null}
        <OpponentStrip
          view={view}
          players={opponents}
          events={snap.events}
          version={snap.version}
          size={waitingIdle ? 120 : 84}
          onOpen={(p) => setEnlarged(p.id)}
        />
        {me ? (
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
                />
              </div>
              {shaking && explodedNow(snap.events, me.id) ? (
                <div aria-hidden className="smoke-puff absolute inset-[15%] rounded-full" />
              ) : null}
            </div>
            <div className="w-full max-w-md rounded-lg bg-wood-900/40 px-2 py-1">
              <WhiteGauge total={me.whiteTotal} limit={me.threshold} />
            </div>
          </main>
        ) : (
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
        <div className="flex flex-col gap-2" data-testid="action-area">
          {actionArea}
        </div>
      </div>
      <aside className="hidden w-80 shrink-0 overflow-y-auto py-2 md:block">
        <SidePanel players={view.players} fortune={fortune} bag={bag} />
      </aside>

      {menuOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("game.menu")}
          className="fixed inset-0 z-40 flex justify-end bg-wood-900/70"
        >
          <div className="sheet-in flex h-full w-full max-w-sm flex-col gap-3 overflow-y-auto bg-wood-700 p-3">
            <div className="flex items-center justify-between gap-2">
              <LanguageSwitch />
              <Button variant="secondary" onClick={() => setMenuOpen(false)}>
                {t("game.close")}
              </Button>
            </div>
            <Button variant="secondary" aria-pressed={sound} onClick={() => setSoundOn(!sound)}>
              {t(sound ? "game.soundOn" : "game.soundOff")}
            </Button>
            <div className="md:hidden">
              <SidePanel players={view.players} fortune={fortune} bag={bag} />
            </div>
            {isHost ? <Notice tone="warn">{t("lobby.keepOpen")}</Notice> : null}
            <DiagnosticsPanel session={session} status={snap.status} wakeLock={wakeLock} />
          </div>
        </div>
      ) : null}
      {enlargedPlayer ? (
        <OpponentDialog view={view} player={enlargedPlayer} onClose={() => setEnlarged(null)} />
      ) : null}
    </div>
  );
}
