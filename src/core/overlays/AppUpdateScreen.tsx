import { TileUpdater, useTileUpdater, type TileUpdaterErrorKind } from "@tiledev/tile-updater";
import { useEffect, useMemo } from "react";
import { Image, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SPLASH } from "@/config";
import { showToast, useLL, useTheme } from "@/core/providers";

/**
 * What the shopper sees while an app update downloads: the launch splash, with a line of words and a
 * thin bar at its foot. Freckled Poppy's `OtaUpdateHost`, ported 2026-10-13 (Head of Engineering:
 * "update UI when there is a UI Update just like freckled poppy has").
 *
 * **When:** while an update downloads, and only then. Not while checking: a check runs every time the
 * app comes back from the background, and a screen for each would flash several times a day to say
 * nothing changed. A download ends in the app restarting, and the splash is the screen a restart
 * shows, so it reads as a restart rather than as a fault.
 *
 * **It blocks.** It covers the app and takes every touch: a checkout started now would be lost in
 * the restart. It also covers a download the server didn't force, as tile-updater 0.5.1's
 * `useTileUpdater()` doesn't say which kind is running. It can't cover an open sheet (a native
 * window of its own); the restart still happens.
 *
 * **Ours, not tile-updater's** (`updateUI: false` in App.tsx), for two reasons Freckled Poppy measured:
 * - tile-updater's overlay is drawn *instead of* the app until the check ends, so the app wouldn't
 *   start until the network answered (up to 30 s on a bad connection);
 * - its banner crashes on its first render in 0.5.0 and 0.5.1 (docs/00-platform-context.md).
 *
 * **Its size is the window's, in numbers** (`useWindowDimensions`), not `absoluteFill`: `splash.png`
 * has no `@2x`/`@3x` name, so it would draw at 1242×2208 points, mostly off the screen, as it did in
 * Freckled Poppy.
 *
 * **Its colours are the app's splash** (`SPLASH`, from app.json's `expo-splash-screen`): the
 * background is the splash's, and the words and bar are white or near-black, whichever reads better
 * on it (`inkFor`), so every app made from this one shows its own splash, not Amore's brown.
 *
 * **A failed update is a toast**, in the app's own toast (it sits clear of the tab bar; tile-updater's
 * covers it and takes its taps). The app the shopper already has still works, so each message says
 * so, or that it will try again. Words: the Settings panel's App Update Alerts.
 *
 * Mount once, beside the navigator (an update isn't a screen), inside `ThemeProvider` and
 * `LiveLayerProvider`.
 */
export function AppUpdateScreen() {
  // Never on web: there are no updates there, and the preview's stand-in for tile-updater answers every
  // call with nothing, so its `useTileUpdater()` would take the whole preview down.
  if (Platform.OS === "web") return null;
  return <UpdateScreenOnPhone />;
}

function UpdateScreenOnPhone() {
  const { isDownloading, progress, error, dismissError } = useTileUpdater();
  const { width, height } = useWindowDimensions();
  const { text, fontScaling } = useTheme();
  const words = useAppUpdateWords();
  // 0–1, a few times a second. Kept inside the track: the bar's width is a percentage.
  const filled = Math.round(Math.min(Math.max(progress, 0), 1) * 100);

  // Shown once, then cleared, so the same failure isn't shown again on the next render.
  useEffect(() => {
    if (!error) return;
    const message = words[WORD_FOR_FAILURE[error.kind] ?? "unknownError"];
    if (message) showToast(message, "error");
    dismissError();
  }, [error, dismissError, words]);

  if (!TileUpdater.isSupported || !isDownloading) return null;

  return (
    <View style={[styles.screen, { width, height }]} pointerEvents="auto" testID="AppUpdateScreen">
      <Image
        source={SPLASH_IMAGE}
        // app.json's splash `resizeMode`, so this is the launch splash exactly.
        resizeMode={SPLASH.resizeMode}
        style={{ width, height }}
        accessibilityIgnoresInvertColors
      />
      {/* One element for a screen reader: the words, then how far along. */}
      <View style={styles.foot} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: filled }}>
        {words.downloading ? (
          <Text allowFontScaling={fontScaling} style={[text("caption", { size: 13, weight: "500" }), styles.words]}>
            {words.downloading}
          </Text>
        ) : null}
        <View style={styles.track}>
          <View style={[styles.filled, { width: `${filled}%` }]} testID="AppUpdateProgress" />
        </View>
      </View>
    </View>
  );
}

/** The words a PM can change, under `settings.alerts.appUpdate` (the Settings panel's App Update Alerts). */
export interface AppUpdateWords {
  /** Under the bar while it downloads. Empty: no words, the bar alone. */
  downloading: string;
  offline: string;
  timeout: string;
  serverError: string;
  downloadFailed: string;
  diskFull: string;
  damaged: string;
  notSaved: string;
  heldBack: string;
  unknownError: string;
}

/**
 * Freckled Poppy's words. They never name the machinery (no "bundle", no error code): the shopper
 * didn't ask for an update. A full disk is the one cause she can act on, so it's the one that asks.
 */
export const APP_UPDATE_WORDS: AppUpdateWords = {
  downloading: "Getting latest updates",
  offline: "You look offline. We'll get the latest version next time.",
  timeout: "That took longer than expected. We'll try again shortly.",
  serverError: "Something went wrong on our side. You can keep shopping.",
  downloadFailed: "The update didn't finish downloading. You can keep shopping.",
  diskFull: "Your device is out of storage. Free up some space and we'll try again.",
  damaged: "That update didn't arrive properly. You can keep shopping.",
  notSaved: "We couldn't save the update to your device. You can keep shopping.",
  heldBack: "We're holding this update back. You can keep shopping.",
  unknownError: "We couldn't finish updating. You can keep shopping.",
};

/** Which words each of tile-updater's failure kinds shows. Kinds Freckled Poppy gave the same words share one. */
const WORD_FOR_FAILURE: Record<TileUpdaterErrorKind, keyof AppUpdateWords> = {
  offline: "offline",
  timeout: "timeout",
  server: "serverError",
  internal: "serverError",
  download: "downloadFailed",
  "download-incomplete": "downloadFailed",
  "disk-space": "diskFull",
  corrupt: "damaged",
  signature: "damaged",
  storage: "notSaved",
  blocked: "heldBack",
  unknown: "unknownError",
};

const APP_UPDATE_WORDS_PATH = ["settings", "alerts", "appUpdate"] as const;

/** The alerts' own limit (sdk-shopify's `MAX_ALERT_LENGTH`). */
const MAX_WORDS_LENGTH = 200;

/**
 * The words, as the other alerts read theirs: a published text replaces the default, an empty one
 * turns that toast (or the words under the bar) off, and anything that isn't text keeps the default.
 */
function useAppUpdateWords(): AppUpdateWords {
  const published = useLL<Partial<Record<keyof AppUpdateWords, unknown>>>(APP_UPDATE_WORDS_PATH);
  // Kept between renders, so the failure toast's effect doesn't run again on every progress tick.
  return useMemo(() => {
    const words = { ...APP_UPDATE_WORDS };
    for (const key of Object.keys(words) as (keyof AppUpdateWords)[]) {
      const value = published?.[key];
      if (typeof value === "string") words[key] = value.trim().slice(0, MAX_WORDS_LENGTH);
    }
    return words;
  }, [published]);
}

// The same picture as app.json's splash, bundled so it shows with no network.
const SPLASH_IMAGE = require("../../../assets/splash.png");

const LIGHT_INK = "#FFFFFF";
const DARK_INK = "#111111";

/**
 * The words' and bar's colour on a splash `background` (`#rgb` or `#rrggbb`): white or near-black,
 * whichever has the higher contrast with it (WCAG's contrast ratio, from each colour's relative
 * luminance). Fixed rather than the theme's, so they read as part of the picture whatever the theme.
 * app.json's splash names no colour for words, so it is worked out: white on Amore's brown `#6C5444`
 * (7.0:1, against near-black's 2.7:1), near-black on a white or pale splash.
 */
export function inkFor(background: string): string {
  const hex = background.slice(1);
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  const [red, green, blue] = [0, 2, 4].map((start) => {
    // sRGB to linear light, as WCAG defines it.
    const channel = parseInt(full.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  // DARK_INK's relative luminance: #11 is 0.0056 in linear light.
  const againstLight = 1.05 / (luminance + 0.05);
  const againstDark = (luminance + 0.05) / (0.0056 + 0.05);
  return againstLight >= againstDark ? LIGHT_INK : DARK_INK;
}

/** The splash's background: the bands above and below the picture. */
const SPLASH_BACKGROUND = SPLASH.backgroundColor;
const SPLASH_INK = inkFor(SPLASH_BACKGROUND);
/**
 * How far the words and bar sit above the bottom edge. A number rather than the safe area: 72 clears
 * the home indicator on every current iPhone (Freckled Poppy's).
 */
const FOOT_BOTTOM = 72;

const styles = StyleSheet.create({
  // Not a Modal: one opened while another is closing crashes on iOS (see ToastProvider), and this can
  // appear at any moment.
  screen: { ...StyleSheet.absoluteFillObject, backgroundColor: SPLASH_BACKGROUND, overflow: "hidden" },
  foot: { position: "absolute", left: 0, right: 0, bottom: FOOT_BOTTOM, alignItems: "center" },
  words: { color: SPLASH_INK, opacity: 0.75, marginBottom: 10 },
  // Narrow and thin, so it reads as a caption on the splash rather than a panel over it.
  track: { width: 200, height: 3, borderRadius: 1.5, overflow: "hidden", backgroundColor: `${SPLASH_INK}33` },
  filled: { height: "100%", borderRadius: 1.5, backgroundColor: SPLASH_INK },
});
