import { cartHoldExtension } from "@tiledev/sdk-apptile-cart-hold";
import { giveawayPrizeExtension } from "@tiledev/sdk-apptile-live-selling";
import type { CartExtension } from "@tiledev/sdk-shopify";
import { GIVEAWAY_PRIZE_KEY } from "@/core/liveSelling";

/**
 * What other SDKs add to the cart page (sdk-shopify 0.14's `useCartPage`, handed to `ShopifyProvider` in
 * App.tsx; moved there from this app's `useCartPage`, 2026-10-12): Cart Hold's reservations (each line's
 * clock, + on a held line adding a line of its own, the re-reads after one runs out, every checkout
 * waiting for a lapsed one) and live selling's giveaway prizes, stamped with Amore's key only ("Stamp
 * only", 2026-10-08). One list for the app's lifetime, so the provider never sees a new one.
 */
export const CART_EXTENSIONS: readonly CartExtension[] = [cartHoldExtension(), giveawayPrizeExtension({ keys: [GIVEAWAY_PRIZE_KEY] })];
