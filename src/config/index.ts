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

/** The store version, shown at the foot of Account. */
export const APP_VERSION = app.expo.version;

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
 * Null when nothing is published.
 */
export const LIVE_LAYER_SNAPSHOT: LiveLayerSnapshot | null =
  // Through `unknown`: the file's own type is whatever was published, which TypeScript reads field by field.
  (liveLayerSnapshots as unknown as Record<TileEnv, LiveLayerSnapshot | null>)[ENV] ?? null;

export const SHOPIFY = extra.shopify;

/**
 * What this app calls itself on a cart, as the `source_name` cart attribute: the store's app-only
 * discount function applies nothing to a cart without it, and the auction order webhook matches it.
 * Production's exact value (its `CART_SOURCE_NAME`); it must never change.
 */
export const CART_SOURCE_NAME = "apptile-mobile-app-builder";

export const CUSTOMER_ACCOUNT = extra.customerAccount;

/**
 * Where the shopper's store credit comes from (sdk-shopify `StoreCreditOptions`, `ShopifyProvider`'s
 * `storeCredit`): app.json's `extra.storeCredit`. Amore's is Tile Credit, as old Amore (amore-ui-kit
 * `TILE_CREDIT`; decided 2026-10-05, Head of Engineering): any signed-in shopper has a balance, whichever
 * way they signed in. Read as optional: an app without it has no store credit (`useStoreCredit` shows none).
 */
export const STORE_CREDIT = (extra as { storeCredit?: StoreCreditOptions }).storeCredit;

/**
 * The live-selling SDK's config. `silentAuctions` (sdk-apptile-live-selling 0.12): the store's id on
 * Apptile's auction service is its Apptile UUID (`extra.apptile.appId`, as Cart Hold's), so a store with
 * silent auctions has them with no setting of its own; a store with none gets empty lists.
 */
export const LIVE_SELLING = { ...extra.liveSelling, silentAuctions: { appId: extra.apptile.appId } };

/**
 * Cart Hold (`@tiledev/sdk-apptile-cart-hold`): reserves the stock behind a cart line for the
 * merchant's window. Production's endpoints. `appId` is the Apptile UUID (`extra.apptile.appId`), not
 * the Tile id: the manager keys holds by it. Off in the web preview, which must never claim real
 * stock.
 */
export const CART_HOLD = {
  enabled: extra.cartHold.enabled && Platform.OS !== "web",
  appId: extra.apptile.appId,
  managerUrl: extra.cartHold.managerUrl,
  reservationUrl: extra.cartHold.reservationUrl,
} as const;

/**
 * Cart Assist (`@tiledev/sdk-apptile-cart-sync`): one cart across the shopper's devices, through the
 * Customer Account API and Apptile's cart-sync service. Production's endpoints; the merge service is
 * platform-wide (shared with every store), and Cart Hold's app id is the one Apptile keys carts by.
 */
export const CART_SYNC = {
  enabled: extra.cartAssist.enabled,
  apiUrl: extra.cartAssist.apiUrl,
  mergeApiUrl: extra.cartAssist.mergeApiUrl,
} as const;

/**
 * The shopper's profile photo, favourites synced to their account, and shared wishlists (sdk-shopify 0.29,
 * docs/shopper-profile.md), as `ShopifyProvider` props. All of it goes to `shopper-actions` on Cloud Run (the
 * apptile-functions repo), which writes with the shopper's own Customer Account token: only a Shopify sign-in
 * can change the photo, sync favourites or share. A share is a link on the store's own site,
 * `/pages/wishlist?wishlistshare=…`, which the SharedWishlist screen opens in the app.
 */
export const SHOPPER_SERVICES = {
  profileApi: { baseUrl: "https://shopper-actions-638743550702.us-east1.run.app", apptileAppId: extra.apptile.appId },
} as const;

export const BRAND = extra.brand;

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

/**
 * Where the Waitlist is kept, the same way: the Apptile engine's key (`<apptile app id>_WaitlistProducts`,
 * entries `{ id, handle }`: the numeric variant id and the product's handle), now also holding each
 * variant so the tab works offline; and the React Native build's `waitlist.entries`, merged once.
 */
export const WAITLIST = {
  storageKey: `${extra.apptile.appId}_WaitlistProducts`,
  migrateFrom: ["waitlist.entries"],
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
 * build (docs/00-platform-context.md, "App links: set up per app"). None for Amore (decided 2026-10-08,
 * Head of Engineering: "ignore applinks for amore"), so its https links open in the browser.
 */
export const APP_LINK_HOSTS: string[] = ((app.expo.ios as { associatedDomains?: string[] }).associatedDomains ?? [])
  .filter((entry) => entry.startsWith("applinks:"))
  .map((entry) => entry.slice("applinks:".length).toLowerCase());

/** The app's own link scheme (`amorefashion`), for a store page the app opens as its own link. */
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
 * which app and channel (`amorefashion-production` / `amorefashion-dev`) and every event is tagged
 * `app: <extra.sentry.appTag>` (`amorefashion` here), but Sentry groups by stack trace, so two apps that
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
