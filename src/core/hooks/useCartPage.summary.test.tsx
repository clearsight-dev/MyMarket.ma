import { describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import type { Cart, CartLine } from "@tiledev/sdk-shopify";
import { useCartPage } from "./useCartPage";

// Jest lets a mock factory read only names that start with "mock".
let mockCart: Cart | null = null;
/** What the cart's add answers: set per test. */
let mockAddLine = jest.fn<(input: unknown) => Promise<unknown>>();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ cart: mockCart, loading: false, addLine: (input: unknown) => mockAddLine(input), updateLine: jest.fn(), removeLine: jest.fn(), updateNote: jest.fn(), refresh: jest.fn() }),
  useAppDiscountCode: () => undefined,
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn() }),
  useFocusEffect: () => undefined,
}));
jest.mock("@tiledev/sdk-apptile-cart-hold", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-apptile-cart-hold"),
  useRefreshAfterHoldExpiry: () => undefined,
}));
jest.mock("@tiledev/sdk-apptile-cart-sync", () => ({ requestCartSync: jest.fn() }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useAnalytics: () => ({ track: jest.fn() }),
}));
jest.mock("./useStartCheckout", () => ({ useStartCheckout: () => ({ open: jest.fn(), checkingOut: false }) }));
jest.mock("./useStoreCreditOnCart", () => ({ useStoreCreditOnCart: () => ({}) }));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A plain line, already at its price (its own discounts are off it, as Shopify's subtotal counts them). */
function line(id: string, price: string): CartLine {
  return {
    id,
    quantity: 1,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Brown / One Size", price: usd(price) },
    product: { id: "gid://shopify/Product/277", title: "LOT #277 - Warm Winter Knit Beanie", handle: "warm-winter-knit-beanie" },
    attributes: [],
    sellingPlanId: null,
    sellingPlan: null,
    cost: { totalAmount: usd(price), amountPerQuantity: usd(price), compareAtAmountPerQuantity: null },
    discounts: [],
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

const summaryOf = async (cart: Cart) => {
  mockCart = cart;
  const { result } = await renderHook(() => useCartPage());
  return result.current.summary;
};

// Decided 2026-10-08 by the Head of Engineering (the cart footer, Option A): store credit has its own row,
// and what comes off the subtotal is read from what Shopify says each discount is.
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
    mockCart = cart;
    const { result } = await renderHook(() => useCartPage());
    expect(result.current.lines.items.map((item) => item.id)).toEqual(["1", "2", "3"]);
  });
});

// Decided 2026-10-09, Head of Engineering: "Scroll to the new line at the bottom".
describe("a line added from the cart", () => {
  /** A line Cart Hold has reserved: + on it adds the unit as a line of its own. */
  const reserved = (id: string) => ({ ...line(id, "20.0"), attributes: [{ key: "_cart_hold_expiry_time", value: String(Date.now() + 600_000) }] }) as CartLine;

  test("the list scrolls to the new line once the add lands; a refused add scrolls nowhere", async () => {
    const cart = cartOf("20.0");
    (cart as { lines: CartLine[] }).lines = [reserved("1")];
    mockCart = cart;
    mockAddLine = jest.fn<(input: unknown) => Promise<unknown>>().mockResolvedValue({ ok: false, reason: "stock", cart });
    const { result } = await renderHook(() => useCartPage());
    expect(result.current.lines.scrollToLineId).toBeNull();
    await act(async () => result.current.lines.onIncrease("1"));
    expect(result.current.lines.scrollToLineId).toBeNull();
    // Shopify answers with the new line first.
    mockAddLine = jest.fn<(input: unknown) => Promise<unknown>>().mockResolvedValue({ ok: true, cart: { ...cart, lines: [reserved("2"), reserved("1")] } });
    await act(async () => result.current.lines.onIncrease("1"));
    expect(mockAddLine).toHaveBeenCalledWith(expect.objectContaining({ quantity: 1 }));
    expect(result.current.lines.scrollToLineId).toBe("2");
  });
});
