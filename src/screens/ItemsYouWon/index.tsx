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
import { useItemsYouWonPage } from "@/core/hooks/useItemsYouWonPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`itemsYouWon.tile<N>`), in production's words and look.
const SIGNED_OUT: EmptyState01Props = {
  icon: "trophy-outline",
  title: "",
  message: "Sign in to see the items you've won.",
  actionLabel: "Sign In",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
};
const NOTHING_WON: EmptyState01Props = {
  icon: "trophy-outline",
  title: "",
  message: "There are currently no items you've won!",
  actionLabel: "Continue Shopping",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
};
const WINS: Partial<AuctionWinsList01Props> = {};
const SUMMARY: Partial<CartSummaryBar01Props> = {};

/**
 * The Items You Won tab: what the shopper won in live shows and hasn't paid for, with its own checkout
 * bar (the sum of the bids). `useItemsYouWonPage` wires it.
 */
export default function ItemsYouWon() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const page = useItemsYouWonPage();
  const signedOut = useLLGroup(["itemsYouWon", "tile1"], SIGNED_OUT);
  const nothingWon = useLLGroup(["itemsYouWon", "tile2"], NOTHING_WON);
  const wins = useLLGroup(["itemsYouWon", "tile3"], WINS);
  const summary = useLLGroup(["itemsYouWon", "tile4"], SUMMARY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <EmptyState01 llPath="itemsYouWon.tile1" {...signedOut} {...page.signedOut} />
      <EmptyState01 llPath="itemsYouWon.tile2" {...nothingWon} {...page.empty} />
      <AuctionWinsList01 llPath="itemsYouWon.tile3" {...wins} {...page.list} />
      <CartSummaryBar01 llPath="itemsYouWon.tile4" {...summary} {...page.summary} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
