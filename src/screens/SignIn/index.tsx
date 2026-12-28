import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useSignInPage, type AuthMethod } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  PasswordSignIn01,
  ShopifySignIn01,
  type PasswordSignIn01Props,
  type ShopifySignIn01Props,
} from "@/components/modules";
import { useKeyboardHeight } from "@/core/hooks/useKeyboardHeight";
import { SheetSlide, ToastHost, useLLGroup, useSheetSlide } from "@/core/providers";

type SignInRoute = RouteProp<{ SignIn: { method: AuthMethod } }, "SignIn">;

/**
 * The Sign In page: email and password, or Shopify's sign-in page inside the app, whichever the app
 * uses (`settings.auth.method`, `settings.auth.signInSurface`), over the screen it opened from. One
 * page any screen opens through sdk-shopify's `useSignIn` (decided 2026-10-04, Head of Engineering:
 * docs/ARCHITECTURE.md §6.2 rule 13); it replaced the two sign-in sheet tiles each screen placed.
 * Both tiles are always in the JSX, the other method's hidden, so the dashboard lists both.
 *
 * sdk-shopify's `useSignInPage` (0.15, "Way 1"): signing in closes the page, back to where the shopper
 * was, as do the close button, the backdrop and Android's back. The email and names last typed come
 * back on the next opening (never the password). Shopify's page is one attempt per opening, cancelled
 * if the page closes first; one that can't start says so (the SDK's `auth.couldNotReachStore`) and closes.
 */
export default function SignIn() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { method } = useRoute<SignInRoute>().params;
  const close = () => nav.goBack();
  const slide = useSheetSlide();
  const page = useSignInPage({ method, onDone: close });

  const passwordSignIn = useLLGroup<PasswordSignIn01Props>(["signIn", "tile1"]);
  const shopifySignIn = useLLGroup<ShopifySignIn01Props>(["signIn", "tile2"]);

  // The email and password sheet stays above the keyboard on Android too. PasswordSignIn01 avoids it on iOS
  // only, counting on Android's window to shrink for the keyboard; drawn edge to edge (Expo 54) the window no
  // longer does, and the sheet sat behind it. Android only here, so iOS isn't lifted twice.
  // The room is Reanimated's keyboard height (`useKeyboardHeight`: 0 on iOS and while closed), not React
  // Native's `KeyboardAvoidingView`, whose "hidden" on Android leaves the page short by about the system
  // bars (read in React Native 0.81's code; ENG-575's note in CartItems), so the sheet floated mid-screen
  // after the keyboard went (DEL-4085). Unverified on a device.
  const keyboardHeight = useKeyboardHeight();
  return (
    <SheetSlide slide={slide}>
    <View style={[styles.root, { paddingBottom: keyboardHeight }]} testID="sign-in-root">
      <PasswordSignIn01
        llPath="signIn.tile1"
        {...passwordSignIn}
        hidden={method !== "password"}
        busy={page.password.busy}
        rememberedDetails={page.password.rememberedDetails}
        onDetailsChange={page.password.rememberDetails}
        onSignIn={page.password.signIn}
        onSignUp={page.password.signUp}
        onResetPassword={page.password.resetPassword}
        onClose={() => slide.away(close)}
        bottomInset={insets.bottom}
      />
      <ShopifySignIn01
        llPath="signIn.tile2"
        {...shopifySignIn}
        hidden={method !== "shopify"}
        url={page.shopify.url}
        isCallback={page.shopify.isCallback}
        callbackScheme={page.shopify.callbackScheme}
        onCallback={page.shopify.finish}
        onClose={close}
        topInset={insets.top}
      />
      {/* The page's own toast surface: the store's answers (a wrong password) land here. */}
      <ToastHost />
    </View>
    </SheetSlide>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "transparent" },
});
