// First, before anything that can start analytics: Segment needs `crypto.getRandomValues` (see the file).
import "@/core/utils/randomValues";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CARD_IMAGE, ShopifyProvider } from "@tiledev/sdk-shopify";
import { TileUpdater, TileUpdaterErrorCode } from "@tiledev/tile-updater";
import type { ComponentType } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CommonActions, StackActions } from "@react-navigation/native";
import { captureWarning, initMonitoring, withMonitoring } from "@tiledev/sdk-app-monitoring";
import {
  blockedNamesFrom,
  GIVEAWAY_PRIZE_KEY,
  LiveBubble,
  REHEARSALS,
  ReplayBubble,
  ReplayPlayerProvider,
  ShopifyLiveSellingProvider,
  ShopifyLiveSessionProvider,
  type LiveSellingRoutes,
} from "@tiledev/sdk-apptile-live-selling";
import * as Haptics from "expo-haptics";
import { configureNotificationHistory } from "@tiledev/sdk-tile-notification";
import {
  APP_NAME,
  CART_SOURCE_NAME,
  CART_SYNC,
  ENV,
  LIVE_LAYER_CATEGORY,
  LIVE_LAYER_SNAPSHOT,
  LIVE_SELLING,
  LOGROCKET,
  NOTIFICATION_HISTORY_URL,
  SENTRY,
  SHOPIFY,
  SHOPPER_SERVICES,
  STORE_CREDIT,
  TILE,
  WAITLIST,
  WISHLIST,
} from "@/config";
import { AnalyticsBridge } from "@/core/analytics/AnalyticsBridge";
import { cartHold, cartHoldGuard } from "@/core/services/cartHold";
import { SessionIdentity } from "@/core/analytics/SessionIdentity";
import AppNavigator from "@/navigation";
import { navigationRef } from "@/navigation/navigationRef";
import { screenForLink } from "@/navigation/screenForLink";
import {
  AnalyticsProvider,
  ErrorBoundaryProvider,
  LiveLayerProvider,
  showToast,
  ThemeProvider,
  ToastHost,
  useAnalytics,
  useAppSettings,
  useLL,
  useShopifyAlerts,
} from "@/core/providers";
import type { ReactNode } from "react";
// App-level only, so not in the barrel tiles import: they pull in OneSignal and native modules.
import { CheckoutSheetProvider } from "@/core/providers/CheckoutSheetProvider";
import { BubbleLayer } from "@/core/providers/BubbleLayer";
import { TileNotificationProvider } from "@/core/providers/TileNotificationProvider";
import { PreRecordedPlayerProvider } from "@/core/providers/PreRecordedPlayerProvider";
import { LaunchPermissions } from "@/core/providers/LaunchPermissions";
import { CART_EXTENSIONS } from "@/core/services/cartExtensions";
import { REACTION_LIMIT, REACTION_LIMIT_WORDS_PATH, reactionLimitWords } from "@/core/services/reactionLimit";
import { ShopifyCartSyncHost } from "@tiledev/sdk-apptile-cart-sync";
import { cartSync, showCartSyncMessage } from "@/core/services/cartSync";
import { AppUpdateScreen } from "@/core/overlays/AppUpdateScreen";
import { BuildInfoPanel } from "@/core/overlays/BuildInfoPanel";
import { PreRecordedBubble } from "@/core/overlays/PreRecordedBubble";
import { ShowPicturesForLiveActivities } from "@/core/services/showPicturesForLiveActivities";
import { useShopifyAuth } from "@/core/providers/useShopifyAuth";
import { useLinkTagOptions } from "@/core/services/storeLinks";
import { captureError } from "@/core/utils/log";
import { useEffect } from "react";
import { LogBox, Platform } from "react-native";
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
 *   LiveLayerProvider   remote config; everything below may read it
 *   ThemeProvider       code tokens ⊕ Live Layer brand theme
 *   AnalyticsProvider   sdk-analytics-apptile's provider: the install id, the launch event, page views;
 *                       hooks for tiles/screens; the OneSignal automations leg. Sends nothing until the
 *                       tracking question is answered (`sendAfterTrackingAnswer`)
 *   TileNotificationProvider  registers for push (this is the permission ask, after the tracking
 *                       question's answer); open/foreground events
 *   ShopifyProvider     products, cart, customer session, wishlist; alert copy, cart rules and the
 *                       sign-in method from LL; the toast when a cart hold runs out, on any screen
 *   CheckoutSheetProvider Shopify's Checkout Kit: the one checkout sheet the Checkout page opens over the
 *                       app (native only; nothing on web)
 *   LiveSelling         sdk-apptile-live-selling's providers, given the app's routes, analytics and
 *                       config (below): the gateway client (streams, replays, auction wins and their
 *                       checkout), and the app's one live session: joins the room of the show on air, if any, for
 *                       every surface that shows it (the Live tab's card, the Live screen, the bubble).
 *                       It changes only on the room's events, never on a clock: the tiles that show a
 *                       clock keep their own (the SDK's useAuctionCountdown and useShowClock)
 *   ReplayPlayerProvider the one player for recorded shows: the Replay screen borrows it, and it
 *                       outlives that screen for the bubble
 *   PreRecordedPlayerProvider the same for pre-recorded shows: Pre Record Live borrows it, and its bubble
 *                       carries the show on after the screen closes
 *   SessionIdentity     the signed-in customer on LogRocket and the push identity
 *   ShopifyCartSyncHost Cart Assist: one cart across the shopper's devices (the SDK's host, with the
 *                       app's client and toast from src/core/services/cartSync.tsx)
 *   AnalyticsBridge     cart, wishlist and sign-in events, from the SDK's own events (useShopifyEvents)
 *   AppNavigator        the route table
 *   BubbleLayer         on iOS, a layer of its own on the window for the bubbles, the update screen and the toast,
 *                       which the Checkout page puts back above Checkout Kit's sheet (2026-12-10), so a show
 *                       stays on screen while the shopper checks out; elsewhere, nothing
 *   Bubbles             the replay's and the live show's floating bubbles (the SDK's, from its root) and a
 *                       pre-recorded show's (the app's, on the SDK's frame), above every screen; one at a time
 *   AppUpdateScreen     the splash and a progress bar while an app update downloads, over everything
 *                       but the toast (Freckled Poppy's; tile-updater's own is off, `updateUI: false`)
 *   ToastHost           the one toast surface, above every screen and the bubbles
 *   BuildInfoPanel      tile-updater's debug panel, hidden until the build-info link opens it
 *   ShowPicturesForLiveActivities  saves each live or upcoming show's picture for the iOS Live
 *                       Activity card, which can't fetch it (draws nothing)
 */
function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ErrorBoundaryProvider>
          <LaunchPermissions />
          <LiveLayerProvider
            endpoint={TILE.liveLayerEndpoint}
            appId={TILE.appId}
            env={ENV}
            snapshot={LIVE_LAYER_SNAPSHOT}
            initialCats={LIVE_LAYER_CATEGORY ? [LIVE_LAYER_CATEGORY, "default"] : undefined}
          >
            <ThemeProvider>
              <AnalyticsProvider>
                <TileNotificationProvider>
                  <ShopifyWithAlerts>
                    <CheckoutSheetProvider>
                      <SessionIdentity />
                      <ShopifyCartSyncHost client={cartSync} notify={showCartSyncMessage} />
                      <AnalyticsBridge />
                      <LiveSelling>
                        <ReplayPlayerProvider>
                          <PreRecordedPlayerProvider>
                            <AppNavigator />
                            <BubbleLayer>
                              <Bubbles />
                              <AppUpdateScreen />
                              <ToastHost />
                            </BubbleLayer>
                            <BuildInfoPanel />
                            <ShowPicturesForLiveActivities />
                          </PreRecordedPlayerProvider>
                        </ReplayPlayerProvider>
                      </LiveSelling>
                    </CheckoutSheetProvider>
                  </ShopifyWithAlerts>
                </TileNotificationProvider>
              </AnalyticsProvider>
            </ThemeProvider>
          </LiveLayerProvider>
        </ErrorBoundaryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Where the live pages and bubbles go (sdk-apptile-live-selling 0.14.0): the SDK names no route, so the
 * app's routes are given to it here, once. The bubble and the session's `onPipRestore` dispatch from
 * outside the navigator, through `navigationRef`, and never stack a second Live or Replay screen
 * (`pop: true`): the engine holds one room, and two players would fight over its one picture. The
 * pages drawn over a show as sheets (`sheets`) let the show play on behind them.
 */
const LIVE_ROUTES: LiveSellingRoutes = {
  openLive: (streamId) => {
    if (!streamId || !navigationRef.isReady()) return;
    navigationRef.dispatch(CommonActions.navigate("Live", { streamId }, { pop: true }));
  },
  openReplay: (feedId) => {
    if (!navigationRef.isReady()) return;
    navigationRef.dispatch(CommonActions.navigate("Replay", { feedId }, { pop: true }));
  },
  replaceWithReplay: (feedId, nav) => nav.dispatch(StackActions.replace("Replay", { feedId })),
  // A link to a show still to come (live-selling 0.17.0, ENG-1065): its upcoming page, in the Live screen's place.
  replaceWithUpcoming: (streamId, nav) => nav.dispatch(StackActions.replace("UpcomingLive", { streamId })),
  backToLiveTab: (nav) => nav.dispatch(StackActions.popTo("Tabs", { screen: "LiveTab" })),
  // Back to the tabs already there: a navigate would push a second Tabs over Live (every back from Live and
  // Replay goes Home, sdk-apptile-live-selling 0.16.0).
  openHome: (nav) => nav.dispatch(StackActions.popTo("Tabs", { screen: "Home" })),
  openCart: ({ itemsYouWon }, nav) => nav.navigate("Cart", itemsYouWon ? { screen: "ItemsYouWon" } : undefined),
  openVariantPage: (params, nav) => nav.navigate("VariantSelector", params),
  openSignIn: (method, nav) => nav.navigate("SignIn", { method }),
  // A link the host or a moderator sent, or a show's link lot (0.15.0): a screen of the app when it is one
  // of the store's pages, else the in-app web page. The SDK has put the show in the bubble first.
  openLink: (url, title, nav) => {
    const screen = screenForLink(url, title);
    if (screen) nav.navigate(screen.route, screen.params);
  },
  sheets: ["VariantSelector", "SignIn"],
};

/**
 * The live-selling gateway's config: the store's (app.json), the phone's storage for poll votes, a
 * signed-out shopper's name and the accepted terms; taps on the phone at a show's big moments (decided
 * 2026-10-06, Head of Engineering: "Draw + auction moments"); and the team's rehearsals hidden from
 * every shopper but the team (the SDK's `REHEARSALS`: `apptiletest` in the title, `@apptile.io` emails).
 */
const LIVE_SELLING_CONFIG = { ...LIVE_SELLING, storage: AsyncStorage, haptics: Haptics, hiddenShows: REHEARSALS };

/**
 * sdk-apptile-live-selling's providers with what only the app knows: its routes, its analytics (`liveJoin`,
 * a show's copy of each add that lands), its error reports, its name on the bid bar, and the wins
 * checkout's cart (`CART_SOURCE_NAME`, the prize key the store's cart transform reads, card-size photos).
 * The identity and commerce are the SDK's on the app's sdk-shopify client and customer. A wrapper
 * because `useAnalytics` must run inside AnalyticsProvider.
 */
function LiveSelling({ children }: { children: ReactNode }) {
  const analytics = useAnalytics();
  // Names nobody watching a show can go by (Host, Moderator), a list the PM can change (Settings panel,
  // `settings.live.blockedNames`); the SDK tidies it and keeps the default when it's empty.
  const publishedBlockedNames = useLL<unknown>(BLOCKED_NAMES);
  // The reaction limit, every app's (decided 2026-10-22): the SDK's option since 0.16.0, with the app's toast
  // in the reaction button's own words (src/core/services/reactionLimit.ts).
  const limitWords = reactionLimitWords(useLL<unknown>(REACTION_LIMIT_WORDS_PATH));
  return (
    <ShopifyLiveSellingProvider
      config={LIVE_SELLING_CONFIG}
      cartSourceName={CART_SOURCE_NAME}
      prizeWriteKey={GIVEAWAY_PRIZE_KEY}
      imageTransform={CARD_IMAGE}
      routes={LIVE_ROUTES}
      track={analytics.track}
      onWarning={captureWarning}
      shopName={APP_NAME}
      blockedNames={blockedNamesFrom(publishedBlockedNames)}
      reactionLimit={REACTION_LIMIT}
      onReactionLimitReached={() => showToast(limitWords, "info")}
    >
      {/* A show's room is entered only once it's opened: every phone in it is billed as a viewer. */}
      <ShopifyLiveSessionProvider joinWhenOpened>{children}</ShopifyLiveSessionProvider>
    </ShopifyLiveSellingProvider>
  );
}

/** The three bubbles, their chips in ink at 45% (the SDK's own is a neutral grey). Only one is up at a time. */
function Bubbles() {
  const chipColor = "rgba(17,17,17,0.45)";
  return (
    <>
      <ReplayBubble chipColor={chipColor} />
      <LiveBubble chipColor={chipColor} />
      <PreRecordedBubble chipColor={chipColor} onOpen={openPreRecordLive} />
    </>
  );
}

/** A pre-recorded show's bubble, tapped: its screen, the one already in the stack (as `openLive`). */
function openPreRecordLive(streamId: string) {
  if (!navigationRef.isReady()) return;
  navigationRef.dispatch(CommonActions.navigate("PreRecordLive", { streamId }, { pop: true }));
}

/** The Settings panel's list of names nobody watching a show can go by. */
const BLOCKED_NAMES = ["settings", "live", "blockedNames"] as const;

/** Stamped on every cart, new and stored (sdk-shopify `cartAttributes`). */
const CART_ATTRIBUTES = [{ key: "source_name", value: CART_SOURCE_NAME }];

/**
 * Where the cart's units came from (a live show, a replay, the rest of the app), counted in the cart's
 * `_apptile_attribution` attribute after each line write (sdk-shopify 0.9.1's attribution; Freckled
 * Poppy's model). On since SDK move 6 (2026-10-06): the variant page now passes a show's source, as quick
 * add did ("Live shop today"). Checkout lands it before it opens (`useCheckout().prepare`).
 */
const ATTRIBUTION = { enabled: true };

/**
 * Saved products (Favorites) and waited-on sizes (Waitlist) are drawn as cards, so the provider loads
 * them at the grids' card size, which the product page also opens on. Without it they were originals.
 */
const SHOPIFY_CONFIG = { ...SHOPIFY, imageTransforms: { wishlist: CARD_IMAGE, waitlist: CARD_IMAGE } };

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
  const { messages, cartPolicy, onEvent, reservationExpiredAlert } = useShopifyAlerts();
  const auth = useShopifyAuth();
  const linkTags = useLinkTagOptions();
  // Every collection's page size (sdk-shopify's `useCollectionPage`); a value that isn't a number keeps the SDK's 12.
  const perPage = Number(useLL<number | string>(PRODUCTS_PER_PAGE_PATH));
  const productsPerPage = Number.isFinite(perPage) ? Math.min(24, Math.max(6, Math.round(perPage))) : undefined;
  // Common Buttons' "Quick Add": what a card's Add to Cart does, not whether it shows (decided
  // 2026-10-22, Head of Engineering). On (the default), one variant goes straight into the cart; off, every
  // tap opens the variant page. sdk-shopify 0.22 applies it to every quick add, the live shows' included.
  const app = useAppSettings();
  // Reads the hold duration now, so the first add-to-cart doesn't wait for it.
  useEffect(() => cartHold.prime(), []);
  return (
    <ShopifyProvider
      // The profile photo and shared favourites (sdk-shopify 0.28; an older SDK ignores them).
      {...SHOPPER_SERVICES}
      config={SHOPIFY_CONFIG}
      storage={AsyncStorage}
      wishlistKeepDeleted
      wishlistStorageKey={WISHLIST.storageKey}
      wishlistMigrateFrom={WISHLIST.migrateFrom}
      waitlistStorageKey={WAITLIST.storageKey}
      waitlistMigrateFrom={WAITLIST.migrateFrom}
      messages={messages}
      cartPolicy={cartPolicy}
      // Each SDK event is a toast. AnalyticsBridge hears the same events inside the provider (useShopifyEvents).
      onEvent={onEvent}
      auth={auth}
      storeCredit={STORE_CREDIT}
      // Cart Hold claims around every cart write (src/core/services/cartHold.ts).
      cartGuard={cartHoldGuard}
      cartExtensions={CART_EXTENSIONS}
      // A toast the moment a reservation runs out, on any screen, and the cart read after it everywhere
      // (sdk-shopify 0.19, ENG-695); the Settings panel's Cart Alerts switch turns the toast off.
      reservationExpiredAlert={reservationExpiredAlert}
      // Every cart says it came from the app: production's stamp (CartSourceStamp), missing until 2026-10-04.
      cartAttributes={CART_ATTRIBUTES}
      attribution={ATTRIBUTION}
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
