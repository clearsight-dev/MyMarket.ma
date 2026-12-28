import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { StackActions } from "@react-navigation/native";
import type { Product, ProductLike, ProductPageAdd } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import VariantSelector from "./index";

// The variant page on sdk-shopify's `useProductPage` (0.15, "Way 1"): what this screen wires itself (its
// adds, "You May Also Like"), moved from `useVariantSelectorPage.test.tsx`. The bar's own
// rules are sdk-shopify's (`useProductPurchase`) and the photo strip's are its tile's.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn(), isFocused: () => true,
  // The sheet over the tabs, opened while the shopper was in Cart.
  getState: () => ({ routes: [{ name: "Tabs", state: { index: 1, routes: [{ name: "HomeTab" }, { name: "CartTab" }] } }, { name: "VariantSelector" }] }),
};
let mockParams: Record<string, unknown> = {};
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ key: "variant-page", params: mockParams }),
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
/** Published values per instance ("variantSelector.tile9"), over the screen's own and the app's. */
let mockGroups: Record<string, object> = {};
let mockCart: { lines: object[] } | null = null;
/** What the page gave `useQuickAdd` ("You May Also Like"'s Add to Cart). */
let mockQuickAddOptions: { onChooseVariant?: (product: Product) => void } = {};
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ cart: mockCart, itemCount: 0, updateLine: jest.fn(), removeLine: jest.fn() }),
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
      purchase: { mode: blocked ? "blocked" : "buy", inCartCount: 0, updating: false, add: jest.fn(), preorder: jest.fn(), increase: jest.fn(), removeOne: jest.fn() },
      media: { items: [], firstImageUrl: null },
      description: { blocks: [] },
      recommendations: { products: mockRecommended, loading: false },
      favorite: { isFavorite: false, toggle: jest.fn() },
    };
  },
  useCheckout: () => ({ start: jest.fn(), follow: jest.fn(), preparing: false }),
  useQuickAdd: (options: typeof mockQuickAddOptions) => {
    mockQuickAddOptions = options;
    return { add: jest.fn(), addingProductIds: [] };
  },
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockGroups[path.join(".")] }),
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
  mockCart = null;
  mockGroups = {};
  mockParams = { handle: "everyday-crew-tee" };
});

describe("the variant page's product rules", () => {
  test("no auction rule: a product tagged SEARCH-BLOCKED can be added like any other (docs/D2C.md)", async () => {
    mockProduct = product(["SEARCH-BLOCKED"]);
    await renderTile(<VariantSelector />);
    expect(mockOptions.isBlocked).toBeUndefined();
    expect(screen.getByRole("button", { name: /Add to Cart/i })).toBeEnabled();
    expect(screen.queryByText(/auction/i)).not.toBeOnTheScreen();
  });
});

describe("the variant page's adds", () => {
  test("are the app's own: no show's source or line attributes", async () => {
    await renderTile(<VariantSelector />);
    expect(mockOptions.source).toBeUndefined();
    expect(mockOptions.attributes).toBeUndefined();
  });

  test("an add that lands opens Success!", async () => {
    await renderTile(<VariantSelector />);
    expect(screen.queryByRole("header", { name: "Success!" })).not.toBeOnTheScreen();
    await addLands();
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
  });
});

describe("the variant page's \"You May Also Like\"", () => {
  test("is read once the sheet has slid up, and a product tapped closes the sheet and opens its page in the tab the shopper is in", async () => {
    const user = userEvent.setup();
    mockRecommended = [{ ...product(), id: "gid://shopify/Product/99", handle: "linen-shirt", title: "Linen Shirt" } as Product];
    await renderTile(<VariantSelector />);
    await act(async () => undefined);
    expect(mockOptions.recommendations).toMatchObject({ enabled: true });
    await user.press(screen.getByRole("button", { name: /^Linen Shirt/ }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.popTo("Tabs", { screen: "CartTab", params: { screen: "Product", params: { handle: "linen-shirt" } } }));
  });
});

describe("a recommended product already in the cart", () => {
  test("shows how many, as Home's cards do", async () => {
    const shirt = { ...product(), id: "gid://shopify/Product/99", handle: "linen-shirt", title: "Linen Shirt" } as Product;
    const oneChoice = { ...shirt, variants: shirt.variants.slice(0, 1) } as Product;
    mockRecommended = [oneChoice];
    mockCart = { lines: [{ id: "line", quantity: 2, product: { id: oneChoice.id }, merchandise: { id: oneChoice.variants[0]?.id } }] };
    mockGroups = { "variantSelector.tile9": { quickAddButton: "plusAtFoot" } };
    await renderTile(<VariantSelector />);
    await act(async () => undefined);
    expect(screen.getByLabelText("2 in your cart")).toBeOnTheScreen();
  });
});

// DEL-3514 (2026-10-28): `navigate("VariantSelector")` from this page reuses the page itself (React Navigation 7
// takes the route on top when the names match), so Add to Cart on a recommended product with sizes "did
// nothing". A fresh page takes this one's place.
describe("the variant page's \"You May Also Like\" Add to Cart, for a product with sizes", () => {
  test("opens that product's variant page in this one's place", async () => {
    const sized = { ...product(), id: "gid://shopify/Product/98", handle: "walk-in-the-wild-top", title: "Walk In The Wild Top" } as Product;
    await renderTile(<VariantSelector />);
    await act(async () => mockQuickAddOptions.onChooseVariant?.(sized));
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("VariantSelector", { handle: "walk-in-the-wild-top" }));
  });
});

describe("the variant page's top row", () => {
  test("the ✕ alone closes the page: no ←", async () => {
    const user = userEvent.setup();
    await renderTile(<VariantSelector />);
    expect(screen.queryByRole("button", { name: /^Back/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(mockNav.goBack).toHaveBeenCalled();
  });
});
