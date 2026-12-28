import { CheckoutKitPage } from "./CheckoutKitPage.native";
import { CheckoutWebPage } from "./CheckoutWebPage.native";
import type { CheckoutPageProps } from "./shared";

/** The checkout on a phone: Shopify's Checkout Kit sheet, or Shopify's page in a web view when the page turns the Kit off. */
export function CheckoutPage({ checkoutKit, ...page }: CheckoutPageProps) {
  return checkoutKit ? <CheckoutKitPage {...page} /> : <CheckoutWebPage {...page} />;
}
