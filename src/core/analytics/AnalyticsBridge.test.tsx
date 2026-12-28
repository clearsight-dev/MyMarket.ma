import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { ShopifyEvent } from "@tiledev/sdk-shopify";
import { act, render } from "@testing-library/react-native";
import { AnalyticsBridge } from "./AnalyticsBridge";

// Jest lets a mock factory read only names that start with "mock".
let mockHear: (event: ShopifyEvent) => void = () => undefined;
const mockRequest = jest.fn(async () => ({}) as unknown);
jest.mock("@tiledev/sdk-shopify", () => ({
  useCart: () => ({ cart: null }),
  useCustomer: () => ({ customer: null, sessionKind: null, request: mockRequest }),
  useShopifyEvents: (hear: typeof mockHear) => {
    mockHear = hear;
  },
}));
const mockAnalytics = { track: jest.fn(), setEventIds: jest.fn() };
jest.mock("@tiledev/sdk-analytics-apptile", () => ({ useAnalytics: () => mockAnalytics }));
const mockFacts = jest.fn(async (_id?: string | null) => ({ brand: "Bimbo", productType: "Pain" }) as { brand: string | null; productType: string | null });
jest.mock("./productFacts", () => ({ productFacts: (id?: string | null) => mockFacts(id) }));

const line = (quantity: number) => ({
  id: "line-1",
  quantity,
  merchandise: { id: "variant-1", title: "400 g", availableForSale: true, price: { amount: "19.95", currencyCode: "MAD" } },
  attributes: [],
  sellingPlanId: null,
  product: { id: "product-1", title: "Bimbo", handle: "bimbo" },
});
const cart = (quantity: number) => ({ id: "cart-1", lines: quantity ? [line(quantity)] : [], cost: { subtotalAmount: { amount: "19.95", currencyCode: "MAD" } } });
const hear = async (event: object) => act(async () => mockHear(event as ShopifyEvent));
const sent = (name: string) => mockAnalytics.track.mock.calls.filter(([event]) => event === name).map(([, properties]) => properties);

beforeEach(async () => {
  jest.clearAllMocks();
  await render(<AnalyticsBridge />);
});

describe("AnalyticsBridge, the cart's events", () => {
  const item = { productId: "product-1", variantId: "variant-1", title: "Bimbo", variantTitle: "400 g", currency: "MAD", price: 19.95, brand: "Bimbo", productType: "Pain" };

  test("an add goes once, with the units added and the product's brand and type", async () => {
    await hear({ type: "cart:add", cart: cart(3), changedLines: [{ line: line(3), quantityChange: 1 }] });
    expect(sent("addToCart")).toEqual([{ ...item, quantity: 1 }]);
    expect(sent("removeFromCart")).toEqual([]);
    expect(sent("updateCartQuantity")).toEqual([{ totalQuantity: 3, numberOfProducts: 1 }]);
  });

  test("a stepper's + is an add and its − a removal", async () => {
    await hear({ type: "cart:update", cart: cart(2), changedLines: [{ line: line(2), quantityChange: 1 }] });
    expect(sent("addToCart")).toEqual([{ ...item, quantity: 1 }]);
    await hear({ type: "cart:update", cart: cart(1), changedLines: [{ line: line(1), quantityChange: -1 }] });
    await hear({ type: "cart:remove", cart: cart(0), changedLines: [{ line: line(1), quantityChange: -1 }] });
    expect(sent("removeFromCart")).toEqual([{ ...item, quantity: 1 }, { ...item, quantity: 1 }]);
    expect(sent("customUpdateCart").map((one) => (one as { actionType: string }).actionType)).toEqual(["addLineItem", "decreaseLineItem", "removeLineItem"]);
  });

  test("the cart seen, the checkout opened and the order placed", async () => {
    for (const type of ["cart:viewed", "checkout:started", "checkout:completed"]) await hear({ type, cart: { ...cart(1), cost: { ...cart(1).cost, totalAmount: { amount: "19.95", currencyCode: "MAD" } } } });
    for (const name of ["viewCart", "initiateCheckout", "purchase"]) expect(sent(name)).toHaveLength(1);
  });

  test("a sign-in made with a brand-new account is a registration too, once", async () => {
    const customer = { id: "customer-1", email: null, firstName: null, lastName: null, phone: null };
    mockRequest.mockResolvedValue({ customer: { creationDate: new Date().toISOString() } });
    await hear({ type: "auth:loginSuccess", customer, sessionKind: "shopify" });
    await hear({ type: "auth:loginSuccess", customer, sessionKind: "shopify" });
    expect(sent("customerLogIn")).toHaveLength(2);
    expect(sent("customerRegistered")).toEqual([{ method: "email", customerId: "customer-1" }]);
  });
});
