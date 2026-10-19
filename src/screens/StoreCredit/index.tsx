import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useSignIn, useStoreCreditPage } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ListHeader01,
  SettingsHeader01,
  StoreCreditBalance01,
  StoreCreditLedger01,
  type EmptyState01Props,
  type ListHeader01Props,
  type SettingsHeader01Props,
  type StoreCreditBalance01Props,
  type StoreCreditLedger01Props,
} from "@/components/modules";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

/**
 * The shopper's store credit, from Account's Store Credit row or the `store-credit` link: the balance
 * pinned on top, and the activity behind it under its heading, grouped by month (old Amore's page,
 * 2026-10-05). The activity list is the scroller.
 *
 * sdk-shopify's `useStoreCreditPage` (0.15, "Way 1"; Tile Credit's ledger in this app): signed out, the
 * sign-in prompt; while the stored session is read, both spinners; signed in, the balance and the
 * newest page of activity, read again on each visit (it stays in the stack) and on a pull. A failed
 * refresh keeps what is shown; with nothing shown, the card says it couldn't load and the list offers
 * Retry. Back returns to where the shopper was, or Home from the `store-credit` link, as production.
 */
export default function StoreCredit() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const credit = useStoreCreditPage();
  useFocusEffect(credit.viewed);
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });
  const { itemCount } = useCart();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup<SettingsHeader01Props>(["storeCredit", "tile1"], undefined, commonButtons.headers);
  const signedOut = useLLGroup<EmptyState01Props>(["storeCredit", "tile2"]);
  const balance = useLLGroup<Partial<StoreCreditBalance01Props>>(["storeCredit", "tile3"]);
  const activityHeading = useLLGroup<ListHeader01Props>(["storeCredit", "tile4"]);
  const activity = useLLGroup<Partial<StoreCreditLedger01Props>>(["storeCredit", "tile5"]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="storeCredit.tile1"
        {...header}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
        onPressCart={() => nav.navigate("Cart")}
      />
      <EmptyState01 llPath="storeCredit.tile2" {...signedOut} visible={credit.signedOut} onAction={() => void signIn.start()} />
      <StoreCreditBalance01
        llPath="storeCredit.tile3"
        {...balance}
        hidden={credit.signedOut}
        balance={credit.balance}
        loading={credit.balanceLoading}
        error={credit.balanceFailed}
      />
      <ListHeader01 llPath="storeCredit.tile4" {...activityHeading} visible={credit.historyShown} />
      <StoreCreditLedger01
        llPath="storeCredit.tile5"
        {...activity}
        hidden={!credit.historyShown}
        entries={credit.history.entries}
        loading={credit.historyLoading}
        loadingMore={credit.history.loadingMore}
        error={credit.historyFailed}
        onRetry={() => void credit.history.refresh()}
        refreshing={credit.refreshing}
        onRefresh={credit.pullToRefresh}
        onEndReached={credit.history.loadMore}
        onEmptyAction={() => nav.navigate("Tabs", { screen: "Home" })}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
