import { jest } from "@jest/globals";
import type { Cart, CartExtension, CartPage, CartPageLine, UseCartPageOptions } from "@tiledev/sdk-shopify";

type ShopifyRules = typeof import("@tiledev/sdk-shopify");

/**
 * sdk-shopify's `useCartPage` for a given cart, without a provider: the SDK's real rules (line facts from
 * the cart extensions, the line order, +, pre-orders, the summary's figures) and stand-ins for its writes,
 * so a test of the app's cart hook checks Amore's real setup (`CART_EXTENSIONS`: Cart Hold, and prizes on
 * `_isGiveawayItem`). The hook's own behaviour (writes, re-reads, events) is the SDK's to test.
 */
export function cartPageModelFor(
  cart: Cart | null,
  extensions: readonly CartExtension[],
  options: UseCartPageOptions = {},
  overrides: Partial<CartPage> = {},
): CartPage {
  const sdk = jest.requireActual<ShopifyRules>("@tiledev/sdk-shopify");
  const lines: CartPageLine[] = cart
    ? sdk.orderCartLines(cart.lines, options.lineOrder).map((line) => {
        const facts = sdk.cartLineFacts(line, cart, extensions);
        return {
          ...facts,
          id: line.id,
          line,
          quantity: line.quantity,
          unitPrice: facts.prize ? facts.prize.nowPerUnit : line.merchandise.price,
          canIncrease: sdk.canIncreaseLine(line, cart),
          preOrder: sdk.preorderAmounts(line),
          busy: false,
        };
      })
    : [];
  return {
    status: lines.length > 0 ? "ready" : "empty",
    cart,
    lines,
    amounts: sdk.cartAmountsDueNow(cart),
    justAddedLineId: null,
    increase: jest.fn(),
    decrease: jest.fn(),
    remove: jest.fn(),
    note: { value: cart?.note ?? null, save: jest.fn(async () => true) },
    checkout: { start: jest.fn(async () => "ready" as const), starting: false },
    viewed: jest.fn(),
    refresh: jest.fn(async () => cart),
    ...overrides,
  };
}
