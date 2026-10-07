import {
  formatMoney,
  preorderPlanFor,
  purchaseModeFor,
  useCart,
  useCustomer,
  useWaitlist,
  type ProductPage,
  type PurchaseMode,
} from "@tiledev/sdk-shopify";
import { isGiveawayPrizeLine } from "@tiledev/sdk-apptile-live-selling";
import { useEffect, useState } from "react";
import type { ProductPageBottomBar01Props } from "@/components/modules";
import { DefaultEvents, waitlistParams } from "@tiledev/sdk-analytics-core";
import { useVariantHeldOut } from "@/core/cartHold";
import { GIVEAWAY_PRIZE_KEY } from "@/core/liveSelling";
import { showToast, useAnalytics } from "@/core/providers";
import { useSignIn } from "./useSignIn";

const COPY = {
  signInFailed: "Couldn't reach the store. Check your connection and try again.",
  cartUpdateFailed: "Couldn't update your cart. Try again.",
};

export interface ProductPurchase {
  /** The chosen variant's price, formatted ("$58.00"). */
  price: string;
  /** Spread into the screen's `ProductPageBottomBar01`. */
  bottomBar: Pick<
    ProductPageBottomBar01Props,
    | "mode"
    | "inCartCount"
    | "updating"
    | "price"
    | "compareAtPrice"
    | "selectionLabel"
    | "pending"
    | "adding"
    | "soldOut"
    | "signedIn"
    | "onAddToCart"
    | "onPreorder"
    | "onAddToWaitlist"
    | "onIncrease"
    | "onDecrease"
  >;
}

/** sdk-shopify's purchase mode, as `ProductPageBottomBar01` names it. */
const BAR_MODE: Record<PurchaseMode, NonNullable<ProductPageBottomBar01Props["mode"]>> = {
  blocked: "auction",
  preorder: "preorder",
  soldOut: "outOfStock",
  heldInOtherCarts: "reserved",
  allInCart: "inCart",
  buy: "buy",
};

/**
 * Buying one product, wherever it is offered: the product page and the variant page. Given the
 * product (sdk-shopify's `useProductPage`), it decides what the bottom bar shows and does what its
 * buttons do. What the bar offers is sdk-shopify's rule (`purchaseModeFor` and `preorderPlanFor`, SDK
 * move 6, 2026-10-06), the same one the Waitlist's cards use (`waitlistActionFor`); this hook names the
 * modes as the tile does and wires the buttons:
 *
 * - `buy`: Add to Cart (sdk-shopify adds, and refuses past the stock).
 * - `inCart`: the shopper's cart already holds every unit (sdk-shopify's `canAddMore`), so the bar says
 *   so and offers View Cart rather than an add that would be refused (decided 2026-10-03).
 * - `preorder`: sold out (a known count of 0 or less; untracked stock is never sold out: "Add to
 *   Cart", decided 2026-10-06), but the store takes pre-orders for the size (`preorderPlanFor`, decided
 *   2026-10-05, Head of Engineering). Preauthorize Now adds one on its plan (`sellingPlanId`), so
 *   checkout authorises the payment rather than taking it. No stock ceiling (sdk-shopify's
 *   `stockCeiling` is none for a sold-out size still for sale), and Cart Hold claims nothing for a line
 *   with a plan, so it isn't refused. It wins over out of stock and fully reserved for that size only;
 *   the auction still wins over it. The two-button bar also offers Notify Me beside it until the cart
 *   holds the pre-order (decided 2026-10-05): the same waitlist join as out of stock, with the
 *   back-in-stock signal, as the shopper waits for a restock.
 * - `outOfStock`: Shopify has none. Add to Waitlist (Notify Me in the two-button bar), which needs
 *   sign-in.
 * - `reserved`: Cart Hold just refused it as sold out: every unit is in someone else's cart, though
 *   Shopify still calls it sellable (`useVariantHeldOut`, for a minute). Add to Waitlist.
 * - `auction`: the product is in a live auction (the screen's `isBlocked`). It wins over everything, a
 *   pre-order included ("Auction notice wins", decided 2026-10-06).
 *
 * The two-button bar's stepper: + is Add to Cart again (a pre-order: one more on the plan); − takes
 * one off the size's last cart line (a pre-order: its last pre-order line), or removes the line at 1
 * (Cart Hold releases the unit). For a pre-order the number counts only the size's pre-order lines.
 *
 * Joining the waitlist sends the back-in-stock signal the platform's push automation selects on, then
 * calls `onJoinedWaitlist`: the product page goes to the Waitlist tab, a clip's sheet closes.
 */
export function useProductPurchase(
  productPage: ProductPage,
  { onJoinedWaitlist }: { onJoinedWaitlist: () => void },
): ProductPurchase {
  const analytics = useAnalytics();
  const { cart, updateLine, removeLine } = useCart();
  const { loggedIn, customer } = useCustomer();
  const waitlist = useWaitlist();
  const signIn = useSignIn();
  const { shown: displayedProduct, selection, status } = productPage;
  const variant = selection.variant;
  const heldInOtherCarts = useVariantHeldOut(variant?.id);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (signIn.failed) showToast(COPY.signInFailed, "error");
  }, [signIn.failed]);

  // `allInCart` (as `inCart`): every unit Shopify has is already in this cart (the shopper's own
  // reserved lines), so another add would be refused ("No more stock available"), and "out of stock"
  // would be wrong for the shopper holding the last one. Same rule as the refusal: `canAddMore`.
  const mode = purchaseModeFor({ status, variant, canAddMore: productPage.cart.canAddMore, heldInOtherCarts });
  const preorderPlan = preorderPlanFor(variant, { blocked: status === "blocked" });
  // The size's lines the stepper counts and lowers: for a pre-order, only those bought on a plan; never a
  // giveaway prize (fixed 2026-10-08: − could lower the prize, and its unit was counted as bought).
  const sizeLines =
    cart?.lines.filter(
      (line) =>
        line.merchandise.id === variant?.id &&
        (!preorderPlan || !!line.sellingPlanId) &&
        !isGiveawayPrizeLine(line, { keys: [GIVEAWAY_PRIZE_KEY] }),
    ) ?? [];
  const price = formatMoney(selection.price.price);

  function addToWaitlist() {
    // Signed out: sign in here, as production does. The shopper then taps Add to Waitlist again.
    if (!loggedIn) {
      void signIn.start();
      return;
    }
    if (!variant || !displayedProduct) return;
    // Add, not toggle: removal lives on the Waitlist tab, so a second tap mustn't undo the first.
    if (!waitlist.has(variant.id)) {
      void waitlist.add({ variantId: variant.id, productId: displayedProduct.id, productHandle: displayedProduct.handle });
      // What gets the shopper a push when it's back: the platform's automation selects on this event.
      // A size Cart Hold just refused waits for other carts to let go; any other, a pre-order's
      // included (sold out at Shopify), waits for a restock.
      const waitingForOtherCarts = heldInOtherCarts && !preorderPlan;
      analytics.track(waitingForOtherCarts ? DefaultEvents.CART_HOLD_WAITLIST_SUBSCRIPTION : DefaultEvents.BACK_IN_STOCK_SUBSCRIPTION, waitlistParams(displayedProduct, variant, customer));
    }
    onJoinedWaitlist();
  }

  function preorder() {
    if (!preorderPlan) return;
    // One unit on the plan. "Success!" follows as for any add (the screen's `onAdded`).
    void productPage.cart.add({ sellingPlanId: preorderPlan.id });
  }

  async function removeOne() {
    if (!variant || updating) return;
    // The size's last line: one added during a live show can sit on a line of its own.
    const line = sizeLines[sizeLines.length - 1];
    if (!line) return;
    setUpdating(true);
    try {
      if (line.quantity > 1) await updateLine(line.id, line.quantity - 1);
      else await removeLine(line.id);
    } catch {
      // The SDK reports only a stock refusal, which a decrease never gets.
      showToast(COPY.cartUpdateFailed, "error");
    } finally {
      setUpdating(false);
    }
  }

  return {
    price,
    bottomBar: {
      mode: BAR_MODE[mode],
      // The stepper's own lines (a prize isn't one), in every mode.
      inCartCount: sizeLines.reduce((units, line) => units + line.quantity, 0),
      updating,
      price,
      compareAtPrice: selection.price.compareAtPrice ? formatMoney(selection.price.compareAtPrice) : null,
      selectionLabel: selection.label,
      pending: !selection.known,
      adding: productPage.cart.adding,
      soldOut: selection.known && !variant,
      signedIn: loggedIn,
      onAddToCart: () => void productPage.cart.add(),
      onPreorder: preorder,
      onAddToWaitlist: addToWaitlist,
      onIncrease: preorderPlan ? preorder : () => void productPage.cart.add(),
      onDecrease: () => void removeOne(),
    },
  };
}
