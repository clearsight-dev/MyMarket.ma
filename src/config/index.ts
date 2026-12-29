import type { StoreCreditOptions } from "@tiledev/sdk-shopify";
import { TileUpdater } from "@tiledev/tile-updater";
import { Platform } from "react-native";
import app from "../../app.json";
import type { LiveLayerSnapshot } from "@/core/providers/LiveLayerProvider";
import liveLayerSnapshots from "./liveLayerSnapshot.json";

/**
 * Everything comes from app.json. It is imported directly rather than read through
 * expo-constants, so the Tile web preview gets exactly the same values as a native build.
 */
const { extra } = app.expo;

export type TileEnv = "dev" | "prod";

/**
 * One switch: the OTA channel baked into the binary (the tile-updater plugin in app.json).
 * `production` reads the prod Live Layer; any other channel, and the web preview, reads dev.
 * It is read once, at launch: resetting the channel in the debug panel (`BuildInfoPanel`) moves the
 * Live Layer with it from the next reload or launch.
 */
function resolveEnv(): TileEnv {
  if (Platform.OS === "web") return "dev";
  try {
    return TileUpdater.isSupported === true && TileUpdater.getChannel() === "production"
      ? "prod"
      : "dev";
  } catch {
    return "dev";
  }
}

export const ENV: TileEnv = resolveEnv();

export const APP_NAME = app.expo.name;

/** The store version, shown at the foot of Account. The App Store's numbers run apart from Google Play's (`ios.version`). */
export const APP_VERSION = Platform.OS === "ios" ? app.expo.ios.version : app.expo.version;

/** The QA build reference shown under the version, as in production. */
export const REF_NUMBER = extra.refNumber;

export const TILE = extra.tile;

/**
 * The Live Layer category this app reads first (`extra.tile.liveLayerCategory`, 2026-10-26): empty, the
 * base layer every app on the Tile app shares. A store's rebuilt app that shares its Tile app with the app
 * it replaces sets its own, so its values are published where the old app never looks: the old app reads
 * the base layer, this one `<category>`, then the base layer when nothing is published there. The Live Layer
 * scripts publish to and read the same category.
 */
export const LIVE_LAYER_CATEGORY = (TILE as { liveLayerCategory?: string }).liveLayerCategory?.trim() ?? "";

/**
 * The bundled copy of what this build's environment has published to its Live Layer, shown on a launch's
 * first render (`npm run live-layer:snapshot` before every build and update; docs/ARCHITECTURE.md §7.1).
 * While production has nothing published, a phone shows the other copy, the store's own content, rather than
 * the tiles' blank defaults (2026-12-28); the first publish to production replaces it.
 */
// Through `unknown`: the file's own type is whatever was published, which TypeScript reads field by field.
const snapshots = liveLayerSnapshots as unknown as Record<TileEnv, LiveLayerSnapshot | null>;
export const LIVE_LAYER_SNAPSHOT: LiveLayerSnapshot | null = snapshots[ENV] ?? snapshots.dev ?? null;

export const SHOPIFY = extra.shopify;

/**
 * What this app calls itself on a cart, as the `source_name` cart attribute: the store's app-only
 * discount function applies nothing to a cart without it.
 * Production's exact value (its `CART_SOURCE_NAME`); it must never change.
 */
export const CART_SOURCE_NAME = "apptile-mobile-app-builder";

export const CUSTOMER_ACCOUNT = extra.customerAccount;

/**
 * Where the shopper's store credit comes from (sdk-shopify `StoreCreditOptions`, `ShopifyProvider`'s
 * `storeCredit`): app.json's `extra.storeCredit`. MyMarket has none, so
 * `useStoreCredit` shows none.
 */
export const STORE_CREDIT = (extra as { storeCredit?: StoreCreditOptions }).storeCredit;

/**
 * The store's id on Apptile's own services: its Apptile UUID (`extra.apptile.appId`), not the Tile id.
 * Cart Assist keys carts by it.
 */
export const APPTILE_APP_ID = extra.apptile.appId;

/**
 * Cart Assist (`@tiledev/sdk-apptile-cart-sync`): one cart across the shopper's devices, through the
 * Customer Account API and Apptile's cart-sync service. Production's endpoints; the merge service is
 * platform-wide (shared with every store).
 */
export const CART_SYNC = {
  enabled: extra.cartAssist.enabled,
  apiUrl: extra.cartAssist.apiUrl,
  mergeApiUrl: extra.cartAssist.mergeApiUrl,
} as const;

/**
 * The base's shopper services (sdk-shopify 0.29): a profile photo, favourites synced to the account and shared
 * wishlists. Off in MyMarket: without `profileApi` the SDK reports them unavailable, so no screen offers them and nothing
 * is sent to that service. The photo picker (`expo-image-picker`) isn't in the app either: it would bring back the photo
 * and camera permissions the merchant asked to have removed (SUP-1147).
 */
export const SHOPPER_SERVICES: { profileApi?: { baseUrl: string; apptileAppId: string } } = {};

/**
 * Checkout on a phone when the Live Layer's `settings.checkout.type` says nothing: `true` opens Shopify's Checkout Kit
 * sheet (the base's), `false` shows Shopify's checkout page inside the app under our own header. The setting picks since
 * 2026-12-29 (src/screens/Checkout), so changing the checkout needs no release.
 */
export const CHECKOUT_KIT: boolean = true;

/**
 * iOS's "Allow … to track your activity" question at launch. Off (2026-12-28): the app doesn't track. The module isn't in
 * the iPhone build either (package.json, `expo.autolinking.ios.exclude`), so turning it on also needs that line removed,
 * `NSUserTrackingUsageDescription` back in app.json, and a new store build. The App Store's privacy answers must agree:
 * an app that says it tracks and never asks is rejected (5.1.2).
 */
export const ASK_TO_TRACK: boolean = false;

export const BRAND = extra.brand;

/** Account's language row: its icon and the route it opens. Never translated, unlike its label. */
export const LANGUAGE_PAGE = extra.languagePage;

/** The `expo-splash-screen` plugin's options in app.json: what the launch splash looks like. */
interface SplashOptions {
  backgroundColor?: string;
  resizeMode?: string;
}
const splashOptions: SplashOptions =
  (app.expo.plugins as unknown[]).find(
    (plugin): plugin is [string, SplashOptions] => Array.isArray(plugin) && plugin[0] === "expo-splash-screen",
  )?.[1] ?? {};

/** A colour the update screen can work its ink out from: `#rgb` or `#rrggbb`. */
const HEX_COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * The launch splash, for the update screen (`AppUpdateScreen`), which shows `assets/splash.png` the way
 * the splash does. The colour is the plugin's top-level `backgroundColor`, the one that goes with
 * `splash.png`, on both platforms (Android's own `android.backgroundColor` goes with its own picture):
 * the bands above and below the picture must match its edges. No splash, or a colour that isn't a hex:
 * white, a neutral splash. The picture fits as the splash's `resizeMode` says (`cover` or `contain`).
 */
export const SPLASH = {
  backgroundColor:
    splashOptions.backgroundColor && HEX_COLOUR.test(splashOptions.backgroundColor) ? splashOptions.backgroundColor : "#FFFFFF",
  resizeMode: splashOptions.resizeMode === "cover" ? "cover" : "contain",
} as const;

/**
 * Where Favorites is kept: the key Apptile's engine used (`<apptile app id>_WishlistProducts`, entries
 * `{ id, handle }`), now also holding each saved product so the tab works offline; and the key of the
 * React Native build that followed (sdk-shopify's default), merged into it once. Shoppers keep their
 * favorites whichever app they ran.
 */
export const WISHLIST = {
  storageKey: `${extra.apptile.appId}_WishlistProducts`,
  migrateFrom: ["tile:shopify:wishlist:v1"],
};

/** Sent-push history: a static JSON per shop at `<historyCdnUrl><storeDomain>.json`. */
export const NOTIFICATION_HISTORY_URL = `${extra.notifications.historyCdnUrl}${extra.shopify.storeDomain}.json`;

/**
 * The store's own website (app.json's `extra.shopify.webDomains`, then the store's own Shopify domain,
 * `extra.shopify.storeDomain`): a push's link to it opens the app's screen, and its pages (Account's App
 * Policy, Contact Us…) open in the in-app browser. JavaScript only, so it works with or without app links.
 * The Shopify domain is the store's too (2026-10-27, Sahil: a product link on `<store>.myshopify.com` opened
 * as another site's page; Sparkl lists its own in `webDomains`). The website comes first: it is the one
 * the app opens a store page on.
 */
export const STORE_WEB_HOSTS: string[] = [...new Set([...extra.shopify.webDomains, extra.shopify.storeDomain].filter(Boolean).map((host) => host.toLowerCase()))];

/**
 * The store domains whose https links the phone hands to this app (iOS universal links, Android app
 * links), from app.json's `ios.associatedDomains`; its Android `intentFilters` list the same hosts
 * (`npm run check:app-links`). Native: each app sets them up for its production domain, with a new
 * build (docs/00-platform-context.md, "App links: set up per app").
 */
export const APP_LINK_HOSTS: string[] = ((app.expo.ios as { associatedDomains?: string[] }).associatedDomains ?? [])
  .filter((entry) => entry.startsWith("applinks:"))
  .map((entry) => entry.slice("applinks:".length).toLowerCase());

/** The app's own link scheme (`mymarket`), for a store page the app opens as its own link. */
export const APP_SCHEME = app.expo.scheme[0];

/**
 * Deep-link prefixes: every scheme the binary registers, including Shopify's `shop.<id>.app`, and the
 * app-link domains (`APP_LINK_HOSTS`), the only https links the phone hands to the app.
 */
export const LINK_PREFIXES = [
  ...app.expo.scheme.map((scheme) => `${scheme}://`),
  ...APP_LINK_HOSTS.map((host) => `https://${host}`),
];

export const ANALYTICS = {
  // Only prod store builds on a device report. Dev builds and the web preview never
  // touch the store's production dashboards.
  enabled: extra.analytics.enabled && ENV === "prod" && !__DEV__ && Platform.OS !== "web",
  apptileAppId: extra.apptile.appId,
  oneSignalAppId: extra.push.oneSignalAppId,
  segmentWriteKey: extra.analytics.segmentWriteKey,
} as const;

/**
 * Push registers the device on native builds of either channel. Never on web: push has no meaning
 * there (the notification SDK's web build is a no-op anyway).
 */
export const PUSH = {
  enabled: Boolean(extra.push.oneSignalAppId) && Platform.OS !== "web",
  oneSignalAppId: extra.push.oneSignalAppId,
} as const;

/** app.json's `extra.sentry.appTag`, read as optional: an app with no tag of its own sends none, rather than another app's. */
const sentryAppTag = (extra.sentry as { appTag?: string }).appTag;

/**
 * Crash reporting. Apptile's shared `tile-mobile-apps` project, as k-marie. The environment says
 * which app and channel (`mymarket-ma-production` / `mymarket-ma-dev`) and every event is tagged
 * `app: <extra.sentry.appTag>` (`mymarket-ma` here), but Sentry groups by stack trace, so two apps that
 * crash in the same SDK frame share one issue. Only this app's own project would separate them.
 * Native release builds only: dev builds and the web preview show the error on screen already.
 */
export const SENTRY = {
  enabled: Boolean(extra.sentry.dsn) && !__DEV__ && Platform.OS !== "web",
  dsn: extra.sentry.dsn,
  environment: `${extra.sentry.environment}-${ENV === "prod" ? "production" : "dev"}`,
  tracesSampleRate: extra.sentry.tracesSampleRate,
  // Off: on, it attaches IP addresses and request headers to every event.
  sendDefaultPii: extra.sentry.sendDefaultPii,
  // The project is shared with other Apptile apps; the tag is what a dashboard groups by.
  tags: sentryAppTag ? { app: sentryAppTag } : undefined,
} as const;

/**
 * Session replay. Apptile's shared `tile-mobile` project, as k-marie. Sessions are told apart by
 * the customer traits `identifyUser` (`@tiledev/sdk-app-monitoring`) attaches. Native release builds only.
 */
export const LOGROCKET = {
  enabled: Boolean(extra.logRocket.appId) && !__DEV__ && Platform.OS !== "web",
  appId: extra.logRocket.appId,
} as const;
