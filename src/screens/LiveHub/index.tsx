import { StyleSheet, View } from "react-native";
import {
  EmptyState01,
  ListHeader01,
  LiveNowCard01,
  ReplayGrid01,
  StoreHeader01,
  type EmptyState01Props,
  type ListHeader01Props,
  type LiveNowCard01Props,
  type ReplayGrid01Props,
  type StoreHeader01Props,
} from "@/components/modules";
import { APP_NAME } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLiveHubPage } from "@/core/hooks/useLiveHubPage";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`liveHub.tile<N>`), in old Amore's words (its `liveHub.*` keys).
const HEADER: StoreHeader01Props = { title: APP_NAME };
const LIVE_HEADING: ListHeader01Props = { title: "Live now" };
// Old Amore's card had no words of its own under `liveHub.*`: the tile's defaults are its words.
const LIVE_CARD: LiveNowCard01Props = {};
const PAST_HEADING: ListHeader01Props = {
  title: "Shop Past lives",
  subtitle: "Watch a sale back and shop everything the host held up.",
};
const GRID: ReplayGrid01Props = {};
const NO_SHOWS: EmptyState01Props = {
  icon: "tv-outline",
  title: "No shows yet",
  message: "When the team goes live, the recording lands here so you can shop it any time.",
  actionLabel: "Start Shopping",
};
const LOAD_FAILED: EmptyState01Props = {
  icon: "cloud-offline-outline",
  title: "Couldn't load the shows",
  message: "Check your connection and give it another go.",
  actionLabel: "Try again",
};

/**
 * The Live tab (route `LiveTab`, old Amore's LiveHub): the show on air, if any, then the store's
 * recorded shows two to a row, through the whole archive. The grid is the scroller, holding the
 * headings and the live card; "No shows yet" and "Couldn't load the shows" take its place when there is
 * nothing to list. Wiring is `useLiveHubPage`. Replaced the Clips tab (decided 2026-10-05, Head of
 * Engineering).
 */
export default function LiveHub() {
  const { theme } = useTheme();
  const storeHeader = useStoreHeader();
  const page = useLiveHubPage();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup(["liveHub", "tile1"], HEADER, commonButtons.headers);
  const liveHeading = useLLGroup(["liveHub", "tile2"], LIVE_HEADING);
  const liveCard = useLLGroup(["liveHub", "tile3"], LIVE_CARD);
  const pastHeading = useLLGroup(["liveHub", "tile4"], PAST_HEADING);
  const grid = useLLGroup(["liveHub", "tile5"], GRID);
  const noShows = useLLGroup(["liveHub", "tile6"], NO_SHOWS);
  const loadFailed = useLLGroup(["liveHub", "tile7"], LOAD_FAILED);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="liveHub.tile1" {...header} {...storeHeader} />
      <EmptyState01 llPath="liveHub.tile6" {...noShows} {...page.noShows} />
      <EmptyState01 llPath="liveHub.tile7" {...loadFailed} {...page.loadFailed} />
      {/* The grid is the scroller (FlashList); the headings and the live show scroll above it as its children. */}
      <ReplayGrid01 llPath="liveHub.tile5" {...grid} {...page.grid}>
        <ListHeader01 llPath="liveHub.tile2" {...liveHeading} {...page.liveHeading} />
        <LiveNowCard01 llPath="liveHub.tile3" {...liveCard} {...page.liveCard} />
        <ListHeader01 llPath="liveHub.tile4" {...pastHeading} {...page.pastHeading} />
      </ReplayGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
