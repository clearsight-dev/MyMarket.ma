import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { createNavigationContainerRef, createStaticNavigation, type NavigationState } from "@react-navigation/native";
import type { LiveSession, LiveStream } from "@tiledev/sdk-apptile-live-selling";
import type { CheckoutOutcomes, CheckoutPreparation, Product, ProductPageAdd } from "@tiledev/sdk-shopify";
import type { ReactNode } from "react";
import { renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import { setTestLiveSession, type TestLiveSession } from "@/test/stand-ins/liveSelling";
import { RootStack } from "./index";

// ENG-954, "Checkout doesn't do anything" (Amore 13.0.4 build 207, Android): on a Replay, the variant page's
// "Success!" › Proceed to Checkout closed "Success!" and nothing else happened. Played here on the app's own
// route table (`RootStack`, with each route's presentation as the phone gets it), with the real variant page,
// product page and Cart bar, and stand-ins for the screens around them: the Replay and Live screens open the
// variant page as App.tsx's `LIVE_ROUTES.openVariantPage` does, and Checkout, the Cart's tabs say which they are.
// Until the fix, a ready cart left the stack as it was (the show, the page): the page opened Checkout, then its
// own `goBack` closed the route on top, which by then was Checkout, in the same moment, so nothing was seen.
//
// Over a live show, Checkout and View Cart shrink the show into the in-app bubble first, as the Live header's
// cart does (decided 2026-10-22, Head of Engineering: "Shrink into the bubble"). The app's live session is the
// test's (src/test/stand-ins/liveSelling.ts): a show on air in every test, so the ones that mustn't shrink it
// (a Replay's page, the product page, a page opened elsewhere) are seen not to.

// Jest lets a mock factory read only names that start with "mock".

/**
 * A screen of the app replaced by a stand-in: what `draw` makes of the route's params and the navigation,
 * and `onArrival` each time the screen comes on show (React Navigation's focus).
 */
function mockScreen(
  draw: (props: { nav: { navigate: (name: string, params?: object) => void }; params: Record<string, unknown> }) => ReactNode,
  onArrival?: () => void,
) {
  const { createElement, useCallback } = jest.requireActual<typeof import("react")>("react");
  const { useFocusEffect, useNavigation, useRoute } = jest.requireActual<typeof import("@react-navigation/native")>("@react-navigation/native");
  return {
    __esModule: true,
    default: function StandIn() {
      const nav = useNavigation<{ navigate: (name: string, params?: object) => void }>();
      const params = (useRoute().params ?? {}) as Record<string, unknown>;
      useFocusEffect(useCallback(() => onArrival?.(), []));
      return createElement(jest.requireActual<typeof import("react-native")>("react-native").View, null, draw({ nav, params }));
    },
  };
}

/**
 * The Live screen's arrival (sdk-apptile-live-selling's `useLivePage`): the screen shows the picture again,
 * ending the bubble. So a page that let the Live screen come on show for a moment would take the bubble down.
 */
function mockLiveScreenArrives() {
  jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling").useLiveSession().actions.exitPip();
}

/** Words on a stand-in screen. */
function mockWords(words: string) {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return createElement(jest.requireActual<typeof import("react-native")>("react-native").Text, { key: words }, words);
}

/**
 * A product on a show: a tap opens the variant page over it, with the show's credit (App.tsx
 * `LIVE_ROUTES.openVariantPage`); with no credit, as a product card's quick add opens it.
 */
function mockShowProduct(nav: { navigate: (name: string, params?: object) => void }, credit: object) {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { Pressable } = jest.requireActual<typeof import("react-native")>("react-native");
  const open = () => nav.navigate("VariantSelector", { handle: "light-rose-sparklet", ...credit });
  return createElement(Pressable, { key: "product", accessibilityRole: "button", onPress: open }, mockWords("Light Rose Sparklet"));
}

jest.mock("@/screens/Replay", () =>
  mockScreen(({ nav, params }) => [
    mockWords("The recorded show"),
    // Back from the variant page's ← (ENG-1000): the Replay screen opens "Shop this show" on this param.
    params.openAllProducts ? mockWords("Shop this show asked for") : null,
    mockShowProduct(nav, {
      lineAttributes: [{ key: "_replay_id", value: "replay-1" }],
      addedFromShow: { streamType: "replay", streamId: "replay-1" },
    }),
  ]),
);
jest.mock("@/screens/Live", () =>
  mockScreen(
    ({ nav, params }) => [
      mockWords("The show on air"),
      // Back from the variant page's ← (ENG-971): the Live screen opens All Products on this param.
      params.openAllProducts ? mockWords("All Products asked for") : null,
      mockShowProduct(nav, {
        lineAttributes: [{ key: "_stream_id", value: "stream-1" }],
        addedFromShow: { streamType: "live-stream", streamId: "stream-1" },
        announceToLiveRoom: { lotNumber: "104" },
      }),
    ],
    mockLiveScreenArrives,
  ),
);
// A collection's grid: a card's quick add opens the variant page with the handle alone, no show's credit.
jest.mock("@/screens/Collection", () => mockScreen(({ nav }) => [mockWords("A collection's grid"), mockShowProduct(nav, {})]));
jest.mock("@/screens/Checkout", () => mockScreen(() => mockWords("Shopify's checkout")));
// The Cart's first tab: "expired" raises its bar's "Expired items" dialog (CartItems.test.tsx).
jest.mock("@/screens/CartItems", () =>
  mockScreen(({ params }) => [mockWords("The cart's lines"), params.expired ? mockWords("Reservation expired") : null]),
);
jest.mock("@/screens/ItemsYouWon", () => mockScreen(() => mockWords("Items you won")));
// The show's room hears of an add that landed (sdk-apptile-live-selling's own); here it hears nothing.
jest.mock("../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveRoom", () => ({ announceAddToLiveRoom: () => undefined }));

/** What `prepare` answers this test: sdk-shopify's `CheckoutPreparation`. */
let mockPrepare: () => Promise<CheckoutPreparation> = async () => "ready";

/**
 * sdk-shopify 0.22.0's `useCheckout(outcomes)`, `start()` as the SDK writes it (ShopifyProvider.tsx: `prepare`,
 * then `follow`), over a `prepare` whose answer the test sets: `ready` calls `onReady`, `lapsedHold`
 * `onLapsedHold` (Cart Hold answers through the cart extensions), and a route that throws is
 * `checkout:couldNotStart`; `empty` raises `checkout:reservationExpired`, `failed` `checkout:couldNotStart`. Each
 * event is raised as the provider raises it (its alert's words, severity `error`) and goes to the app's own
 * `onEvent` (`useShopifyAlerts`, App.tsx), so its toast shows where the app's would.
 */
function mockUseCheckout(outcomes: CheckoutOutcomes) {
  const { useRef, useState } = jest.requireActual<typeof import("react")>("react");
  const { message } = jest.requireActual<typeof import("@tiledev/sdk-shopify")>("@tiledev/sdk-shopify");
  const { useShopifyAlerts } = jest.requireActual<typeof import("@/core/providers")>("@/core/providers");
  const { onEvent } = useShopifyAlerts();
  const [preparing, setPreparing] = useState(false);
  const latestOutcomes = useRef(outcomes);
  latestOutcomes.current = outcomes;
  const report = (type: "checkout:couldNotStart" | "checkout:reservationExpired") => {
    const messageKey = type === "checkout:couldNotStart" ? "checkout.couldNotStart" : "checkout.reservationExpired";
    onEvent({ type, severity: "error", messageKey, message: message(messageKey) });
  };
  const start = async (): Promise<CheckoutPreparation> => {
    setPreparing(true);
    let answer: CheckoutPreparation;
    try {
      answer = await mockPrepare();
    } finally {
      setPreparing(false);
    }
    try {
      if (answer === "ready") latestOutcomes.current.onReady?.();
      if (answer === "lapsedHold") latestOutcomes.current.onLapsedHold?.();
    } catch {
      report("checkout:couldNotStart");
      return "failed";
    }
    if (answer === "empty") report("checkout:reservationExpired");
    if (answer === "failed") report("checkout:couldNotStart");
    return answer;
  };
  return { start, preparing };
}

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const VARIANT = { id: "gid://shopify/ProductVariant/51", title: "Default Title", availableForSale: true, quantityAvailable: 3, price: usd("10000.00"), compareAtPrice: null };
/** The tester's product: one size, $10,000, held by Cart Hold once added. */
const mockLightRoseSparklet = {
  id: "gid://shopify/Product/5",
  handle: "light-rose-sparklet",
  title: "Light Rose Sparklet",
  tags: [],
  availableForSale: true,
  featuredImage: null,
  images: [],
  priceRange: { min: usd("10000.00"), max: usd("10000.00") },
  variants: [VARIANT],
} as unknown as Product;

/** What the page on screen gave `useProductPage`: its `onAdded` opens "Success!". */
let mockPageOptions: { onAdded?: (result: unknown, added: ProductPageAdd) => void } = {};
/** What the bar offers: Add to Cart (`buy`), or View Cart once the cart holds every unit (`allInCart`). */
let mockPurchaseMode: "buy" | "allInCart" = "buy";
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  // The SDK's page for the product, its add one that lands: the page then hears `onAdded`, as from the SDK.
  useProductPage: (_handle: string, options: typeof mockPageOptions) => {
    mockPageOptions = options;
    const product = mockLightRoseSparklet;
    const variant = product.variants[0];
    const add = async () => mockPageOptions.onAdded?.({ ok: true }, { product, variant } as ProductPageAdd);
    return {
      shown: product,
      product,
      status: "available",
      notFound: false,
      error: null,
      selection: { variant, known: true, label: "Default Title", lowStock: false, optionStates: [], setOption: () => undefined, price: { price: variant.price, compareAtPrice: null }, mediaIndex: null, pickCount: 0 },
      cart: { add, adding: false, inCart: 0, canAddMore: true },
      purchase: {
        mode: mockPurchaseMode,
        inCartCount: mockPurchaseMode === "allInCart" ? 1 : 0,
        updating: false,
        add,
        preorder: add,
        increase: add,
        removeOne: async () => undefined,
        joinWaitlist: async () => undefined,
      },
      media: { items: [], initialIndex: 0, firstImageUrl: null, previewImageUrl: null },
      description: { blocks: [] },
      recommendations: { products: [], loading: false },
      favorite: { isFavorite: false, toggle: async () => undefined },
      shareUrl: null,
    };
  },
  useCheckout: (outcomes: CheckoutOutcomes) => mockUseCheckout(outcomes),
  useCart: () => ({ cart: { totalQuantity: 1 }, itemCount: 1 }),
  useCustomer: () => ({ loggedIn: false, customer: null }),
  useSignIn: () => ({ start: async () => undefined, signingIn: false, failed: false }),
  useQuickAdd: () => ({ add: () => undefined, addingProductIds: [] }),
  useWishlist: () => ({ ids: [], toggle: async () => undefined }),
  shopify: { recentlyViewed: { record: async () => undefined } },
}));
// The app's pre-recorded player (PreRecordedPlayerProvider tests): only its shrink is used here.
jest.mock("@/core/providers/PreRecordedPlayerProvider", () => ({ usePreRecordedPlayer: () => ({ shrink: () => false }) }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: () => undefined }),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

const Navigation = createStaticNavigation(RootStack);
const navigation = createNavigationContainerRef();

/** The app's navigator, opened on `route` (the Replay, the Live screen, a product page). */
async function openApp(route: { name: string; params: object }) {
  await renderTile(<Navigation ref={navigation} initialState={{ routes: [route] } as unknown as NavigationState} />);
}

const REPLAY = { name: "Replay", params: { feedId: "replay-1" } };
const LIVE = { name: "Live", params: { streamId: "stream-1" } };
const PRODUCT_PAGE = { name: "Product", params: { handle: "light-rose-sparklet" } };
const COLLECTION = { name: "Collection", params: { handle: "new-arrivals" } };

/** The root stack's routes. */
const rootRoutes = () => navigation.getRootState()?.routes ?? [];
/** The root stack's routes, by name. */
const routeNames = () => rootRoutes().map((route) => route.name);

/** Every host element under `element`, hidden ones too. */
function hostElements(element: HostElement): HostElement[] {
  return [element, ...element.children.flatMap((child) => (typeof child === "string" ? [] : hostElements(child)))];
}

/**
 * The root stack's screens as react-native-screens is given them: each route's name and presentation, in
 * order. A route with no presentation of its own that comes after a sheet is presented as `modal` (React
 * Navigation's native stack, `getModalRouteKeys`), drawn as an `RNSModalScreen`.
 */
function nativeScreens(): { name: string; presentation: string }[] {
  const stack = hostElements(screen.container).find((element) => element.type === "RNSScreenStack");
  const routes = rootRoutes();
  return (stack?.children ?? [])
    .filter((child): child is HostElement => typeof child !== "string" && ["RNSScreen", "RNSModalScreen"].includes(String(child.type)))
    .map((child) => ({
      name: routes.find((route) => route.key === child.props.screenId)?.name ?? String(child.props.screenId),
      presentation: String(child.props.stackPresentation),
    }));
}

/**
 * The page on top, as each phone draws react-native-screens' stack (4.16, the app's):
 * - Android (`ScreenStack.kt`, `onUpdate`): the last screen, over the ones before it.
 * - iOS (`RNSScreenStack.mm`, `updateContainer`): the first screen and every `push` screen go into the
 *   navigation controller, and every other presentation (a sheet's `containedTransparentModal`, a `modal`) is
 *   presented over it, in order. So the last one presented is on top, and a `push` page after a sheet would
 *   be under the sheet.
 */
function onTop(phone: "ios" | "android"): string | undefined {
  const screens = nativeScreens();
  if (phone === "android") return screens.at(-1)?.name;
  const presented = screens.slice(1).filter((each) => each.presentation !== "push");
  const pushed = screens.filter((each, index) => index === 0 || each.presentation === "push");
  return (presented.at(-1) ?? pushed.at(-1))?.name;
}

/** "Success!", the bar's sheet: its window (a Modal), found by its heading. Throws when it isn't open. */
function successSheet(): HostElement {
  let element: HostElement | null = screen.getByRole("header", { name: "Success!" });
  while (element && element.type !== "Modal") element = element.parent;
  if (!element) throw new Error("Success! isn't open");
  return element;
}

/** On the show, the product opens the variant page; its Add to Cart lands and opens "Success!". */
async function addFromTheVariantPage(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
  await waitForFrame();
  expect(routeNames().at(-1)).toBe("VariantSelector");
  await user.press(screen.getByRole("button", { name: /Add to Cart/i }));
  await waitForFrame();
  expect(successSheet()).toBeOnTheScreen();
}

/** "Success!" › Proceed to Checkout, then a frame for where the answer leads. */
async function proceedToCheckout(user: ReturnType<typeof userEvent.setup>) {
  await user.press(within(successSheet()).getByRole("button", { name: "Proceed to Checkout" }));
  await waitForFrame();
}

/** On the show, the product opens the variant page, whose bar (the cart holding every unit) offers View Cart; a tap on it. */
async function viewCartFromTheVariantPage(user: ReturnType<typeof userEvent.setup>) {
  mockPurchaseMode = "allInCart";
  await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
  await waitForFrame();
  expect(routeNames().at(-1)).toBe("VariantSelector");
  await user.press(screen.getByRole("button", { name: "View Cart" }));
  await waitForFrame();
}

/** The live show on air (`stream-1`): the room the app's one live session is in, as while the Live screen plays it. */
const SHOW_ON_AIR = { streamingId: "stream-1", title: "Thursday's live show", status: "live", isAuction: false, thumbnailUrl: null } as LiveStream;

/** The app's live session this test. */
let liveSession: TestLiveSession;
/** Each time something shrank the live show into the bubble: the stack's routes at that moment. */
let shrunkOver: string[][] = [];

/**
 * The app's live session in `stream-1`'s room, where `status` says (playing unless a test says otherwise), the
 * picture not in the bubble. Its `enterPip` puts the picture in the bubble (`pipMode` `inapp`) and notes the
 * stack it was called over; `exitPip` takes it out.
 */
function showOnAir(status: LiveSession["status"] = "playing") {
  liveSession = setTestLiveSession({ status, stream: SHOW_ON_AIR, pipMode: "none" });
  liveSession.actions.enterPip.mockImplementation(() => {
    shrunkOver.push(routeNames());
    liveSession.pipMode = "inapp";
  });
  liveSession.actions.exitPip.mockImplementation(() => {
    liveSession.pipMode = "none";
  });
}

/** The live show's bubble is up: the session's picture is in the app's bubble, where the SDK's `LiveBubble` draws it (liveBubble.test.tsx). */
const bubbleUp = () => liveSession.pipMode === "inapp";

beforeEach(() => {
  mockPageOptions = {};
  mockPurchaseMode = "buy";
  mockPrepare = async () => "ready";
  shrunkOver = [];
  showOnAir();
});

describe("Proceed to Checkout and View Cart on the variant page over a Replay: as before, a live show on air not shrunk", () => {
  test("checkout ready: the sheet and the page close, and Checkout opens over the Replay; back returns to it", async () => {
    const user = userEvent.setup();
    await openApp(REPLAY);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Replay", "Checkout"]);
    expect(onTop("ios")).toBe("Checkout");
    expect(onTop("android")).toBe("Checkout");
    // The card it is everywhere else, not a modal over the sheet.
    expect(nativeScreens().at(-1)).toEqual({ name: "Checkout", presentation: "push" });
    expect(screen.getByText("Shopify's checkout")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Success!", includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(shrunkOver).toEqual([]);
    expect(bubbleUp()).toBe(false);
    await act(async () => navigation.goBack());
    await waitForFrame();
    expect(routeNames()).toEqual(["Replay"]);
    expect(screen.getByText("The recorded show")).toBeOnTheScreen();
  });

  test("View Cart: the page closes and the Cart opens over the Replay", async () => {
    const user = userEvent.setup();
    await openApp(REPLAY);
    await viewCartFromTheVariantPage(user);
    expect(routeNames()).toEqual(["Replay", "Cart"]);
    expect(onTop("ios")).toBe("Cart");
    expect(onTop("android")).toBe("Cart");
    expect(screen.getByText("The cart's lines")).toBeOnTheScreen();
    expect(shrunkOver).toEqual([]);
    expect(bubbleUp()).toBe(false);
  });
});

describe('Over a live show, Checkout and View Cart shrink the show into the bubble first (decided 2026-10-22, Head of Engineering: "Shrink into the bubble")', () => {
  test("checkout ready: the show shrinks while the page is still on top, then Checkout opens over the show with the bubble up; back returns to the show", async () => {
    const user = userEvent.setup();
    await openApp(LIVE);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    // Shrunk once, over the page, before Checkout opened: the bubble is up as Checkout comes.
    expect(shrunkOver).toEqual([["Live", "VariantSelector"]]);
    expect(routeNames()).toEqual(["Live", "Checkout"]);
    expect(onTop("ios")).toBe("Checkout");
    expect(onTop("android")).toBe("Checkout");
    expect(nativeScreens().at(-1)).toEqual({ name: "Checkout", presentation: "push" });
    expect(screen.getByText("Shopify's checkout")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Success!", includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(bubbleUp()).toBe(true);
    // Back from Checkout: the Live screen, whose arrival takes the picture back from the bubble.
    await act(async () => navigation.goBack());
    await waitForFrame();
    expect(routeNames()).toEqual(["Live"]);
    expect(screen.getByText("The show on air")).toBeOnTheScreen();
    expect(bubbleUp()).toBe(false);
  });

  test("View Cart: the show shrinks while the page is still on top, then the page closes and the Cart opens with the bubble up", async () => {
    const user = userEvent.setup();
    await openApp(LIVE);
    await viewCartFromTheVariantPage(user);
    expect(shrunkOver).toEqual([["Live", "VariantSelector"]]);
    expect(routeNames()).toEqual(["Live", "Cart"]);
    expect(onTop("ios")).toBe("Cart");
    expect(onTop("android")).toBe("Cart");
    // The card it is from the Live header's cart, not a modal.
    expect(nativeScreens().at(-1)).toEqual({ name: "Cart", presentation: "push" });
    expect(screen.getByText("The cart's lines")).toBeOnTheScreen();
    // The Live screen never came on show between the page closing and the Cart opening, so the bubble stayed.
    expect(bubbleUp()).toBe(true);
  });

  test("waiting for its host (camera off), the show shrinks too, as the Live header's cart does", async () => {
    showOnAir("waitingForHost");
    const user = userEvent.setup();
    await openApp(LIVE);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(shrunkOver).toEqual([["Live", "VariantSelector"]]);
    expect(routeNames()).toEqual(["Live", "Checkout"]);
    expect(bubbleUp()).toBe(true);
  });

  test.each(["connecting", "ended"] as const)("a show %s has no bubble: nothing shrinks, and Checkout opens over it as before", async (status) => {
    showOnAir(status);
    const user = userEvent.setup();
    await openApp(LIVE);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(shrunkOver).toEqual([]);
    expect(routeNames()).toEqual(["Live", "Checkout"]);
    expect(onTop("ios")).toBe("Checkout");
    expect(onTop("android")).toBe("Checkout");
    expect(bubbleUp()).toBe(false);
  });

  test.each(["connecting", "ended"] as const)("a show %s has no bubble: nothing shrinks, and View Cart opens the Cart as before", async (status) => {
    showOnAir(status);
    const user = userEvent.setup();
    await openApp(LIVE);
    await viewCartFromTheVariantPage(user);
    expect(shrunkOver).toEqual([]);
    expect(routeNames()).toEqual(["Live", "Cart"]);
    expect(bubbleUp()).toBe(false);
  });
});

describe.each([
  ["a Replay", REPLAY, "The recorded show"],
  ["a live show", LIVE, "The show on air"],
])("Proceed to Checkout on the variant page over %s, nothing shrunk", (_show, showRoute, showWords) => {
  test('a reservation that ran out: Success! closes and the Cart opens over the page, saying so; back returns to the page (decided 2026-10-22: "Keep it over the sheet")', async () => {
    mockPrepare = async () => "lapsedHold";
    const user = userEvent.setup();
    await openApp(showRoute);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual([showRoute.name, "VariantSelector", "Cart"]);
    expect(onTop("ios")).toBe("Cart");
    expect(onTop("android")).toBe("Cart");
    // Over a sheet, React Navigation presents it as a modal (iOS's page sheet), so it is above the sheet.
    expect(nativeScreens().at(-1)).toEqual({ name: "Cart", presentation: "modal" });
    expect(screen.getByText("Reservation expired")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Success!", includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(shrunkOver).toEqual([]);
    await act(async () => navigation.goBack());
    await waitForFrame();
    expect(routeNames()).toEqual([showRoute.name, "VariantSelector"]);
    expect(screen.getByRole("button", { name: /Add to Cart/i })).toBeOnTheScreen();
  });

  test("getting the cart ready failed: the toast says so in Success!, which stays open over the page", async () => {
    mockPrepare = async () => "failed";
    const user = userEvent.setup();
    await openApp(showRoute);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual([showRoute.name, "VariantSelector"]);
    expect(within(successSheet()).getByText("Couldn't open checkout. Try again.")).toBeOnTheScreen();
    expect(within(successSheet()).getByRole("button", { name: "Proceed to Checkout" })).toBeEnabled();
    expect(shrunkOver).toEqual([]);
  });

  test("closed while the cart was getting ready: nothing opens, and the show stays", async () => {
    let finishPreparing: (answer: CheckoutPreparation) => void = () => undefined;
    mockPrepare = () => new Promise((resolve) => (finishPreparing = resolve));
    const user = userEvent.setup();
    await openApp(showRoute);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    await user.press(within(successSheet()).getByRole("button", { name: "Close" }));
    await waitForFrame();
    expect(routeNames()).toEqual([showRoute.name]);
    await act(async () => finishPreparing("ready"));
    await waitForFrame();
    expect(routeNames()).toEqual([showRoute.name]);
    expect(screen.getByText(showWords)).toBeOnTheScreen();
    expect(shrunkOver).toEqual([]);
    expect(bubbleUp()).toBe(false);
  });
});

describe("The variant page opened elsewhere (a collection card's quick add: the handle alone), a live show on air", () => {
  test("checkout ready: Checkout takes the page's place; the show isn't shrunk", async () => {
    const user = userEvent.setup();
    await openApp(COLLECTION);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Collection", "Checkout"]);
    expect(shrunkOver).toEqual([]);
    expect(bubbleUp()).toBe(false);
  });

  test("View Cart: the page closes and the Cart opens; the show isn't shrunk", async () => {
    const user = userEvent.setup();
    await openApp(COLLECTION);
    await viewCartFromTheVariantPage(user);
    expect(routeNames()).toEqual(["Collection", "Cart"]);
    expect(shrunkOver).toEqual([]);
    expect(bubbleUp()).toBe(false);
  });
});

describe("Proceed to Checkout on the product page", () => {
  /** The product page's Add to Cart lands and opens "Success!". */
  async function addFromTheProductPage(user: ReturnType<typeof userEvent.setup>) {
    await openApp(PRODUCT_PAGE);
    await user.press(screen.getByRole("button", { name: /Add to Cart/i }));
    await waitForFrame();
    expect(successSheet()).toBeOnTheScreen();
  }

  test("checkout ready: Success! closes and Checkout opens over the product page; back returns to it", async () => {
    const user = userEvent.setup();
    await addFromTheProductPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Product", "Checkout"]);
    expect(onTop("ios")).toBe("Checkout");
    expect(onTop("android")).toBe("Checkout");
    expect(screen.getByText("Shopify's checkout")).toBeOnTheScreen();
    // A live show on air isn't the product page's to shrink.
    expect(shrunkOver).toEqual([]);
    await act(async () => navigation.goBack());
    await waitForFrame();
    expect(routeNames()).toEqual(["Product"]);
    expect(screen.queryByRole("header", { name: "Success!" })).not.toBeOnTheScreen();
  });

  test("a reservation that ran out: Success! closes and the Cart opens over the product page, saying so", async () => {
    mockPrepare = async () => "lapsedHold";
    const user = userEvent.setup();
    await addFromTheProductPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Product", "Cart"]);
    expect(onTop("ios")).toBe("Cart");
    expect(onTop("android")).toBe("Cart");
    expect(screen.getByText("Reservation expired")).toBeOnTheScreen();
  });

  test("getting the cart ready failed: the toast says so in Success!, which stays open", async () => {
    mockPrepare = async () => "failed";
    const user = userEvent.setup();
    await addFromTheProductPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Product"]);
    expect(within(successSheet()).getByText("Couldn't open checkout. Try again.")).toBeOnTheScreen();
  });
});

// ENG-971 (decided 2026-10-22, Head of Engineering: "Back arrow → All Products"): a product opened over a live
// show has a ← beside the ✕, which closes the page and asks the Live screen for its All Products, as the old
// app's product sheet did. The ✕ only closes it. Over a Replay too since ENG-1000; over any other screen there is no ←.
describe("The variant page's ← over a show", () => {
  test("over the live show: a ← closes the page and the Live screen is asked for All Products", async () => {
    const user = userEvent.setup();
    await openApp(LIVE);
    await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
    await waitForFrame();
    expect(routeNames()).toEqual(["Live", "VariantSelector"]);
    await user.press(screen.getByRole("button", { name: "Back to all products" }));
    await waitForFrame();
    expect(routeNames()).toEqual(["Live"]);
    expect(rootRoutes()[0].params).toEqual({ streamId: "stream-1", openAllProducts: true });
    expect(screen.getByText("All Products asked for")).toBeOnTheScreen();
  });

  test("over the live show: the ✕ only closes the page", async () => {
    const user = userEvent.setup();
    await openApp(LIVE);
    await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
    await waitForFrame();
    await user.press(screen.getByRole("button", { name: "Close" }));
    await waitForFrame();
    expect(routeNames()).toEqual(["Live"]);
    expect(rootRoutes()[0].params).toEqual({ streamId: "stream-1" });
    expect(screen.queryByText("All Products asked for")).not.toBeOnTheScreen();
  });

  // ENG-1000 (2026-10-26): ENG-971 was built for live shows only; a recording's products come back the same way.
  test("over a Replay: a ← closes the page and the Replay screen is asked for \"Shop this show\"", async () => {
    const user = userEvent.setup();
    await openApp(REPLAY);
    await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
    await waitForFrame();
    expect(routeNames()).toEqual(["Replay", "VariantSelector"]);
    await user.press(screen.getByRole("button", { name: "Back to all products" }));
    await waitForFrame();
    expect(routeNames()).toEqual(["Replay"]);
    expect(rootRoutes()[0].params).toEqual({ feedId: "replay-1", openAllProducts: true });
    expect(screen.getByText("Shop this show asked for")).toBeOnTheScreen();
  });

  test.each([["a collection's grid", COLLECTION]])("over %s: no ←, only the ✕", async (_where, route) => {
    const user = userEvent.setup();
    await openApp(route);
    await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
    await waitForFrame();
    expect(routeNames().at(-1)).toBe("VariantSelector");
    expect(screen.queryByRole("button", { name: "Back to all products" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });
});
