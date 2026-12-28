/**
 * Someone's shared wishlist, as the SharedWishlist screen draws it (sdk-shopify 0.29's `useSharedWishlist`,
 * docs/shopper-profile.md).
 *
 * A share is a link on the store's own site, `https://{store}/pages/wishlist?wishlistshare={code}`. The code
 * reads a snapshot from Apptile's shopper service: who shared it (first name, photo) and a card for each
 * product (name, photo, price, sale price). The cards draw at once; the products read live from the store
 * replace them as they come, and one the store no longer sells is left out. No sign-in needed.
 */
import { useSharedWishlist, type Money, type Product, type SharedWishlistProduct } from "@tiledev/sdk-shopify";
import { useMemo } from "react";

export interface SharedFavourites {
  /** `notFound`: the shopper stopped sharing, or the link's code is wrong. `failed`: couldn't be read (`reload`). */
  status: "loading" | "ready" | "notFound" | "failed";
  /** "Amber's wishlist", or "A shared wishlist" when the sharer gave no first name. */
  title: string;
  /** The sharer's photo, 256 px, or null. */
  photoUrl: string | null;
  /** Newest first, as shared: live products where they've come, snapshot cards for the rest. */
  products: Product[];
  /** The products still drawn from the snapshot (not read live yet): star them by id, so the phone fetches them. */
  fromSnapshot: ReadonlySet<string>;
  reload: () => void;
}

const zero = (currencyCode: string): Money => ({ amount: "0.0", currencyCode });

/** A snapshot card as a product the grid can draw: name, photo, price and sale price; nothing to choose yet. */
export function productFromCard(card: SharedWishlistProduct): Product {
  const image = card.image ? { url: card.image, altText: card.title, width: null, height: null } : null;
  const compareAt = card.compareAtPrice ?? zero(card.price.currencyCode);
  return {
    id: card.id,
    handle: card.handle,
    title: card.title,
    description: "",
    descriptionHtml: "",
    vendor: "",
    productType: "",
    tags: [],
    totalInventory: null,
    availableForSale: card.available,
    priceRange: { min: card.price, max: card.price },
    compareAtPriceRange: { min: compareAt, max: compareAt },
    options: [],
    variants: [],
    images: image ? [image] : [],
    featuredImage: image,
    onlineStoreUrl: null,
    mediaContentTypes: [],
    hasVideo: false,
    media: [],
    metafields: {},
    rating: null,
    updatedAt: "",
    createdAt: "",
  };
}

/** The shared wishlist behind a link's code (`wishlistShareCodeFrom`), ready for the product grid. */
export function useSharedFavourites(code: string | null | undefined): SharedFavourites {
  const shared = useSharedWishlist(code);
  return useMemo(() => {
    const products: Product[] = [];
    const fromSnapshot = new Set<string>();
    for (const card of shared.wishlist?.items ?? []) {
      const live = shared.products[card.id];
      // The store no longer sells it.
      if (live === null) continue;
      if (live) {
        products.push(live);
      } else {
        products.push(productFromCard(card));
        fromSnapshot.add(card.id);
      }
    }
    const name = shared.wishlist?.name?.trim();
    return {
      // `unavailable` (no shopper service, or outside the provider): nothing can be read, as for a dead link.
      status: shared.status === "unavailable" ? "notFound" : shared.status,
      title: name ? `${name}'s wishlist` : "A shared wishlist",
      photoUrl: shared.wishlist?.photo?.["256"] ?? null,
      products,
      fromSnapshot,
      reload: shared.reload,
    };
  }, [shared]);
}
