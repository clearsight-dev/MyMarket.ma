import { useFocusEffect, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { captureError } from "@tiledev/sdk-app-monitoring";
import { useCart, useCartPage, useCartStoreCredit, useCheckout } from "@tiledev/sdk-shopify";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, type HostInstance } from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CartLineList01,
  CartOrderNote01,
  CartStoreCredit01,
  CartSummaryBar01,
  EmptyState01,
  FreeShippingBar01,
  type CartLineList01Props,
  type CartOrderNote01Props,
  type CartStoreCredit01Props,
  type CartSummaryBar01Props,
  type EmptyState01Props,
  type FreeShippingBar01Props,
} from "@/components/modules";
import { withLineDiscounts } from "@/components/modules/CartLineList01/lineDiscounts";
import { useKeyboardHeight } from "@/core/hooks/useKeyboardHeight";
import { useLL, useLLGroup, useTheme } from "@/core/providers";
import { freeShippingAmount, useFreeShippingWindow, type FreeShippingWindow as FreeShippingWindowState } from "./freeShipping";

type CartItemsRoute = RouteProp<{ CartItems: { expired?: boolean } | undefined }, "CartItems">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const EMPTY: EmptyState01Props = {
  title: "Your cart is empty",
  message: "Once you add something it shows up here, ready when you are.",
  actionLabel: "Start Shopping",
};

/**
 * The shopper's 24-hour free-shipping window, read only when the Live Layer's `windowEnabled` is on (default off). The
 * tags hook is mounted only on that path: sdk-shopify's `useCustomerTags` reads the tags on sign-in whether or not it is
 * `active`, so a screen that merely passed `active: false` would still read them. Off, neither read runs (the hook's own,
 * nor `useFreeShippingWindow`'s explicit `refresh()`), the shopper is untagged and "tags unknown" never hides the bar.
 */
function FreeShippingWindow({ enabled, children }: { enabled: boolean; children: (state: FreeShippingWindowState) => ReactNode }) {
  return enabled ? <ReadFreeShippingWindow>{children}</ReadFreeShippingWindow> : <>{children("untagged")}</>;
}

function ReadFreeShippingWindow({ children }: { children: (state: FreeShippingWindowState) => ReactNode }) {
  return <>{children(useFreeShippingWindow())}</>;
}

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
  // A failed Apply, Remove or balance read shows only in the sheet; report it with the cart's state (SUP-1046).
  const { cart: shopifyCart } = useCart();
  useEffect(() => {
    if (!credit.error) return;
    captureError(credit.error, {
      at: "storeCredit",
      code: credit.error.code,
      status: credit.status,
      cartId: shopifyCart?.id ?? null,
      cartCountry: shopifyCart?.buyerIdentity?.countryCode ?? null,
      cartGiftCards: shopifyCart?.appliedGiftCards?.map((card) => card.lastCharacters) ?? [],
      cartLines: shopifyCart?.lines?.length ?? 0,
    });
  }, [credit.error]); // eslint-disable-line react-hooks/exhaustive-deps
  const checkout = useCheckout({
    onReady: () => nav.navigate("Checkout"),
    onLapsedHold: () => nav.navigate("Cart", { screen: "CartItems", params: { expired: true } }),
  });

  const empty = useLLGroup(["cartItems", "tile1"], EMPTY);
  const lines = useLLGroup<Partial<CartLineList01Props>>(["cartItems", "tile2"]);
  const note = useLLGroup<Partial<CartOrderNote01Props>>(["cartItems", "tile3"]);
  const storeCredit = useLLGroup<Partial<CartStoreCredit01Props>>(["cartItems", "tile4"]);
  const summary = useLLGroup<Partial<CartSummaryBar01Props>>(["cartItems", "tile5"]);
  const freeShipping = useLLGroup<Partial<FreeShippingBar01Props>>(["cartItems", "tile6"]);
  const hasLines = cart.lines.length > 0;

  // The order note's keyboard on Android. Android draws edge to edge (Expo 54), so its window no longer
  // shrinks for the keyboard, and the note at the list's foot sat under it (2026-10-16). Here the screen
  // makes the room, as the Live screen does for its comment box; on iOS the list lifts the note with its
  // own insets (CartLineList01), so there is none there.
  // - The keyboard's height is Reanimated's (`useKeyboardHeight`, ENG-575, 2026-10-19), not React
  //   Native's events through KeyboardAvoidingView: those never tell of Gboard's taller emoji, GIF and
  //   clipboard panels, which then covered the note, and their "hidden" left the screen short by about
  //   the status bar (read in React Native 0.81's code). Closed is 0.
  // - That height is measured up from the window's foot, so the room is what it covers of this screen:
  //   less any window under the screen's own foot (measured in the window on layout; the app's root view
  //   fills the window), less the safe area the summary bar already keeps clear.
  // - Only while the order note is being written (the Cart's one field): the keyboard can still read as
  //   up after another screen's field (the Live screen's comment box under the Cart), and that room
  //   stayed as white space under the summary with the list squeezed above it (ENG-981, ENG-969 #5;
  //   since 2026-10-19).
  const [noteEditing, setNoteEditing] = useState(false);
  const keyboardHeight = useKeyboardHeight();
  const windowFrame = useSafeAreaFrame();
  const rootRef = useRef<HostInstance>(null);
  const [screenFoot, setScreenFoot] = useState<number | null>(null);
  const measureScreenFoot = () => rootRef.current?.measureInWindow((_x, y, _width, height) => setScreenFoot(y + height));
  const windowFoot = windowFrame.y + windowFrame.height;
  const windowUnderScreen = Math.max(0, windowFoot - (screenFoot ?? windowFoot));
  const keyboardRoom = Platform.OS === "android" && noteEditing ? Math.max(0, keyboardHeight - windowUnderScreen - insets.bottom) : 0;

  return (
    <View
      ref={rootRef}
      testID="keyboard-room"
      onLayout={measureScreenFoot}
      style={[styles.root, { backgroundColor: theme.colors.background, paddingBottom: keyboardRoom }]}
    >
      <EmptyState01
        llPath="cartItems.tile1"
        {...empty}
        visible={cart.status === "empty"}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      <FreeShippingWindow enabled={freeShipping.windowEnabled === true}>
        {(freeShippingWindow) => (
          <FreeShippingBar01
            llPath="cartItems.tile6"
            {...freeShipping}
            hidden={cart.status === "empty" || !hasLines || freeShippingWindow === "unknown"}
            amount={freeShippingAmount(cart.cart)}
            inWindow={freeShippingWindow === "tagged"}
          />
        )}
      </FreeShippingWindow>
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
        <CartOrderNote01
          llPath="cartItems.tile3"
          {...note}
          hidden={note.hidden === true || !hasLines}
          note={cart.note.value}
          onSave={cart.note.save}
          onEditingChange={setNoteEditing}
        />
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
        amounts={withLineDiscounts(cart.amounts, cart.lines.map((cartLine) => cartLine.line))}
        checkingOut={cart.checkout.starting}
        checkoutDisabled={!hasLines}
        onCheckout={() => void checkout.follow(cart.checkout.start())}
        expiredVisible={!!expired}
        onCloseExpired={() => nav.setParams({ expired: undefined })}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
