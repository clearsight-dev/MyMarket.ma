import { TileUpdater, TileUpdaterDebug } from "@tiledev/tile-updater";
import { useEffect } from "react";
import { Linking, Platform } from "react-native";

/**
 * The link that opens the panel: production's BuildInfo link, on either scheme
 * (`amorefashion://build-info`, `shop.<shopId>.app://build-info`). Matched as `://build-info`,
 * so a product handle that contains the words can't open it.
 */
export function isBuildInfoLink(url: string | null | undefined): boolean {
  return typeof url === "string" && url.includes("://build-info");
}

/**
 * Production's BuildInfo screen, replaced by tile-updater's own debug panel (`TileUpdaterDebug`;
 * decided 2026-10-04, Head of Engineering). It shows the update bundle in use and the oldest allowed,
 * the native build's fingerprint and version, the channel and cohort, the recent update checks and
 * the update and crash history. Its actions (check for update, reload, reset channel, clear crash
 * history) are open to anyone with the link.
 *
 * - **Hidden until the link opens it** (`fab={false}`): nothing in the app leads there, as with
 *   BuildInfo. It isn't a route, so the navigator ignores the link (src/navigation).
 * - **A cold start from the link** delivers it before this mounts, so the first link is read too.
 * - **Never on web:** the preview stubs tile-updater, and its panel there crashes the whole app
 *   (amore-ui-kit, "a.render is not a function"). There is nothing on web for it to report.
 */
export function BuildInfoPanel() {
  const supported = Platform.OS !== "web" && TileUpdater.isSupported;

  useEffect(() => {
    if (!supported) return;
    const open = (url: string | null | undefined) => {
      if (isBuildInfoLink(url)) TileUpdater.openDebug();
    };
    Linking.getInitialURL()
      .then(open)
      .catch(() => undefined);
    const subscription = Linking.addEventListener("url", ({ url }) => open(url));
    return () => subscription.remove();
  }, [supported]);

  if (!supported) return null;
  return <TileUpdaterDebug fab={false} />;
}
