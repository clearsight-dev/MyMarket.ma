import { useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCustomer, useSignIn } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useRef } from "react";

/** The app's latest ask to sign in, whichever screen made it: an older one that was closed never runs later. */
let latestAsk = 0;

/**
 * Anything that needs a signed-in shopper, as in Leziter: signed in, it runs at once; signed out, sign-in opens over
 * the page the shopper is on, and once they are back on it signed in, what they asked for goes on (the orders open, the
 * product is on their list). Closing sign-in leaves them where they were. Every place that starts a sign-in uses it.
 */
export function useRequireSignIn({ showsFailure = false }: { showsFailure?: boolean } = {}) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const focused = useIsFocused();
  const { loggedIn } = useCustomer();
  // A sign-in that can't open or reach the store says so: the SDK's alert, unless the screen shows it itself (`failed`).
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }), alertOnFailure: showsFailure ? undefined : true });
  const pending = useRef<{ ask: number; action: () => void } | null>(null);

  useEffect(() => {
    const asked = pending.current;
    // On the sign-in page the shopper isn't back yet: the page closes first, then this goes on.
    if (!loggedIn || !focused || !asked) return;
    pending.current = null;
    if (asked.ask === latestAsk) asked.action();
  }, [loggedIn, focused]);

  const { start } = signIn;
  const requireSignIn = useCallback(
    (action?: () => void) => {
      if (loggedIn) {
        action?.();
        return;
      }
      latestAsk += 1;
      pending.current = action ? { ask: latestAsk, action } : null;
      void start();
    },
    [loggedIn, start],
  );

  return { requireSignIn, loggedIn, signingIn: signIn.signingIn, failed: signIn.failed };
}
