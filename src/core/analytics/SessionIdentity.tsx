import AsyncStorage from "@react-native-async-storage/async-storage";
import { registerAppUser } from "@tiledev/sdk-analytics-apptile";
import { useCustomer } from "@tiledev/sdk-shopify";
import { onesignal } from "@tiledev/sdk-tile-notification";
import { useEffect, useRef } from "react";
import { ANALYTICS } from "@/config";
import { setCartHoldCustomer } from "@/core/services/cartHold";
import { waitForTrackingAnswer } from "@/core/services/trackingPermission";
import { useAnalytics } from "@/core/providers/AnalyticsProvider";
import { captureWarning } from "@/core/utils/log";
import { identifyUser, resetUser } from "@tiledev/sdk-app-monitoring";

/**
 * Who this session belongs to, for the tools that need it:
 *
 * - Monitoring: the customer on the replay session, so it is searchable by who it was, and their
 *   id on crash reports.
 * - Analytics: the customer's traits on the install id (`identifyInstall`, sdk-analytics-apptile). The
 *   OneSignal adapter turns them into the push `external_id`, so automations can reach a customer who
 *   signed in before subscribing.
 * - Apptile's app users: the customer registered with Apptile (`registerAppUser`, sdk-analytics-apptile
 *   0.6), which tags them `APPTILE_MOBILE_APP_USER` in the store's Shopify admin. With analytics only,
 *   and like all of analytics, once the App Tracking Transparency question is answered (the analytics
 *   identity waits in its adapters: `sendAfterTrackingAnswer`).
 *
 * On sign-out the first two are cleared, and the install keeps reporting as itself. At launch, once the
 * stored session is checked and nobody is signed in, OneSignal is told so (`noShopperSignedIn`,
 * sdk-tile-notification 0.7.0): a login left from a session that ended while the app was closed is logged
 * out, so this device gets nobody's pushes. Renders nothing; must sit inside `ShopifyProvider` and
 * `AnalyticsProvider`.
 */
export function SessionIdentity() {
  const { customer, loggedIn, restoring } = useCustomer();
  const analytics = useAnalytics();
  const wasSignedIn = useRef(false);
  const checkedAtLaunch = useRef(false);

  // Once a launch: the stored session checked, nobody signed in.
  useEffect(() => {
    if (restoring || checkedAtLaunch.current) return;
    checkedAtLaunch.current = true;
    if (!loggedIn) void onesignal.noShopperSignedIn().catch((error: unknown) => captureWarning(error, { at: "SessionIdentity.noShopperSignedIn" }));
  }, [restoring, loggedIn]);

  useEffect(() => {
    // Cart Hold's ledger rows name the signed-in customer; anonymous otherwise.
    setCartHoldCustomer(loggedIn && customer ? { id: customer.id, email: customer.email } : null);
    if (loggedIn && customer) {
      wasSignedIn.current = true;
      const name = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim() || undefined;
      identifyUser(customer.id, {
        name,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        customerId: customer.id,
        acceptsMarketing: customer.acceptsMarketing,
      });
      analytics.identifyInstall({
        customerId: customer.id,
        email: customer.email,
        firstName: customer.firstName ?? undefined,
        lastName: customer.lastName ?? undefined,
      });
      // Whenever a customer is here, not on sign-in alone, so a session restored at launch is registered
      // too. The SDK sends once per customer per install (its mark on the phone, old Amore's key), and
      // marks only on a 2xx. Not awaited; a failure is a warning, tried again the next time this runs.
      if (ANALYTICS.enabled) {
        const customerId = customer.id;
        void waitForTrackingAnswer()
          .then(() => registerAppUser({ appId: ANALYTICS.apptileAppId, customerId, storage: AsyncStorage }))
          .then(({ error }) => {
            if (error) captureWarning(error, { at: "SessionIdentity.registerAppUser" });
          });
      }
      return;
    }
    if (!loggedIn && wasSignedIn.current) {
      wasSignedIn.current = false;
      resetUser();
      analytics.reset();
      analytics.identifyInstall();
    }
  }, [analytics, loggedIn, customer]);

  return null;
}
