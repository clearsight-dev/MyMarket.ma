import { useRoute, type RouteProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  PasswordSignIn01,
  ShopifySignIn01,
  type PasswordSignIn01Props,
  type ShopifySignIn01Props,
} from "@/components/modules";
import { useSignInPage, type SignInMethod } from "@/core/hooks/useSignInPage";
import { ToastHost, useLLGroup } from "@/core/providers";

// Live Layer defaults, one per tile instance (`signIn.tile<N>`).
const PASSWORD_SIGN_IN: PasswordSignIn01Props = {};
const SHOPIFY_SIGN_IN: ShopifySignIn01Props = {};

type SignInRoute = RouteProp<{ SignIn: { method: SignInMethod } }, "SignIn">;

/**
 * The Sign In page: email and password, or Shopify's sign-in page inside the app, whichever the app
 * uses (`settings.auth.method`, `settings.auth.signInSurface`), over the screen it opened from. One
 * page any screen opens with `useSignIn().start()` (decided 2026-10-04, Head of Engineering:
 * docs/ARCHITECTURE.md §6.2 rule 13); it replaced the two sign-in sheet tiles each screen placed.
 * Both tiles are always in the JSX, the other method's hidden, so the dashboard lists both. Wiring is
 * `useSignInPage`.
 */
export default function SignIn() {
  const insets = useSafeAreaInsets();
  const { method } = useRoute<SignInRoute>().params;
  const page = useSignInPage(method);

  const passwordSignIn = useLLGroup(["signIn", "tile1"], PASSWORD_SIGN_IN);
  const shopifySignIn = useLLGroup(["signIn", "tile2"], SHOPIFY_SIGN_IN);

  return (
    <View style={styles.root}>
      <PasswordSignIn01 llPath="signIn.tile1" {...passwordSignIn} {...page.password} bottomInset={insets.bottom} />
      <ShopifySignIn01 llPath="signIn.tile2" {...shopifySignIn} {...page.shopify} topInset={insets.top} />
      {/* The page's own toast surface: the store's answers (a wrong password) land here. */}
      <ToastHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "transparent" },
});
