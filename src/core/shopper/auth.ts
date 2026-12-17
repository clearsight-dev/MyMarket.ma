/**
 * The signed-in shopper's headers for Apptile's services (sdk-shopify 0.28's `getShopperAuthHeaders`):
 * the store, its Storefront token, and the shopper's token and kind. The service checks them with
 * Shopify. Empty when signed out, on an older SDK, or if they take longer than `timeoutMs`: callers
 * then send the request as before.
 */
import * as shopify from "@tiledev/sdk-shopify";

const sdk = shopify as unknown as { getShopperAuthHeaders?: () => Promise<Record<string, string> | null> };

export async function shopperAuthHeaders(timeoutMs = 2000): Promise<Record<string, string>> {
  if (typeof sdk.getShopperAuthHeaders !== "function") return {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const headers = await Promise.race([
      sdk.getShopperAuthHeaders(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    return headers && typeof headers === "object" ? headers : {};
  } catch {
    return {};
  } finally {
    if (timer) clearTimeout(timer);
  }
}
