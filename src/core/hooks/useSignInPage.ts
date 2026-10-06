import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCustomer, type SignInAttempt } from "@tiledev/sdk-shopify";
import { useEffect, useRef, useState } from "react";
import type { PasswordSignIn01Props, ShopifySignIn01Props, SignInDetails } from "@/components/modules";
import { showToast } from "@/core/providers";

const COPY = {
  signInFailed: "Couldn't reach the store. Check your connection and try again.",
};

/**
 * The email and names the shopper last typed, for the next opening (never the password): kept for
 * the app's session, as the sheet kept them while its screen stayed mounted (decided 2026-10-04).
 */
let rememberedDetails: SignInDetails | undefined;

/** Which sign-in the page shows: `useSignIn` opens it with the app's method. */
export type SignInMethod = "password" | "shopify";

/**
 * Everything the Sign In page wires, so the screen stays plain tiles. The page shows one of two tiles
 * (the other is hidden): email and password, or Shopify's sign-in page in a web view. Signing in
 * closes the page, back to where the shopper was; so do the close button, the backdrop and Android's
 * back button.
 *
 * Shopify's page: one sign-in attempt per opening, started when the page opens and cancelled if the
 * page closes before it finishes. If it can't start (no connection), the page says so in a toast and
 * closes.
 */
export function useSignInPage(method: SignInMethod) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const customer = useCustomer();
  const close = () => nav.goBack();

  const [attempt, setAttempt] = useState<SignInAttempt | null>(null);
  const finished = useRef(false);
  const { startSignIn } = customer;
  useEffect(() => {
    if (method !== "shopify") return;
    let started: SignInAttempt;
    try {
      started = startSignIn();
    } catch (error) {
      console.warn("[useSignInPage] sign-in failed to start", error);
      showToast(COPY.signInFailed, "error");
      nav.goBack();
      return;
    }
    setAttempt(started);
    return () => {
      if (!finished.current) started.cancel();
    };
    // One attempt per opening: only the method starts it.
  }, [method]);

  const password: Pick<
    PasswordSignIn01Props,
    "hidden" | "busy" | "onClose" | "onSignIn" | "onSignUp" | "onResetPassword" | "rememberedDetails" | "onDetailsChange"
  > = {
    hidden: method !== "password",
    rememberedDetails,
    onDetailsChange: (details) => {
      rememberedDetails = details;
    },
    busy: customer.loading,
    onClose: close,
    onSignIn: async (email, passwordTyped) => {
      const ok = await customer.login(email, passwordTyped);
      if (ok) close();
      return ok;
    },
    onSignUp: async (input) => {
      const ok = await customer.signup(input);
      if (ok) close();
      return ok;
    },
    onResetPassword: customer.recoverPassword,
  };

  const shopify: Pick<ShopifySignIn01Props, "hidden" | "url" | "isCallback" | "callbackScheme" | "onCallback" | "onClose"> = {
    hidden: method !== "shopify",
    url: attempt?.url,
    isCallback: attempt?.isCallback,
    callbackScheme: attempt ? attempt.redirectUri.slice(0, attempt.redirectUri.indexOf("://")) : null,
    // A failure throws to the tile, which shows its network error in place of the page.
    onCallback: async (url) => {
      if (!attempt) return;
      await attempt.finish(url);
      finished.current = true;
      close();
    },
    onClose: close,
  };

  return { password, shopify };
}
