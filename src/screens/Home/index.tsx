import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import {
  CollectionHeader01,
  LiveSalesRail01,
  ProductGrid01,
  type CollectionHeader01Props,
  type LiveSalesRail01Props,
  type ProductGrid01Props,
} from "@/components/modules";
import { useCollectionTab } from "@/core/hooks/useCollectionTab";
import { useHomeLiveRail } from "@/core/hooks/useHomeLiveRail";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`home.tile<N>`).
// Amore's "Past Streams" rail: words under the photo, the date, and See all to the Live tab.
const LIVE_SALES: LiveSalesRail01Props = {
  title: "Past Streams",
  cardStyle: "below",
  timeFormat: "date",
  cardWidthFraction: 0.36,
  cardRadius: 10,
  showAction: true,
};
const GRID: ProductGrid01Props = { collectionHandle: "all" };
// The grid is only a grid: its heading and filter button are this tile, the grid's child.
// No heading: the Home tab already names the collection (decided 2026-10-08, Head of Engineering: the tabs
// "repeat the collection name for no reason"). The PM can turn it on in the Live Layer.
const HEADER: CollectionHeader01Props = { title: "Featured", showTitle: false };

/** The first Home tab, Featured: recorded and live shows, then the collection grid. */
export default function Home() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The show on air (playing muted on its card while Home is on show) and the recordings, read again
  // on each visit and with the grid's pull to refresh.
  const { live, videoActive, replays, refreshWith } = useHomeLiveRail();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const liveSales = useLLGroup(["home", "tile1"], LIVE_SALES);
  const grid = useLLGroup(["home", "tile2"], GRID, commonButtons.productCards);
  const header = useLLGroup(["home", "tile4"], HEADER);
  const tab = useCollectionTab(grid.collectionHandle, grid.columns);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* The grid is the scroller (FlashList); the live rail and the heading scroll above it as its
          children. */}
      <ProductGrid01 llPath="home.tile2" {...grid} {...tab.grid} onRefresh={refreshWith(tab.grid.onRefresh)}>
        <LiveSalesRail01
          llPath="home.tile1"
          {...liveSales}
          live={live ? { title: live.title, thumbnailUrl: live.thumbnailUrl, startedAtMs: live.startedAtMs } : null}
          videoActive={videoActive}
          replays={replays}
          onPressLive={() => live && nav.navigate("Live", { streamId: live.streamingId })}
          onPressReplay={(replay) => nav.navigate("Replay", { feedId: replay.id })}
          onPressAction={() => nav.navigate("Tabs", { screen: "LiveTab" })}
        />
        <CollectionHeader01 llPath="home.tile4" {...header} {...tab.header} />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
