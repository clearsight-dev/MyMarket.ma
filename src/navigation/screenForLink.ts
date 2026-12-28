import { wishlistShareCodeFrom } from "@tiledev/sdk-shopify";
import { isStoreWebLink } from "@/core/services/storeLinks";
import { webPageParams } from "@/navigation/webPage";

/** The screen of the app a link opens, with its route's params. */
export type ScreenForLink =
  | { route: "Product"; params: { handle: string } }
  | { route: "Collection"; params: { handle: string } }
  | { route: "SharedWishlist"; params: { wishlistshare: string } }
  | { route: "WebPage"; params: { url: string; title?: string } };

/** An https address with a host and no spaces: the only kind of link that opens anything (as `WebPage01` loads). */
const HTTPS_ADDRESS = /^https:\/\/[^\s/?#]+\S*$/i;
/** The store's Wishlist page, where a shared wishlist's link points (sdk-shopify 0.29). */
const WISHLIST_PAGE = /^https:\/\/[^/?#]+\/pages\/wishlist\/?(?:[?#]|$)/i;

/** The handle after `/products/` or `/collections/` in an address's path (not its query); null without one. */
function handleAfter(folder: "products" | "collections", address: string): string | null {
  const path = address.replace(/^https:\/\/[^/?#]*/i, "").replace(/[?#].*$/, "");
  const handle = new RegExp(`/${folder}/([^/]+)`, "i").exec(path)?.[1];
  if (!handle) return null;
  try {
    return decodeURIComponent(handle);
  } catch {
    return handle;
  }
}

/**
 * Where a link opens inside the app (never the phone's browser), for the Menu's links:
 *
 * - **A product or a collection on the store's website** (`/products/…`, `/collections/…/products/…`,
 *   `/collections/…`): its screen (`Product`, `Collection`).
 * - **A shared wishlist** (the store's `/pages/wishlist?wishlistshare={code}`): the `SharedWishlist` screen.
 * - **Any other page**, another site's or one of the store's own: the `WebPage` route, the page in the
 *   app's own frame, with `title` in its header if given (the page's own once loaded otherwise).
 *   `WebPage01` follows a link's redirects (an affiliate link's) before its first page.
 * - **Only https opens anything.** Plain `http:`, an email, a phone number or words: null, nothing opens
 *   (the web page loads https only), so a caller draws such a link as words, not something to tap.
 */
export function screenForLink(url: string | null | undefined, title?: string | null): ScreenForLink | null {
  const address = typeof url === "string" ? url.trim() : "";
  if (!HTTPS_ADDRESS.test(address)) return null;
  const shareCode = WISHLIST_PAGE.test(address) && isStoreWebLink(address) ? wishlistShareCodeFrom(address) : null;
  if (shareCode) return { route: "SharedWishlist", params: { wishlistshare: shareCode } };
  if (isStoreWebLink(address)) {
    // Products first: Shopify also writes `/collections/x/products/y`.
    const product = handleAfter("products", address);
    if (product) return { route: "Product", params: { handle: product } };
    const collection = handleAfter("collections", address);
    if (collection) return { route: "Collection", params: { handle: collection } };
  }
  return { route: "WebPage", params: webPageParams(address, title) };
}
