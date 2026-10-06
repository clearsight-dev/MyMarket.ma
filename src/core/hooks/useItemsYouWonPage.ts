import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useAuctionWins } from "@tiledev/sdk-apptile-live-selling";
import { formatMoney, useCustomer, type Product } from "@tiledev/sdk-shopify";
import { useCallback } from "react";
import { DefaultEvents } from "@tiledev/sdk-analytics-core";
import { showToast, useAnalytics } from "@/core/providers";
import { useSignIn } from "./useSignIn";

const COPY = { checkoutFailed: "Could not start checkout. Please try again." };

/**
 * The variants the shopper won as giveaway prizes (the wins ledger: sdk-apptile-live-selling's
 * `useAuctionWins().giveawayVariantIds`, a new set only when the wins change), so the Cart tab shows
 * such a line as a prize even when the host put it straight into the shopping cart.
 */
export function useGiveawayVariantIds(): ReadonlySet<string> {
  return useAuctionWins<Product>().giveawayVariantIds;
}

/**
 * Everything the Items You Won tab wires: the auction lots and giveaway prizes the shopper won and
 * hasn't paid for (sdk-apptile-live-selling's `useAuctionWins`, from every show: 0.9, production's
 * DEL-2569), and their checkout.
 *
 * - **Signed out:** the sign-in prompt. **Nothing won:** the empty state, whose button goes shopping.
 *   Wins need a Shopify sign-in (the winner's record is on the Customer Account API).
 * - **Each visit reads the wins again,** as production, and so does a pull.
 * - **Checkout** builds a cart of its own for the wins (`AppLiveSellingProvider`'s adapter: each win at
 *   its bid, prizes free) and opens the Checkout page on that cart's link. It reports
 *   `initiateCheckout` with production's `source: "auctionWins"`.
 */
export function useItemsYouWonPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const customer = useCustomer();
  const signIn = useSignIn();
  const wins = useAuctionWins<Product>();

  const { loggedIn } = customer;
  const { refresh } = wins;
  useFocusEffect(
    useCallback(() => {
      if (loggedIn) refresh();
    }, [loggedIn, refresh]),
  );

  const currencyCode = wins.rows[0]?.product.currencyCode ?? "USD";
  const money = (amount: number) => formatMoney({ amount: amount.toFixed(2), currencyCode });

  async function checkout() {
    analytics.track(DefaultEvents.INITIATE_CHECKOUT, {
      currency: currencyCode,
      totalItems: wins.rows.length,
      totalValue: wins.totalBids,
      source: "auctionWins",
    });
    const result = await wins.checkout();
    if (!result) {
      showToast(COPY.checkoutFailed, "error");
      return;
    }
    // The Checkout page, on the wins' own link: production's `checkoutUrl` override.
    nav.navigate("Checkout", { checkoutUrl: result.checkoutUrl, source: "auctionWins" });
  }

  const signedOut = !customer.loggedIn && !customer.restoring;
  const nothingWon = customer.loggedIn && !wins.loading && !wins.error && wins.rows.length === 0;
  const hasWins = wins.rows.length > 0;
  return {
    signedOut: { visible: signedOut, onAction: () => void signIn.start() },
    empty: { visible: nothingWon, onAction: () => nav.navigate("Tabs", { screen: "Home" }) },
    list: {
      hidden: signedOut || nothingWon,
      items: wins.rows.map((row) => ({
        id: row.id,
        title: row.product.title,
        variantTitle: row.variant.title,
        imageUrl: row.imageUrl,
        bid: money(row.winningBid),
        giveaway: row.isGiveaway,
        retailPrice: row.variant.price ? money(Number(row.variant.price)) : null,
      })),
      loading: customer.restoring || (wins.loading && !hasWins),
      error: !!wins.error && !hasWins,
      onRetry: refresh,
      // A pull reads the wins again; the list shows it as refreshing while that read runs.
      refreshing: wins.loading && hasWins,
      onRefresh: refresh,
      onPressItem: (id: string) => {
        const handle = wins.rows.find((row) => row.id === id)?.product.raw?.handle;
        if (handle) nav.navigate("Product", { handle });
      },
    },
    summary: {
      hidden: !hasWins,
      subtotal: money(wins.totalBids),
      checkingOut: wins.checkingOut,
      checkoutDisabled: !hasWins,
      onCheckout: () => void checkout(),
    },
  };
}
