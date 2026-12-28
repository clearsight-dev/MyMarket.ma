import type { CartPageLine, Money } from "@tiledev/sdk-shopify";

/**
 * What the cart's sale prices take off its products' old prices, all units together; null when nothing in it is
 * on sale. A pre-order line is left out: checkout doesn't take its whole price now. Discount codes aren't in it: the
 * cart's own figures name those.
 */
export function saleSaving(lines: readonly CartPageLine[]): Money | null {
  let saved = 0;
  for (const { line, unitPrice, quantity, preOrder } of lines) {
    const was = line.cost?.compareAtAmountPerQuantity ?? line.merchandise.compareAtPrice;
    const off = was && !preOrder ? Number(was.amount) - Number(unitPrice.amount) : 0;
    if (off > 0) saved += off * quantity;
  }
  return saved > 0 ? { amount: saved.toFixed(2), currencyCode: lines[0].unitPrice.currencyCode } : null;
}
