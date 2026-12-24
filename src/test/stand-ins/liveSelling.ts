/**
 * @tiledev/sdk-apptile-live-selling for tests (src/test/setup.ts). The real package needs Zego's native
 * engine and the picture-in-picture module, so tests get the pieces the app's tiles and overlays draw
 * with, and nothing else:
 *
 * - `LiveVideoTarget`: a plain view carrying its props (`testID` `live-video`), so a test reads
 *   `props.active` and `props.muted` to see whether the surface claims the picture and how it sounds.
 * - `useLiveSession`: the session a test sets with `setTestLiveSession` (an idle, ended one by default),
 *   with every action a `jest.fn`, so a test sees what a control asked the session to do.
 * - `capabilitiesFor`: the package's own (a pure function, from its `dist/sessionTypes`).
 * - `useAuctionCountdown` and `useShowClock`: the package's own (plain React timers, from its
 *   `dist/react/clocks`), so a tile that keeps its own clock counts in its tests as it does in the app.
 * - The Shopify helpers and the cart's prize helpers (`createShopifyLiveCommerce`,
 *   `createShopifyLiveIdentity`, `isGiveawayPrizeLine`, `prizeLinePrice`, `GIVEAWAY_PRIZE_KEYS`, and since
 *   0.9.3 `prizesCoveredByGiveawayCodes`, `isGiveawayCode`, `GIVEAWAY_CODE_PREFIX`; since 0.10.0 the cart
 *   page's `giveawayPrizeExtension`): the
 *   package's own, plain functions from its `dist` (SDK move 4, 2026-10-06), so the cart and the
 *   provider's config work in tests as in the app.
 * - The live show helpers (SDK move 5, 2026-10-06), the package's own plain functions from its `dist`:
 *   `liveShowFor` and `canPlayInCard` (`dist/liveShow`), `featuredFirst` (`dist/showLots`), the names
 *   (`publicName`, `firstNameOf`, `viewerNameFor`: `dist/showNames`), the hidden shows (`isHiddenShow`,
 *   `isHiddenFrom`, `withoutHiddenShows`: `dist/hiddenShows`), `toProductGid` (`dist/client`) and
 *   `IDLE_GIVEAWAY`. `useLiveShow` is the package's rule over the test's session (`liveShowFor`).
 *   The session a test sets is used as given: the SDK's own cleaning of names and its hiding of
 *   rehearsals happen where it reads the room and the record, which a test's session skips.
 * - The bid and giveaway flows (SDK move 8, 2026-10-06), the package's own from its `dist`: the plain
 *   rules `lotStateFor`, `quickBids`, `winChance` and `BID_ON_ITS_WAY_MS` (`dist/auctionRules`) and
 *   `classifyComment` (`dist/auctionComments`), and since 2026-10-19 `classifyCommentLink`,
 *   `toCommentSegments` and `displayHost` (`dist/commentLinks`); and the hooks `useGiveawayEntry` and `useGiveawayPrize`
 *   (`dist/react/…`), which read no session (the giveaway entry takes the session the test sets as a
 *   value) and only the configured commerce adapter (none here: the prize is never read unless a test
 *   configures one with the package's `setConfig`). `useAuctionBidGate` isn't here: it reads the
 *   auction ledger, so a test that bids spreads it in over a mocked ledger (src/test/liveSelling/useLiveAuction.test.tsx).
 * - `liveSelling.streams.destinationFor`: a `jest.fn` that answers "the live player" with no record,
 *   so a Live screen stays; a test sets another answer with `mockResolvedValue`.
 * - `refreshStreamRecords`: does nothing.
 * - `shareAddress`: the package's own (`dist/react/share`), so a double tap shares once in tests too.
 * - `useFeaturedClip`: the clip a test sets with `setTestFeaturedClip` (none by default), and
 *   `isCopyOfClip`, the package's own (`dist/clips`), for the product page's gallery (0.15.3).
 *
 * - Live on Cloudflare (0.23.0): `LivePlatformGate` over the package's own rule (`liveFrontFor`, from
 *   `dist/v2/platformGate`) in a build with no WebRTC (only `hls` plays, so a WebRTC show is "update the
 *   app"), `UpdateAppToWatch` as a plain view (`testID` `live-update-required`), and `toVideoPlayback`, the
 *   package's own reader (`dist/v2/protocol`).
 * - `LiveGuestTiles`: draws nothing (a build without WebRTC has no co-host tiles), and `useLiveHostPlace` (0.28.0)
 *   leaves the host the whole player.
 *
 * Anything else imported from the package is `undefined` here; a test that needs more adds it.
 */
import { jest } from "@jest/globals";
import { createElement, Fragment, type ReactNode } from "react";
import { Text, View, type ViewStyle } from "react-native";
import type { ClipItem, LivePreviewVideoProps, LiveSession } from "@tiledev/sdk-apptile-live-selling";

/** A card's Bunny preview: a plain view a test finds by `testID` `live-preview`. */
export function LivePreviewVideo({ show, active, style }: LivePreviewVideoProps) {
  return createElement(View, { testID: "live-preview", show, active, style } as Record<string, unknown>);
}

export function LiveVideoTarget({
  active,
  muted,
  autoPip,
  style,
  children,
}: {
  active: boolean;
  muted?: boolean;
  autoPip?: boolean;
  style?: ViewStyle;
  children?: ReactNode;
}) {
  return createElement(View, { testID: "live-video", active, muted, autoPip, style } as Record<string, unknown>, children);
}

export const isNativeVideoSupported = false;
export const isLivePipSupported = false;

/** Every action the session offers, as mocks a test can read. */
function testActions() {
  return {
    bindVideoView: jest.fn(),
    setMuted: jest.fn(),
    setOutputMuted: jest.fn(),
    setPipHandover: jest.fn(),
    holdStream: jest.fn(),
    releaseStream: jest.fn(),
    enterPip: jest.fn(),
    exitPip: jest.fn(),
  };
}

export type TestLiveSession = Omit<Partial<LiveSession>, "actions"> & { actions: ReturnType<typeof testActions> };

/**
 * The package's own empty auction, as a real session always carries one (`IDLE_AUCTION`): since 0.16.0
 * the card's product reads the round (`productOnCard`, ENG-974), so a session without it isn't one.
 */
const { IDLE_AUCTION } = jest.requireActual<{ IDLE_AUCTION: LiveSession["auction"] }>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/sessionTypes",
);

function idleSession(): TestLiveSession {
  return { status: "ended", stream: null, pipMode: "none", muted: false, viewerCount: 0, auction: IDLE_AUCTION, actions: testActions() };
}

let session: TestLiveSession = idleSession();

/** The session the next render reads: an idle one with these values over it, and fresh action mocks. */
export function setTestLiveSession(values: Omit<Partial<LiveSession>, "actions"> = {}): TestLiveSession {
  session = { ...idleSession(), ...values };
  return session;
}

export function useLiveSession() {
  return session as unknown as LiveSession;
}

export function LiveSessionProvider({ children }: { children?: ReactNode }) {
  return children ?? null;
}

export const refreshStreamRecords = () => undefined;

type LiveSellingPackage = typeof import("@tiledev/sdk-apptile-live-selling");

/** The package's own live show helpers: plain functions, no native code, no React. */
export const { liveShowFor, canPlayInCard } = jest.requireActual<Pick<LiveSellingPackage, "liveShowFor" | "canPlayInCard">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveShow",
);
export const { featuredFirst } = jest.requireActual<Pick<LiveSellingPackage, "featuredFirst">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showLots",
);
export const { publicName, firstNameOf, viewerNameFor, isBlockedViewerName, DEFAULT_BLOCKED_VIEWER_NAMES } = jest.requireActual<
  Pick<LiveSellingPackage, "publicName" | "firstNameOf" | "viewerNameFor" | "isBlockedViewerName" | "DEFAULT_BLOCKED_VIEWER_NAMES">
>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showNames");
export const { isHiddenShow, isHiddenFrom, withoutHiddenShows, REHEARSALS } = jest.requireActual<
  Pick<LiveSellingPackage, "isHiddenShow" | "isHiddenFrom" | "withoutHiddenShows" | "REHEARSALS">
>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/hiddenShows");
export const { toProductGid } = jest.requireActual<Pick<LiveSellingPackage, "toProductGid">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client",
);
export const { isCopyOfClip } = jest.requireActual<Pick<LiveSellingPackage, "isCopyOfClip">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/clips",
);

/** The package's own share (`dist/react/share`): the phone's share sheet, once per double tap (0.15.4). */
export const { shareAddress, SHARE_AGAIN_AFTER_MS } = jest.requireActual<Pick<LiveSellingPackage, "shareAddress" | "SHARE_AGAIN_AFTER_MS">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/share",
);

/** The product's featured clip, as a test sets it: none until `setTestFeaturedClip`. */
let testFeaturedClip: ClipItem | null = null;
export function setTestFeaturedClip(clip: ClipItem | null): void {
  testFeaturedClip = clip;
}
/** `useFeaturedClip`: the test's clip for any product, never loading. */
export const useFeaturedClip = jest.fn((productId: string | null | undefined) => ({ clip: productId ? testFeaturedClip : null, loading: false }));

/**
 * `useLiveShow`, the package's rule over the session the test reads: the package's `useLiveSession` as
 * the test mocked it (this stand-in's, or the SDK's real session in src/test/liveSelling/liveSession.test.tsx).
 */
export function useLiveShow(streamingId: string | null | undefined) {
  const { useLiveSession: readSession } = jest.requireMock<{ useLiveSession: () => LiveSession }>("@tiledev/sdk-apptile-live-selling");
  const { stream, status } = readSession();
  return liveShowFor({ stream: stream ?? null, status: status ?? "ended" }, streamingId);
}

/** Where a link about a show goes: the live player, with no record, unless a test says otherwise. */
export const liveSelling = {
  streams: {
    destinationFor: jest.fn(async () => ({ destination: { to: "livePlayer" as const }, show: null, readError: null })),
    /** A shopper's Remind me (0.18.0): counted, answering the new count. */
    countReminder: jest.fn(async (_streamingId: string): Promise<number | null> => 1),
    /** Whether this phone counted a Remind me on the show (0.19.0): not, unless a test says otherwise. */
    isReminded: jest.fn(async (_streamingId: string): Promise<boolean> => false),
    /** The shopper unsubscribed (0.19.0): taken back, answering the new count. */
    uncountReminder: jest.fn(async (_streamingId: string): Promise<number | null> => 0),
  },
};

/** The package's own: which controls a show calls for (an auction can bid), and the empty giveaway. Pure, with no native code. */
export const { capabilitiesFor, IDLE_GIVEAWAY } = jest.requireActual<{
  capabilitiesFor: (stream: { isAuction: boolean } | null | undefined) => unknown;
  IDLE_GIVEAWAY: unknown;
}>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/sessionTypes");

/** The package's own clocks: plain React timers, counting to the number a tile passes. No native code. */
export const { useAuctionCountdown, useShowClock } = jest.requireActual<{
  useAuctionCountdown: (closesAt: number | null | undefined) => number;
  useShowClock: (startedAt: number | null | undefined) => number;
}>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/clocks");

/** The package's own Shopify helpers and the cart's prize helpers: plain functions. No native code, no React. */
export const {
  isGiveawayPrizeLine,
  prizeLinePrice,
  GIVEAWAY_PRIZE_KEY,
  GIVEAWAY_PRIZE_KEYS,
  prizesCoveredByGiveawayCodes,
  isGiveawayCode,
  GIVEAWAY_CODE_PREFIX,
} = jest.requireActual<
  Pick<
    LiveSellingPackage,
    | "isGiveawayPrizeLine"
    | "prizeLinePrice"
    | "GIVEAWAY_PRIZE_KEY"
    | "GIVEAWAY_PRIZE_KEYS"
    | "prizesCoveredByGiveawayCodes"
    | "isGiveawayCode"
    | "GIVEAWAY_CODE_PREFIX"
  >
>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/giveawayPrizeLines");
/** The cart page's prize extension (0.10.0), the package's own: plain functions over the helpers above. */
export const { giveawayPrizeExtension } = jest.requireActual<Pick<LiveSellingPackage, "giveawayPrizeExtension">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/cartExtension",
);
export const { createShopifyLiveCommerce } = jest.requireActual<Pick<LiveSellingPackage, "createShopifyLiveCommerce">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/shopifyCommerce",
);
export const { createShopifyLiveIdentity } = jest.requireActual<Pick<LiveSellingPackage, "createShopifyLiveIdentity">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/shopifyIdentity",
);

/** The package's own bid rules and the chat's auction lines: plain functions. No native code, no React. */
export const { lotStateFor, quickBids, winChance, BID_ON_ITS_WAY_MS } = jest.requireActual<
  Pick<LiveSellingPackage, "lotStateFor" | "quickBids" | "winChance" | "BID_ON_ITS_WAY_MS">
>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/auctionRules");
export const { classifyComment } = jest.requireActual<Pick<LiveSellingPackage, "classifyComment">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/auctionComments",
);
/** The package's own links in a comment, and what a link points at (2026-10-19, the links on a live show): plain functions. */
export const { classifyCommentLink, toCommentSegments, displayHost } = jest.requireActual<
  Pick<LiveSellingPackage, "classifyCommentLink" | "toCommentSegments" | "displayHost">
>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/commentLinks",
);

/** The package's own taps on the phone (0.9.1): its web build, which does nothing; tests spy on it. */
export const { liveHaptics } = jest.requireActual<Pick<LiveSellingPackage, "liveHaptics">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveHaptics.js",
);
export const { LIVE_HAPTICS_TICK_GAP_MS } = jest.requireActual<Pick<LiveSellingPackage, "LIVE_HAPTICS_TICK_GAP_MS">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/phoneTaps",
);

/** The package's own giveaway hooks: React state over the session a test passes, and the adapter's catalogue. */
export const { useGiveawayEntry } = jest.requireActual<Pick<LiveSellingPackage, "useGiveawayEntry">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useGiveawayEntry",
);
export const { useGiveawayPrize } = jest.requireActual<Pick<LiveSellingPackage, "useGiveawayPrize">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useGiveawayPrize",
);

/**
 * A show's credit on the variant page and quick adds (0.14.0, moved from the app's
 * src/navigation/variantPage.ts): the package's own plain functions, read when first called. Its room
 * announcement goes through the package's `dist/liveRoom`, which reaches the native engine, so a test
 * that sees an add land mocks that module (as src/screens/VariantSelector/VariantSelector.test.tsx does).
 */
type ShowCredit = Pick<
  LiveSellingPackage,
  "variantPageParams" | "auctionLotPageParams" | "liveShowCredit" | "replayShowCredit" | "reportShowAdd" | "showQuickAddOptions"
>;
const showCredit = () => jest.requireActual<ShowCredit>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showCredit");
export const variantPageParams: ShowCredit["variantPageParams"] = (...args) => showCredit().variantPageParams(...args);
export const auctionLotPageParams: ShowCredit["auctionLotPageParams"] = (...args) => showCredit().auctionLotPageParams(...args);
export const liveShowCredit: ShowCredit["liveShowCredit"] = (...args) => showCredit().liveShowCredit(...args);
export const replayShowCredit: ShowCredit["replayShowCredit"] = (...args) => showCredit().replayShowCredit(...args);
export const reportShowAdd: ShowCredit["reportShowAdd"] = (...args) => showCredit().reportShowAdd(...args);
export const showQuickAddOptions: ShowCredit["showQuickAddOptions"] = (...args) => showCredit().showQuickAddOptions(...args);

/** Photos staff removed (0.28.1): the package's own list and rule. */
export const { isRemovedPhoto, rememberRemovedPhotos, withoutRemovedPhotos } = jest.requireActual<
  Pick<LiveSellingPackage, "isRemovedPhoto" | "rememberRemovedPhotos" | "withoutRemovedPhotos">
>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/avatars");

/**
 * Upcoming shows (0.17.0, ENG-1065): the package's own pure rules, so the strip, the page and their tests
 * count down and judge a show's phase as the app does.
 */
export const {
  upcomingPhaseOf,
  upcomingShowsOf,
  upcomingPageStateOf,
  countdownOf,
  timeLeftInWords,
  timeLeftAsClock,
  googleCalendarLink,
  STARTING_SOON_MS,
  LATE_FOR_MS,
} = jest.requireActual<
  Pick<
    LiveSellingPackage,
    | "upcomingPhaseOf"
    | "upcomingShowsOf"
    | "upcomingPageStateOf"
    | "countdownOf"
    | "timeLeftInWords"
    | "timeLeftAsClock"
    | "googleCalendarLink"
    | "STARTING_SOON_MS"
    | "LATE_FOR_MS"
  >
>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/upcomingShows");

/** No upcoming shows, for a screen that draws the strip (Home) but isn't testing it. */
export function useUpcomingShows(): { shows: never[]; nowMs: number; loading: boolean; refresh: () => Promise<void> } {
  return { shows: [], nowMs: Date.now(), loading: false, refresh: async () => {} };
}

/** The package's own front rule and playback reader (Live on Cloudflare, 0.23.0): plain functions. */
export const { liveFrontFor } = jest.requireActual<Pick<LiveSellingPackage, "liveFrontFor">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/v2/platformGate",
);
export const { toVideoPlayback } = jest.requireActual<Pick<LiveSellingPackage, "toVideoPlayback">>(
  "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/v2/protocol",
);

type Slot = ReactNode | (() => ReactNode);
const drawn = (slot: Slot | undefined): ReactNode => (typeof slot === "function" ? (slot as () => ReactNode)() : (slot ?? null));

/** "Update the app to watch this show", as a plain view. */
export function UpdateAppToWatch({ message, detail, children }: { message?: string; detail?: string; children?: ReactNode }) {
  return createElement(
    View,
    { testID: "live-update-required" },
    createElement(Text, null, message ?? "Update the app to watch this show"),
    detail ? createElement(Text, null, detail) : null,
    children,
  );
}

/** The gate, by the package's rule, in a test build that has no WebRTC (only `hls` plays). */
export function LivePlatformGate({
  stream,
  zego,
  realtime,
  updateRequired,
  loading,
}: {
  stream: Parameters<typeof liveFrontFor>[0];
  zego: Slot;
  realtime: Slot;
  updateRequired?: Slot;
  loading?: Slot;
}) {
  const front = liveFrontFor(stream, (kind: string) => kind === "hls");
  const node =
    front === null ? drawn(loading) : front === "zego" ? drawn(zego) : front === "realtime" ? drawn(realtime) : updateRequired === undefined ? createElement(UpdateAppToWatch) : drawn(updateRequired);
  return createElement(Fragment, null, node);
}

/** A build without WebRTC draws no co-host tiles. */
export function LiveGuestTiles(_props: { enabled?: boolean; followLayout?: boolean; style?: unknown }): null {
  return null;
}

export function useLiveHostPlace(): { style: ViewStyle; raised: boolean } {
  return { style: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, raised: false };
}
