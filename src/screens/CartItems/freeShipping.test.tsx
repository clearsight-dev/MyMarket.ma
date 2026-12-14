import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import type { Cart, CartLine, CustomerTags, UseCustomerTagsOptions } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import CartItems from "./index";

// The Cart's free-shipping bar at cartItems.tile6 (fleet-lift-2 story 26, lifted from Paisley Grace `9dd4aa8`; ruling
// 29): shown for any buyer country (PGB's US-only hide dropped), off the Cart's order amount, with the 24-hour window
// (customer tag APPTILETILEFREESH) read only when the Live Layer's `windowEnabled` is on. PGB's cases ran on its
// fixture layer; these run on CartItems.test's stubs. Word-free (hard rules 12, 14): the bar is found by its role and
// a state is the progress bar's value.

// Jest lets a mock factory read only names that start with "mock".
let mockCart: Cart | null = null;
let mockTags: Pick<CustomerTags, "customerId" | "known" | "tags"> = { customerId: null, known: true, tags: [] };
let mockRestoring = false;
const mockTagsRefresh = jest.fn(async () => ({ ...mockTags }));
const mockUseCustomerTags = jest.fn((options?: UseCustomerTagsOptions) => {
  void options;
  return {
    ...mockTags,
    hasTag: (tag: string) => (mockTags.tags ?? []).some((each) => each.trim().toLowerCase() === tag.toLowerCase()),
    refresh: mockTagsRefresh,
  };
});

jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCartPage: (options: never) => {
    const { cartPageModelFor } = jest.requireActual<typeof import("@/test/cartPageModel")>("@/test/cartPageModel");
    const { CART_EXTENSIONS } = jest.requireActual<typeof import("@/core/services/cartExtensions")>("@/core/services/cartExtensions");
    return cartPageModelFor(mockCart, CART_EXTENSIONS, options, {});
  },
  useCheckout: () => ({ follow: jest.fn(), start: jest.fn(), preparing: false }),
  useCartStoreCredit: () => ({ status: "hidden", balance: null, applied: null, viewed: jest.fn(), apply: jest.fn(), remove: jest.fn() }),
  useCart: () => ({ cart: mockCart }),
  useCustomer: () => ({ restoring: mockRestoring, loggedIn: mockTags.customerId !== null, customer: null }),
  useCustomerTags: (options?: UseCustomerTagsOptions) => mockUseCustomerTags(options),
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), setParams: jest.fn() }),
  useRoute: () => ({ params: undefined }),
  useIsFocused: () => true,
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(effect, [effect]);
  },
}));
jest.mock("@/core/hooks/useKeyboardHeight", () => ({ useKeyboardHeight: () => 0 }));
/** The Live Layer's groups, as a test sets them: nothing over the tiles' defaults unless a case sets it. */
let mockGroups: Record<string, object> = {};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockGroups[path.join(".")] }),
}));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

function line(id: string, price: string): CartLine {
  return {
    id,
    quantity: 1,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Navy / L", price: usd(price), availableForSale: true, quantityAvailable: 5 },
    product: { id: `gid://shopify/Product/${id}`, title: id, handle: id },
    attributes: [],
    sellingPlanId: null,
    sellingPlan: null,
    cost: { totalAmount: usd(price), amountPerQuantity: usd(price), compareAtAmountPerQuantity: null },
    discounts: [],
  } as unknown as CartLine;
}

/** A cart of one $`subtotal` line, with the buyer's country and the cart's discounts a case gives. */
function cartOf(subtotal: string, { country = "US", discounts = [] }: { country?: string | null; discounts?: Cart["discounts"] } = {}): Cart {
  return {
    id: "gid://shopify/Cart/1",
    lines: [line("tee", subtotal)],
    note: null,
    attributes: [],
    discountCodes: [],
    discounts,
    appliedGiftCards: [],
    buyerIdentity: { countryCode: country },
    cost: { subtotalAmount: usd(subtotal), totalAmount: usd(subtotal), totalTaxAmount: null, checkoutChargeAmount: null },
  } as unknown as Cart;
}

const bar = () => screen.queryByRole("progressbar");
const signedIn = (tags: string[] | null) => ({ customerId: "gid://shopify/Customer/7", known: tags !== null, tags });

beforeEach(() => {
  mockCart = cartOf("30.00");
  mockGroups = { "cartItems.tile6": { show: true } };
  mockTags = { customerId: null, known: true, tags: [] };
  mockRestoring = false;
  mockTagsRefresh.mockClear();
  mockUseCustomerTags.mockClear();
});

describe("the Cart's free-shipping bar (cartItems.tile6)", () => {
  test.each([
    ["US", "US"],
    ["CA", "CA"],
    ["no buyer country", null],
  ])("a cart with lines shows it, for any buyer country: %s", async (_name, country) => {
    mockCart = cartOf("30.00", { country });
    await renderTile(<CartItems />);
    expect(bar()).toHaveAccessibilityValue({ now: 40 });
  });

  test("an empty cart: no bar", async () => {
    mockCart = null;
    await renderTile(<CartItems />);
    expect(bar()).toBeNull();
  });

  test("the Live Layer's show false: no bar", async () => {
    mockGroups = { "cartItems.tile6": { show: false } };
    await renderTile(<CartItems />);
    expect(bar()).toBeNull();
  });

  test("the Live Layer's show unset: no bar (opt-in, off by default)", async () => {
    mockGroups = {};
    await renderTile(<CartItems />);
    expect(bar()).toBeNull();
  });

  test("the Live Layer's threshold moves the boundary", async () => {
    mockGroups = { "cartItems.tile6": { show: true, threshold: 30 } };
    await renderTile(<CartItems />);
    expect(bar()).toHaveAccessibilityValue({ now: 100 });
  });

  test("it counts the subtotal less the order's discounts; a discount off shipping takes nothing", async () => {
    mockCart = cartOf("60.00", {
      discounts: [
        { amount: usd("15.00"), code: "TAKE15", title: null, onShipping: false },
        { amount: usd("9.00"), code: null, title: "Free shipping", onShipping: true },
      ],
    });
    await renderTile(<CartItems />);
    expect(bar()).toHaveAccessibilityValue({ now: 60 });
  });

  describe("the 24-hour window", () => {
    test("windowEnabled unset: the tags are never read, and a tagged shopper gets the threshold state", async () => {
      mockTags = signedIn(["APPTILETILEFREESH"]);
      await renderTile(<CartItems />);
      expect(mockUseCustomerTags).not.toHaveBeenCalled();
      expect(mockTagsRefresh).not.toHaveBeenCalled();
      expect(bar()).toHaveAccessibilityValue({ now: 40 });
    });

    test("on, a tagged shopper: the window state, a full bar at any amount", async () => {
      mockGroups = { "cartItems.tile6": { show: true, windowEnabled: true } };
      mockTags = signedIn(["apptiletilefreesh "]);
      await renderTile(<CartItems />);
      expect(mockUseCustomerTags).toHaveBeenCalledWith({ active: true });
      expect(bar()).toHaveAccessibilityValue({ now: 100 });
    });

    test("on, an untagged shopper and a signed-out one: the threshold state", async () => {
      mockGroups = { "cartItems.tile6": { show: true, windowEnabled: true } };
      mockTags = signedIn(["VIP"]);
      await renderTile(<CartItems />);
      expect(bar()).toHaveAccessibilityValue({ now: 40 });
      mockTags = { customerId: null, known: true, tags: [] };
      await renderTile(<CartItems />);
      expect(bar()).toHaveAccessibilityValue({ now: 40 });
    });

    test("on, tags not yet read: no bar (unknown is not untagged), and the Cart asks for them", async () => {
      mockGroups = { "cartItems.tile6": { show: true, windowEnabled: true } };
      mockTags = signedIn(null);
      mockTagsRefresh.mockImplementation(() => new Promise(() => undefined));
      await renderTile(<CartItems />);
      expect(bar()).toBeNull();
      expect(mockTagsRefresh).toHaveBeenCalledTimes(1);
    });

    test("on, while the session restores: no bar, and no read yet", async () => {
      mockGroups = { "cartItems.tile6": { show: true, windowEnabled: true } };
      mockTags = signedIn(null);
      mockRestoring = true;
      await renderTile(<CartItems />);
      expect(bar()).toBeNull();
      expect(mockTagsRefresh).not.toHaveBeenCalled();
    });

    test("on, a read that settled and failed: the threshold state, not a bar that never comes", async () => {
      mockGroups = { "cartItems.tile6": { show: true, windowEnabled: true } };
      mockTags = signedIn(null);
      mockTagsRefresh.mockImplementation(async () => ({ ...mockTags }));
      await renderTile(<CartItems />);
      expect(bar()).toHaveAccessibilityValue({ now: 40 });
    });
  });
});
