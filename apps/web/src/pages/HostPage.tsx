/**
 * #/host: make a room (name and colour first), or reopen the room this
 * device hosts after a reload (#/host?r=…&k=…, restored from IndexedDB).
 */
import type { RoomRef } from "@brew/protocol";
import { type ReactNode, useEffect, useState } from "react";
import { PlayerForm } from "../components/PlayerForm";
import { Button, Notice, Panel } from "../components/ui";
import { LazyGameScreen, preloadGameScreen } from "../game/screen/LazyGameScreen";
import { useT } from "../i18n";
import { LobbyScreen } from "../lobby/LobbyScreen";
import { href } from "../router";
import { netModeFrom } from "../session/config";
import { useInGame } from "../session/hooks";
import { loadProfile, type Profile, saveProfile } from "../session/identity";
import { startHosting, useSession } from "../session/session";
import { Shell } from "./Shell";

function hostHash(room: RoomRef, net: string): string {
  return href("host", { r: room.roomId, k: room.secret, net: net === "tabs" ? "tabs" : undefined });
}

export function HostPage({ params }: { params: URLSearchParams }): ReactNode {
  const { t } = useT();
  const session = useSession();
  const net = netModeFrom(params);
  const roomId = params.get("r");
  const secret = params.get("k");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const mine = session?.kind === "host" && session.room.roomId === roomId ? session : null;
  const inGame = useInGame(mine?.client ?? null);

  // Reloaded host tab: resume the saved room.
  useEffect(() => {
    if (mine || !roomId || !secret || busy || failed) return;
    setBusy(true);
    startHosting({ net, profile: loadProfile(), resume: { roomId, secret } })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  }, [mine, roomId, secret, net, busy, failed]);

  const create = (profile: Profile) => {
    saveProfile(profile);
    setBusy(true);
    startHosting({ net, profile })
      .then((s) => window.location.replace(hostHash(s.room, net)))
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  // Fetch the game table's code while players gather in the lobby.
  useEffect(() => {
    if (mine) preloadGameScreen();
  }, [mine]);
  if (mine && inGame) return <LazyGameScreen session={mine} />;

  let content: ReactNode;
  if (mine) content = <LobbyScreen session={mine} />;
  else if (failed)
    content = (
      <Panel>
        <Notice tone="error">{t("host.restoreFailed")}</Notice>
        <a href={href("home")} className="mt-4 inline-block font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </Panel>
    );
  else if (roomId)
    content = (
      <Panel>
        <p className="m-0 font-ui text-lg" role="status">
          {t("join.connecting")}
        </p>
      </Panel>
    );
  else
    content = (
      <Panel title={t("home.create")}>
        <PlayerForm
          initial={loadProfile()}
          submitLabel={t("home.create")}
          busy={busy}
          onSubmit={create}
        />
        <Button variant="quiet" className="mt-2" onClick={() => window.history.back()}>
          {t("app.toHome")}
        </Button>
      </Panel>
    );
  return (
    <Shell>
      <h2 className="m-0 text-center font-display text-3xl font-normal text-gold-300">
        {t("lobby.hostTitle")}
      </h2>
      {content}
    </Shell>
  );
}
