import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useOngoingLive } from "@tiledev/sdk-apptile-live-selling";
import { useCart } from "@tiledev/sdk-shopify";
import { useUnreadNotificationCount } from "@tiledev/sdk-tile-notification";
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
import { useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`homeLayout.tile<N>`).
const HEADER: StoreHeader01Props = { title: APP_NAME };
// Amore's announcement (amore-ui-kit `BRAND.announcement`).
const ANNOUNCEMENT: AnnouncementBar01Props = { message: "WELCOME TO OUR STORE" };
const LIVE_BANNER: LiveBanner01Props = {};
const REWARDS: RewardsBubble01Props = { url: BRAND.rewardsUrl };

/**
 * Wraps the Home top tabs (the bottom tab's `layout`): the header and announcement stay pinned
 * above the collection strip, and the live banner and rewards bubble float over every tab.
 */
export default function HomeLayout({ children }: { children: ReactNode }) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const unreadCount = useUnreadNotificationCount();
  const logo = useBrandLogo();
  const { liveNow: live } = useOngoingLive();
  const [dismissedStream, setDismissedStream] = useState<string | null>(null);

  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();

  const header = useLLGroup(["homeLayout", "tile1"], HEADER, { cartIcon: app.buttons.cartIcon });
  const announcement = useLLGroup(["homeLayout", "tile2"], ANNOUNCEMENT);
  const liveBanner = useLLGroup(["homeLayout", "tile3"], LIVE_BANNER);
  const rewards = useLLGroup(["homeLayout", "tile4"], REWARDS);

  const bannerVisible = Boolean(live) && dismissedStream !== live?.streamingId;
  const openLive = () => live && nav.navigate("Live", { streamId: live.streamingId });

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="homeLayout.tile1"
        {...header}
        logo={logo.uri}
        logoWidth={logo.size}
        logoAspectRatio={logo.aspectRatio}
        unreadCount={unreadCount}
        cartCount={itemCount}
        onPressAccount={() => nav.navigate("Account")}
        onPressNotifications={() => nav.navigate("NotificationHistory")}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
      />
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
