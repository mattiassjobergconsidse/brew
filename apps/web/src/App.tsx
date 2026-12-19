import { lazy, type ReactNode, Suspense } from "react";
import { ArtDefs } from "./art/context";
import { useT } from "./i18n";
import { HomePage } from "./pages/HomePage";
import { HostPage } from "./pages/HostPage";
import { JoinPage } from "./pages/JoinPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { useLocation } from "./router";

/** TV mode: only big screens need it, so it loads when opened. */
const TablePage = lazy(() => import("./pages/TablePage").then((m) => ({ default: m.TablePage })));

/** The gallery is a developer page with every component: loaded only when opened. */
const GalleryPage = lazy(() =>
  import("./pages/GalleryPage").then((m) => ({ default: m.GalleryPage })),
);

export function App(): ReactNode {
  return (
    <>
      <ArtDefs />
      <Page />
    </>
  );
}

function Page(): ReactNode {
  const { route, params } = useLocation();
  const { t } = useT();
  switch (route) {
    case "home":
      return <HomePage params={params} />;
    case "host":
      return <HostPage params={params} />;
    case "join":
      return <JoinPage params={params} />;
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
