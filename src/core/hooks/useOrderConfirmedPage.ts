import { StackActions, useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCustomer, useLatestOrderSince } from "@tiledev/sdk-shopify";
import { useCallback } from "react";
import { BackHandler } from "react-native";

/**
 * Everything Order Confirmed wires.
 *
 * - **The order's number and the confirmation email,** for a signed-in shopper only (a guest's checkout
 *   email isn't known here), as production. The number is the customer's newest order, shown only when
 *   it was placed after the checkout opened (`checkoutOpenedAt`, with 2 minutes' leeway for the phone's
 *   clock): sdk-shopify's `useLatestOrderSince` (SDK move 6, 2026-10-06). Production showed whatever was
 *   newest, which could be the order before when Shopify hadn't listed the new one yet; here the newest
 *   is read again after 3 and 8 seconds, and the page shows no number rather than a wrong one.
 * - **Continue Shopping** goes back to Home, dropping the pages under this one (the cart, the product).
 *   Production replaced this page with a new Home on top of them, so Back from Home led to an empty cart.
 * - **Android's back button** does the same. Production meant to block it but didn't, so it went back
 *   to the empty cart. The iOS swipe is off in the navigator.
 */
export function useOrderConfirmedPage(params: { checkoutOpenedAt?: number } = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const customer = useCustomer();
  // Null until Shopify lists the order placed since checkout opened, and when signed out.
  const { order } = useLatestOrderSince(params.checkoutOpenedAt);

  const continueShopping = useCallback(() => nav.dispatch(StackActions.popTo("Tabs", { screen: "Home" })), [nav]);

  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener("hardwareBackPress", () => {
        continueShopping();
        return true;
      });
      return () => listener.remove();
    }, [continueShopping]),
  );

  return {
    confirmation: {
      orderNumber: customer.loggedIn && order ? order.name.replace(/^#/, "") : null,
      email: customer.loggedIn ? customer.customer?.email ?? null : null,
      onContinue: continueShopping,
    },
  };
}
