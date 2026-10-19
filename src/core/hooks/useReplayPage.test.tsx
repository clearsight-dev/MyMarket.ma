import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { Linking } from "react-native";
import type { LiveStream, Replay, ReplaySegment } from "@tiledev/sdk-apptile-live-selling";
import type { Product } from "@tiledev/sdk-shopify";
import { STORE_WEB_HOSTS } from "@/config";
import { useReplayPage } from "./useReplayPage";

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), setParams: jest.fn(), canGoBack: jest.fn(() => true), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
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
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/cartAttributes"),
  ...jest.requireActual<Record<string, unknown>>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/attribution"),
  useLiveSelling: () => ({ ready: true }),
  useReplays: () => ({ replays: [RECORDING], loadMore: async () => undefined, hasMore: false, hasRead: true, loading: false, error: null }),
  liveSelling: {
    replays: { segments: async () => mockSegments, comments: async () => [], incrementViews: async () => undefined },
    streams: { byId: () => mockRecordRead() },
  },
}));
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
jest.mock("@/core/providers/replayPlayer", () => ({ useReplayPlayer: () => mockPlayer }));
jest.mock("@/core/providers", () => ({ useAnalytics: () => ({ track: jest.fn() }) }));
const mockCaptureWarning = jest.fn();
jest.mock("@/core/utils/log", () => ({ captureWarning: (...args: unknown[]) => mockCaptureWarning(...args) }));

/** The Replay screen's hook, once the recording's shop has been read. */
async function renderReplay() {
  const rendered = await renderHook(() => useReplayPage());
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
    expect(mockNav.navigate).toHaveBeenCalledWith("WebPage", { url: HOOPS_URL, title: "Gold Hoops" });
    page().shopBar.onOpenLink({ title: "Gold Hoops", url: HOOPS_URL });
    expect(mockNav.navigate).toHaveBeenCalledTimes(2);
    expect(browser).not.toHaveBeenCalled();
    await unmount();
  });

  test("a link lot to the store's own product opens the app's product page", async () => {
    mockRecord = { products: [recordLot("77", "Linen Shirt", `https://${STORE_WEB_HOSTS[0]}/products/linen-shirt`)] };
    const { page, unmount } = await renderReplay();
    page().shopBar.onOpenLink({ title: "Linen Shirt", url: `https://${STORE_WEB_HOSTS[0]}/products/linen-shirt` });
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
    expect(mockCaptureWarning).toHaveBeenCalledWith(expect.any(Error), expect.objectContaining({ at: "replay.record" }));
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
