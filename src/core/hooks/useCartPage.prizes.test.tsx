import { describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import type { Cart, CartLine } from "@tiledev/sdk-shopify";
import { useCartPage } from "./useCartPage";

// Jest lets a mock factory read only names that start with "mock".
let mockCart: Cart | null = null;
// sdk-shopify's page from its real rules and Amore's real cart extensions (src/test/cartPageModel): the
// prize prices are live selling's `giveawayPrizeExtension`, keyed on `_isGiveawayItem` as in App.tsx.
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCartPage: (options: import("@tiledev/sdk-shopify").UseCartPageOptions) => {
    const { cartPageModelFor } = jest.requireActual<typeof import("@/test/cartPageModel")>("@/test/cartPageModel");
    const { CART_EXTENSIONS } = jest.requireActual<typeof import("@/core/cartExtensions")>("@/core/cartExtensions");
    return cartPageModelFor(mockCart, CART_EXTENSIONS, options);
  },
}));
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn() }),
  useFocusEffect: () => undefined,
}));
jest.mock("@tiledev/sdk-apptile-cart-sync", () => ({ requestCartSync: jest.fn() }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
}));
jest.mock("./useStartCheckout", () => ({ useStartCheckout: () => ({ go: jest.fn(), open: jest.fn(), checkingOut: false }) }));
jest.mock("./useStoreCreditOnCart", () => ({ useStoreCreditOnCart: () => ({}) }));

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A cart line as sdk-shopify 0.12 reads it, with each discount's share. */
function line(id: string, { prize = false, total, unit, codes = [] }: { prize?: boolean; total: string; unit: string; codes?: [string, string][] }): CartLine {
  return {
    id,
    quantity: 1,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Olive / M", price: usd(unit) },
    product: { id: "gid://shopify/Product/226", title: "LOT #226 - Flutter Sleeve Tie-Front Blouse", handle: "flutter-sleeve-tie-front-blouse" },
    attributes: prize ? [{ key: "_isGiveawayItem", value: "true" }] : [],
    sellingPlanId: null,
    sellingPlan: null,
    cost: { totalAmount: usd(total), amountPerQuantity: usd(unit), compareAtAmountPerQuantity: null },
    discounts: codes.map(([amount, code]) => ({ amount: usd(amount), code, title: null })),
  } as unknown as CartLine;
}

function cartOf(lines: CartLine[], total: string): Cart {
  return {
    id: "gid://shopify/Cart/1",
    lines,
    note: null,
    discountCodes: [],
    cost: { subtotalAmount: usd(total), totalAmount: usd(total), totalTaxAmount: null, checkoutChargeAmount: null },
  } as unknown as Cart;
}

const prizeCard = async (lines: CartLine[], total: string) => {
  mockCart = cartOf(lines, total);
  const { result } = await renderHook(() => useCartPage());
  const card = result.current.lines.items.find((item) => item.giveaway);
  if (!card) throw new Error("no prize card");
  return card;
};

// Decided 2026-10-08 by the Head of Engineering ("Giveaway codes cover all prizes"), after the phone showed
// a prize at $10: a giveaway's code is for its size, and Shopify spread it over the prize and a paid line of it.
describe("a giveaway prize card's price", () => {
  test("FREE, the full price struck, when the giveaway codes cover the prizes wherever Shopify put them (Amore, 2026-10-08)", async () => {
    const code: [string, string][] = [["10.0", "GIVEAWAY-1791449255616"]];
    const card = await prizeCard(
      [
        line("xl", { total: "22.0", unit: "22.0" }),
        line("paid", { total: "10.0", unit: "20.0", codes: code }),
        line("prize", { prize: true, total: "10.0", unit: "20.0", codes: code }),
      ],
      "42.0",
    );
    expect(card.costsNothing).toBe(true);
    expect(card.fullPrice).toBe("$20.00");
  });

  test("its true price when the codes don't cover it: two prizes of one size, $29 off for $58 (Amore, 2026-10-06)", async () => {
    const share: [string, string][] = [["14.5", "GIVEAWAY-1791201000218"]];
    mockCart = cartOf(
      [line("a", { prize: true, total: "14.5", unit: "29.0", codes: share }), line("b", { prize: true, total: "14.5", unit: "29.0", codes: share })],
      "29.0",
    );
    const { result } = await renderHook(() => useCartPage());
    for (const card of result.current.lines.items) {
      expect(card.costsNothing).toBe(false);
      expect(card.price).toBe("$14.50");
      expect(card.fullPrice).toBe("$29.00");
    }
  });

  test("its full price, nothing struck, when no giveaway code reached the cart; FREE when the store zeroed the line", async () => {
    const unpaid = await prizeCard([line("prize", { prize: true, total: "20.0", unit: "20.0" })], "20.0");
    expect(unpaid.costsNothing).toBe(false);
    expect(unpaid.price).toBe("$20.00");
    expect(unpaid.fullPrice).toBeNull();
    const zeroed = await prizeCard([line("prize", { prize: true, total: "0.0", unit: "20.0" })], "0.0");
    expect(zeroed.costsNothing).toBe(true);
  });

  test("a paid line of the prize's size keeps its own price and controls", async () => {
    const code: [string, string][] = [["10.0", "GIVEAWAY-1791449255616"]];
    mockCart = cartOf([line("paid", { total: "10.0", unit: "20.0", codes: code }), line("prize", { prize: true, total: "10.0", unit: "20.0", codes: code })], "20.0");
    const { result } = await renderHook(() => useCartPage());
    const paid = result.current.lines.items.find((item) => !item.giveaway);
    expect(paid?.price).toBe("$20.00");
    expect(paid?.costsNothing).toBe(false);
  });
});
