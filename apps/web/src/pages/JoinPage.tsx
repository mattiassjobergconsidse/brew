/**
 * #/join?r=…&k=… (from the QR code or a typed code): name and colour, then
 * the lobby. After a reload the device rejoins on its own with its token.
 */
import { parseJoinFragment } from "@brew/protocol";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { PlayerForm } from "../components/PlayerForm";
import { Notice, Panel } from "../components/ui";
import { GameScreen } from "../game/screen/GameScreen";
import { useT } from "../i18n";
import { LobbyScreen } from "../lobby/LobbyScreen";
import { href } from "../router";
import { netModeFrom } from "../session/config";
import { useInGame } from "../session/hooks";
import { loadProfile, type Profile, saveProfile } from "../session/identity";
import { joinRoom, useSession } from "../session/session";
import { Shell } from "./Shell";

const JOINED_KEY = "brygd.joined";

function joinedRoom(): string | null {
  try {
    return sessionStorage.getItem(JOINED_KEY);
  } catch {
    return null;
  }
}

export function JoinPage({ params }: { params: URLSearchParams }): ReactNode {
  const { t } = useT();
  const session = useSession();
  const net = netModeFrom(params);
  const room = parseJoinFragment(`/join?r=${params.get("r") ?? ""}&k=${params.get("k") ?? ""}`);
  const [busy, setBusy] = useState(false);
  const mine = session && room && session.room.roomId === room.roomId ? session : null;
  const inGame = useInGame(mine?.client ?? null);

  const join = (profile: Profile) => {
    if (!room) return;
    saveProfile(profile);
    try {
      sessionStorage.setItem(JOINED_KEY, room.roomId);
    } catch {
      // Private mode: no automatic rejoin after a reload.
    }
    setBusy(true);
    void joinRoom(room, net, profile).finally(() => setBusy(false));
  };

  // A reload of a page that had joined: rejoin straight away (the token keeps the seat).
  const auto = useRef<string | null>(null);
  useEffect(() => {
    if (!room || mine || auto.current === room.roomId) return;
    auto.current = room.roomId;
    const profile = loadProfile();
    if (joinedRoom() === room.roomId && profile.name) join(profile);
  });

  if (mine && inGame) return <GameScreen session={mine} />;

  let content: ReactNode;
  if (!room)
    content = (
      <Panel>
        <Notice tone="error">{t("join.badLink")}</Notice>
        <a href={href("home")} className="mt-4 inline-block font-ui font-extrabold text-gold-800">
          {t("app.toHome")}
        </a>
      </Panel>
    );
  else if (mine)
    content = (
      <>
        <h2 className="m-0 text-center font-display text-3xl font-normal text-gold-300">
          {t("lobby.joinTitle")}
        </h2>
        <LobbyScreen session={mine} />
      </>
    );
  else
    content = (
      <Panel title={t("join.title")}>
        <PlayerForm
          initial={loadProfile()}
          submitLabel={t("join.go")}
          busy={busy}
          onSubmit={join}
        />
      </Panel>
    );
  return <Shell>{content}</Shell>;
}
