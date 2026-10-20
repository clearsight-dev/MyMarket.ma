import { useFocusEffect, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { captureError } from "@tiledev/sdk-app-monitoring";
import { useCartPage, useCartStoreCredit, useCheckout } from "@tiledev/sdk-shopify";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CartLineList01,
  CartOrderNote01,
  CartStoreCredit01,
  CartSummaryBar01,
  EmptyState01,
  type CartLineList01Props,
  type CartOrderNote01Props,
  type CartStoreCredit01Props,
  type CartSummaryBar01Props,
  type EmptyState01Props,
} from "@/components/modules";
import { useLL, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`cartItems.tile<N>`).
// Amore's empty cart: the icon in its circle, a title and a line, a rounded button (2026-10-05).
const EMPTY: EmptyState01Props = {
  icon: "cart-outline",
  title: "Your cart is empty",
  message: "Once you add something it shows up here, ready when you are.",
  actionLabel: "Start Shopping",
};
// Amore's pre-order plan is "Pre-authorize": checkout takes nothing, and the price is charged when the
// order ships. The pill says the first ({amount}: $0.00), the note the second (decided 2026-10-05, Head
// of Engineering: "Pre-Authorized at $0 / Pay $<amount> when it ships").
const LINES: Partial<CartLineList01Props> = {
  preOrderLabel: "Pre-Authorized at {amount}",
  preOrderNote: "Pay {amount} when it ships",
};
const NOTE: Partial<CartOrderNote01Props> = {};
const STORE_CREDIT: Partial<CartStoreCredit01Props> = {};
const SUMMARY: Partial<CartSummaryBar01Props> = {};

type CartItemsRoute = RouteProp<{ CartItems: { expired?: boolean } | undefined }, "CartItems">;

/**
 * The Cart tab: sdk-shopify's `useCartPage` (0.14) and `useCartStoreCredit` (0.15), their fields passed
 * straight to the tiles, which take the SDK's types and format them ("Way 1", decided 2026-10-13, Head
 * of Engineering). The cart's rules (oldest-first lines, + on a reserved line adding a line of its own,
 * prizes, pre-orders, the summary's figures, the reservation re-reads, checkout's checks and its events)
 * are the SDK's, with Cart Hold's and live selling's cart extensions (src/core/services/cartExtensions.ts,
 * App.tsx); so is store credit (Tile Credit: the balance read again each visit, a pre-order line
 * blocking it, the amount it opens with, its words and toasts, `settings.alerts.storeCredit`). Cart
 * Assist syncs on each visit by itself (sdk-apptile-cart-sync 0.7's `cart:viewed`). Here: the Live
 * Layer and the routes (`checkoutRoutes`).
 */
export default function CartItems() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { expired } = useRoute<CartItemsRoute>().params ?? {};
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  const cart = useCartPage({
    // Shopify lists the newest line first; the Cart shows the oldest first, so a line added here lands at
    // the bottom and the list stays where the shopper is (decided 2026-10-09, Head of Engineering).
    lineOrder: "oldestFirst",
    appDiscountCode: useLL<string>(["settings", "cart", "appDiscountCode"]),
    onError: captureError,
  });
  // viewCart (and Cart Assist's sync) on every visit.
  useFocusEffect(cart.viewed);
  const credit = useCartStoreCredit();
  // The balance read again on every visit (old Amore's ENG-610).
  useFocusEffect(credit.viewed);
  const checkout = useCheckout({
    onReady: () => nav.navigate("Checkout"),
    onLapsedHold: () => nav.navigate("Cart", { screen: "CartItems", params: { expired: true } }),
  });

  const empty = useLLGroup(["cartItems", "tile1"], EMPTY);
  const lines = useLLGroup(["cartItems", "tile2"], LINES);
  const note = useLLGroup(["cartItems", "tile3"], NOTE);
  const storeCredit = useLLGroup(["cartItems", "tile4"], STORE_CREDIT);
  const summary = useLLGroup(["cartItems", "tile5"], SUMMARY);
  const hasLines = cart.lines.length > 0;

  // The order note's keyboard on Android. Android draws edge to edge (Expo 54), so its window no longer
  // shrinks for the keyboard, and the note at the list's foot sat under it (2026-10-16). Here the screen
  // makes the room, as the Live screen does for its comment box; on iOS the list lifts the note with its
  // own insets (CartLineList01), so this stays off there. KeyboardAvoidingView measures itself in its
  // parent but the keyboard in the window, so it's told where this screen starts in the window (under the
  // header and the Cart's tabs), less the safe area the summary bar already keeps clear.
  const rootRef = useRef<View>(null);
  const [screenTop, setScreenTop] = useState(0);
  const measureScreenTop = () => rootRef.current?.measureInWindow((_x, y) => setScreenTop(y));

  return (
    <View ref={rootRef} onLayout={measureScreenTop} style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        testID="keyboard-room"
        enabled={Platform.OS === "android"}
        behavior="padding"
        keyboardVerticalOffset={screenTop - insets.bottom}
        style={styles.root}
      >
        <EmptyState01
          llPath="cartItems.tile1"
          {...empty}
          visible={cart.status === "empty"}
          onAction={() => nav.navigate("Tabs", { screen: "Home" })}
        />
        <CartLineList01
          llPath="cartItems.tile2"
          {...lines}
          lines={cart.lines}
          loading={cart.status === "loading"}
          hidden={cart.status === "empty"}
          scrollToLineId={cart.justAddedLineId}
          onIncrease={cart.increase}
          onDecrease={cart.decrease}
          onRemove={cart.remove}
          onOpenProduct={(handle) => nav.navigate("Product", { handle })}
        >
          <CartOrderNote01 llPath="cartItems.tile3" {...note} hidden={!hasLines} note={cart.note.value} onSave={cart.note.save} />
        </CartLineList01>
        <CartStoreCredit01
          llPath="cartItems.tile4"
          {...storeCredit}
          hidden={!hasLines}
          status={credit.status}
          balance={credit.balance}
          applied={credit.applied}
          errorText={credit.errorMessage}
          disabledNote={credit.blockedMessage}
          suggestedAmount={credit.suggestedAmount}
          onApply={credit.apply}
          onRemove={credit.remove}
        />
        <CartSummaryBar01
          llPath="cartItems.tile5"
          {...summary}
          hidden={!hasLines}
          amounts={cart.amounts}
          checkingOut={cart.checkout.starting}
          checkoutDisabled={!hasLines}
          onCheckout={() => void checkout.follow(cart.checkout.start())}
          expiredVisible={!!expired}
          onCloseExpired={() => nav.setParams({ expired: undefined })}
          bottomInset={insets.bottom}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
