import { getRandomValues } from "expo-crypto";

/**
 * `crypto.getRandomValues` for React Native, from expo-crypto (already in the app's native build).
 * Segment (`@segment/analytics-react-native`, through sdk-analytics-apptile) makes its ids with `uuid`,
 * which needs it, and Hermes doesn't have it: 13.0.2, the first build on the production channel and so
 * the first to start Segment (`ANALYTICS.enabled`), died at launch on Android with "requires a
 * 'crypto.getRandomValues' polyfill" and logged it as fatal on iOS (Sentry TILE-MOBILE-APPS-89,
 * 2026-10-09). Segment looks for `react-native-get-random-values`, a native module the app doesn't
 * have; this gives `uuid` the same thing without one. Imported first in App.tsx, before any analytics.
 * Where a `crypto.getRandomValues` already exists (the web preview's browser), it is left alone.
 */
const existing = (globalThis as unknown as { crypto?: Record<string, unknown> }).crypto;
if (typeof existing?.getRandomValues !== "function") {
  Object.assign(globalThis, { crypto: { ...existing, getRandomValues } });
}
