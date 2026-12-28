// First, before anything that can start analytics: Segment needs `crypto.getRandomValues` (see the file).
import "@/core/utils/randomValues";
import "@/core/utils/browserTimers";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CARD_IMAGE, ShopifyProvider } from "@tiledev/sdk-shopify";
import { TileUpdater, TileUpdaterErrorCode } from "@tiledev/tile-updater";
import type { ComponentType } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { initMonitoring, withMonitoring } from "@tiledev/sdk-app-monitoring";
import { configureNotificationHistory } from "@tiledev/sdk-tile-notification";
import {
  CART_SOURCE_NAME,
  CART_SYNC,
  ENV,
  LIVE_LAYER_SNAPSHOT,
  LOGROCKET,
  NOTIFICATION_HISTORY_URL,
  SENTRY,
  SHOPIFY,
  SHOPPER_SERVICES,
  STORE_CREDIT,
  TILE,
  WISHLIST,
} from "@/config";
import { AnalyticsBridge } from "@/core/analytics/AnalyticsBridge";
import { SessionIdentity } from "@/core/analytics/SessionIdentity";
import AppNavigator from "@/navigation";
import {
  AnalyticsProvider,
  ErrorBoundaryProvider,
  LiveLayerProvider,
  showToast,
  ThemeProvider,
  ToastHost,
  useAppSettings,
  useLL,
  useShopifyAlerts,
} from "@/core/providers";
import { useMemo, type ReactNode } from "react";
import { LanguageContent, LanguageProvider, liveLayerCatsFor, useLanguage } from "@/core/language/LanguageProvider";
// App-level only, so not in the barrel tiles import: they pull in OneSignal and native modules.
import { CheckoutSheetProvider } from "@/core/providers/CheckoutSheetProvider";
import { TileNotificationProvider } from "@/core/providers/TileNotificationProvider";
import { LaunchPermissions } from "@/core/providers/LaunchPermissions";
import { ShopifyCartSyncHost } from "@tiledev/sdk-apptile-cart-sync";
import { cartSync, showCartSyncMessage } from "@/core/services/cartSync";
import { AppUpdateScreen } from "@/core/overlays/AppUpdateScreen";
import { ForceUpdateScreen } from "@/core/overlays/ForceUpdateScreen";
import { BuildInfoPanel } from "@/core/overlays/BuildInfoPanel";
import { useShopifyAuth } from "@/core/providers/useShopifyAuth";
import { useLinkTagOptions } from "@/core/services/storeLinks";
import { captureError } from "@/core/utils/log";
import { LogBox, Platform, StatusBar } from "react-native";
// Fixture mode (src/test/fixture): a dev build, web, or EXPO_PUBLIC_FIXTURES=1 installs sdkMock; a store build never does.
if (__DEV__ || Platform.OS === "web" || process.env.EXPO_PUBLIC_FIXTURES === "1") require("@/test/fixture").install();

// Debug builds only: the two warnings every launch prints and nothing can act on, silenced so their
// yellow toast doesn't sit over a screen's bottom bar while testing on a phone (decided 2026-10-05,
// Head of Engineering). tile-updater can't check for updates in a Debug build or without prebuild's
// fingerprint, and Home's top tabs reuse the name of the bottom tab they sit in. Every other warning
// still shows.
if (__DEV__) {
  LogBox.ignoreLogs([
    "[Tile Updater] updateStrategy is 'fingerprint'",
    "[Tile Updater] Update checks are inert in a Debug build",
    "Found screens with the same name nested inside one another",
  ]);
}

/**
 * Diagnostics first, at module scope, before any provider's module runs: Sentry only captures what
 * happens after init. Both tools are off in dev and in the web preview (the SDK's gate and ours).
 */
initMonitoring({ sentry: SENTRY, logRocket: LOGROCKET });
// The notification history's file and where "seen" is kept, set once (sdk-tile-notification 0.6): the
// bell's count, the history page and their tiles read them with no arguments, on web too.
if (typeof configureNotificationHistory === "function") configureNotificationHistory({ historyUrl: NOTIFICATION_HISTORY_URL, storage: AsyncStorage });

/**
 * Provider order is load-bearing: each one may use everything above it.
 *
 *   ErrorBoundaryProvider catches everything below, styled from base tokens
 *   LaunchPermissions   the App Tracking Transparency question (iOS), in rounds from the first frame;
 *                       analytics and push wait for its answer, then send what they always did
 *                       (decided 2026-10-20, Head of Engineering: "Ask first, data unchanged"; §8.2 of
 *                       docs/ARCHITECTURE.md). Draws nothing; first, so it waits for nothing to load
 *   LanguageProvider    the shopper's language, read before the Live Layer so it starts on that language's content
 *   LiveLayerProvider   remote config; everything below may read it
 *   ThemeProvider       code tokens ⊕ Live Layer brand theme
 *   AnalyticsProvider   sdk-analytics-apptile's provider: the install id, the launch event, page views;
 *                       hooks for tiles/screens; the OneSignal automations leg. Sends nothing until the
 *                       tracking question is answered (`sendAfterTrackingAnswer`)
 *   TileNotificationProvider  registers for push (this is the permission ask, after the tracking
 *                       question's answer); open/foreground events
 *   ShopifyProvider     products, cart, customer session, wishlist; alert copy, cart rules and the
 *                       sign-in method from LL
 *   CheckoutSheetProvider Shopify's Checkout Kit: the one checkout sheet the Checkout page opens over the
 *                       app (native only; nothing on web)
 *   SessionIdentity     the signed-in customer on LogRocket and the push identity
 *   ShopifyCartSyncHost Cart Assist: one cart across the shopper's devices (the SDK's host, with the
 *                       app's client and toast from src/core/services/cartSync.tsx)
 *   AnalyticsBridge     cart, wishlist and sign-in events, from the SDK's own events (useShopifyEvents)
 *   AppNavigator        the route table
 *   AppUpdateScreen     the splash and a progress bar while an app update downloads, over everything
 *                       but the toast (Freckled Poppy's; tile-updater's own is off, `updateUI: false`)
 *   ToastHost           the one toast surface, above every screen
 *   BuildInfoPanel      tile-updater's debug panel, hidden until the build-info link opens it
 *
 * The D2C base has no live selling (decided 2026-10-26, docs/D2C.md): no live providers, bubbles or
 * picture-in-picture here.
 */
function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Dark clock and battery icons on the app's white pages: Expo SDK 58 no longer reads app.json's `androidStatusBar`. */}
      <StatusBar barStyle="dark-content" />
      <SafeAreaProvider>
        <ErrorBoundaryProvider>
          <LaunchPermissions />
          <LanguageProvider>
            {(launchLanguage) => (
          <LiveLayerProvider
            endpoint={TILE.liveLayerEndpoint}
            appId={TILE.appId}
            env={ENV}
            snapshot={LIVE_LAYER_SNAPSHOT}
            initialCats={liveLayerCatsFor(launchLanguage)}
          >
            <LanguageContent>
            <ThemeProvider>
              <AnalyticsProvider>
                <TileNotificationProvider>
                  <ShopifyWithAlerts>
                    <CheckoutSheetProvider>
                      <SessionIdentity />
                      <ShopifyCartSyncHost client={cartSync} notify={showCartSyncMessage} />
                      <AnalyticsBridge />
                      <AppNavigator />
                      <AppUpdateScreen />
                      <ForceUpdateScreen />
                      <ToastHost />
                      <BuildInfoPanel />
                    </CheckoutSheetProvider>
                  </ShopifyWithAlerts>
                </TileNotificationProvider>
              </AnalyticsProvider>
            </ThemeProvider>
            </LanguageContent>
          </LiveLayerProvider>
            )}
          </LanguageProvider>
        </ErrorBoundaryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Stamped on every cart, new and stored (sdk-shopify `cartAttributes`). */
const CART_ATTRIBUTES = [{ key: "source_name", value: CART_SOURCE_NAME }];

/**
 * Saved products (Favorites) are drawn as cards, so the provider loads them at the grids' card size,
 * which the product page also opens on. Without it they were originals.
 */
const SHOPIFY_CONFIG = { ...SHOPIFY, imageTransforms: { wishlist: CARD_IMAGE } };

/** The Settings panel's "Products Loaded Per Page" (`app.storefront.productsPerPage`, 6–24). */
const PRODUCTS_PER_PAGE_PATH = ["app", "storefront", "productsPerPage"] as const;

/** The shopper's products per row, where production's app kept it (the same `prefs.*` form as Dynamic Font Size's key). */
const GRID_COLUMNS_KEY = "prefs.productGridColumns";

/**
 * ShopifyProvider with its alert copy, cart rules and sign-in method read from the Live Layer, and
 * every SDK event raised as a toast. A wrapper because those hooks must run inside LiveLayerProvider.
 * AsyncStorage keeps the cart id and wishlist across launches (same keys as prod); the session is in
 * the keychain (`auth.*`, production's keys).
 */
function ShopifyWithAlerts({ children }: { children: ReactNode }) {
  // Every Shopify read is in the app's language; a new one remounts the tree under it (the `key`).
  const { language } = useLanguage();
  const config = useMemo(() => ({ ...SHOPIFY_CONFIG, language: language.code }), [language]);
  const { messages, cartPolicy, onEvent } = useShopifyAlerts();
  const auth = useShopifyAuth();
  const linkTags = useLinkTagOptions();
  // Every collection's page size (sdk-shopify's `useCollectionPage`); a value that isn't a number keeps the SDK's 12.
  const perPage = Number(useLL<number | string>(PRODUCTS_PER_PAGE_PATH));
  const productsPerPage = Number.isFinite(perPage) ? Math.min(24, Math.max(6, Math.round(perPage))) : undefined;
  // Common Buttons' "Quick Add": what a card's Add to Cart does, not whether it shows (decided
  // 2026-10-22, Head of Engineering). On (the default), one variant goes straight into the cart; off, every
  // tap opens the variant page. sdk-shopify 0.22 applies it to every quick add.
  const app = useAppSettings();
  return (
    <ShopifyProvider
      key={language.code}
      // The profile photo and shared favourites: off for MyMarket (src/config).
      {...SHOPPER_SERVICES}
      config={config}
      storage={AsyncStorage}
      wishlistKeepDeleted
      wishlistStorageKey={WISHLIST.storageKey}
      wishlistMigrateFrom={WISHLIST.migrateFrom}
      messages={messages}
      cartPolicy={cartPolicy}
      // Each SDK event is a toast. AnalyticsBridge hears the same events inside the provider (useShopifyEvents).
      onEvent={onEvent}
      auth={auth}
      storeCredit={STORE_CREDIT}
      // Every cart says it came from the app: production's stamp (CartSourceStamp), missing until 2026-10-04.
      cartAttributes={CART_ATTRIBUTES}
      // A sign-out starts a fresh cart only with Cart Assist on, which brings the old one back at the next
      // sign-in; without it the reset would lose the cart (sdk-shopify 0.25.0, decided 2026-10-27).
      resetCartOnSignOut={CART_SYNC.enabled}
      // A link's ref and utm_ tags on the cart, for order attribution (sdk-shopify 0.11.0; src/core/services/storeLinks.ts).
      linkTags={linkTags}
      productsPerPage={productsPerPage}
      gridColumnsStorageKey={GRID_COLUMNS_KEY}
      quickAddStraightToCart={app.buttons.allowQuickAdd ?? true}
    >
      {children}
    </ShopifyProvider>
  );
}

/** Update failures no retry clears: a damaged bundle, a bad signature, a bundle that crashed before. */
const STRANDED_CODES = new Set<string>([
  TileUpdaterErrorCode.INVALID_BUNDLE,
  TileUpdaterErrorCode.SIGNATURE_VERIFICATION_FAILED,
  TileUpdaterErrorCode.BUNDLE_IN_CRASHED_HISTORY,
]);

/**
 * OTA wraps the whole tree, and Sentry wraps OTA: anything outside Sentry's wrap can't be reported,
 * and the OTA layer is the one that can ship a broken bundle to every device at once.
 * The web preview stubs the updater, and on older builds its `wrap` did not return a function, so
 * fall back to the bare app rather than fail at import.
 */
const withUpdater = TileUpdater.wrap({
  appId: TILE.appId,
  apiUrl: TILE.otaApiUrl,
  updateStrategy: "fingerprint",
  checkOnForeground: true,
  // tile-updater draws nothing: `AppUpdateScreen` is the update screen (its overlay would hold the
  // whole app back until the check answers, and its banner crashes in 0.5.1). Silent is 0.5.1's
  // default; written out so a version that changes it can't turn them on.
  updateUI: false,
  // Force update: asks which store versions may still run (`tile ota policy`); `ForceUpdateScreen` draws the wall.
  updateGate: { ui: false },
  // Every failed check or download, to Sentry. One that can't install is marked `stranded`: the phones
  // hitting it are the ones still carrying what the update fixes, and no retry will clear it
  // (Freckled Poppy reports these as fatal; sdk-app-monitoring 0.1 has no level, so it's a detail).
  onError: (error, info) =>
    captureError(error, {
      at: "appUpdate",
      kind: info.kind,
      stage: info.stage,
      code: info.code,
      retryable: info.retryable,
      stranded: STRANDED_CODES.has(String(info.code)),
    }),
});

export default withMonitoring(
  (typeof withUpdater === "function"
    ? withUpdater(App as ComponentType<Record<string, unknown>>)
    : App) as ComponentType,
);
