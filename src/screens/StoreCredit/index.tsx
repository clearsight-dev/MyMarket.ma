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
import { useStoreCreditPage } from "@/core/hooks/useStoreCreditPage";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`storeCredit.tile<N>`), in production's words.
const HEADER: SettingsHeader01Props = { title: "Store Credit" };
// Amore's signed-out store credit: the icon in its circle, a title and a line, a rounded button (2026-10-05).
const SIGNED_OUT: EmptyState01Props = {
  icon: "wallet-outline",
  title: "Sign in to see your credit",
  message: "Your store credit and the transactions behind it will appear here once you sign in.",
  actionLabel: "Sign In",
};
const BALANCE: Partial<StoreCreditBalance01Props> = {};
// Old Amore's "Activity" over the ledger, lined up with the lines' 16-point sides (2026-10-05).
const ACTIVITY_HEADING: ListHeader01Props = {
  title: "Activity",
  showCount: false,
  spacing: { paddingTop: 0, paddingRight: 16, paddingBottom: 4, paddingLeft: 16 },
};
const ACTIVITY: Partial<StoreCreditLedger01Props> = {};

/**
 * The shopper's store credit, from Account's Store Credit row or the `store-credit` link: the balance
 * pinned on top, and the activity behind it under its heading, grouped by month (old Amore's page,
 * 2026-10-05). The activity list is the scroller. `useStoreCreditPage` wires the balance, the activity,
 * the sign-in prompt and the bar.
 */
export default function StoreCredit() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const page = useStoreCreditPage();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["storeCredit", "tile1"], HEADER, commonButtons.headers);
  const signedOut = useLLGroup(["storeCredit", "tile2"], SIGNED_OUT);
  const balance = useLLGroup(["storeCredit", "tile3"], BALANCE);
  const activityHeading = useLLGroup(["storeCredit", "tile4"], ACTIVITY_HEADING);
  const activity = useLLGroup(["storeCredit", "tile5"], ACTIVITY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01 llPath="storeCredit.tile1" {...header} {...page.header} />
      <EmptyState01 llPath="storeCredit.tile2" {...signedOut} {...page.signedOut} />
      <StoreCreditBalance01 llPath="storeCredit.tile3" {...balance} {...page.balance} />
      <ListHeader01 llPath="storeCredit.tile4" {...activityHeading} {...page.activityHeading} />
      <StoreCreditLedger01 llPath="storeCredit.tile5" {...activity} {...page.activity} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
