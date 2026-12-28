import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { captureError } from "@tiledev/sdk-app-monitoring";
import { useCartPage, useCartStoreCredit, useCheckout } from "@tiledev/sdk-shopify";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CartLineList01,
  CartCoupon01,
  CartOrderNote01,
  CartStoreCredit01,
  CartSummaryBar01,
  EmptyState01,
  type CartLineList01Props,
  type CartCoupon01Props,
  type CartOrderNote01Props,
  type CartStoreCredit01Props,
  type CartSummaryBar01Props,
  type EmptyState01Props,
} from "@/components/modules";
import { EmptyCartPicture } from "@/components/states";
import { useCartCoupon } from "@/core/hooks/useCartCoupon";
import { useKeyboardHeight } from "@/core/hooks/useKeyboardHeight";
import { useLL, useLLGroup, useTheme } from "@/core/providers";
import { saleSaving } from "@/core/services/cartSavings";
import { tabPage } from "@/navigation/tabPage";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const EMPTY: EmptyState01Props = {
  title: "Your cart is empty",
  message: "Once you add something it shows up here, ready when you are.",
  actionLabel: "Start Shopping",
};

const COUPON: CartCoupon01Props = {
  title: "Coupon code",
  placeholder: "Coupon code",
  applyLabel: "Apply",
  removeLabel: "Remove {code}",
  busyLabel: "Updating your coupon",
  notUsableText: "This coupon can't be used with this cart.",
  failedText: "We couldn't update your coupon. Try again.",
};

/**
 * The Cart: sdk-shopify's `useCartPage` (0.14) and `useCartStoreCredit` (0.15), their fields passed
 * straight to the tiles, which take the SDK's types and format them ("Way 1", decided 2026-10-13, Head
 * of Engineering). The cart's rules (oldest-first lines, pre-orders, the summary's figures, checkout's
 * checks and its events) are the SDK's; so is store credit (Tile Credit: the balance read again each visit, a pre-order line
 * blocking it, the amount it opens with, its words and toasts, `settings.alerts.storeCredit`). Cart
 * Assist syncs on each visit by itself (sdk-apptile-cart-sync 0.7's `cart:viewed`). Here: the Live
 * Layer and the routes (`checkoutRoutes`).
 */
export default function CartItems() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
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
  // The balance read again on every visit (ENG-610).
  useFocusEffect(credit.viewed);
  const checkout = useCheckout({ onReady: () => nav.navigate("Checkout") });

  const empty = useLLGroup(["cartItems", "tile1"], EMPTY);
  const lines = useLLGroup<Partial<CartLineList01Props>>(["cartItems", "tile2"]);
  const note = useLLGroup<Partial<CartOrderNote01Props>>(["cartItems", "tile3"]);
  const storeCredit = useLLGroup<Partial<CartStoreCredit01Props>>(["cartItems", "tile4"]);
  const summary = useLLGroup<Partial<CartSummaryBar01Props>>(["cartItems", "tile5"]);
  const couponWords = useLLGroup(["cartItems", "tile6"], COUPON);
  const coupon = useCartCoupon();
  const hasLines = cart.lines.length > 0;

  // The order note's keyboard on Android. Android draws edge to edge (Expo 54), so its window no longer
  // shrinks for the keyboard, and the note at the list's foot sat under it (2026-10-16). Here the screen
  // makes the room; on iOS the list lifts the note with its own insets (CartLineList01), so there is none
  // there.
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
  const rootRef = useRef<View>(null);
  const [screenFoot, setScreenFoot] = useState<number | null>(null);
  const measureScreenFoot = () => rootRef.current?.measureInWindow((_x, y, _width, height) => setScreenFoot(y + height));
  const windowFoot = windowFrame.y + windowFrame.height;
  const windowUnderScreen = Math.max(0, windowFoot - (screenFoot ?? windowFoot));
  // The coupon's field is pinned at the screen's foot, outside the list, so iOS needs the room too; its height comes
  // from React Native's own events there (`useKeyboardHeight` is Android's).
  const [couponEditing, setCouponEditing] = useState(false);
  const [iosKeyboard, setIosKeyboard] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const shown = Keyboard.addListener("keyboardWillShow", (event) => setIosKeyboard(event.endCoordinates.height));
    const gone = Keyboard.addListener("keyboardWillHide", () => setIosKeyboard(0));
    return () => {
      shown.remove();
      gone.remove();
    };
  }, []);
  const coveredBy = Platform.OS === "ios" ? (couponEditing ? iosKeyboard : 0) : noteEditing || couponEditing ? keyboardHeight : 0;
  const keyboardRoom = Math.max(0, coveredBy - windowUnderScreen - insets.bottom);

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
        illustration={<EmptyCartPicture />}
        visible={cart.status === "empty"}
        onAction={() => nav.navigate("Tabs", tabPage("Home"))}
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
        <CartOrderNote01
          llPath="cartItems.tile3"
          {...note}
          hidden={!hasLines}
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
      <CartCoupon01
        llPath="cartItems.tile6"
        {...couponWords}
        hidden={!hasLines}
        codes={coupon.codes}
        busyCode={coupon.busyCode}
        onApply={coupon.apply}
        onRemove={coupon.remove}
        onEditingChange={setCouponEditing}
      />
      <CartSummaryBar01
        llPath="cartItems.tile5"
        {...summary}
        hidden={!hasLines}
        amounts={cart.amounts}
        saleSaving={saleSaving(cart.lines)}
        checkingOut={cart.checkout.starting}
        // Off while a quantity or the coupon changes, or a line goes: the total isn't settled yet.
        checkoutDisabled={!hasLines || cart.lines.some((line) => line.busy) || coupon.busyCode !== null}
        onCheckout={() => void checkout.follow(cart.checkout.start())}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
