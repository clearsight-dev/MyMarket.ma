import type { Cart, CartLine, CartLineChange } from "@tiledev/sdk-shopify";

/**
 * `updateCart` and `customUpdateCart` as the old Apptile app sent them (2026-12-10; its Shopify plugin,
 * `checkoutAction.ts`): the cart's lines in the plugin's own shape, and its action names. Apptile's abandoned-cart
 * automations and the merchant's Segment read these, so they keep the old shape rather than the SDK's.
 */

type CartEventType = "cart:add" | "cart:update" | "cart:remove";

/** One cart line as the old plugin listed it (`getLineItemsFromCart`). A sold-out line counted as 1, as there. */
export function legacyLine(line: CartLine) {
  const quantity = line.merchandise.availableForSale ? line.quantity : 1;
  return {
    id: line.id,
    merchandiseId: line.merchandise.id,
    quantity,
    newQuantity: quantity,
    displayQuantity: quantity,
    itemPrice: Number(line.merchandise.price.amount),
    ...(line.sellingPlanId ? { sellingPlanId: line.sellingPlanId } : {}),
    attributes: line.attributes ?? [],
  };
}

/** The old action names: an add or a raised quantity `addLineItem`, a lowered one `decreaseLineItem`, a line gone `removeLineItem`. */
export function legacyActionType(type: CartEventType, cart: Cart | null, changes: CartLineChange[]): string {
  if (type === "cart:add") return "addLineItem";
  if (type === "cart:remove") return "removeLineItem";
  if (changes.some((change) => change.quantityChange > 0)) return "addLineItem";
  const left = new Set((cart?.lines ?? []).map((line) => line.id));
  return changes.some((change) => !left.has(change.line.id)) ? "removeLineItem" : "decreaseLineItem";
}

/** `customUpdateCart`: every line of the cart after the write, the write's name, the cart. */
export function customUpdateCartParams(type: CartEventType, cart: Cart | null, changes: CartLineChange[]) {
  return {
    lineItems: (cart?.lines ?? []).map(legacyLine).filter((line) => line.merchandiseId.trim()),
    actionType: legacyActionType(type, cart, changes),
    cartId: cart?.id ?? null,
  };
}

/**
 * `updateCart`: sent by the old plugin only for an add to a line already in the cart, with the line's quantity
 * before (`quantity`) and after (`newQuantity`, `displayQuantity`). Null for a new line, which sent none.
 */
export function updateCartParams(change: CartLineChange) {
  const before = change.line.quantity - change.quantityChange;
  if (change.quantityChange <= 0 || before <= 0) return null;
  return { ...legacyLine(change.line), quantity: before, newQuantity: change.line.quantity, displayQuantity: change.line.quantity };
}
