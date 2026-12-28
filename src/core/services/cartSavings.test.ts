import { describe, expect, test } from "@jest/globals";
import type { CartPageLine } from "@tiledev/sdk-shopify";
import { saleSaving } from "./cartSavings";

const mad = (amount: string) => ({ amount, currencyCode: "MAD" });
const line = (price: string, was: string | null, quantity = 1, more: object = {}) =>
  ({ unitPrice: mad(price), quantity, preOrder: null, line: { cost: { compareAtAmountPerQuantity: was ? mad(was) : null }, merchandise: {} }, ...more }) as unknown as CartPageLine;

describe("what the cart's sale prices save", () => {
  test("each unit's old price less its price, over every line", () => {
    expect(saleSaving([line("26.95", "28.20", 2), line("28.90", "29.90"), line("16.50", null)])).toEqual(mad("3.50"));
  });
  test("nothing on sale, an old price no higher, a pre-order, or an empty cart: none", () => {
    expect(saleSaving([line("16.50", null), line("10.00", "10.00"), line("5.00", "9.00", 1, { preOrder: {} })])).toBeNull();
    expect(saleSaving([])).toBeNull();
  });
});
