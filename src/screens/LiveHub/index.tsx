import { useFocusEffect, useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useLiveHubPage } from "@tiledev/sdk-apptile-live-selling";
import { useCart, useWishlist } from "@tiledev/sdk-shopify";
import { useUnreadNotificationCount } from "@tiledev/sdk-tile-notification";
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
import { useIsPreRecorded } from "@/core/hooks/usePreRecordedShow";
import { APP_INFO, useAppSettings, useBrandLogo, useLLGroup, useTheme } from "@/core/providers";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
const STORE_NAME: StoreHeader01Props = { title: APP_INFO.name };

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const LIVE_HEADING: ListHeader01Props = { title: "Live now" };
const PAST_HEADING: ListHeader01Props = {
  title: "Shop Past lives",
  subtitle: "Watch a sale back and shop everything the host held up.",
};
const NO_SHOWS: EmptyState01Props = {
  title: "No shows yet",
  message: "When the team goes live, the recording lands here so you can shop it any time.",
  actionLabel: "Start Shopping",
};
const LOAD_FAILED: EmptyState01Props = {
  title: "Couldn't load the shows",
  message: "Check your connection and give it another go.",
  actionLabel: "Try again",
};

/**
 * The Live tab (route `LiveTab`, old Amore's LiveHub): the show on air, if any, then the store's
 * recorded shows two to a row, through the whole archive. The grid is the scroller, holding the
 * headings and the live card; "No shows yet" and "Couldn't load the shows" take its place when there is
 * nothing to list (never while a show is on air). Replaced the Clips tab (decided 2026-10-05, Head of
 * Engineering).
 *
 * sdk-apptile-live-selling's `useLiveHubPage` (0.11, "Way 1"): the show on air is the SDK's one
 * app-wide read, playing muted on its card when the app's live session is in its room, this tab is on
 * show and the show isn't in the bubble; the recordings page through the whole archive, one ask at a
 * time; rehearsals are hidden by the SDK. Each visit reads the show on air again, and a return visit
 * the recordings' first page unless the shopper scrolled past it; a pull reads both.
 */
export default function LiveHub() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  // The store header's counts, logo and routes, the same on every screen that shows it.
  const { itemCount } = useCart();
  const wishlist = useWishlist();
  const unreadCount = typeof useUnreadNotificationCount === "function" ? useUnreadNotificationCount() : 0;
  // One brand, one logo: the Theme panel's `brand.logo`; without one, the store's name.
  const brandLogo = useBrandLogo();
  const shows = useLiveHubPage({ screenOnShow: useIsFocused() });
  useFocusEffect(shows.viewed);
  const onAir = shows.onAir;
  // A pre-recorded show has no room picture nor room count for the card (its poster), and opens on its own
  // page, Pre Record Live (docs/pre-recorded-live.md).
  const onAirPreRecorded = useIsPreRecorded(onAir?.streamingId);

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();

  const header = useLLGroup<StoreHeader01Props>(["liveHub", "tile1"], undefined, {
    ...STORE_NAME,
    cartIcon: app.buttons.cartIcon,
    wishlistIcon: app.buttons.wishlistNotSavedIcon,
  });
  const liveHeading = useLLGroup(["liveHub", "tile2"], LIVE_HEADING);
  const liveCard = useLLGroup<LiveNowCard01Props>(["liveHub", "tile3"]);
  const pastHeading = useLLGroup(["liveHub", "tile4"], PAST_HEADING);
  const grid = useLLGroup<ReplayGrid01Props>(["liveHub", "tile5"]);
  const noShows = useLLGroup(["liveHub", "tile6"], NO_SHOWS);
  const loadFailed = useLLGroup(["liveHub", "tile7"], LOAD_FAILED);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <StoreHeader01
        llPath="liveHub.tile1"
        {...header}
        logo={brandLogo?.uri}
        logoWidth={brandLogo?.size}
        unreadCount={unreadCount}
        cartCount={itemCount}
        wishlistCount={wishlist.ids.length}
        onPressMenu={() => nav.navigate("Menu")}
        onPressAccount={() => nav.navigate("Account")}
        onPressNotifications={() => nav.navigate("NotificationHistory")}
        onPressSearch={() => nav.navigate("Search")}
        onPressCart={() => nav.navigate("Cart")}
        onPressWishlist={() => nav.navigate("Favorites")}
      />
      <EmptyState01
        llPath="liveHub.tile6"
        {...noShows}
        visible={shows.status === "empty"}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      <EmptyState01 llPath="liveHub.tile7" {...loadFailed} visible={shows.status === "failed"} onAction={shows.refresh} />
      {/* The grid is the scroller (FlashList); the headings and the live show scroll above it as its children. */}
      <ReplayGrid01
        llPath="liveHub.tile5"
        {...grid}
        hidden={shows.status === "empty" || shows.status === "failed"}
        replays={shows.replays}
        loading={shows.status === "loading"}
        loadingMore={shows.loadingMore}
        refreshing={shows.refreshing}
        onRefresh={shows.pullToRefresh}
        onEndReached={shows.loadMore}
        onPressReplay={(replay) => nav.navigate("Replay", { feedId: replay.id })}
      >
        <ListHeader01 llPath="liveHub.tile2" {...liveHeading} visible={!!onAir} />
        <LiveNowCard01
          llPath="liveHub.tile3"
          {...liveCard}
          live={onAir}
          viewerCount={onAirPreRecorded ? null : shows.viewerCount}
          videoActive={shows.videoActive && !onAirPreRecorded}
          onPress={() => onAir && nav.navigate(onAirPreRecorded ? "PreRecordLive" : "Live", { streamId: onAir.streamingId })}
        />
        <ListHeader01 llPath="liveHub.tile4" {...pastHeading} visible={shows.replays.length > 0} />
      </ReplayGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
