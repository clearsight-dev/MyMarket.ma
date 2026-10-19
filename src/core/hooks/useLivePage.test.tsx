import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { BackHandler, Linking } from "react-native";
import type { LiveStream } from "@tiledev/sdk-apptile-live-selling";
import type { Cart, CartLine } from "@tiledev/sdk-shopify";
import { STORE_WEB_HOSTS } from "@/config";
import { liveSelling, setTestLiveSession, type TestLiveSession } from "@/test/stand-ins/liveSelling";
import { useLivePage } from "./useLivePage";

// Jest lets a mock factory read only names that start with "mock".
type RemoveListener = (event: { data: { action: { type: string } } }) => void;
const mockNav = {
  beforeRemove: null as RemoveListener | null,
  canGoBack: jest.fn(() => true),
  goBack: jest.fn(),
  dispatch: jest.fn(),
  navigate: jest.fn(),
  addListener: jest.fn((event: string, listener: RemoveListener) => {
    if (event === "beforeRemove") mockNav.beforeRemove = listener;
    return () => {
      if (mockNav.beforeRemove === listener) mockNav.beforeRemove = null;
    };
  }),
};
/** Whether the Live screen is on top, and what is drawn over it (the variant page from the shop, in one test). */
let mockFocused = true;
let mockNavState: { index: number; routes: { key: string; name: string; params?: object }[] } = { index: 0, routes: [{ key: "Live-1", name: "Live" }] };
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual<Record<string, unknown>>("@react-navigation/native");
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    ...actual,
    useNavigation: () => mockNav,
    useRoute: () => ({ key: "Live-1", name: "Live", params: { streamId: "s-1" } }),
    useIsFocused: () => mockFocused,
    useNavigationState: (selector: (state: typeof mockNavState) => unknown) => selector(mockNavState),
    // A focus effect runs as an effect does while the screen is on show, and again as it comes back.
    useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(() => (mockFocused ? effect() : undefined), [effect, mockFocused]),
  };
});
/** The cart a test sets (none by default), read with the app's real cart extensions (Cart Hold, and prizes on `_isGiveawayItem`). */
let mockCart: Cart | null = null;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useShopify: () => {
    const { CART_EXTENSIONS } = jest.requireActual<typeof import("@/core/services/cartExtensions")>("@/core/services/cartExtensions");
    return { cart: { cart: mockCart, itemCount: 2 }, cartPage: { extensions: CART_EXTENSIONS } };
  },
  useCustomer: () => ({ customer: null }),
  useSignIn: () => ({ start: async () => undefined, signingIn: false, failed: false }),
}));
const mockAnalytics = { track: jest.fn() };
// Nothing published: the chat's blocked names are the SDK's own (`useBlockedNames`).
jest.mock("@/core/providers", () => ({ useAnalytics: () => mockAnalytics, useLL: () => undefined }));
const mockReplayPlayer = { bubbleShown: false, stop: jest.fn() };
jest.mock("@/core/providers/replayPlayer", () => ({ useReplayPlayer: () => mockReplayPlayer }));
// Where a link lands is the SDK's `streams.destinationFor` (the stand-in answers "the live player").
const mockCaptureWarning = jest.fn();
jest.mock("@/core/utils/log", () => ({ captureWarning: (...args: unknown[]) => mockCaptureWarning(...args) }));
jest.mock("expo-keep-awake", () => ({ activateKeepAwakeAsync: async () => undefined, deactivateKeepAwake: async () => undefined }));

const SHOW = { streamingId: "s-1", title: "10/05 - Monday, Live Show", status: "live", isAuction: false, thumbnailUrl: null, startedAtMs: 1_759_680_000_000 } as LiveStream;

/** Android's back, as the phone would press it. */
let pressHardwareBack: (() => boolean | null | undefined) | null = null;

/** The Live screen's hook, on a show in the given state. */
async function renderLivePage(status: TestLiveSession["status"]): Promise<{
  session: TestLiveSession;
  unmount: () => void;
  rerender: () => Promise<void>;
  page: () => ReturnType<typeof useLivePage>;
  header: () => ReturnType<typeof useLivePage>["header"];
}> {
  const session = setTestLiveSession({ status, stream: SHOW, pipMode: "none", viewerCount: 5 });
  const rendered = await renderHook(() => useLivePage());
  await act(async () => undefined);
  return {
    session,
    unmount: rendered.unmount,
    rerender: async () => {
      await rendered.rerender({});
      await act(async () => undefined);
    },
    page: () => rendered.result.current,
    header: () => rendered.result.current.header,
  };
}

/** The screen being removed by a navigation action, as React Navigation tells it. */
async function removedBy(type: string) {
  await act(async () => mockNav.beforeRemove?.({ data: { action: { type } } }));
}

describe("leaving the Live screen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocused = true;
    mockNavState = { index: 0, routes: [{ key: "Live-1", name: "Live" }] };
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

  test("the iOS swipe back on a playing show shrinks it into the bubble, and the pin stays", async () => {
    const { session, unmount } = await renderLivePage("playing");
    await removedBy("POP");
    expect(session.actions.enterPip).toHaveBeenCalledTimes(1);
    await unmount();
    expect(session.actions.exitPip).not.toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).not.toHaveBeenCalled();
  });

  test("Android's back while waiting for the host shrinks it too", async () => {
    const { session, unmount } = await renderLivePage("waitingForHost");
    // With a screen behind, the navigator goes back (GO_BACK) and the screen is removed.
    expect(pressHardwareBack?.()).toBe(false);
    await removedBy("GO_BACK");
    expect(session.actions.enterPip).toHaveBeenCalledTimes(1);
    await unmount();
    expect(session.actions.releaseStream).not.toHaveBeenCalled();
  });

  test("the header's arrow and picture-in-picture are back presses: they go back, and the show shrinks on the way", async () => {
    const { session, header } = await renderLivePage("playing");
    expect(header().backShrinks).toBe(true);
    header().onBack();
    header().onPip();
    expect(mockNav.goBack).toHaveBeenCalledTimes(2);
    // Nothing closes the show before the screen goes: the shrink is the screen's removal, one path.
    expect(session.actions.exitPip).not.toHaveBeenCalledWith({ stopVideo: true });
    await removedBy("GO_BACK");
    expect(session.actions.enterPip).toHaveBeenCalledTimes(1);
  });

  test("the header's clock counts from when the show started (the record's), so the screen hands over a moment, not a clock", async () => {
    const { header } = await renderLivePage("playing");
    expect(header().startedAt).toBe(1_759_680_000_000);
    expect(header()).not.toHaveProperty("elapsedMs");
  });

  test("Android's back with nothing behind does what the arrow does: back to the Live tab, the show in the bubble", async () => {
    const { session } = await renderLivePage("playing");
    mockNav.canGoBack.mockReturnValue(false);
    expect(pressHardwareBack?.()).toBe(true);
    expect(mockNav.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "POP_TO", payload: expect.objectContaining({ name: "Tabs", params: { screen: "LiveTab" } }) }));
    await removedBy("POP_TO");
    expect(session.actions.enterPip).toHaveBeenCalledTimes(1);
  });

  test("a show that has ended closes, whichever back it is: stopped, and the pin released", async () => {
    const { session, unmount, header } = await renderLivePage("ended");
    expect(header().backShrinks).toBe(false);
    await removedBy("POP");
    expect(session.actions.enterPip).not.toHaveBeenCalled();
    await unmount();
    expect(session.actions.exitPip).toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).toHaveBeenCalled();
  });

  test("the arrow on a show that has ended closes it before going back", async () => {
    const { session, header } = await renderLivePage("ended");
    header().onBack();
    expect(session.actions.exitPip).toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    await removedBy("GO_BACK");
    expect(session.actions.enterPip).not.toHaveBeenCalled();
  });

  test("still joining: back closes, as there is nothing to shrink yet", async () => {
    const { session, unmount } = await renderLivePage("connecting");
    await removedBy("GO_BACK");
    expect(session.actions.enterPip).not.toHaveBeenCalled();
    await unmount();
    expect(session.actions.releaseStream).toHaveBeenCalled();
  });

  test("being replaced is not going back: the show stops", async () => {
    const { session, unmount } = await renderLivePage("playing");
    await removedBy("REPLACE");
    expect(session.actions.enterPip).not.toHaveBeenCalled();
    await unmount();
    expect(session.actions.exitPip).toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).toHaveBeenCalled();
  });

  test("the cart shrinks the show and opens the Cart over the screen", async () => {
    const { session, header } = await renderLivePage("playing");
    header().onCart();
    expect(session.actions.enterPip).toHaveBeenCalledTimes(1);
    expect(mockNav.navigate).toHaveBeenCalledWith("Cart", undefined);
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  test("under the variant page (from the shop) the show plays on: the picture stays here and the status bar light", async () => {
    mockFocused = false;
    mockNavState = { index: 1, routes: [{ key: "Live-1", name: "Live" }, { key: "VariantSelector-1", name: "VariantSelector" }] };
    const session = setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "none", viewerCount: 5 });
    const rendered = await renderHook(() => useLivePage());
    await act(async () => undefined);
    expect(rendered.result.current.player.videoActive).toBe(true);
    expect(rendered.result.current.lightStatusBar).toBe(true);
    expect(session.actions.enterPip).not.toHaveBeenCalled();
    // Any other page over it (the Cart) takes the picture away from this screen.
    mockNavState = { index: 1, routes: [{ key: "Live-1", name: "Live" }, { key: "Cart-1", name: "Cart" }] };
    await rendered.rerender({});
    expect(rendered.result.current.player.videoActive).toBe(false);
    // An auction lot's details (the variant page in auction mode) is the same sheet: the show plays on.
    mockNavState = {
      index: 1,
      routes: [
        { key: "Live-1", name: "Live" },
        { key: "VariantSelector-2", name: "VariantSelector", params: { handle: "everyday-crew-tee", beingAuctioned: true } },
      ],
    };
    await rendered.rerender({});
    expect(rendered.result.current.player.videoActive).toBe(true);
    expect(rendered.result.current.lightStatusBar).toBe(true);
  });
});

describe("putting the app away (phase 6: the phone's own floating window)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocused = true;
    mockNavState = { index: 0, routes: [{ key: "Live-1", name: "Live" }] };
  });

  /** What the player is told, on a show in this state with the picture where `pipMode` says. */
  async function playerFor(status: TestLiveSession["status"], pipMode: TestLiveSession["pipMode"] = "none") {
    setTestLiveSession({ status, stream: SHOW, pipMode, viewerCount: 5 });
    const rendered = await renderHook(() => useLivePage());
    await act(async () => undefined);
    return rendered.result.current.player;
  }

  test("a show playing here goes on in the phone's own window", async () => {
    const player = await playerFor("playing");
    expect(player.videoActive).toBe(true);
    expect(player.systemWindowWhenAway).toBe(true);
  });

  test("nothing to hand over while joining, waiting for the host, or once it has ended", async () => {
    for (const status of ["loading", "connecting", "waitingForHost", "ended", "error"] as const) {
      expect((await playerFor(status)).systemWindowWhenAway).toBe(false);
    }
  });

  test("not while the bubble or the phone's window has the picture: one picture at a time", async () => {
    for (const pipMode of ["inapp", "system"] as const) {
      const player = await playerFor("playing", pipMode);
      expect(player.videoActive).toBe(false);
      expect(player.systemWindowWhenAway).toBe(false);
    }
  });

  // Fixed 2026-10-08: Android's window is the whole app shrunk, and the screen's sheets (a poll, the shop) are
  // windows of their own that rode the shrink over the video. In the window the screen draws only the player.
  test("Android's window has the picture: the screen draws only the player; iOS's window, and the bubble, change nothing", async () => {
    const platform = jest.requireActual<typeof import("react-native")>("react-native").Platform;
    const before = platform.OS;
    try {
      platform.OS = "android";
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system", viewerCount: 5 });
      expect((await renderHook(() => useLivePage())).result.current.inSystemWindow).toBe(true);
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp", viewerCount: 5 });
      expect((await renderHook(() => useLivePage())).result.current.inSystemWindow).toBe(false);
      platform.OS = "ios";
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system", viewerCount: 5 });
      expect((await renderHook(() => useLivePage())).result.current.inSystemWindow).toBe(false);
    } finally {
      platform.OS = before;
    }
  });

  test("under the variant page the show still plays here, so it goes to the window too; under the Cart it doesn't", async () => {
    mockFocused = false;
    mockNavState = { index: 1, routes: [{ key: "Live-1", name: "Live" }, { key: "VariantSelector-1", name: "VariantSelector" }] };
    expect((await playerFor("playing")).systemWindowWhenAway).toBe(true);
    mockNavState = { index: 1, routes: [{ key: "Live-1", name: "Live" }, { key: "Cart-1", name: "Cart" }] };
    expect((await playerFor("playing")).systemWindowWhenAway).toBe(false);
  });
});

describe("where a link lands (the SDK's streams.destinationFor, one read on arrival)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocused = true;
  });

  test("asks with the shopper's email; on air, the screen stays", async () => {
    await renderLivePage("playing");
    expect(liveSelling.streams.destinationFor).toHaveBeenCalledWith("s-1", { viewerEmail: null });
    expect(mockNav.dispatch).not.toHaveBeenCalled();
  });

  test("ended with a recording: replaced by its Replay", async () => {
    liveSelling.streams.destinationFor.mockResolvedValueOnce({ destination: { to: "replay", feedId: "feed-1" }, show: null, readError: null } as never);
    await renderLivePage("ended");
    expect(mockNav.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "REPLACE", payload: expect.objectContaining({ name: "Replay", params: { feedId: "feed-1" } }) }));
  });

  test("anything else (a rehearsal the shopper can't see included): back to the Live tab; an unreadable record is reported", async () => {
    const failure = new Error("offline");
    liveSelling.streams.destinationFor.mockResolvedValueOnce({ destination: { to: "showList" }, show: null, readError: failure } as never);
    await renderLivePage("ended");
    expect(mockNav.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "POP_TO", payload: expect.objectContaining({ name: "Tabs", params: { screen: "LiveTab" } }) }));
    expect(mockCaptureWarning).toHaveBeenCalledWith(failure, expect.objectContaining({ streamId: "s-1" }));
  });
});

describe("the cart's holds, for the header's timer (ENG-691)", () => {
  /** A cart line, held by Cart Hold until `holdEndsAt` when given, a giveaway prize when `prize`. */
  const line = (id: string, { holdEndsAt, prize = false }: { holdEndsAt?: number; prize?: boolean } = {}) =>
    ({
      id,
      quantity: 1,
      merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Navy / L", price: { amount: "20.00", currencyCode: "USD" } },
      product: { id: `gid://shopify/Product/${id}`, title: id, handle: id },
      attributes: [
        ...(holdEndsAt ? [{ key: "_cart_hold_expiry_time", value: String(holdEndsAt) }] : []),
        ...(prize ? [{ key: "_isGiveawayItem", value: "true" }] : []),
      ],
      sellingPlanId: null,
      cost: { totalAmount: { amount: "20.00", currencyCode: "USD" }, amountPerQuantity: { amount: "20.00", currencyCode: "USD" } },
      discounts: [],
    }) as unknown as CartLine;
  const cartOf = (lines: CartLine[]) => ({ id: "gid://shopify/Cart/1", lines, discountCodes: [], appliedGiftCards: [], attributes: [] }) as unknown as Cart;

  afterEach(() => {
    mockCart = null;
  });

  test("every held line's end, as the Cart reads it; a giveaway prize and a line never held have none", async () => {
    mockCart = cartOf([
      line("blouse", { holdEndsAt: 1_760_000_600_000 }),
      line("prize", { holdEndsAt: 1_760_000_100_000, prize: true }),
      line("preorder"),
      line("hoodie", { holdEndsAt: 1_760_000_300_000 }),
    ]);
    const { header } = await renderLivePage("playing");
    // The ends as they are, ended ones too: the header counts to the soonest still running.
    expect(header().holdEndTimes).toEqual([1_760_000_600_000, 1_760_000_300_000]);
  });

  test("none with no cart, only a prize, or no held line; on a show that has ended too", async () => {
    const { header } = await renderLivePage("playing");
    expect(header().holdEndTimes).toEqual([]);
    mockCart = cartOf([line("prize", { holdEndsAt: 1_760_000_100_000, prize: true }), line("preorder")]);
    const ended = await renderLivePage("ended");
    expect(ended.header().holdEndTimes).toEqual([]);
    mockCart = cartOf([line("blouse", { holdEndsAt: 1_760_000_600_000 })]);
    const endedWithAHold = await renderLivePage("ended");
    expect(endedWithAHold.header().holdEndTimes).toEqual([1_760_000_600_000]);
  });
});

// Decided 2026-10-19, Head of Engineering: a link on the Live screen opens inside the app, with the show in
// the bubble as for the cart; never the phone's browser (ENG-629's dark player, ENG-580's blank window).
describe("a link from the show", () => {
  const STORE = STORE_WEB_HOSTS[0];
  beforeEach(() => {
    jest.clearAllMocks();
    mockFocused = true;
    mockNavState = { index: 0, routes: [{ key: "Live-1", name: "Live" }] };
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("another site: the show goes into the bubble and the page opens in the app's web page, never the phone's browser", async () => {
    const browser = jest.spyOn(Linking, "openURL");
    const { session, page } = await renderLivePage("playing");
    page().openLink("https://go.example-affiliate.com/r?id=12", "Gold Hoops");
    expect(session.actions.enterPip).toHaveBeenCalledTimes(1);
    expect(mockNav.navigate).toHaveBeenCalledWith("WebPage", { url: "https://go.example-affiliate.com/r?id=12", title: "Gold Hoops" });
    expect(browser).not.toHaveBeenCalled();
    // Into the app's own bubble, kept playing and pinned: nothing stops the show.
    expect(session.actions.exitPip).not.toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).not.toHaveBeenCalled();
  });

  test("the store's product and collection open their own screens, the show in the bubble", async () => {
    const { session, page } = await renderLivePage("playing");
    page().openLink(`https://${STORE}/products/linen-shirt`);
    page().openLink(`https://${STORE}/collections/new-arrivals`);
    expect(mockNav.navigate.mock.calls).toEqual([
      ["Product", { handle: "linen-shirt" }],
      ["Collection", { handle: "new-arrivals" }],
    ]);
    expect(session.actions.enterPip).toHaveBeenCalledTimes(2);
  });

  test("a host's or moderator's link in the chat (ENG-656) goes the same way: the store's product in the app, another site in the web page", async () => {
    const { session, page } = await renderLivePage("playing");
    page().chat.comments.onOpenLink(`https://${STORE}/products/linen-shirt`);
    page().chat.comments.onOpenLink("https://example.com/look");
    expect(mockNav.navigate.mock.calls).toEqual([
      ["Product", { handle: "linen-shirt" }],
      ["WebPage", { url: "https://example.com/look" }],
    ]);
    expect(session.actions.enterPip).toHaveBeenCalledTimes(2);
  });

  test("a link that isn't https opens nothing, and the show stays on this screen", async () => {
    const { session, page } = await renderLivePage("playing");
    for (const link of ["http://example.com/look", "mailto:hi@example.com", "example.com"]) page().openLink(link);
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect(session.actions.enterPip).not.toHaveBeenCalled();
  });

  test("a show still joining has nothing to shrink: the page opens, as the cart does", async () => {
    const { session, page } = await renderLivePage("connecting");
    page().openLink("https://example.com/look");
    expect(mockNav.navigate).toHaveBeenCalledWith("WebPage", { url: "https://example.com/look" });
    expect(session.actions.enterPip).not.toHaveBeenCalled();
  });

  test("coming back to this screen (back, the bubble's tap and Android's back each bring it to the top) takes the show out of the bubble, the pin kept", async () => {
    const { page, rerender } = await renderLivePage("playing");
    page().openLink("https://example.com/look");
    // The web page is over the screen and the bubble has the picture.
    mockFocused = false;
    const inTheBubble = setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp", viewerCount: 5 });
    await rerender();
    expect(inTheBubble.actions.exitPip).not.toHaveBeenCalled();
    // Back on this screen: the bubble ends here, and the show plays on full screen.
    mockFocused = true;
    await rerender();
    expect(inTheBubble.actions.exitPip).toHaveBeenCalledWith();
    expect(inTheBubble.actions.holdStream).toHaveBeenCalledWith("s-1");
    expect(inTheBubble.actions.releaseStream).not.toHaveBeenCalled();
  });
});
