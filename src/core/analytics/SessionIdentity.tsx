import { useCustomer } from "@tiledev/sdk-shopify";
import { useEffect, useRef } from "react";
import { setCartHoldCustomer } from "@/core/services/cartHold";
import { useAnalytics } from "@/core/providers/AnalyticsProvider";
import { identifyUser, resetUser } from "@tiledev/sdk-app-monitoring";

/**
 * Who this session belongs to, for the tools that need it (k-marie does this in AnalyticsBridge):
 *
 * - Monitoring: the customer on the replay session, so it is searchable by who it was, and their
 *   id on crash reports.
 * - Analytics: the customer's traits on the install id (`identifyInstall`, sdk-analytics-apptile). The
 *   OneSignal adapter turns them into the push `external_id`, so automations can reach a customer who
 *   signed in before subscribing.
 *
 * On sign-out both are cleared, and the install keeps reporting as itself. Renders nothing; must
 * sit inside `ShopifyProvider` and `AnalyticsProvider`.
 */
export function SessionIdentity() {
  const { customer, loggedIn } = useCustomer();
  const analytics = useAnalytics();
  const wasSignedIn = useRef(false);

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
