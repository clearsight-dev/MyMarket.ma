import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCustomer } from "@tiledev/sdk-shopify";
import { useState } from "react";
import { useSignInSurface } from "@/core/providers/useShopifyAuth";

export interface SignIn {
  /**
   * Starts the sign-in the app offers now (`settings.auth.method`): Shopify's sign-in in the system
   * sheet, or the Sign In page (`SignIn`) for Shopify's page inside the app
   * (`settings.auth.signInSurface`) or for email and password.
   */
  start: () => Promise<void>;
  /** The system sheet is open. */
  signingIn: boolean;
  /** The last system-sheet sign-in couldn't reach the store. Cleared by the next start. */
  failed: boolean;
}

/**
 * Signing in from any screen: Account's Sign In and the waitlist button on the product and variant
 * pages. The sign-in itself is sdk-shopify's (`useCustomer`); this chooses where it happens. The
 * system sheet is the OS's; the other two are the Sign In page, a screen of its own every screen
 * opens (docs/ARCHITECTURE.md §6.2 rule 13, decided 2026-10-04), wired by `useSignInPage`.
 */
export function useSignIn(): SignIn {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const customer = useCustomer();
  const surface = useSignInSurface();
  const [signingIn, setSigningIn] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = async () => {
    setFailed(false);
    if (customer.method === "password") {
      nav.navigate("SignIn", { method: "password" });
      return;
    }
    if (surface === "webview") {
      nav.navigate("SignIn", { method: "shopify" });
      return;
    }
    setSigningIn(true);
    try {
      await customer.signIn();
    } catch (error) {
      console.warn("[useSignIn] sign-in failed", error);
      setFailed(true);
    } finally {
      setSigningIn(false);
    }
  };

  return { start, signingIn, failed };
}
