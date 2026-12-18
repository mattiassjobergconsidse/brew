import type { ReactNode } from "react";
import { GalleryPage } from "./pages/GalleryPage";
import { HomePage } from "./pages/HomePage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { useLocation } from "./router";

export function App(): ReactNode {
  const { route } = useLocation();
  switch (route) {
    case "home":
      return <HomePage />;
    case "join":
      return <PlaceholderPage title="Gå med i spel" note="Anslutning via QR-kod kommer i fas 8." />;
    case "game":
      return <PlaceholderPage title="Spelet" note="Spelbordet kommer i fas 10–11." />;
    case "gallery":
      return <GalleryPage />;
    case "notFound":
      return <PlaceholderPage title="Hittades inte" note="Den här sidan finns inte." />;
  }
}
