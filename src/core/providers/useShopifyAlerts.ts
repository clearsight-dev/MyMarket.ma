import {
  ALERT_SETTINGS_PATH,
  MAX_LINE_ITEMS_SETTING_PATH,
  useAlertSettings,
  type AlertSettingsProps,
} from "@tiledev/sdk-shopify";
import { useLL } from "./LiveLayerProvider";
import { showToast } from "./ToastProvider";

/**
 * SDK alert copy and cart rules from the Live Layer, and the toast every SDK event raises.
 * The SDK owns the paths and rules (published copy overrides the default, a cleared field
 * silences that alert); this only reads the two values and supplies the toast. Must sit inside
 * `LiveLayerProvider`.
 */
export function useShopifyAlerts(): AlertSettingsProps {
  const alerts = useLL<unknown>(ALERT_SETTINGS_PATH);
  const maxLineItems = useLL<unknown>(MAX_LINE_ITEMS_SETTING_PATH);
  return useAlertSettings({ alerts, maxLineItems, show: showToast });
}
