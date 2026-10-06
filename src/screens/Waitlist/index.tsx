import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ListHeader01,
  StoreHeader01,
  WaitlistGrid01,
  type EmptyState01Props,
  type ListHeader01Props,
  type StoreHeader01Props,
  type WaitlistGrid01Props,
} from "@/components/modules";
import { APP_NAME } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useWaitlistPage } from "@/core/hooks/useWaitlistPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`waitlist.tile<N>`).
// Amore's Waitlist header has the search button, as the other tabs' (2026-10-05).
const HEADER: StoreHeader01Props = { title: APP_NAME };
const GRID: WaitlistGrid01Props = {};
// The grid is only a grid: its heading and count are this tile, the grid's child.
const HEADING: ListHeader01Props = { title: "Waitlist", countLabel: "{count} waiting" };
const EMPTY: EmptyState01Props = {
  title: "There's nothing in your waitlist.",
  message: "If a product is unavailable, you can add it to your waitlist and be notified when it's restocked.",
  actionLabel: "Explore Products",
};

/**
 * The Waitlist tab: every size the shopper is waiting on, newest first, with when it was added and
 * what can be done now (pre-order it, add it now it's back, or wait); the empty state when there are
 * none. Wiring is `useWaitlistPage`; the list is sdk-shopify's waitlist. A card's add opens the grid's
 * own "Success!" sheet; waitlist.tile5 was that sheet as a tile of its own until 2026-10-04 (§6.2 rule
 * 13), and its number isn't reused.
 */
export default function Waitlist() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const storeHeader = useStoreHeader();
  const waitlistPage = useWaitlistPage();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup(["waitlist", "tile1"], HEADER, commonButtons.headers);
  const grid = useLLGroup(["waitlist", "tile2"], GRID, commonButtons.waitlistCards);
  const heading = useLLGroup(["waitlist", "tile3"], HEADING);
  const empty = useLLGroup(["waitlist", "tile4"], EMPTY);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="waitlist.tile1" {...header} {...storeHeader} />
      <EmptyState01 llPath="waitlist.tile4" {...empty} {...waitlistPage.empty} />
      {/* The grid is the scroller (FlashList); the heading scrolls above it as its child. */}
      <WaitlistGrid01 llPath="waitlist.tile2" {...grid} {...waitlistPage.grid} bottomInset={insets.bottom}>
        <ListHeader01 llPath="waitlist.tile3" {...heading} {...waitlistPage.heading} />
      </WaitlistGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
