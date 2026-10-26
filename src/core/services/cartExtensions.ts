import { GIVEAWAY_PRIZE_KEY, giveawayPrizeExtension } from "@tiledev/sdk-apptile-live-selling";
import type { CartExtension } from "@tiledev/sdk-shopify";

/**
 * What other SDKs add to the cart (sdk-shopify's `cartExtensions`, handed to `ShopifyProvider` in
 * App.tsx; moved there from this app's `useCartPage`, 2026-10-12): live selling's giveaway prizes,
 * stamped with Amore's key only ("Stamp only", 2026-10-08). One list for the app's lifetime, so the
 * provider never sees a new one.
 */
export const CART_EXTENSIONS: readonly CartExtension[] = [giveawayPrizeExtension({ keys: [GIVEAWAY_PRIZE_KEY] })];
