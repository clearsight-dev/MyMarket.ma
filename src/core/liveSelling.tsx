import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  LiveSellingProvider,
  createShopifyLiveCommerce,
  createShopifyLiveIdentity,
  type HiddenShows,
} from "@tiledev/sdk-apptile-live-selling";
import { shopify, useCustomer } from "@tiledev/sdk-shopify";
import { useMemo, useRef, type ReactNode } from "react";
import { CART_SOURCE_NAME, LIVE_SELLING } from "@/config";
import { CARD_IMAGE } from "@/core/utils/images";

/**
 * The cart-line attribute that marks a giveaway prize on Amore's store: `_isGiveawayItem` (decided
 * 2026-10-05, Head of Engineering, replacing `_giveawayItem`). The live-selling service stamps it on the
 * prize it adds to a winner's cart, the wins checkout writes it on a prize, and the store's cart
 * transform reprices a line carrying it to free. Old Amore read and wrote the same key. The cart reads
 * only this key (`useCartPage`).
 */
export const GIVEAWAY_PRIZE_KEY = "_isGiveawayItem";

/**
 * Rehearsals: the team's practice shows, hidden from shoppers (old Amore's rule, from the live-selling
 * kit's `internalLive.ts` and its `useReplays`; the SDK's `hiddenShows` since "SDK move 5", 2026-10-06).
 *
 * The team practises on the store's real live-selling gateway under the word `apptiletest`, and the
 * gateway has no "draft" or "hidden" setting. A show whose title contains the word, in any case
 * ("ApptileTest run 2" too), is a rehearsal. Only a shopper signed in with an `@apptile.io` email (the
 * team) sees one; everyone else, guests included, never does: not on Home, not on the Live tab, not as
 * a recording, and their phone never joins its room. The SDK applies it wherever it hands out a show,
 * with the shopper's email from `viewerEmail` below.
 *
 * It hides them in the app only. Anyone with the store's id can still ask the gateway for them, as for
 * any show; a rehearsal holds nothing secret.
 */
export const REHEARSALS: HiddenShows = { titleIncludes: ["apptiletest"], visibleToEmailDomains: ["apptile.io"] };

/**
 * The live-selling gateway for the app (`@tiledev/sdk-apptile-live-selling`), configured with the SDK's
 * Shopify helpers on the app's own sdk-shopify client and customer (the SDK's README, §4 "On Shopify"):
 * products from Shopify at the card photo size; the wins checkout, a cart of its own stamped for the
 * store's cart transform (`_winningBid`, or `GIVEAWAY_PRIZE_KEY` on a prize) with `source_name`
 * (`CART_SOURCE_NAME`), `source_type: "auction"` and `auction_id` for the order webhook; and the bidder,
 * the customer's numeric id, only for a Shopify sign-in (the winner's record is on the Customer Account
 * API). The phone's storage keeps the poll votes, a signed-out shopper's name and the accepted terms
 * across relaunches (the SDK requires it: the gateway doesn't dedupe votes). Rehearsals are hidden
 * (`REHEARSALS`) from every shopper whose email (`viewerEmail`, a prop so a sign-in reaches every
 * screen at once) isn't the team's.
 *
 * App-level: imported by App.tsx directly, not through the `@/core/providers` barrel tiles use.
 */
export function AppLiveSellingProvider({ children }: { children: ReactNode }) {
  const customer = useCustomer();
  const latestCustomer = useRef(customer);
  latestCustomer.current = customer;

  const config = useMemo(() => {
    const signedIn = createShopifyLiveIdentity(() => latestCustomer.current);
    return {
      ...LIVE_SELLING,
      storage: AsyncStorage,
      // Taps on the phone at a show's big moments (the SDK's `liveHaptics`, 0.9.1): its draws, bidding wars
      // and wins, through expo-haptics (decided 2026-10-06, Head of Engineering: "Draw + auction moments").
      haptics: Haptics,
      hiddenShows: REHEARSALS,
      identity: signedIn.identity,
      customerAccountRequest: signedIn.customerAccountRequest,
      commerce: createShopifyLiveCommerce({
        shopify,
        cartSourceName: CART_SOURCE_NAME,
        prizeWriteKey: GIVEAWAY_PRIZE_KEY,
        buyer: signedIn.buyer,
        imageTransform: CARD_IMAGE,
      }),
    };
  }, []);

  return (
    <LiveSellingProvider config={config} viewerEmail={customer.customer?.email ?? null}>
      {children}
    </LiveSellingProvider>
  );
}
