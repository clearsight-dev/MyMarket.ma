import { APP_NAME, APP_VERSION, BRAND, REF_NUMBER, STORE_WEB_HOSTS } from "@/config";

/**
 * What a tile's wiring may read about the app it sits in (2026-10-21, the SDK-only wiring): its name, its
 * store version and QA build reference, its brand links (app.json's `extra.brand`: rewards, contact and
 * the policies) and its store's own website hosts. In the app contract so a tile dropped into another app
 * reads that app, never an app file; every app built on the base has the same app.json keys. From app.json
 * through src/config, not expo-constants, so the Tile web preview shows the same values as a phone.
 */
export const APP_INFO = {
  name: APP_NAME,
  version: APP_VERSION,
  refNumber: REF_NUMBER,
  brand: BRAND,
  storeWebHosts: STORE_WEB_HOSTS,
} as const;
