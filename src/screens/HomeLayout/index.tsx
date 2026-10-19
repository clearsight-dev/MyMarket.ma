import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useOngoingLive } from "@tiledev/sdk-apptile-live-selling";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import {
  AnnouncementBar01,
  LiveBanner01,
  RewardsBubble01,
  StoreHeader01,
  type AnnouncementBar01Props,
  type LiveBanner01Props,
  type RewardsBubble01Props,
  type StoreHeader01Props,
} from "@/components/modules";
import { APP_NAME, BRAND } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useStoreHeader } from "@/core/hooks/useStoreHeader";
import { useLLGroup, useTheme } from "@/core/providers";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_NAME };
const REWARDS_PAGE: RewardsBubble01Props = { url: BRAND.rewardsUrl };

/**
 * Wraps the Home top tabs (the bottom tab's `layout`): the header and announcement stay pinned
 * above the collection strip, and the live banner and rewards bubble float over every tab.
 */
export default function HomeLayout({ children }: { children: ReactNode }) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const storeHeader = useStoreHeader();
  const { liveNow: live } = useOngoingLive();
  const [dismissedStream, setDismissedStream] = useState<string | null>(null);

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup<StoreHeader01Props>(["homeLayout", "tile1"], undefined, { ...STORE_NAME, ...commonButtons.storeHeader });
  const announcement = useLLGroup<AnnouncementBar01Props>(["homeLayout", "tile2"]);
  const liveBanner = useLLGroup<LiveBanner01Props>(["homeLayout", "tile3"]);
  const rewards = useLLGroup<RewardsBubble01Props>(["homeLayout", "tile4"], undefined, REWARDS_PAGE);

  const bannerVisible = Boolean(live) && dismissedStream !== live?.streamingId;
  const openLive = () => live && nav.navigate("Live", { streamId: live.streamingId });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01 llPath="homeLayout.tile1" {...header} {...storeHeader} />
      <AnnouncementBar01 llPath="homeLayout.tile2" {...announcement} />
      <View style={styles.tabs}>{children}</View>

      <View pointerEvents="box-none" style={styles.banner}>
        <LiveBanner01
          llPath="homeLayout.tile3"
          {...liveBanner}
          visible={bannerVisible}
          onPress={openLive}
          onDismiss={() => setDismissedStream(live?.streamingId ?? null)}
        />
      </View>
      <View pointerEvents="box-none" style={[styles.rewards, { bottom: bannerVisible ? 70 : 21 }]}>
        <RewardsBubble01 llPath="homeLayout.tile4" {...rewards} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabs: { flex: 1 },
  banner: { position: "absolute", left: 0, right: 0, bottom: 7 },
  rewards: { position: "absolute", right: 14 },
});
