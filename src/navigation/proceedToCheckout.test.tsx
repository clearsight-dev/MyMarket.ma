import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { createNavigationContainerRef, createStaticNavigation, type NavigationState, type ParamListBase } from "@react-navigation/native";
import type { CheckoutOutcomes, CheckoutPreparation, Product, ProductPageAdd } from "@tiledev/sdk-shopify";
import type { ReactNode } from "react";
import { renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import { RootStack } from "./index";

// ENG-954, "Checkout doesn't do anything" (Android): the variant page's "Success!" ›
// Proceed to Checkout closed "Success!" and nothing else happened. Played here on the app's own route table
// (`RootStack`, with each route's presentation as the phone gets it), with the real variant page, product page
// and Cart route, and stand-ins for the screens around them: a collection's grid opens the variant page as a
// card's quick add does, and Checkout and the cart's lines say which they are. Until the fix, a ready cart
// left the stack as it was (the screen under it, the page): the page opened Checkout, then its own `goBack`
// closed the route on top, which by then was Checkout, in the same moment, so nothing was seen.

// Jest lets a mock factory read only names that start with "mock".

/** A screen of the app replaced by a stand-in: what `draw` makes of the route's params and the navigation. */
function mockScreen(draw: (props: { nav: { navigate: (name: string, params?: object) => void } }) => ReactNode) {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { useNavigation } = jest.requireActual<typeof import("@react-navigation/native")>("@react-navigation/native");
  return {
    __esModule: true,
    default: function StandIn() {
      const nav = useNavigation<{ navigate: (name: string, params?: object) => void }>();
      return createElement(jest.requireActual<typeof import("react-native")>("react-native").View, null, draw({ nav }));
    },
  };
}

/** Words on a stand-in screen. */
function mockWords(words: string) {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return createElement(jest.requireActual<typeof import("react-native")>("react-native").Text, { key: words }, words);
}

/** A product card: a tap opens the variant page over the screen with the handle alone, as a card's quick add does. */
function mockProductCard(nav: { navigate: (name: string, params?: object) => void }) {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { Pressable } = jest.requireActual<typeof import("react-native")>("react-native");
  const open = () => nav.navigate("VariantSelector", { handle: "light-rose-sparklet" });
  return createElement(Pressable, { key: "product", accessibilityRole: "button", onPress: open }, mockWords("Light Rose Sparklet"));
}

// A collection's grid: a card's quick add opens the variant page.
jest.mock("@/screens/Collection", () => mockScreen(({ nav }) => [mockWords("A collection's grid"), mockProductCard(nav)]));
jest.mock("@/screens/Checkout", () => mockScreen(() => mockWords("Shopify's checkout")));
jest.mock("@/screens/CartItems", () => mockScreen(() => mockWords("The cart's lines")));

/** What `prepare` answers this test: sdk-shopify's `CheckoutPreparation`. */
let mockPrepare: () => Promise<CheckoutPreparation> = async () => "ready";

/**
 * sdk-shopify 0.22.0's `useCheckout(outcomes)`, `start()` as the SDK writes it (ShopifyProvider.tsx: `prepare`,
 * then `follow`), over a `prepare` whose answer the test sets: `ready` calls `onReady`, and a route that
 * throws is `checkout:couldNotStart`; `empty` raises `checkout:reservationExpired`, `failed` `checkout:couldNotStart`. Each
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
/** The tester's product: one size, $10,000. */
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
  useQuickAdd: () => ({ add: () => undefined, addingProductIds: [] }),
  useWishlist: () => ({ ids: [], toggle: async () => undefined }),
  useWaitlist: () => ({ has: () => false, add: async () => undefined, remove: async () => undefined }),
  useCustomer: () => ({ loggedIn: false }),
  useSignIn: () => ({ start: async () => undefined, signingIn: false, failed: false }),
  shopify: { recentlyViewed: { record: async () => undefined } },
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: () => undefined }),
  useLL: () => undefined,
  useLLGroup: (_path: unknown, defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults }),
}));

const Navigation = createStaticNavigation(RootStack);
const navigation = createNavigationContainerRef<ParamListBase>();

/** The app's navigator, opened on `route` (a collection, a product page). */
async function openApp(route: { name: string; params: object }) {
  await renderTile(<Navigation ref={navigation} initialState={{ routes: [{ name: "Tabs", state: { routes: [{ name: "HomeTab", state: { routes: [route] } }] } }] } as unknown as NavigationState} />);
}

const PRODUCT_PAGE = { name: "Product", params: { handle: "light-rose-sparklet" } };
const COLLECTION = { name: "Collection", params: { handle: "new-arrivals" } };

/** The root stack's routes. */
const rootRoutes = () => navigation.getRootState()?.routes ?? [];
/** The pages of the open tab, by name: the tabs' own history, under the bar. */
function tabPages(): string[] {
  const tabs = rootRoutes().find((route) => route.name === "Tabs")?.state;
  const pages = tabs?.routes[tabs.index ?? 0]?.state as { routes: { name: string }[] } | undefined;
  return (pages?.routes ?? []).map((route) => route.name);
}
/** Every page open, by name: the tab's, then what covers the tabs. */
const routeNames = () => rootRoutes().flatMap((route) => (route.name === "Tabs" ? tabPages() : [route.name]));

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
    .map((child) => {
      const name = routes.find((route) => route.key === child.props.screenId)?.name ?? String(child.props.screenId);
      // The tabs show the open tab's last page.
      return { name: name === "Tabs" ? (tabPages().at(-1) ?? name) : name, presentation: String(child.props.stackPresentation) };
    });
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

/** On a collection, a card opens the variant page; its Add to Cart lands and opens "Success!". */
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

/** On a collection, a card opens the variant page, whose bar (the cart holding every unit) offers View Cart; a tap on it. */
async function viewCartFromTheVariantPage(user: ReturnType<typeof userEvent.setup>) {
  mockPurchaseMode = "allInCart";
  await user.press(screen.getByRole("button", { name: "Light Rose Sparklet" }));
  await waitForFrame();
  expect(routeNames().at(-1)).toBe("VariantSelector");
  await user.press(screen.getByRole("button", { name: "View Cart" }));
  await waitForFrame();
}

beforeEach(() => {
  mockPageOptions = {};
  mockPurchaseMode = "buy";
  mockPrepare = async () => "ready";
});

describe("Proceed to Checkout and View Cart on the variant page (a collection card's quick add)", () => {
  test("checkout ready: the sheet and the page close, and Checkout opens over the collection; back returns to it", async () => {
    const user = userEvent.setup();
    await openApp(COLLECTION);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Collection", "Checkout"]);
    expect(onTop("ios")).toBe("Checkout");
    expect(onTop("android")).toBe("Checkout");
    // The card it is everywhere else, not a modal over the sheet.
    expect(nativeScreens().at(-1)).toEqual({ name: "Checkout", presentation: "push" });
    expect(screen.getByText("Shopify's checkout")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Success!", includeHiddenElements: true })).not.toBeOnTheScreen();
    await act(async () => navigation.goBack());
    await waitForFrame();
    expect(routeNames()).toEqual(["Collection"]);
    expect(screen.getByText("A collection's grid")).toBeOnTheScreen();
  });

  test("View Cart: the page closes and the Cart opens over the collection, under its own bar", async () => {
    const user = userEvent.setup();
    await openApp(COLLECTION);
    await viewCartFromTheVariantPage(user);
    expect(routeNames()).toEqual(["Collection", "Cart"]);
    expect(onTop("ios")).toBe("Cart");
    expect(onTop("android")).toBe("Cart");
    expect(nativeScreens().at(-1)).toEqual({ name: "Cart", presentation: "push" });
    expect(screen.getByText("The cart's lines")).toBeOnTheScreen();
    // The shopping cart alone: its bar is back and the title with the count, no tabs.
    expect(screen.getByRole("header", { name: "Your Cart (1)" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: /Items You Won/ })).not.toBeOnTheScreen();
  });

  test("getting the cart ready failed: the toast says so in Success!, which stays open over the page", async () => {
    mockPrepare = async () => "failed";
    const user = userEvent.setup();
    await openApp(COLLECTION);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    expect(routeNames()).toEqual(["Collection", "VariantSelector"]);
    expect(within(successSheet()).getByText("Couldn't open checkout. Try again.")).toBeOnTheScreen();
    expect(within(successSheet()).getByRole("button", { name: "Proceed to Checkout" })).toBeEnabled();
  });

  test("closed while the cart was getting ready: nothing opens, and the collection stays", async () => {
    let finishPreparing: (answer: CheckoutPreparation) => void = () => undefined;
    mockPrepare = () => new Promise((resolve) => (finishPreparing = resolve));
    const user = userEvent.setup();
    await openApp(COLLECTION);
    await addFromTheVariantPage(user);
    await proceedToCheckout(user);
    await user.press(within(successSheet()).getByRole("button", { name: "Close" }));
    await waitForFrame();
    expect(routeNames()).toEqual(["Collection"]);
    await act(async () => finishPreparing("ready"));
    await waitForFrame();
    expect(routeNames()).toEqual(["Collection"]);
    expect(screen.getByText("A collection's grid")).toBeOnTheScreen();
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
    await act(async () => navigation.goBack());
    await waitForFrame();
    expect(routeNames()).toEqual(["Product"]);
    expect(screen.queryByRole("header", { name: "Success!" })).not.toBeOnTheScreen();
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
