import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { StackActions, StackRouter } from "@react-navigation/native";
import { BackHandler, Platform } from "react-native";
import type { Product, ProductLike, ProductPageAdd } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import VariantSelector from "./index";

// The variant page on sdk-shopify's `useProductPage` (0.15, "Way 1"): what this screen wires itself
// (the auction rule, a show's credit and its reports, "You May Also Like"), moved from
// `useVariantSelectorPage.test.tsx` and `useLiveShop.test.tsx`. The bar's own rules are sdk-shopify's
// (`useProductPurchase`) and the photo strip's are its tile's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn() };
let mockParams: Record<string, unknown> = {};
/** The screen under the page in the stack (the variant page's ← shows over "Live", ENG-971). */
let mockScreenUnder = "Home";
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ key: "variant-page", params: mockParams }),
  useNavigationState: <T,>(pick: (state: { routes: { key: string; name: string }[] }) => T) =>
    pick({ routes: [{ key: "under", name: mockScreenUnder }, { key: "variant-page", name: "VariantSelector" }] }),
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));

/** What the page gave `useProductPage`. */
let mockOptions: {
  isBlocked?: (product: ProductLike) => boolean;
  attributes?: unknown;
  source?: unknown;
  onAdded?: (result: unknown, added: ProductPageAdd) => void;
  recommendations?: { enabled: boolean };
} = {};
let mockProduct: Product;
let mockRecommended: Product[] = [];
/** The bar's mode when not blocked (A17: sold out, fully reserved), and whether a shopper is signed in. */
let mockMode: "buy" | "soldOut" | "heldInOtherCarts" = "buy";
let mockLoggedIn = false;
/** The Product page bar's words as the Live Layer gives them (`variantSelector.tile4`): sentinels, so a case asserts which key the sheet reads, never the words. */
let mockBarLabels: Record<string, string> = {};
/** What the page gave `useQuickAdd` ("You May Also Like"'s Add to Cart). */
let mockQuickAddOptions: { onChooseVariant?: (product: Product) => void } = {};
const mockTrack = jest.fn();
const mockAnnounce = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  // The SDK's rule: a product its `isBlocked` says yes to is "blocked", and so is the bar.
  useProductPage: (_handle: string, options: typeof mockOptions) => {
    mockOptions = options;
    const variant = mockProduct.variants[0];
    const blocked = !!options.isBlocked?.(mockProduct);
    return {
      shown: mockProduct,
      product: mockProduct,
      status: blocked ? "blocked" : "available",
      notFound: false,
      error: null,
      selection: { variant, known: true, label: "Default Title", lowStock: false, optionStates: [], setOption: jest.fn(), price: { price: variant.price, compareAtPrice: null } },
      cart: { add: jest.fn(), adding: false, inCart: 0, canAddMore: true },
      purchase: { mode: blocked ? "blocked" : mockMode, inCartCount: 0, updating: false, add: jest.fn(), preorder: jest.fn(), increase: jest.fn(), removeOne: jest.fn(), joinWaitlist: jest.fn() },
      media: { items: [], firstImageUrl: null },
      description: { blocks: [] },
      recommendations: { products: mockRecommended, loading: false },
      favorite: { isFavorite: false, toggle: jest.fn() },
    };
  },
  useCustomer: () => ({ loggedIn: mockLoggedIn, customer: null }),
  useSignIn: () => ({ start: jest.fn(), signingIn: false, failed: false }),
  useCheckout: () => ({ start: jest.fn(), follow: jest.fn(), preparing: false }),
  useQuickAdd: (options: typeof mockQuickAddOptions) => {
    mockQuickAddOptions = options;
    return { add: jest.fn(), addingProductIds: [] };
  },
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
}));
// The app's pre-recorded player (PreRecordedPlayerProvider tests): only its shrink is used here.
jest.mock("@/core/providers/PreRecordedPlayerProvider", () => ({ usePreRecordedPlayer: () => ({ shrink: () => false }) }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: mockTrack }),
  useLL: () => undefined,
  useLLGroup: (path: unknown, defaults: object, appDefaults?: object) =>
    JSON.stringify(path) === JSON.stringify(["variantSelector", "tile4"]) ? { ...appDefaults, ...defaults, ...mockBarLabels } : { ...appDefaults, ...defaults },
}));
// The live show's room, told of an add that landed (sdk-apptile-live-selling's own, 0.14.0).
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveRoom", () => ({
  announceAddToLiveRoom: (...args: unknown[]) => mockAnnounce(...args),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** One size, in stock: on any other page it would offer Add to Cart. */
function product(tags: string[] = []): Product {
  return {
    id: "gid://shopify/Product/2",
    handle: "everyday-crew-tee",
    title: "Everyday Crew Tee",
    tags,
    availableForSale: true,
    featuredImage: null,
    images: [],
    priceRange: { min: usd("24.00"), max: usd("24.00") },
    variants: [{ id: "gid://shopify/ProductVariant/20", title: "Default Title", availableForSale: true, quantityAvailable: 5, price: usd("24.00"), compareAtPrice: null }],
  } as unknown as Product;
}

/** An add that landed, as the SDK tells the page: with what it was of. */
async function addLands() {
  await act(async () => mockOptions.onAdded?.({ ok: true }, { product: mockProduct, variant: mockProduct.variants[0] }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOptions = {};
  mockQuickAddOptions = {};
  mockProduct = product();
  mockRecommended = [];
  mockMode = "buy";
  mockLoggedIn = false;
  mockBarLabels = {};
  mockParams = { handle: "everyday-crew-tee" };
  mockScreenUnder = "Home";
});

describe("the variant page in auction mode (a lot on an auction show, opened by the Live screen)", () => {
  test("shows the product page's auction notice, the title's badge and the bar's, and offers no add", async () => {
    mockParams = { handle: "everyday-crew-tee", beingAuctioned: true };
    await renderTile(<VariantSelector />);
    expect(screen.getAllByText("This item is being auctioned")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Add to Cart|ADD TO CART|Preauthorize|Waitlist|Notify/i })).not.toBeOnTheScreen();
  });

  test("under auction whatever the product's tags say; without it, the product page's tag rule as before", async () => {
    mockParams = { handle: "everyday-crew-tee", beingAuctioned: true };
    await renderTile(<VariantSelector />);
    expect(mockOptions.isBlocked?.(product())).toBe(true);
    mockParams = { handle: "everyday-crew-tee" };
    await renderTile(<VariantSelector />);
    expect(mockOptions.isBlocked?.(product())).toBe(false);
    expect(mockOptions.isBlocked?.(product(["SEARCH-BLOCKED"]))).toBe(true);
    expect(screen.getByRole("button", { name: /Add to Cart/i })).toBeOnTheScreen();
  });
});

describe("the variant page's waitlist button reads the Product page bar's keys (A17, from PGB a33a293)", () => {
  const SENTINELS = {
    notifyMeLabel: "<notifyMeLabel>",
    loginToNotifyLabel: "<loginToNotifyLabel>",
    waitlistLabel: "<waitlistLabel>",
    loginToWaitlistLabel: "<loginToWaitlistLabel>",
  };

  test("sold out: notifyMeLabel signed in, loginToNotifyLabel signed out; never the waitlist keys", async () => {
    mockBarLabels = SENTINELS;
    mockMode = "soldOut";
    mockLoggedIn = true;
    await renderTile(<VariantSelector />);
    expect(screen.getByRole("button", { name: SENTINELS.notifyMeLabel })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: SENTINELS.waitlistLabel })).not.toBeOnTheScreen();
    mockLoggedIn = false;
    await renderTile(<VariantSelector />);
    expect(screen.getByRole("button", { name: SENTINELS.loginToNotifyLabel })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: SENTINELS.loginToWaitlistLabel })).not.toBeOnTheScreen();
  });

  test("fully reserved keeps the waitlist key (the app's addToWaitlistLabel by default)", async () => {
    mockBarLabels = SENTINELS;
    mockMode = "heldInOtherCarts";
    mockLoggedIn = true;
    await renderTile(<VariantSelector />);
    expect(screen.getByRole("button", { name: SENTINELS.waitlistLabel })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: SENTINELS.notifyMeLabel })).not.toBeOnTheScreen();
  });
});

describe("the variant page credited to a show", () => {
  test("the show's line attributes and attribution source go with every add (SDK move 6)", async () => {
    const live = { type: "live", showId: "s-1" };
    mockParams = { handle: "everyday-crew-tee", attributionSource: live, lineAttributes: [{ key: "_stream_id", value: "s-1" }] };
    await renderTile(<VariantSelector />);
    expect(mockOptions.source).toEqual(live);
    expect(mockOptions.attributes).toEqual([{ key: "_stream_id", value: "s-1" }]);
  });

  test("opened without one, the page's adds are the app's own: no source, no attributes, no show event, no room", async () => {
    await renderTile(<VariantSelector />);
    expect(mockOptions.source).toBeUndefined();
    expect(mockOptions.attributes).toBeUndefined();
    await addLands();
    expect(mockTrack).not.toHaveBeenCalled();
    expect(mockAnnounce).not.toHaveBeenCalled();
  });

  test("an add from a recording sends replayAddToCart, with streamItemParams' fields and streamType replay", async () => {
    mockParams = { handle: "everyday-crew-tee", addedFromShow: { streamType: "replay", streamId: "replay-feed-1" } };
    await renderTile(<VariantSelector />);
    await addLands();
    expect(mockTrack).toHaveBeenCalledTimes(1);
    expect(mockTrack).toHaveBeenCalledWith("replayAddToCart", {
      currency: "USD",
      price: 24,
      productId: "gid://shopify/Product/2",
      quantity: 1,
      title: "Everyday Crew Tee",
      variantId: "gid://shopify/ProductVariant/20",
      variantTitle: "Default Title",
      streamId: "replay-feed-1",
      streamType: "replay",
    });
  });

  test("from the Live screen: streamAddToCart, and the room is told, only once an add lands", async () => {
    mockParams = {
      handle: "everyday-crew-tee",
      lineAttributes: [{ key: "_stream_id", value: "s-1" }],
      addedFromShow: { streamType: "live-stream", streamId: "s-1" },
      announceToLiveRoom: { lotNumber: "104" },
    };
    await renderTile(<VariantSelector />);
    expect(mockAnnounce).not.toHaveBeenCalled();
    await addLands();
    expect(mockAnnounce).toHaveBeenCalledWith("Everyday Crew Tee", { lotNumber: "104" });
    expect(mockTrack).toHaveBeenCalledWith("streamAddToCart", expect.objectContaining({ streamId: "s-1", streamType: "live-stream" }));
  });
});

describe("the variant page's \"You May Also Like\"", () => {
  test("is read once the sheet has slid up, and a product tapped opens its page in the sheet's place", async () => {
    const user = userEvent.setup();
    mockRecommended = [{ ...product(), id: "gid://shopify/Product/99", handle: "linen-shirt", title: "Linen Shirt" } as Product];
    await renderTile(<VariantSelector />);
    await act(async () => undefined);
    expect(mockOptions.recommendations).toMatchObject({ enabled: true });
    await user.press(screen.getByRole("button", { name: /^Linen Shirt/ }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Product", { handle: "linen-shirt" }));
  });
});

// DEL-3514 (Sathithya, 2026-10-28): over a live show, Add to Cart on a recommended product with sizes "did
// nothing". `navigate("VariantSelector")` from this page reuses the page itself (React Navigation 7 takes the
// route on top when the names match) and swaps its params: same sheet, same scroll, only the bar's selection
// changed, and the show's credit was dropped. A fresh page now takes this one's place, credited as this one was.
describe("the variant page's \"You May Also Like\" Add to Cart, for a product with sizes", () => {
  const sized = { ...product(), id: "gid://shopify/Product/98", handle: "walk-in-the-wild-top", title: "Walk In The Wild Top" } as Product;
  const live = { type: "live", showId: "s-1" };
  const showParams = {
    lineAttributes: [{ key: "_stream_id", value: "s-1" }],
    addedFromShow: { streamType: "live-stream", streamId: "s-1" },
    attributionSource: live,
  };

  test("opens that product's variant page in this one's place, keeping the show's credit but not this lot's", async () => {
    mockParams = { handle: "everyday-crew-tee", variantId: "gid://shopify/ProductVariant/20", announceToLiveRoom: { lotNumber: "104" }, ...showParams };
    await renderTile(<VariantSelector />);
    await act(async () => mockQuickAddOptions.onChooseVariant?.(sized));
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("VariantSelector", { handle: "walk-in-the-wild-top", ...showParams }));
  });

  test("opened from anywhere else, the new page carries only the product", async () => {
    await renderTile(<VariantSelector />);
    await act(async () => mockQuickAddOptions.onChooseVariant?.(sized));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("VariantSelector", { handle: "walk-in-the-wild-top" }));
  });

  test("the navigator mounts a new page for it (a new route key), where navigate kept the same one", () => {
    const router = StackRouter({});
    const config = { routeNames: ["Live", "VariantSelector"], routeParamList: {}, routeGetIdList: {} };
    const state = router.getRehydratedState(
      { routes: [{ name: "Live" }, { name: "VariantSelector", params: { handle: "everyday-crew-tee" } }], index: 1 },
      config,
    );
    const top = (next: typeof state | null) => next?.routes[next.index];
    const navigated = top(router.getStateForAction(state, { type: "NAVIGATE", payload: { name: "VariantSelector", params: { handle: "walk-in-the-wild-top" } } }, config) as typeof state);
    expect(navigated?.key).toBe(top(state)?.key);
    const replaced = router.getStateForAction(state, StackActions.replace("VariantSelector", { handle: "walk-in-the-wild-top" }), config) as typeof state;
    expect(replaced.routes.map((route) => route.name)).toEqual(["Live", "VariantSelector"]);
    expect(top(replaced)?.key).not.toBe(top(state)?.key);
    expect(top(replaced)?.params).toEqual({ handle: "walk-in-the-wild-top" });
  });
});

// ENG-971 (decided 2026-10-22, Head of Engineering: "Back arrow → All Products"): over a live show, a ← beside
// the ✕, and Android's back, close the page and ask the Live screen for All Products; elsewhere neither.
describe("the variant page's ← over a show", () => {
  const backToAllProducts = StackActions.popTo("Live", { openAllProducts: true }, { merge: true });

  /** Android's back handlers the page added, newest first, as React Native calls them. */
  function androidBack() {
    const handlers: (() => boolean | null | undefined)[] = [];
    jest.spyOn(BackHandler, "addEventListener").mockImplementation(((_event: string, handler: () => boolean | null | undefined) => {
      handlers.unshift(handler);
      return { remove: () => handlers.splice(handlers.indexOf(handler), 1) };
    }) as unknown as typeof BackHandler.addEventListener);
    return { press: () => handlers.some((handler) => handler() === true), count: () => handlers.length };
  }

  test("over Live: the ← closes the page and asks Live for All Products", async () => {
    mockScreenUnder = "Live";
    const user = userEvent.setup();
    await renderTile(<VariantSelector />);
    await user.press(screen.getByRole("button", { name: "Back to all products" }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(backToAllProducts);
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });

  test("over Live on Android: the back button does what the ← does", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    mockScreenUnder = "Live";
    const back = androidBack();
    await renderTile(<VariantSelector />);
    expect(back.press()).toBe(true);
    expect(mockNav.dispatch).toHaveBeenCalledWith(backToAllProducts);
  });

  // ENG-1000 (2026-10-26): ENG-971 was built for live shows only; a recording's products come back the same way.
  test("over Replay: the ← closes the page and asks Replay for its \"Shop this show\"; Android's back too", async () => {
    mockScreenUnder = "Replay";
    const backToShopThisShow = StackActions.popTo("Replay", { openAllProducts: true }, { merge: true });
    const user = userEvent.setup();
    await renderTile(<VariantSelector />);
    await user.press(screen.getByRole("button", { name: "Back to all products" }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(backToShopThisShow);

    mockNav.dispatch.mockClear();
    jest.replaceProperty(Platform, "OS", "android");
    const back = androidBack();
    await renderTile(<VariantSelector />);
    expect(back.press()).toBe(true);
    expect(mockNav.dispatch).toHaveBeenCalledWith(backToShopThisShow);
  });

  test("over any other screen: no ←, and Android's back is the navigator's", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const back = androidBack();
    await renderTile(<VariantSelector />);
    expect(screen.queryByRole("button", { name: "Back to all products" })).not.toBeOnTheScreen();
    expect(back.count()).toBe(0);
    expect(mockNav.dispatch).not.toHaveBeenCalled();
  });
});
