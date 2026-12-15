import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { formatMoney, type JoinedWaitlist, type Money, type Product, type ProductPurchase } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import ProductScreen from "./index";

// The product page on sdk-shopify's `useProductPage` (0.15, "Way 1"): what this screen wires itself,
// moved from `useProductPurchase.test.tsx` (the bar's rules are sdk-shopify's `useProductPurchase` and
// `purchaseModeFor`, tested there): the bar's buttons reach the SDK, joining the waitlist sends the
// signal the platform's push automation selects on and opens the Waitlist tab, and signed out it signs in.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), canGoBack: () => true };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: { handle: "everyday-crew-tee" } }),
}));

let mockOptions: {
  onSignInNeeded?: () => void;
  onJoinedWaitlist?: (joined: JoinedWaitlist) => void;
  onView?: (product: Product) => void;
  isBlocked?: unknown;
} = {};
let mockPurchase: ProductPurchase;
let mockProduct: Product;
const mockSignInStart = jest.fn();
let mockSignInOptions: { alertOnFailure?: boolean } = {};
const mockTrack = jest.fn();
const mockRecordView = jest.fn(async (_product: { id: string; handle: string }) => {});
let mockRecommended: Product[] = [];
const mockToggleFavorite = jest.fn();
/** Published values per instance ("product.tile9"), over the screen's own and the app's. */
let mockGroups: Record<string, object> = {};
/** The product's share link, as `useProductPage` gives it: none unless a test sets it. */
let mockShareUrl: string | null = null;
/** The chosen variant's price and compare-at, as `selection.price` gives them: the variant's own unless a test sets it. */
let mockSelectionPrice: { price: Money; compareAtPrice: Money | null } | null = null;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useProductPage: (_handle: string, options: typeof mockOptions) => {
    mockOptions = options;
    const variant = mockProduct.variants[0];
    return {
      shown: mockProduct,
      product: mockProduct,
      status: "available",
      notFound: false,
      error: null,
      selection: {
        variant,
        known: true,
        label: "Default Title",
        lowStock: false,
        optionStates: [],
        setOption: jest.fn(),
        price: mockSelectionPrice ?? { price: variant.price, compareAtPrice: null },
        mediaIndex: null,
        pickCount: 0,
      },
      cart: { add: jest.fn(), adding: false, inCart: 0, canAddMore: true },
      purchase: mockPurchase,
      media: { items: [], initialIndex: 0, firstImageUrl: null, previewImageUrl: null },
      description: { blocks: [] },
      recommendations: { products: mockRecommended, loading: false },
      favorite: { isFavorite: false, toggle: jest.fn() },
      shareUrl: mockShareUrl,
    };
  },
  useCart: () => ({ itemCount: 0 }),
  useCustomer: () => ({ loggedIn: true, customer: null }),
  useSignIn: (options: typeof mockSignInOptions) => {
    mockSignInOptions = options;
    return { start: mockSignInStart, signingIn: false, failed: false };
  },
  useCheckout: () => ({ start: jest.fn(), follow: jest.fn(), preparing: false }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
  useWishlist: () => ({ ids: [], toggle: mockToggleFavorite }),
  shopify: { recentlyViewed: { record: (product: { id: string; handle: string }) => mockRecordView(product) } },
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useAnalytics: () => ({ track: mockTrack }),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockGroups[path.join(".")] }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const VARIANT = { id: "gid://shopify/ProductVariant/20", title: "M", availableForSale: true, quantityAvailable: 5, price: usd("24.00"), compareAtPrice: null };

function purchase(mode: ProductPurchase["mode"]): ProductPurchase {
  return { mode, inCartCount: 0, updating: false, add: jest.fn(), preorder: jest.fn(), increase: jest.fn(), removeOne: jest.fn(), joinWaitlist: jest.fn() };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOptions = {};
  mockRecommended = [];
  mockGroups = {};
  mockShareUrl = null;
  mockSelectionPrice = null;
  mockProduct = {
    id: "gid://shopify/Product/2",
    handle: "everyday-crew-tee",
    title: "Everyday Crew Tee",
    featuredImage: { url: "https://cdn.shopify.com/tee.jpg" },
    images: [],
    tags: [],
    availableForSale: true,
    priceRange: { min: usd("24.00"), max: usd("24.00") },
    variants: [VARIANT],
  } as unknown as Product;
  mockPurchase = purchase("buy");
});

/** What `purchase.joinWaitlist` hands the page once it joined. */
const joined = (overrides: Partial<JoinedWaitlist> = {}): JoinedWaitlist =>
  ({ product: mockProduct, variant: VARIANT, added: true, waitingFor: "restock", customer: { id: "gid://shopify/Customer/7", email: "a@b.co" }, ...overrides }) as JoinedWaitlist;

describe("the product page's bottom bar, on sdk-shopify's purchase", () => {
  test("Add to Cart is the SDK's add; the price is the chosen size's", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductScreen />);
    expect(screen.getAllByText("$24.00").length).toBeGreaterThan(0);
    await user.press(screen.getByRole("button", { name: /Add to Cart/i }));
    expect(mockPurchase.add).toHaveBeenCalledTimes(1);
  });

  test("a sold-out size: the waitlist button joins through the SDK", async () => {
    const user = userEvent.setup();
    mockPurchase = purchase("soldOut");
    await renderTile(<ProductScreen />);
    await user.press(screen.getByRole("button", { name: /Notify Me|Waitlist/i }));
    expect(mockPurchase.joinWaitlist).toHaveBeenCalledTimes(1);
  });
});

describe("viewing a product", () => {
  test("the view is tracked and goes on this phone's recently viewed list", async () => {
    await renderTile(<ProductScreen />);
    await act(async () => {
      mockOptions.onView?.(mockProduct);
    });
    expect(mockTrack).toHaveBeenCalledTimes(1);
    expect(mockRecordView).toHaveBeenCalledWith({ id: "gid://shopify/Product/2", handle: "everyday-crew-tee" });
  });
});

describe("joining the waitlist", () => {
  test("a size waiting for a restock sends backInStockSubscription, then opens the Waitlist tab", async () => {
    await renderTile(<ProductScreen />);
    await act(async () => mockOptions.onJoinedWaitlist?.(joined()));
    expect(mockTrack).toHaveBeenCalledWith("backInStockSubscription", expect.objectContaining({ variantId: VARIANT.id, productHandle: "everyday-crew-tee", customerEmail: "a@b.co" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Waitlist" });
  });

  test("a size Cart Hold refused (every unit in other carts) sends cartHoldWaitlistSubscription", async () => {
    await renderTile(<ProductScreen />);
    await act(async () => mockOptions.onJoinedWaitlist?.(joined({ waitingFor: "otherCarts" })));
    expect(mockTrack).toHaveBeenCalledWith("cartHoldWaitlistSubscription", expect.any(Object));
  });

  test("already on the waitlist: no signal again, but the Waitlist tab still opens", async () => {
    await renderTile(<ProductScreen />);
    await act(async () => mockOptions.onJoinedWaitlist?.(joined({ added: false })));
    expect(mockTrack).not.toHaveBeenCalledWith("backInStockSubscription", expect.anything());
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", { screen: "Waitlist" });
  });

  test("signed out: the app's sign-in starts, and a sheet that can't reach the store says so (the SDK's alert)", async () => {
    await renderTile(<ProductScreen />);
    await act(async () => mockOptions.onSignInNeeded?.());
    expect(mockSignInStart).toHaveBeenCalledTimes(1);
    expect(mockSignInOptions.alertOnFailure).toBe(true);
  });
});

describe("You May Also Like", () => {
  test("its stars save to the favourites, as Search's row does (ENG-944: build 207 drew none)", async () => {
    const user = userEvent.setup();
    const other = { ...mockProduct, id: "gid://shopify/Product/3", handle: "linen-shirt", title: "Linen Shirt" } as Product;
    mockRecommended = [other];
    mockGroups = { "product.tile9": { showFavorites: true } };
    await renderTile(<ProductScreen />);
    // The card's star comes before the page's own (the top buttons, drawn over the scroller).
    const stars = screen.getAllByRole("button", { name: "Add to favorites" });
    await user.press(stars[0]);
    expect(mockToggleFavorite).toHaveBeenCalledWith(other);
  });
});

// ENG-983 (2026-10-23): on Android a quick double tap on Share opened the share sheet twice. The product
// page shares through the live-selling SDK's `shareAddress`, as the live card and Replay do: once a tap.
describe("sharing the product", () => {
  test("a double tap on Share opens the share sheet once; a tap a second later opens it again", async () => {
    const { Share } = jest.requireActual<typeof import("react-native")>("react-native");
    const shareSheet = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    mockShareUrl = "https://skandi-apparel.myshopify.com/products/everyday-crew-tee";
    const user = userEvent.setup();
    await renderTile(<ProductScreen />);
    const shareButton = screen.getByRole("button", { name: "Share" });
    await user.press(shareButton);
    await user.press(shareButton);
    expect(shareSheet).toHaveBeenCalledTimes(1);
    await act(async () => new Promise((resolve) => setTimeout(resolve, 1050)));
    await user.press(shareButton);
    expect(shareSheet).toHaveBeenCalledTimes(2);
    shareSheet.mockRestore();
  });
});

// Story 27 (fleet-lift-2, PGB db18c8c; ruling 30): the price under the title, a new `product.tile2` option, off by
// default. Word-free (hard rules 12, 14): found by testID, and the price is sdk-shopify's `formatMoney`, not app copy.
describe("the price under the title (product.tile2 showPriceUnderTitle)", () => {
  const priceUnderTitle = () => screen.queryByTestId("price-under-title");

  test("unset: no price under the title, so every app's page is unchanged", async () => {
    await renderTile(<ProductScreen />);
    expect(priceUnderTitle()).toBeNull();
  });

  test("on: the chosen variant's price, and it follows the variant", async () => {
    mockGroups = { "product.tile2": { showPriceUnderTitle: true } };
    const { rerender } = await renderTile(<ProductScreen />);
    expect(within(priceUnderTitle()!).getByText(formatMoney(usd("24.00")))).toBeOnTheScreen();
    mockSelectionPrice = { price: usd("48.90"), compareAtPrice: null };
    await act(async () => rerender(<ProductScreen />));
    expect(within(priceUnderTitle()!).getByText(formatMoney(usd("48.90")))).toBeOnTheScreen();
  });

  test("on, a sale: the compare-at price shows only when it is above the price", async () => {
    mockGroups = { "product.tile2": { showPriceUnderTitle: true } };
    mockSelectionPrice = { price: usd("48.90"), compareAtPrice: usd("68.90") };
    const { rerender } = await renderTile(<ProductScreen />);
    expect(within(priceUnderTitle()!).getByTestId("price-under-title-compare-at")).toBeOnTheScreen();
    mockSelectionPrice = { price: usd("48.90"), compareAtPrice: usd("48.90") };
    await act(async () => rerender(<ProductScreen />));
    expect(within(priceUnderTitle()!).queryByTestId("price-under-title-compare-at")).toBeNull();
  });

  test("false: none either", async () => {
    mockGroups = { "product.tile2": { showPriceUnderTitle: false } };
    await renderTile(<ProductScreen />);
    expect(priceUnderTitle()).toBeNull();
  });
});
