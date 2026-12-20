import { lazy, type ReactNode, Suspense } from "react";
import { AllArtDefs, ChosenArt } from "./art/context";
import { useT } from "./i18n";
import { HomePage } from "./pages/HomePage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { UpdateNotice } from "./pwa/PwaUi";
import { type Route, useLocation } from "./router";

/** Hosting and joining bring the engine and the network code: loaded when opened. */
const HostPage = lazy(() => import("./pages/HostPage").then((m) => ({ default: m.HostPage })));
const JoinPage = lazy(() => import("./pages/JoinPage").then((m) => ({ default: m.JoinPage })));

/** Past games and stats: only loaded when opened. */
const HistoryPage = lazy(() =>
  import("./pages/HistoryPage").then((m) => ({ default: m.HistoryPage })),
);

/** The rules in brief: only loaded when opened. */
const RulesPage = lazy(() => import("./pages/RulesPage").then((m) => ({ default: m.RulesPage })));

/** TV mode: only big screens need it, so it loads when opened. */
const TablePage = lazy(() => import("./pages/TablePage").then((m) => ({ default: m.TablePage })));

/** The gallery is a developer page with every component: loaded only when opened. */
const GalleryPage = lazy(() =>
  import("./pages/GalleryPage").then((m) => ({ default: m.GalleryPage })),
);

export function App(): ReactNode {
  return (
    <ChosenArt>
      <AllArtDefs />
      <Page />
      <Updates />
    </ChosenArt>
  );
}

/** Pages where switching to a new version can't interrupt a game (Phase 13). */
const SAFE_TO_UPDATE: ReadonlySet<Route> = new Set([
  "home",
  "rules",
  "history",
  "gallery",
  "notFound",
]);

function Updates(): ReactNode {
  return SAFE_TO_UPDATE.has(useLocation().route) ? <UpdateNotice /> : null;
}

function Page(): ReactNode {
  const { route, params } = useLocation();
  const { t } = useT();
  switch (route) {
    case "home":
      return <HomePage params={params} />;
    case "host":
      return (
        <Suspense fallback={null}>
          <HostPage params={params} />
        </Suspense>
      );
    case "join":
      return (
        <Suspense fallback={null}>
          <JoinPage params={params} />
        </Suspense>
      );
    case "history":
      return (
        <Suspense fallback={null}>
          <HistoryPage />
        </Suspense>
      );
    case "rules":
      return (
        <Suspense fallback={null}>
          <RulesPage />
        </Suspense>
      );
    case "table":
      return (
        <Suspense fallback={null}>
          <TablePage params={params} />
        </Suspense>
      );
    case "game":
      return <PlaceholderPage title={t("started.title")} note={t("started.note")} />;
    case "gallery":
      return (
        <Suspense fallback={null}>
          <GalleryPage />
        </Suspense>
      );
    default:
      return <PlaceholderPage title="404" note="" />;
  }
}
