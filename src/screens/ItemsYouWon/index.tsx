import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { DefaultEvents } from "@tiledev/sdk-analytics-core";
import { useItemsYouWonPage } from "@tiledev/sdk-apptile-live-selling";
import { useCustomer, useSignIn, type Product } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AuctionWinsList01,
  CartSummaryBar01,
  EmptyState01,
  type AuctionWinsList01Props,
  type CartSummaryBar01Props,
  type EmptyState01Props,
} from "@/components/modules";
import { showToast, useAnalytics, useLLGroup, useTheme } from "@/core/providers";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own. Each state has a
// title, words and a button, as the Cart's empty state (ENG-955, 2026-10-22).
const SIGNED_OUT: EmptyState01Props = {
  title: "Your wins",
  message: "Sign in to see the items you've won.",
  actionLabel: "Sign In",
};
const NOTHING_WON: EmptyState01Props = {
  title: "No wins yet",
  message: "Items you win in a live show or auction show up here.",
  actionLabel: "Start Shopping",
};

/**
 * The Items You Won tab: what the shopper won in live shows and hasn't paid for, with its own checkout
 * bar (the sum of the bids).
 *
 * sdk-apptile-live-selling's `useItemsYouWonPage` (0.11, "Way 1"; the wins from every show, production's
 * DEL-2569): signed out, the sign-in prompt (the winner's record is on the Customer Account API);
 * nothing won, the empty state, both in the Cart's empty-state look (`EmptyState01`'s own: the icon in
 * its grey circle, a bold title, words and a button; ENG-955, decided 2026-10-22); each visit and a pull read the wins again. Checkout builds a cart of its
 * own for the wins (each at its bid, prizes free), reports `initiateCheckout` with production's
 * `source: "auctionWins"`, and opens the Checkout page on that cart's link.
 */
export default function ItemsYouWon() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const customer = useCustomer();
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });
  const wins = useItemsYouWonPage<Product>({
    signedIn: customer.loggedIn,
    restoring: customer.restoring,
    onCheckoutStarted: (checkout) => analytics.track(DefaultEvents.INITIATE_CHECKOUT, { ...checkout, source: "auctionWins" }),
    // The Checkout page, on the wins' own link: production's `checkoutUrl` override.
    onCheckoutReady: ({ checkoutUrl }) => nav.navigate("Checkout", { checkoutUrl, source: "auctionWins" }),
    onCheckoutFailed: (message) => showToast(message, "error"),
  });
  useFocusEffect(wins.viewed);
  const hasWins = wins.rows.length > 0;
  const signedOut = useLLGroup(["itemsYouWon", "tile1"], SIGNED_OUT);
  const nothingWon = useLLGroup(["itemsYouWon", "tile2"], NOTHING_WON);
  const winsList = useLLGroup<Partial<AuctionWinsList01Props>>(["itemsYouWon", "tile3"]);
  const summary = useLLGroup<Partial<CartSummaryBar01Props>>(["itemsYouWon", "tile4"]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <EmptyState01 llPath="itemsYouWon.tile1" {...signedOut} visible={wins.status === "signedOut"} onAction={() => void signIn.start()} />
      <EmptyState01
        llPath="itemsYouWon.tile2"
        {...nothingWon}
        visible={wins.status === "empty"}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      <AuctionWinsList01
        llPath="itemsYouWon.tile3"
        {...winsList}
        hidden={wins.status === "signedOut" || wins.status === "empty"}
        rows={wins.rows}
        loading={wins.status === "loading"}
        error={wins.status === "failed"}
        onRetry={wins.refresh}
        refreshing={wins.refreshing}
        onRefresh={wins.refresh}
        onPressRow={({ id }) => {
          // This app's adapter carries the Shopify product (`raw`): its page opens.
          const product = wins.rows.find((won) => won.id === id)?.product.raw;
          if (product) nav.navigate("Product", { handle: product.handle });
        }}
      />
      <CartSummaryBar01
        llPath="itemsYouWon.tile4"
        {...summary}
        hidden={!hasWins}
        // The sum of the bids, in the cart bar's shape (sdk-shopify's `CartAmountsDueNow`): nothing comes off.
        amounts={{ subtotalNow: wins.total, orderDiscount: null, orderDiscountCodes: [], storeCredit: null, totalNow: null }}
        checkingOut={wins.checkingOut}
        checkoutDisabled={!hasWins}
        onCheckout={wins.checkout}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
