import { StackActions, useIsFocused, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useReplays, useUpcomingShow } from "@tiledev/sdk-apptile-live-selling";
import { onesignal, usePushNotifications } from "@tiledev/sdk-tile-notification";
import { CARD_IMAGE, useCart, useProductsById, useWishlist } from "@tiledev/sdk-shopify";
import { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  SettingsHeader01,
  UpcomingLiveHero01,
  UpcomingLiveLastReplay01,
  UpcomingLiveNotifyBar01,
  UpcomingLiveProducts01,
  type EmptyState01Props,
  type SettingsHeader01Props,
  type UpcomingLiveHero01Props,
  type UpcomingLiveLastReplay01Props,
  type UpcomingLiveNotifyBar01Props,
  type UpcomingLiveProducts01Props,
} from "@/components/modules";
import { APP_INFO, showToast, unsubscribedWords, useAppSettings, useLLGroup, useShowReminders, useTheme } from "@/core/providers";
import { openShowInCalendar } from "@/core/services/showCalendar";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: Partial<SettingsHeader01Props> = { title: "Upcoming Live" };
const LOADING: EmptyState01Props = { message: "Loading the show…" };
const DID_NOT_HAPPEN: EmptyState01Props = {
  title: "This live didn't happen",
  message: "Keep an eye on the app for the next one.",
  actionLabel: "Shop the store",
};
const NOT_FOUND: EmptyState01Props = {
  title: "This live isn't on any more",
  message: "It may have been cancelled or moved.",
  actionLabel: "Shop the store",
};
/** The store's name, from app.json: the hero's host line and the bar's sheets name it. */
const STORE_NAME = { storeName: APP_INFO.name };

type UpcomingLiveRoute = RouteProp<{ UpcomingLive: { streamId?: string } }, "UpcomingLive">;

/**
 * A show the store has scheduled (ENG-1065, 2026-11-25): its cover, title, time and countdown, its
 * products, and Remind me. Home's upcoming strip opens it, and so does the show's own link while it is
 * scheduled (`live-selling/:streamId` lands on Live, which hands it here: `replaceWithUpcoming`).
 *
 * sdk-apptile-live-selling's `useUpcomingShow` reads the show each time the page comes on show: once it
 * reads as live the page gives way to the live player, once it has ended to its recording (or the Live
 * tab with none). A show more than an hour past its time that never went live, or one that is gone, says
 * so. The products are sdk-shopify's `useProductsById`, without prices while the show says so
 * (`hidePricesUntilLive`).
 *
 * The bar's Remind me always opens its sheet: Turn on notifications, so the store's go-live push reaches
 * the shopper, and Add to calendar (`openShowInCalendar`, a Google Calendar entry with the show's link). Under the products, the store's newest recording (`useReplays`).
 */
export default function UpcomingLive() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const streamId = useRoute<UpcomingLiveRoute>().params?.streamId ?? null;
  const { theme } = useTheme();
  const { itemCount } = useCart();
  const page = useUpcomingShow(streamId, { screenOnShow: useIsFocused() });
  const show = page.show;
  const push = usePushNotifications();
  // Read afresh on each Remind me: on iOS push starts after this screen is drawn, so `push.enabled` can lag.
  const checkPushOn = async () => {
    void push.refresh();
    return (await onesignal.getPermissionStatus()) === "granted" && (await onesignal.isOptedIn());
  };
  // This phone's Remind me on the show, shared with Home's strip. The count the server answered after this
  // phone's last tap (up on Remind me, down on unsubscribe): the hero shows it at once, until the next read.
  const reminders = useShowReminders([show?.streamingId]);
  const reminded = reminders.isReminded(show?.streamingId);
  const counted = reminders.countOf(show?.streamingId);
  const heroShow = show && typeof counted === "number" ? { ...show, reminderCount: counted } : show;
  const wishlist = useWishlist();
  const products = useProductsById(page.productIds, { imageTransform: CARD_IMAGE });
  // "Can't wait? Catch the last one": the store's newest recording.
  const lastReplays = useReplays({ pageSize: 1, playableOnly: true });

  // The Settings panel's Common Buttons: the header's cart icon, the cards' hearts.
  const app = useAppSettings();
  const header = useLLGroup(["upcomingLive", "tile1"], HEADER, { cartIcon: app.buttons.cartIcon });
  const hero = useLLGroup<Partial<UpcomingLiveHero01Props>>(["upcomingLive", "tile2"], undefined, STORE_NAME);
  const productsSection = useLLGroup<Partial<UpcomingLiveProducts01Props>>(["upcomingLive", "tile3"], undefined, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
  });
  const notifyBar = useLLGroup<Partial<UpcomingLiveNotifyBar01Props>>(["upcomingLive", "tile4"]);
  const lastReplay = useLLGroup<Partial<UpcomingLiveLastReplay01Props>>(["upcomingLive", "tile8"]);
  const loading = useLLGroup(["upcomingLive", "tile5"], LOADING);
  const didNotHappen = useLLGroup(["upcomingLive", "tile6"], DID_NOT_HAPPEN);
  const notFound = useLLGroup(["upcomingLive", "tile7"], NOT_FOUND);

  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }));
  const shopTheStore = () => nav.dispatch(StackActions.popTo("Tabs", { screen: "Home" }));

  // On air: the live player in this page's place. Ended: its recording, or the Live tab with none.
  useEffect(() => {
    if (!streamId || !show) return;
    if (page.state === "live") nav.dispatch(StackActions.replace("Live", { streamId }));
    else if (page.state === "ended") {
      if (show.replayFeedId) nav.dispatch(StackActions.replace("Replay", { feedId: show.replayFeedId }));
      else nav.dispatch(StackActions.popTo("Tabs", { screen: "LiveTab" }));
    }
  }, [page.state, show, streamId, nav]);

  const comingUp = page.state === "upcoming" || page.state === "startingSoon" || page.state === "late";

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="upcomingLive.tile1"
        {...header}
        cartCount={itemCount}
        onBack={goBack}
        onPressCart={() => nav.navigate("Cart")}
      />
      <EmptyState01 llPath="upcomingLive.tile5" {...loading} visible={page.state === "loading"} showSpinner />
      <EmptyState01 llPath="upcomingLive.tile6" {...didNotHappen} visible={page.state === "didNotHappen"} onAction={shopTheStore} />
      <EmptyState01 llPath="upcomingLive.tile7" {...notFound} visible={page.state === "notFound"} onAction={shopTheStore} />
      {comingUp ? (
        <ScrollView style={styles.fill}>
          <UpcomingLiveHero01 llPath="upcomingLive.tile2" {...hero} show={heroShow} />
          <UpcomingLiveProducts01
            llPath="upcomingLive.tile3"
            {...productsSection}
            products={products.products}
            loading={products.loading}
            hidePrices={page.hidePrices}
            favoriteIds={wishlist.ids}
            onOpenProduct={(product) => nav.navigate("Product", { handle: product.handle })}
            onToggleFavorite={(product) => void wishlist.toggle(product)}
          />
          <UpcomingLiveLastReplay01
            llPath="upcomingLive.tile8"
            {...lastReplay}
            replay={lastReplays.replays[0] ?? null}
            onOpenReplay={(replay) => nav.navigate("Replay", { feedId: replay.id })}
          />
        </ScrollView>
      ) : null}
      <UpcomingLiveNotifyBar01
        llPath="upcomingLive.tile4"
        {...notifyBar}
        hidden={!comingUp || !show}
        notificationsOn={push.enabled}
        pushPermission={push.permission}
        checkNotificationsOn={checkPushOn}
        show={{ title: show?.title ?? "", scheduledAtMs: show?.scheduledAtMs ?? null, hostName: show?.hostName ?? null, storeName: APP_INFO.name }}
        bottomInset={insets.bottom}
        onTurnOnPush={push.turnOn}
        onOpenSettings={push.openSettings}
        onAddToCalendar={() => openShowInCalendar(show)}
        onReminded={() => (show ? reminders.remind(show.streamingId) : undefined)}
        reminded={reminded}
        onUnremind={async () => {
          if (!show) return null;
          // Only the count comes down: the go-live push still reaches this phone. The toast once it's taken
          // back: a failed one leaves the reminder set, and the button says so.
          const count = await reminders.unremind(show.streamingId);
          if (typeof count === "number") showToast(unsubscribedWords(notifyBar.unsubscribedMessage), "info");
          return count;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
});
