import { useWaitlist, type ProductVariant } from "@tiledev/sdk-shopify";
import { useCallback, useEffect } from "react";
import { useAnalytics } from "@/core/providers";
import { useRequireSignIn } from "./useRequireSignIn";

/** What Notify Me needs of the product. */
type Product = { id: string; title: string; handle: string; featuredImage?: unknown };

type Options = {
  product: Product | null | undefined;
  variant: ProductVariant | null | undefined;
};

/**
 * Notify Me on a sold-out size, as Leziter's product page: the size goes on the shopper's list (sdk-shopify's
 * waitlist, with its toast) and `backInStockSubscription` is sent with Leziter's fields, which Apptile's back-in-stock
 * push reads. It needs a signed-in shopper: signed out, sign-in opens, and the size they asked for is subscribed once
 * they are back on the page signed in (`useRequireSignIn`).
 */
export function useNotifyMe({ product, variant }: Options) {
  const waitlist = useWaitlist();
  const { requireSignIn, loggedIn } = useRequireSignIn();
  const { track } = useAnalytics();
  const subscribe = useCallback(
    (forProduct: Product, forVariant: ProductVariant) => {
      track("backInStockSubscription", {
        subType: "backInStockSubscription",
        variantTitle: forVariant.title,
        featuredImage: forProduct.featuredImage,
        variantId: forVariant.id,
        productId: forProduct.id,
        productTitle: forProduct.title,
        productHandle: forProduct.handle,
      });
      void waitlist.add({ variantId: forVariant.id, productId: forProduct.id, productHandle: forProduct.handle });
    },
    [track, waitlist],
  );

  // Back in stock: the ask is over, so the next time it sells out the shopper can ask again.
  const variantId = variant?.id;
  const requested = variantId ? waitlist.has(variantId) : false;
  const backInStock = variant?.availableForSale === true;
  const { remove } = waitlist;
  useEffect(() => {
    if (backInStock && requested && variantId) void remove(variantId);
  }, [backInStock, requested, variantId, remove]);

  const ask = useCallback(() => {
    if (product && variant) requireSignIn(() => subscribe(product, variant));
  }, [product, variant, requireSignIn, subscribe]);

  return { ask, requested: requested && loggedIn, needsSignIn: !loggedIn };
}
