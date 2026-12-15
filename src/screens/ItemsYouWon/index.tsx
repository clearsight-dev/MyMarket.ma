import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { DefaultEvents } from "@tiledev/sdk-analytics-core";
import { useItemsYouWonPage } from "@tiledev/sdk-apptile-live-selling";
import {
  centsToMoney,
  configureTileCredit,
  redeemAndApplyToCart,
  useCartStoreCredit,
  useCustomer,
  useSignIn,
  type Money,
  type Product,
} from "@tiledev/sdk-shopify";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AuctionWinsList01,
  CartStoreCredit01,
  CartSummaryBar01,
  EmptyState01,
  type AuctionWinsList01Props,
  type CartStoreCredit01Props,
  type CartSummaryBar01Props,
  type EmptyState01Props,
} from "@/components/modules";
import { SHOPIFY, STORE_CREDIT } from "@/config";
import { showToast, useAnalytics, useLLGroup, useTheme } from "@/core/providers";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own. Each state has a
// title, words and a button, as the Cart's empty state (ENG-955, 2026-10-22).
const SIGNED_OUT: EmptyState01Props = {
  title: "Your wins",
  message: "Sign in to see the items you've won.",
  actionLabel: "Sign In",
};
/** Whole cents of a money amount. */
const centsOf = (money: Money | null | undefined) => Math.round((Number.parseFloat(money?.amount ?? "0") || 0) * 100);

/** Said when the chosen credit didn't go on the wins cart; the checkout opens anyway. */
const CREDIT_NOT_APPLIED = "Your store credit couldn't be applied. You can pay now, or go back and try again.";

/**
 * Puts `cents` of the shopper's Tile Credit on the wins cart: a new gift card, added to that cart with its
 * buyer kept. The hooks use their own clients, so the shared one `redeemAndApplyToCart` reads is set up here,
 * as theirs are (the store's service, the shopper's token). Throws when the credit didn't go on.
 */
async function applyCreditToCart(
  cartId: string,
  cents: number,
  customer: Pick<ReturnType<typeof useCustomer>, "loggedIn" | "getAccessToken" | "renewAccessToken">,
) {
  configureTileCredit({
    baseUrl: STORE_CREDIT?.tileCreditBaseUrl,
    getAccessToken: customer.getAccessToken,
    renewAccessToken: customer.renewAccessToken,
    shopDomain: SHOPIFY.storeDomain,
  });
  const customerAccessToken = customer.loggedIn ? await customer.getAccessToken().catch(() => null) : null;
  await redeemAndApplyToCart({
    cartId,
    amountCents: cents,
    idempotencyKey: cartId,
    reason: "Auction wins",
    ...(customerAccessToken ? { customerAccessToken } : {}),
  });
}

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
 *
 * Store credit (SUP-1096, as old Amore's wins tab had it): the Cart's panel, `CartStoreCredit01`, over the
 * summary. The wins cart exists only once checkout starts, so Apply here keeps the amount (no more than the
 * wins total and the balance) and the summary takes it off; checkout then puts it on the wins cart
 * (sdk-shopify's `redeemAndApplyToCart`, on the shared Tile Credit client set up just before; the cart id is
 * the redemption key, so a second tap can't mint a second card) before the Checkout page opens. A credit that doesn't go
 * on is said, and the checkout still opens: the shopper pays for what they won, and the credit stays theirs.
 */
export default function ItemsYouWon() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const customer = useCustomer();
  // A sheet that can't open or reach the store says so (the SDK's alert), as Product does (SUP-1013; AUTH-35 S2).
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }), alertOnFailure: true });
  const credit = useCartStoreCredit();
  // The balance read again on every visit, as the Cart's (old Amore's ENG-610).
  useFocusEffect(credit.viewed);
  /** The credit the shopper chose for the wins, in cents: it goes on the wins cart at checkout. */
  const [creditCents, setCreditCents] = useState<number | null>(null);
  const [applyingCredit, setApplyingCredit] = useState(false);
  const wins = useItemsYouWonPage<Product>({
    signedIn: customer.loggedIn,
    restoring: customer.restoring,
    onCheckoutStarted: (checkout) => analytics.track(DefaultEvents.INITIATE_CHECKOUT, { ...checkout, source: "auctionWins" }),
    // The Checkout page, on the wins' own link: production's `checkoutUrl` override. The chosen credit goes
    // on that cart first.
    onCheckoutReady: ({ checkoutUrl, cartId }) =>
      void (async () => {
        const cents = chosenCents;
        if (cents && cartId) {
          setApplyingCredit(true);
          const applied = await applyCreditToCart(cartId, cents, customer).then(
            () => true,
            () => false,
          );
          setApplyingCredit(false);
          if (applied) setCreditCents(null);
          else showToast(CREDIT_NOT_APPLIED, "error");
        }
        nav.navigate("Checkout", { checkoutUrl, source: "auctionWins" });
      })(),
    onCheckoutFailed: (message) => showToast(message, "error"),
  });
  useFocusEffect(wins.viewed);
  // What the credit can cover: the wins total, and no more than the balance.
  const totalCents = centsOf(wins.total);
  const coverableCents = Math.min(totalCents, credit.balance ? centsOf(credit.balance) : 0);
  const chosenCents = creditCents === null ? null : Math.min(creditCents, coverableCents) || null;
  const currencyCode = wins.total.currencyCode;
  const chosenCredit: Money | null = chosenCents ? { amount: centsToMoney(chosenCents), currencyCode } : null;
  // The panel speaks of the wins, not the Cart: the Cart's own card (`applied`) is no business of this tab.
  const creditStatus =
    credit.status === "applying" || applyingCredit
      ? "applying"
      : chosenCredit
        ? "applied"
        : credit.status === "applied" || credit.status === "removing"
          ? "ready"
          : credit.status;
  const hasWins = wins.rows.length > 0;
  const signedOut = useLLGroup(["itemsYouWon", "tile1"], SIGNED_OUT);
  const nothingWon = useLLGroup(["itemsYouWon", "tile2"], NOTHING_WON);
  const winsList = useLLGroup<Partial<AuctionWinsList01Props>>(["itemsYouWon", "tile3"]);
  const summary = useLLGroup<Partial<CartSummaryBar01Props>>(["itemsYouWon", "tile4"]);
  const storeCredit = useLLGroup<Partial<CartStoreCredit01Props>>(["itemsYouWon", "tile5"]);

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
      <CartStoreCredit01
        llPath="itemsYouWon.tile5"
        {...storeCredit}
        hidden={!hasWins}
        status={creditStatus}
        balance={credit.balance}
        applied={chosenCredit}
        errorText={credit.errorMessage}
        suggestedAmount={coverableCents > 0 ? { amount: centsToMoney(coverableCents), currencyCode } : null}
        onApply={(cents) => setCreditCents(cents)}
        onRemove={() => setCreditCents(null)}
      />
      <CartSummaryBar01
        llPath="itemsYouWon.tile4"
        {...summary}
        hidden={!hasWins}
        // The sum of the bids, in the cart bar's shape (sdk-shopify's `CartAmountsDueNow`), less the chosen credit.
        amounts={{
          subtotalNow: wins.total,
          orderDiscount: null,
          orderDiscountCodes: [],
          storeCredit: chosenCredit,
          totalNow: chosenCents ? { amount: centsToMoney(totalCents - chosenCents), currencyCode } : null,
        }}
        checkingOut={wins.checkingOut || applyingCredit}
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
