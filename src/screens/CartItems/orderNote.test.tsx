import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import type { Cart, CartLine, CartPage, UseCartPageOptions } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import CartItems from "./index";

// The order note's Live Layer `hidden` (DEL-3680, merchant's prelaunch checklist #2): the Cart hides the
// note when the Live Layer says so, and on the empty cart as before. Mocks as cartRecs.test.tsx does.
let mockCart: Cart | null = null;
let mockNoteGroup: object = {};
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCartPage: (options: UseCartPageOptions): CartPage => {
    const { cartPageModelFor } = jest.requireActual<typeof import("@/test/cartPageModel")>("@/test/cartPageModel");
    const { CART_EXTENSIONS } = jest.requireActual<typeof import("@/core/services/cartExtensions")>("@/core/services/cartExtensions");
    return cartPageModelFor(mockCart, CART_EXTENSIONS, options, {});
  },
  useCheckout: () => ({ follow: jest.fn(), start: jest.fn(), preparing: false }),
  useCartStoreCredit: () => ({ status: "hidden", balance: null, applied: null, viewed: jest.fn(), apply: jest.fn(), remove: jest.fn() }),
  useProductRecommendations: () => ({ products: [], loading: false, error: false }),
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
  // The screen reads the cart for SUP-1046's Sentry context; the real hook needs a ShopifyProvider.
  useCart: () => ({ cart: mockCart }),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), setParams: jest.fn() }),
  useRoute: () => ({ params: undefined }),
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(effect, [effect]);
  },
}));
jest.mock("@/core/hooks/useKeyboardHeight", () => ({ useKeyboardHeight: () => 0 }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({
    ...appDefaults,
    ...defaults,
    ...(path.join(".") === "cartItems.tile3" ? mockNoteGroup : {}),
  }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });
const blouse = {
  id: "blouse",
  quantity: 1,
  merchandise: { id: "gid://shopify/ProductVariant/blouse", title: "Navy / L", price: usd("20.00"), availableForSale: true, quantityAvailable: 5 },
  product: { id: "gid://shopify/Product/blouse", title: "Flutter Sleeve Blouse", handle: "flutter-sleeve-blouse" },
  attributes: [],
  sellingPlanId: null,
  sellingPlan: null,
  cost: { totalAmount: usd("20.00"), amountPerQuantity: usd("20.00"), compareAtAmountPerQuantity: null },
  discounts: [],
} as unknown as CartLine;
const cartOf = (lines: CartLine[]): Cart =>
  ({
    id: "gid://shopify/Cart/1",
    lines,
    note: null,
    attributes: [],
    discountCodes: [],
    discounts: [],
    appliedGiftCards: [],
    cost: { subtotalAmount: usd("20.00"), totalAmount: usd("20.00"), totalTaxAmount: null, checkoutChargeAmount: null },
  }) as unknown as Cart;

beforeEach(() => {
  mockNoteGroup = {};
});

describe("the Cart's order note (DEL-3680)", () => {
  test("shown with lines when the Live Layer doesn't hide it", async () => {
    mockCart = cartOf([blouse]);
    await renderTile(<CartItems />);
    expect(screen.getByText("Order Note")).toBeOnTheScreen();
  });

  test("hidden with lines when the Live Layer says hidden", async () => {
    mockNoteGroup = { hidden: true };
    mockCart = cartOf([blouse]);
    await renderTile(<CartItems />);
    expect(screen.getByText("Flutter Sleeve Blouse")).toBeOnTheScreen();
    expect(screen.queryByText("Order Note")).not.toBeOnTheScreen();
  });

  test("hidden on the empty cart, whatever the Live Layer says", async () => {
    mockNoteGroup = { hidden: false };
    mockCart = cartOf([]);
    await renderTile(<CartItems />);
    expect(screen.queryByText("Order Note")).not.toBeOnTheScreen();
  });
});
