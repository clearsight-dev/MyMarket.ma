import {
  ALERT_SETTINGS_PATH,
  MAX_LINE_ITEMS_SETTING_PATH,
  ORDER_LIMITS_SETTING_PATH,
  useAlertSettings,
  type AlertSettingsProps,
} from "@tiledev/sdk-shopify";
import { useMemo } from "react";
import { useLL } from "./LiveLayerProvider";
import { showOrderLimit } from "./OrderLimitSheet";
import { showToast } from "./ToastProvider";

/**
 * SDK alert copy and cart rules from the Live Layer, and the toast every SDK event raises.
 * The SDK owns the paths and rules (published copy overrides the default, a cleared field
 * silences that alert); this only reads the values and supplies the toast, and the sheet for an order limit. Must sit inside
 * `LiveLayerProvider`.
 */
export function useShopifyAlerts(): AlertSettingsProps {
  const published = useLL<unknown>(ALERT_SETTINGS_PATH);
  const alerts = useMemo(() => withWishlistWords(published), [published]);
  const maxLineItems = useLL<unknown>(MAX_LINE_ITEMS_SETTING_PATH);
  const orderLimits = useLL<unknown>(ORDER_LIMITS_SETTING_PATH);
  return useAlertSettings({ alerts, maxLineItems, orderLimits, show: showToast, showOrderLimit });
}

/**
 * The wishlist's toasts in the D2C base's words (decided 2026-10-26: "call it wishlist only"), under what
 * the store publishes: sdk-shopify's own say "favorites". A published value still wins, and a cleared one
 * still silences its toast.
 */
export const WISHLIST_ALERTS = {
  added: "Saved to your wishlist",
  removed: "Removed from your wishlist",
  empty: "Your wishlist is empty",
} as const;

function withWishlistWords(published: unknown): Record<string, unknown> {
  const tree = typeof published === "object" && published !== null ? (published as Record<string, unknown>) : {};
  const wishlist = typeof tree.wishlist === "object" && tree.wishlist !== null ? (tree.wishlist as Record<string, unknown>) : {};
  return { ...tree, wishlist: { ...WISHLIST_ALERTS, ...wishlist } };
}
