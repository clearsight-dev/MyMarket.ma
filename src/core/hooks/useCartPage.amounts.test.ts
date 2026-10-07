import { describe, expect, test } from "@jest/globals";
import type { Cart, CartLine } from "@tiledev/sdk-shopify";
import { amountChargedWhenShipped } from "./useCartPage";

const usd = (amount: string) => ({ amount, currencyCode: "USD" });

/** A cart line, as the SDK reads it: a pre-order one has a plan and its two amounts (or not, read before). */
function line(id: string, price: string, quantity: number, plan?: { remaining: string | null }): CartLine {
  return {
    id,
    quantity,
    merchandise: { id: `gid://shopify/ProductVariant/${id}`, title: "Navy / S", price: usd(price) },
    attributes: [],
    sellingPlanId: plan ? "gid://shopify/SellingPlan/1" : null,
    sellingPlan: plan
      ? { id: "gid://shopify/SellingPlan/1", name: "Pre-authorize", checkoutCharge: usd("0.00"), remainingBalance: plan.remaining === null ? null : usd(plan.remaining) }
      : null,
  } as unknown as CartLine;
}

function cart(lines: CartLine[], subtotal: string, checkoutCharge?: string): Cart {
  return {
    lines,
    cost: { subtotalAmount: usd(subtotal), totalAmount: usd(subtotal), totalTaxAmount: null, checkoutChargeAmount: checkoutCharge ? usd(checkoutCharge) : null },
  } as unknown as Cart;
}

// Decided 2026-10-08 by the Head of Engineering: a pre-order (Pre-authorize) line is charged 0 at checkout,
// so the Cart's summary counts it at 0 ("if we only add pre auth item ... its amount should show 0").
describe("what the Cart's summary leaves for later (pre-order lines)", () => {
  test("a cart of pre-order lines only: everything is later, so the summary shows $0.00", () => {
    expect(amountChargedWhenShipped(cart([line("1", "250.00", 2, { remaining: "500.00" })], "500.00"))).toBe(500);
  });

  test("a mixed cart: only the pre-order lines are left for later", () => {
    expect(amountChargedWhenShipped(cart([line("1", "250.00", 2, { remaining: "500.00" }), line("2", "20.00", 1)], "520.00"))).toBe(500);
  });

  test("no pre-order line: nothing is left for later", () => {
    expect(amountChargedWhenShipped(cart([line("2", "20.00", 1)], "20.00"))).toBe(0);
  });

  test("a pre-order line read without its amounts falls back on Shopify's charge-now amount", () => {
    expect(amountChargedWhenShipped(cart([line("1", "250.00", 2, { remaining: null }), line("2", "20.00", 1)], "520.00", "20.00"))).toBe(500);
  });

  test("with neither, unknown: the summary keeps Shopify's full figures rather than guess", () => {
    expect(amountChargedWhenShipped(cart([line("1", "250.00", 2, { remaining: null })], "500.00"))).toBeNull();
  });

  test("no cart yet: nothing", () => {
    expect(amountChargedWhenShipped(null)).toBe(0);
  });
});
