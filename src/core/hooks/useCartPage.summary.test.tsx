import { describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import type { Cart, CartLine, CartPage, UseCartPageOptions } from "@tiledev/sdk-shopify";
import { useCartPage } from "./useCartPage";

// Jest lets a mock factory read only names that start with "mock".
let mockCart: Cart | null = null;
/** Fields of sdk-shopify's page to set by hand (what its hook does on a write, tested in the SDK). */
let mockModelOverrides: Partial<CartPage> = {};
let mockOptions: UseCartPageOptions | null = null;
let mockModel: CartPage | null = null;
const mockNavigate = jest.fn();
const mockGo = jest.fn<(preparation: unknown) => Promise<unknown>>(async () => "opened");
const mockRequestCartSync = jest.fn();
// sdk-shopify's page, built from its real rules and Amore's real cart extensions (src/test/cartPageModel).
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCartPage: (options: UseCartPageOptions) => {
    mockOptions = options;
    const { cartPageModelFor } = jest.requireActual<typeof import("@/test/cartPageModel")>("@/test/cartPageModel");
    const { CART_EXTENSIONS } = jest.requireActual<typeof import("@/core/cartExtensions")>("@/core/cartExtensions");
    mockModel = cartPageModelFor(mockCart, CART_EXTENSIONS, options, mockModelOverrides);
    return mockModel;
  },
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: mockNavigate, setParams: jest.fn() }),
  // Runs the visit's effect once, as a first focus does.
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(effect, [effect]);
  },
}));
jest.mock("@tiledev/sdk-apptile-cart-sync", () => ({ requestCartSync: () => mockRequestCartSync() }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
}));
jest.mock("./useStartCheckout", () => ({ useStartCheckout: () => ({ go: mockGo, open: jest.fn(), checkingOut: false }) }));
jest.mock("./useStoreCreditOnCart", () => ({ useStoreCreditOnCart: () => ({}) }));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A plain line, already at its price (its own discounts are off it, as Shopify's subtotal counts them). */
function line(id: string, price: string, extra: Partial<CartLine> = {}): CartLine {
  return {
    id,
    quantity: 1,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Brown / One Size", price: usd(price), availableForSale: true, quantityAvailable: 5 },
    product: { id: "gid://shopify/Product/277", title: "LOT #277 - Warm Winter Knit Beanie", handle: "warm-winter-knit-beanie" },
    attributes: [],
    sellingPlanId: null,
    sellingPlan: null,
    cost: { totalAmount: usd(price), amountPerQuantity: usd(price), compareAtAmountPerQuantity: null },
    discounts: [],
    ...extra,
  } as unknown as CartLine;
}

type Discount = { amount: string; code?: string; title?: string; onShipping?: boolean };
function cartOf(subtotal: string, { discounts = [], giftCards = [] }: { discounts?: Discount[]; giftCards?: string[] } = {}): Cart {
  return {
    id: "gid://shopify/Cart/1",
    lines: [line("1", subtotal)],
    note: null,
    discountCodes: [],
    discounts: discounts.map((d) => ({ amount: usd(d.amount), code: d.code ?? null, title: d.title ?? null, onShipping: !!d.onShipping })),
    appliedGiftCards: giftCards.map((used, i) => ({ id: `card-${i}`, lastCharacters: "a1b2", presentmentAmountUsed: usd(used), amountUsed: usd(used), balance: usd("0.0") })),
    // Shopify's own total is never read: whether it counts a gift card isn't known.
    cost: { subtotalAmount: usd(subtotal), totalAmount: usd("999.0"), totalTaxAmount: null, checkoutChargeAmount: null },
  } as unknown as Cart;
}

const renderCart = async (cart: Cart | null, overrides: Partial<CartPage> = {}) => {
  mockCart = cart;
  mockModelOverrides = overrides;
  return renderHook(() => useCartPage());
};
const summaryOf = async (cart: Cart) => (await renderCart(cart)).result.current.summary;

// Decided 2026-10-08 by the Head of Engineering (the cart footer, Option A): store credit has its own row,
// and what comes off the subtotal is read from what Shopify says each discount is. The figures are
// sdk-shopify's (`cartAmountsDueNow`); this checks Amore's text for them.
describe("the cart's summary", () => {
  test("a free-shipping discount on the cart takes nothing off: the store's FREESHIP, $9.80 off shipping (2026-10-08)", async () => {
    const summary = await summaryOf(cartOf("29.0", { discounts: [{ amount: "9.8", title: "FREESHIP", onShipping: true }] }));
    expect(summary.subtotal).toBe("$29.00");
    expect(summary.discount).toBeNull();
    expect(summary.credit).toBeNull();
    expect(summary.total).toBe("$29.00");
  });

  test("an order discount comes off, named by its code; an automatic one has no code to name", async () => {
    let summary = await summaryOf(cartOf("58.0", { discounts: [{ amount: "5.8", code: "SAVE10" }, { amount: "9.8", title: "FREESHIP", onShipping: true }] }));
    expect(summary.discount).toBe("$5.80");
    expect(summary.discountCodes).toEqual(["SAVE10"]);
    expect(summary.total).toBe("$52.20");
    summary = await summaryOf(cartOf("58.0", { discounts: [{ amount: "5.8", title: "Fall sale" }] }));
    expect(summary.discountCodes).toEqual([]);
  });

  test("store credit comes off on its own row, whatever Shopify's total says", async () => {
    const summary = await summaryOf(cartOf("49.0", { giftCards: ["20.0"] }));
    expect(summary.credit).toBe("$20.00");
    expect(summary.discount).toBeNull();
    expect(summary.total).toBe("$29.00");
  });

  test("a discount and store credit both come off; the total never goes below nothing", async () => {
    let summary = await summaryOf(cartOf("58.0", { discounts: [{ amount: "5.8", code: "SAVE10" }], giftCards: ["20.0"] }));
    expect(summary.total).toBe("$32.20");
    summary = await summaryOf(cartOf("10.0", { giftCards: ["10.0", "5.0"] }));
    expect(summary.credit).toBe("$15.00");
    expect(summary.total).toBe("$0.00");
  });

  test("a cart read before discounts were asked for (no `discounts`) shows the subtotal alone", async () => {
    const cart = cartOf("29.0");
    delete (cart as { discounts?: unknown }).discounts;
    const summary = await summaryOf(cart);
    expect(summary.discount).toBeNull();
    expect(summary.total).toBe("$29.00");
  });
});

// Decided 2026-10-09, Head of Engineering: "adding a line should add at bottom not at top", and the list
// stays where it is. Shopify lists a cart's newest line first; the Cart shows the oldest first.
describe("the cart's lines", () => {
  test("show oldest first, so a line just added is the last", async () => {
    const cart = cartOf("49.0");
    // As Shopify sends them: the newest first.
    (cart as { lines: CartLine[] }).lines = [line("3", "9.0"), line("2", "20.0"), line("1", "20.0")];
    const { result } = await renderCart(cart);
    expect(mockOptions?.lineOrder).toBe("oldestFirst");
    expect(result.current.lines.items.map((item) => item.id)).toEqual(["1", "2", "3"]);
  });

  test("a reserved line shows when its reservation ends (Cart Hold's stamp), a pre-order its two amounts", async () => {
    const until = Date.UTC(2026, 9, 12, 18, 30);
    const cart = cartOf("20.0");
    (cart as { lines: CartLine[] }).lines = [
      line("held", "20.0", { attributes: [{ key: "_cart_hold_expiry_time", value: String(until) }] }),
      line("pre", "250.0", {
        sellingPlanId: "gid://shopify/SellingPlan/1",
        sellingPlan: { id: "gid://shopify/SellingPlan/1", name: "Pre-authorize", checkoutCharge: usd("0.00"), remainingBalance: usd("250.00") },
      } as Partial<CartLine>),
    ];
    const { result } = await renderCart(cart);
    const byId = (id: string) => result.current.lines.items.find((item) => item.id === id)!;
    const held = byId("held");
    const pre = byId("pre");
    expect(held.reservedUntil).toBe(new Date(until).toISOString());
    expect(held.preOrder).toBe(false);
    expect(pre.preOrder).toBe(true);
    expect(pre.preOrderDueNow).toBe("$0.00");
    expect(pre.preOrderDueLater).toBe("$250.00");
    expect(pre.reservedUntil).toBeNull();
  });

  // Decided 2026-10-09, Head of Engineering: "Scroll to the new line at the bottom".
  test("the list scrolls to the line + just added (the SDK names it once the add lands)", async () => {
    const { result } = await renderCart(cartOf("20.0"), { justAddedLineId: "gid://line/2" });
    expect(result.current.lines.scrollToLineId).toBe("gid://line/2");
  });

  test("+, − and remove are the SDK's; a tap on a line opens its product", async () => {
    const { result } = await renderCart(cartOf("20.0"));
    result.current.lines.onIncrease("1");
    expect(mockModel?.increase).toHaveBeenCalledWith("1");
    result.current.lines.onPressItem("1");
    expect(mockNavigate).toHaveBeenCalledWith("Product", { handle: "warm-winter-knit-beanie" });
  });
});

describe("visits and checkout", () => {
  test("each visit reports viewCart (the SDK's cart:viewed) and asks Cart Assist for the other devices' changes", async () => {
    mockRequestCartSync.mockClear();
    await renderCart(cartOf("20.0"));
    expect(mockModel?.viewed).toHaveBeenCalledTimes(1);
    expect(mockRequestCartSync).toHaveBeenCalledTimes(1);
  });

  test("Checkout starts through the SDK, then goes where its answer says", async () => {
    const { result } = await renderCart(cartOf("20.0"));
    await act(async () => result.current.summary.onCheckout());
    expect(mockModel?.checkout.start).toHaveBeenCalledTimes(1);
    expect(mockGo).toHaveBeenCalledTimes(1);
  });

  test("an empty cart: the empty state, no summary, no checkout", async () => {
    const cart = cartOf("0.0");
    (cart as { lines: CartLine[] }).lines = [];
    const { result } = await renderCart(cart);
    expect(result.current.empty.visible).toBe(true);
    expect(result.current.summary.hidden).toBe(true);
    expect(result.current.summary.checkoutDisabled).toBe(true);
  });
});
