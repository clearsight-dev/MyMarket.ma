import {
  ALERT_SETTINGS_PATH,
  MAX_LINE_ITEMS_SETTING_PATH,
  useAlertSettings,
  type AlertSettingsProps,
} from "@tiledev/sdk-shopify";
import { useMemo } from "react";
import { useLL } from "./LiveLayerProvider";
import { showToast } from "./ToastProvider";

/**
 * The Settings panel's "Say When a Reservation Runs Out" (Cart Alerts, ENG-695, 2026-10-19): the toast
 * sdk-shopify raises the moment a cart hold runs out, on any screen. On unless the PM turns it off.
 */
const SHOW_RESERVATION_EXPIRED_PATH = ["settings", "alerts", "cart", "showReservationExpired"] as const;

export interface ShopifyAlertProps extends AlertSettingsProps {
  /** `ShopifyProvider reservationExpiredAlert` (sdk-shopify 0.19). */
  reservationExpiredAlert: { enabled: boolean };
}

/**
 * SDK alert copy and cart rules from the Live Layer, and the toast every SDK event raises.
 * The SDK owns the paths and rules (published copy overrides the default, a cleared field
 * silences that alert); this only reads the two values and supplies the toast. Must sit inside
 * `LiveLayerProvider`. Also the app's own switch for the toast when a reservation runs out: off only
 * when published as `false`.
 */
export function useShopifyAlerts(): ShopifyAlertProps {
  const alerts = useLL<unknown>(ALERT_SETTINGS_PATH);
  const maxLineItems = useLL<unknown>(MAX_LINE_ITEMS_SETTING_PATH);
  const showReservationExpired = useLL<unknown>(SHOW_RESERVATION_EXPIRED_PATH) !== false;
  const settings = useAlertSettings({ alerts, maxLineItems, show: showToast });
  const reservationExpiredAlert = useMemo(() => ({ enabled: showReservationExpired }), [showReservationExpired]);
  return { ...settings, reservationExpiredAlert };
}
