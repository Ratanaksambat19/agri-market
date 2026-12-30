import type { MetadataRoute } from "next";
import { t } from "@/lib/i18n";

/** Lets staff install the app on their phone. There is no service worker, so it still needs a connection. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = { src: "/icon.png", sizes: "512x512", type: "image/png" };
  return {
    name: t("app.name"),
    short_name: t("app.shortName"),
    description: t("app.description"),
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    // The basket is small enough for Android to cut the picture into a circle.
    icons: [{ ...icon, purpose: "any" }, { ...icon, purpose: "maskable" }],
  };
}
