import { describe, expect, test } from "@jest/globals";
import type { Cart, CartLine } from "@tiledev/sdk-shopify";
import { customUpdateCartParams, legacyActionType, updateCartParams } from "./legacyCartEvents";

const line = (id: string, quantity: number, price = "41.99"): CartLine =>
  ({
    id: `gid://shopify/CartLine/${id}`,
    quantity,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, availableForSale: true, price: { amount: price, currencyCode: "MAD" } },
    attributes: [],
    sellingPlanId: null,
  }) as unknown as CartLine;

const cartOf = (...lines: CartLine[]) => ({ id: "gid://shopify/Cart/c1", lines }) as unknown as Cart;

describe("the old Apptile cart events", () => {
  test("customUpdateCart lists every line in the old shape, with the old action name", () => {
    const a = line("1", 1);
    const b = line("2", 1, "44.99");
    expect(customUpdateCartParams("cart:add", cartOf(a, b), [{ line: b, quantityChange: 1 }])).toEqual({
      lineItems: [
        { id: "gid://shopify/CartLine/1", merchandiseId: "gid://shopify/ProductVariant/1", quantity: 1, newQuantity: 1, displayQuantity: 1, itemPrice: 41.99, attributes: [] },
        { id: "gid://shopify/CartLine/2", merchandiseId: "gid://shopify/ProductVariant/2", quantity: 1, newQuantity: 1, displayQuantity: 1, itemPrice: 44.99, attributes: [] },
      ],
      actionType: "addLineItem",
      cartId: "gid://shopify/Cart/c1",
    });
  });

  test("a stepper's + is an add, its − a decrease, a line gone a removal", () => {
    const a = line("1", 2);
    expect(legacyActionType("cart:update", cartOf(a), [{ line: a, quantityChange: 1 }])).toBe("addLineItem");
    expect(legacyActionType("cart:update", cartOf(a), [{ line: a, quantityChange: -1 }])).toBe("decreaseLineItem");
    expect(legacyActionType("cart:update", cartOf(), [{ line: a, quantityChange: -2 }])).toBe("removeLineItem");
    expect(legacyActionType("cart:remove", cartOf(), [{ line: a, quantityChange: -2 }])).toBe("removeLineItem");
  });

  test("updateCart only for a line already in the cart, with its quantity before and after", () => {
    expect(updateCartParams({ line: line("1", 1), quantityChange: 1 })).toBeNull();
    expect(updateCartParams({ line: line("1", 3), quantityChange: 1 })).toMatchObject({ quantity: 2, newQuantity: 3, displayQuantity: 3 });
  });
});
