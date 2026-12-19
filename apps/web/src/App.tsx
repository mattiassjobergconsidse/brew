import type { ReactNode } from "react";
import { useT } from "./i18n";
import { GalleryPage } from "./pages/GalleryPage";
import { HomePage } from "./pages/HomePage";
import { HostPage } from "./pages/HostPage";
import { JoinPage } from "./pages/JoinPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { useLocation } from "./router";

export function App(): ReactNode {
  const { route, params } = useLocation();
  const { t } = useT();
  switch (route) {
    case "home":
      return <HomePage params={params} />;
    case "host":
      return <HostPage params={params} />;
    case "join":
      return <JoinPage params={params} />;
    case "game":
      return <PlaceholderPage title={t("started.title")} note={t("started.note")} />;
    case "gallery":
      return <GalleryPage />;
    default:
      return <PlaceholderPage title="404" note="" />;
  }
}
