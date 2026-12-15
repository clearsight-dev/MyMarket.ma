/**
 * These test sdk-apptile-live-selling's page hooks inside the base app (here `useReplayPage`, the Replay
 * screen's): ported from the app's own tests (src/core/hooks/useReplayPage.test.tsx, eng928) on
 * 2026-10-21, when the code moved to the SDK (0.14.0; eng928's link lots and tap-to-pause in 0.15.0),
 * until the SDK has a React Native test setup. Where the app's hook navigated by route name, the SDK's
 * takes `LiveSellingProvider`'s `routes`; its reports go to the provider's `onWarning`.
 */
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { BackHandler, Linking } from "react-native";
import type { LiveSellingRoutes, LiveStream, Replay, ReplaySegment } from "@tiledev/sdk-apptile-live-selling";
import type { Product } from "@tiledev/sdk-shopify";
import { STORE_WEB_HOSTS } from "@/config";
import { screenForLink } from "@/navigation/screenForLink";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { useReplayPage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useReplayPage";

/** What React Native passes a back-button handler, and the press it hands over (Jest has no real one). */
type BackButtonHandler = Parameters<typeof BackHandler.addEventListener>[1];
const BACK_PRESS = { type: "hardwareBackPress", timeStamp: 0 };

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), setParams: jest.fn(), setOptions: jest.fn(), canGoBack: jest.fn(() => true), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  // On show the whole test: the effect runs once, as on a focused screen.
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
  useRoute: () => ({ key: "Replay-1", name: "Replay", params: { feedId: "feed-1" } }),
  useIsFocused: () => true,
  useNavigationState: (selector: (state: unknown) => unknown) => selector({ index: 0, routes: [{ key: "Replay-1", name: "Replay" }] }),
}));

/** The recording on screen: one product tagged in the feed (the tee). */
const RECORDING: Replay = {
  id: "feed-1",
  streamingId: "s-1",
  title: "10/05 - Monday, Live Show",
  videoUrl: "https://video.example.com/feed-1.m3u8",
  thumbnailUrl: null,
  productIds: ["gid://shopify/Product/2"],
  viewCount: 0,
  publishedAt: null,
};
const TEE = {
  id: "gid://shopify/Product/2",
  handle: "everyday-crew-tee",
  title: "Everyday Crew Tee",
  tags: [],
  availableForSale: true,
  priceRange: { min: { amount: "24.00", currencyCode: "USD" }, max: { amount: "24.00", currencyCode: "USD" } },
  featuredImage: null,
  images: [],
  variants: [],
} as unknown as Product;
const HOOPS_URL = "https://go.example-affiliate.com/r?id=12";
/** The show's record: a link the host added, then the tee, in the host's order. */
let mockRecord: Pick<LiveStream, "products"> | null = null;
let mockSegments: ReplaySegment[] = [];
const mockRecordRead = jest.fn(async () => mockRecord);
// The gateway's client: the recording's reads (its time windows, chat and views) and the show's record
// (`streams.byId`); the provider configures it as it mounts.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({
  liveSelling: {
    configure: () => undefined,
    replays: { segments: async () => mockSegments, comments: async () => [], incrementViews: async () => undefined },
    streams: { byId: () => mockRecordRead() },
  },
}));
// The archive: this recording, read.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useReplays", () => ({
  useReplays: () => ({ replays: [RECORDING], loadMore: async () => undefined, hasMore: false, hasRead: true, loading: false, error: null }),
}));
// The SDK's session, as its page hooks read it (`dist/react/platformSession`): the stand-in's idle one (no live bubble).
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => {
  const { useLiveSession } = jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling");
  return { useLiveSession };
});
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  shopify: { products: { byIds: async () => [TEE] } },
  useCart: () => ({ itemCount: 0 }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
  useWishlist: () => ({ ids: [], has: () => false, toggle: jest.fn() }),
  getCurrencyCode: () => "USD",
}));
/** The app's one replay player, holding this recording and playing. */
const mockPlayer = {
  player: { currentTime: 0, duration: 600, play: jest.fn() },
  recording: RECORDING,
  videoUrl: RECORDING.videoUrl,
  videoReady: true,
  status: "readyToPlay",
  playing: true,
  muted: false,
  pausedByShopper: false,
  bubbleShown: false,
  openRecording: jest.fn(),
  holdsVideo: jest.fn(() => true),
  stop: jest.fn(),
  showBubble: jest.fn(),
  hideBubble: jest.fn(),
  setMuted: jest.fn(),
  setPausedByShopper: jest.fn(),
  markVideoReady: jest.fn(),
  setScreenShowing: jest.fn(),
  screenClosed: jest.fn(),
};
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/replayPlayer", () => ({ useReplayPlayer: () => mockPlayer }));

/**
 * Where the SDK sends the shopper: the app's routes (App.tsx's `LIVE_ROUTES`), as mocks, with its sheets.
 * `openLink` does what App.tsx's does (`screenForLink`: the store's product on its screen, any other https
 * page in the app's web page), so a link's screen is seen as the app opens it.
 */
const routes = {
  openLive: jest.fn(),
  openReplay: jest.fn(),
  replaceWithReplay: jest.fn(),
  backToLiveTab: jest.fn(),
  openHome: jest.fn(),
  openCart: jest.fn(),
  openVariantPage: jest.fn(),
  openSignIn: jest.fn(),
  openLink: jest.fn((url: string, title: string | null | undefined, nav: { navigate: (route: string, params: object) => void }) => {
    const screen = screenForLink(url, title);
    if (screen) nav.navigate(screen.route, screen.params);
  }),
  sheets: ["VariantSelector", "SignIn"],
} satisfies LiveSellingRoutes;
/** The app's analytics `track` and error reports (`captureWarning`), as the provider takes them. */
const track = jest.fn();
const onWarning = jest.fn();
const CONFIG = { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() };
const wrapper = ({ children }: { children: ReactNode }) => (
  <LiveSellingProvider config={CONFIG} routes={routes} track={track} onWarning={onWarning}>
    {children}
  </LiveSellingProvider>
);

/** The Replay screen's hook, once the recording's shop has been read. */
async function renderReplay() {
  const rendered = await renderHook(() => useReplayPage(), { wrapper });
  await act(async () => undefined);
  return { page: () => rendered.result.current, unmount: rendered.unmount };
}

const recordLot = (storeProductId: string, name: string, externalUrl: string | null) =>
  ({ storeProductId, name, price: "45.0", thumbnailUrl: `https://cdn.example.com/${storeProductId}.jpg`, externalUrl }) as LiveStream["products"][number];

// 2026-10-19: Replay dropped the links the host added (its products are the feed's ids, from the catalogue).
describe("Replay: links the host added", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRecord = { products: [recordLot("88", "Gold Hoops", HOOPS_URL), recordLot("2", "Everyday Crew Tee", null)] };
    // The link's time window covers the start of the recording.
    mockSegments = [{ productGid: "gid://shopify/Product/88", startMs: 0, endMs: 60_000 }];
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the shop lists the link among the products in the record's order, and the link on screen is the card's", async () => {
    const { page, unmount } = await renderReplay();
    expect(mockRecordRead).toHaveBeenCalledTimes(1);
    expect(page().shopBar.products.map((item) => item.id)).toEqual(["88", TEE.id]);
    expect(page().shopBar.onScreenProductId).toBe("88");
    expect(page().nowCard.product).toEqual({ id: "88", title: "Gold Hoops", price: "$45.00", imageUrl: "https://cdn.example.com/88.jpg", isLink: true, canOpen: true });
    expect(page().nowCard.favorite).toBe(false);
    await unmount();
  });

  test("a tap opens it inside the app, the show in the bubble as for the cart; never the phone's browser", async () => {
    const browser = jest.spyOn(Linking, "openURL");
    const { page, unmount } = await renderReplay();
    page().nowCard.onOpen();
    expect(mockPlayer.showBubble).toHaveBeenCalledTimes(1);
    expect(routes.openLink).toHaveBeenCalledWith(HOOPS_URL, "Gold Hoops", mockNav);
    expect(mockNav.navigate).toHaveBeenCalledWith("WebPage", { url: HOOPS_URL, title: "Gold Hoops" });
    page().shopBar.onOpenLink({ title: "Gold Hoops", url: HOOPS_URL });
    expect(routes.openLink).toHaveBeenCalledTimes(2);
    expect(mockNav.navigate).toHaveBeenCalledTimes(2);
    expect(browser).not.toHaveBeenCalled();
    await unmount();
  });

  test("a link lot to the store's own product opens the app's product page", async () => {
    mockRecord = { products: [recordLot("77", "Linen Shirt", `https://${STORE_WEB_HOSTS[0]}/products/linen-shirt`)] };
    const { page, unmount } = await renderReplay();
    page().shopBar.onOpenLink({ title: "Linen Shirt", url: `https://${STORE_WEB_HOSTS[0]}/products/linen-shirt` });
    expect(routes.openLink).toHaveBeenCalledWith(`https://${STORE_WEB_HOSTS[0]}/products/linen-shirt`, "Linen Shirt", mockNav);
    expect(mockNav.navigate).toHaveBeenCalledWith("Product", { handle: "linen-shirt" });
    expect(mockPlayer.showBubble).toHaveBeenCalledTimes(1);
    await unmount();
  });

  test("a record that can't be read leaves the products alone, as before, and is reported", async () => {
    mockRecordRead.mockRejectedValueOnce(new Error("offline"));
    mockSegments = [];
    const { page, unmount } = await renderReplay();
    expect(page().shopBar.products).toEqual([TEE]);
    expect(page().nowCard.product).toMatchObject({ id: TEE.id, title: "Everyday Crew Tee" });
    expect(onWarning).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ at: "replay.record" }));
    await unmount();
  });
});

// 2026-10-20 (Head of Engineering): a tap on the video pauses and plays, as the clips reel's; until then it
// showed or hid the controls.
describe("Replay: a tap on the video", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRecord = null;
    mockSegments = [];
    jest.useFakeTimers({ advanceTimers: true });
  });
  afterEach(() => {
    mockPlayer.playing = true;
    mockPlayer.pausedByShopper = false;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("pauses the playing show and shows the controls for their 4 s, which then hide as before", async () => {
    const { page, unmount } = await renderReplay();
    expect(page().player.paused).toBe(false);
    // The controls showed with the screen and have gone.
    await act(async () => {
      jest.advanceTimersByTime(4100);
    });
    expect(page().controls.visible).toBe(false);
    await act(async () => {
      page().player.onTapVideo();
    });
    expect(mockPlayer.setPausedByShopper).toHaveBeenCalledWith(true);
    expect(mockPlayer.player.play).not.toHaveBeenCalled();
    expect(page().controls.visible).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(3900);
    });
    expect(page().controls.visible).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(page().controls.visible).toBe(false);
    await unmount();
  });

  test("paused, the reel's play mark is asked for, and a tap plays the show again with the controls up", async () => {
    mockPlayer.playing = false;
    mockPlayer.pausedByShopper = true;
    const { page, unmount } = await renderReplay();
    expect(page().player.paused).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(4100);
    });
    await act(async () => {
      page().player.onTapVideo();
    });
    expect(mockPlayer.setPausedByShopper).toHaveBeenCalledWith(false);
    expect(mockPlayer.player.play).toHaveBeenCalledTimes(1);
    expect(page().controls.visible).toBe(true);
    await unmount();
  });

  test("is the controls' own Play and Pause: one behaviour for both", async () => {
    const { page, unmount } = await renderReplay();
    expect(page().player.onTapVideo).toBe(page().controls.onTogglePlay);
    await unmount();
  });
});

// Decided 2026-10-22 (Head of Engineering), every app (sdk-apptile-live-selling 0.16.0): back and ✕ go Home.
describe("Replay: leaving", () => {
  let pressHardwareBack: BackButtonHandler | null = null;
  beforeEach(() => {
    jest.clearAllMocks();
    mockRecord = { products: [recordLot("2", "Everyday Crew Tee", null)] };
    mockSegments = [];
    mockNav.canGoBack.mockReturnValue(true);
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
      pressHardwareBack = handler;
      return { remove: () => undefined };
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    pressHardwareBack = null;
  });

  test("the iOS swipe back is turned off on this screen", async () => {
    const { unmount } = await renderReplay();
    expect(mockNav.setOptions).toHaveBeenCalledWith({ gestureEnabled: false });
    await unmount();
  });

  test("✕ stops the show and goes Home, even with a screen behind", async () => {
    const { page, unmount } = await renderReplay();
    await act(async () => page().header.onClose());
    expect(mockPlayer.stop).toHaveBeenCalled();
    expect(routes.openHome).toHaveBeenCalledWith(mockNav);
    expect(mockNav.goBack).not.toHaveBeenCalled();
    await unmount();
  });

  test("Android's back does what ✕ does: stopped, Home", async () => {
    const { unmount } = await renderReplay();
    let handled: boolean | null | undefined;
    await act(async () => {
      handled = pressHardwareBack?.(BACK_PRESS);
    });
    expect(handled).toBe(true);
    expect(mockPlayer.stop).toHaveBeenCalled();
    expect(routes.openHome).toHaveBeenCalledWith(mockNav);
    expect(mockNav.goBack).not.toHaveBeenCalled();
    await unmount();
  });
});
