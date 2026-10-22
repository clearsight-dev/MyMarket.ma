import type { ImageSourcePropType } from "react-native";
import { APP_NAME, APP_VERSION, BRAND, REF_NUMBER, STORE_WEB_HOSTS } from "@/config";

/**
 * The app's own icon, bundled: app.json's `expo.icon` (`./assets/icon.png`), the picture on the phone's
 * home screen. A `require` can't take a path read from app.json, so the path is written here; a test
 * (appInfo.test.ts) keeps it the one app.json names.
 */
const APP_ICON: ImageSourcePropType = require("../../../assets/icon.png");

/**
 * What a tile's wiring may read about the app it sits in (2026-10-21, the SDK-only wiring): its name, its
 * store version and QA build reference, its brand links (app.json's `extra.brand`: rewards, contact and
 * the policies), its store's own website hosts, and its icon (2026-10-22, ENG-949: the Notification
 * Center's picture for a notification that has none). In the app contract so a tile dropped into another
 * app reads that app, never an app file; every app built on the base has the same app.json keys. From
 * app.json through src/config, not expo-constants, so the Tile web preview shows the same values as a phone.
 */
export const APP_INFO = {
  name: APP_NAME,
  version: APP_VERSION,
  refNumber: REF_NUMBER,
  brand: BRAND,
  storeWebHosts: STORE_WEB_HOSTS,
  icon: APP_ICON,
} as const;
