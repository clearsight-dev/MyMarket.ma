import AsyncStorage from "@react-native-async-storage/async-storage";
import { configureCartSync, signedInShopifyCustomer } from "@tiledev/sdk-apptile-cart-sync";
import { APPTILE_APP_ID, CART_SYNC, SHOPIFY } from "@/config";
import { showToast } from "@/core/providers";
import { captureError } from "@/core/utils/log";

/**
 * Cart Assist (`@tiledev/sdk-apptile-cart-sync`, decided 2026-10-04: with the Cart): one cart across
 * the shopper's devices. A signed-in shopper's cart id is kept on their Shopify customer record; another
 * device adopts it (or merges its own lines into it) and says so in a toast. Production's port, with
 * its endpoints and messages.
 *
 * Only this app's settings and its toast live here. The rest is the SDK's `ShopifyCartSyncHost` (SDK move
 * 3, 2026-10-06), which App.tsx mounts with these two: when to sync (the stored cart, the session and
 * the profile all in), Shopify sign-ins only, the cart adapters, the app coming back to the
 * foreground, each Cart visit (sdk-shopify's `cart:viewed`, 0.7), and marking the cart spent when the
 * Checkout page sees its order placed (sdk-shopify 0.15's `checkout:completed`, 0.7).
 *
 * The Customer Account API is the shopper the host sees (`signedInShopifyCustomer`). `fetch` is left to
 * the SDK, which calls it unbound since 0.6.
 *
 * App-level: imported by App.tsx, not through the `@/core/providers` barrel tiles use.
 */
export const cartSync = configureCartSync({
  config: CART_SYNC,
  appId: APPTILE_APP_ID,
  shop: SHOPIFY.storeDomain,
  customerAccountRequest: signedInShopifyCustomer.request,
  getAccessToken: signedInShopifyCustomer.getAccessToken,
  storage: AsyncStorage,
  onError: (error, context) => captureError(error, { at: "cartSync", ...context }),
});

/**
 * How Cart Assist tells the shopper their cart changed under them, in a toast: "We found your saved
 * cart and synced it." or "That cart was already checked out. Started a fresh one."
 */
export function showCartSyncMessage(message: string): void {
  showToast(message);
}
