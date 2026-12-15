import type { CartAmountsDueNow, CartLine, Money } from "@tiledev/sdk-shopify";

/**
 * DEL-4090: Shopify takes a line's own discounts (an automatic quantity break, a code on one product) off the
 * line's `cost.totalAmount` AND off the cart's `subtotalAmount` before the cart ever sees them, and sdk-shopify's
 * `cartAmountsDueNow` reads only the whole cart's `discounts`. So 3 x $29.90 at "3+ items: $26.00 each" read as a
 * $78.00 subtotal with no discount anywhere, where Shopify's checkout shows ~~$89.70~~ $78.00. These helpers put the
 * line-level discounts back in view; the money is the SDK's, counted in cents.
 */
const cents = (money: Money | null | undefined) => {
  const whole = Math.round(Number(money?.amount ?? 0) * 100);
  return Number.isFinite(whole) ? whole : 0;
};

const asMoney = (amount: number, currencyCode: string): Money => ({ amount: (amount / 100).toFixed(2), currencyCode });

/** What the line's own discounts take off its items (not shipping), in cents. */
export function lineDiscountCents(line: Pick<CartLine, "discounts"> | null | undefined): number {
  return (line?.discounts ?? []).filter((discount) => !discount.onShipping).reduce((sum, discount) => sum + cents(discount.amount), 0);
}

/** The line's total before its own discounts, or null when none came off it. */
export function lineTotalBeforeDiscount(line: Pick<CartLine, "discounts" | "cost">): Money | null {
  const off = lineDiscountCents(line);
  const total = line.cost?.totalAmount;
  return off > 0 && total ? asMoney(cents(total) + off, total.currencyCode) : null;
}

/**
 * The summary's figures with the lines' own discounts shown: the subtotal before them, the Discount row counting
 * them with the whole cart's, the total as Shopify has it (unchanged). Untouched when no line has a discount.
 */
export function withLineDiscounts(amounts: CartAmountsDueNow | null | undefined, lines: readonly Pick<CartLine, "discounts">[]): CartAmountsDueNow | null | undefined {
  const off = lines.reduce((sum, line) => sum + lineDiscountCents(line), 0);
  if (!amounts?.subtotalNow || off <= 0) return amounts;
  const { currencyCode } = amounts.subtotalNow;
  const lineCodes = lines.flatMap((line) => (line.discounts ?? []).filter((discount) => !discount.onShipping && discount.code).map((discount) => discount.code as string));
  return {
    ...amounts,
    subtotalNow: asMoney(cents(amounts.subtotalNow) + off, currencyCode),
    orderDiscount: asMoney(cents(amounts.orderDiscount) + off, currencyCode),
    orderDiscountCodes: [...new Set([...amounts.orderDiscountCodes, ...lineCodes])],
  };
}
