import { useFocusEffect, useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useLiveRail, useUpcomingShows } from "@tiledev/sdk-apptile-live-selling";
import { onesignal, usePushNotifications } from "@tiledev/sdk-tile-notification";
import { CARD_IMAGE, useCollectionPage, useGridColumns, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CollectionHeader01,
  CollectionsGrid01,
  LiveSalesRail01,
  ProductGrid01,
  UpcomingLiveStrip01,
  type CollectionHeader01Props,
  type CollectionsGrid01Props,
  type LiveSalesRail01Props,
  type ProductGrid01Props,
  type UpcomingLiveStrip01Props,
} from "@/components/modules";
import { useIsPreRecorded } from "@/core/hooks/usePreRecordedShow";
import { APP_INFO, showToast, unsubscribedWords, useAppSettings, useLLGroup, useShowReminders, useTheme } from "@/core/providers";
import { openShowInCalendar } from "@/core/services/showCalendar";

/**
 * The first Home tab, Featured: recorded and live shows, then the collection grid.
 *
 * The rail is sdk-apptile-live-selling's `useLiveRail` (0.11, "Way 1"): the show on air and the recordings;
 * rehearsals a shopper can't see are never on it. The live card plays the show's small Bunny preview while
 * this screen is on show and the bubble isn't up (`rail.previewActive`), never the show's own room (decided
 * 2026-12-22): every phone on Home was billed as a viewer. The show itself plays on the Live screen and in the
 * bubble only. Each visit reads the show on air again, and the grid's pull reads the rail too (found
 * 2026-10-05: it read only the grid). The
 * grid is sdk-shopify's `useCollectionPage`, as on every Home tab.
 *
 * Under the rail, the shows the store has scheduled (ENG-1065, 2026-11-25): sdk-apptile-live-selling's
 * `useUpcomingShows`, none drawn when there are none. A strip opens the show's upcoming page; its Remind
 * me always opens the strip's sheet: Turn on notifications (or Open settings once the phone refused), so
 * the go-live push reaches the shopper, and Add to calendar (`openShowInCalendar`).
 */
export default function Home() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  const rail = useLiveRail({ screenOnShow: useIsFocused() });
  useFocusEffect(rail.viewed);
  const onAir = rail.onAir;
  // A pre-recorded show opens on its own page, Pre Record Live (docs/pre-recorded-live.md).
  const onAirPreRecorded = useIsPreRecorded(onAir?.streamingId);
  const homeOnShow = useIsFocused();
  const upcoming = useUpcomingShows({ screenOnShow: homeOnShow });
  // Which shows this phone is subscribed to: their Remind me shows a tick, and a tap unsubscribes.
  const reminders = useShowReminders((upcoming.shows ?? []).map((show) => show.streamingId));
  const push = usePushNotifications();
  // Read afresh on each Remind me: on iOS push starts after this screen is drawn, so `push.enabled` can lag.
  const checkPushOn = async () => {
    void push.refresh();
    return (await onesignal.getPermissionStatus()) === "granted" && (await onesignal.isOptedIn());
  };
  const insets = useSafeAreaInsets();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();

  const liveSales = useLLGroup<LiveSalesRail01Props>(["home", "tile1"]);
  const upcomingStrip = useLLGroup<UpcomingLiveStrip01Props>(["home", "tile6"]);
  const grid = useLLGroup<ProductGrid01Props>(["home", "tile2"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
    photosPerCard: app.productPhotos.photosPerCard,
  });
  const header = useLLGroup<CollectionHeader01Props>(["home", "tile4"]);
  // sdk-shopify's collection page (0.15, "Way 1"): its products, paged, in the shopper's order and
  // filters; the shopper's products per row (every grid with the switch together); favourites; Quick Add.
  const products = useCollectionPage({ handle: grid.collectionHandle, imageTransform: CARD_IMAGE });
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  const homeTile5 = useLLGroup<CollectionsGrid01Props>(["home", "tile5"]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* The grid is the scroller (FlashList); the live rail and the heading scroll above it as its
          children. */}
      <ProductGrid01
        llPath="home.tile2"
        {...grid}
        products={products.products}
        columns={columns}
        favoriteIds={wishlist.ids}
        loading={products.loading}
        loadingMore={products.loadingMore}
        error={products.error}
        onRetry={products.retry}
        onEndReached={products.loadMore}
        // One pull reads the grid and the live rail.
        onRefresh={() => {
          products.refresh();
          void rail.refresh();
          void upcoming.refresh();
        }}
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      >
        <LiveSalesRail01
          llPath="home.tile1"
          {...liveSales}
          live={onAir}
          videoActive={rail.previewActive && !onAirPreRecorded}
          replays={rail.replays}
          onPressLive={() => onAir && nav.navigate(onAirPreRecorded ? "PreRecordLive" : "Live", { streamId: onAir.streamingId })}
          onPressReplay={(replay) => nav.navigate("Replay", { feedId: replay.id })}
          onPressAction={() => nav.navigate("Tabs", { screen: "LiveTab" })}
        />
        <UpcomingLiveStrip01
          llPath="home.tile6"
          {...upcomingStrip}
          shows={upcoming.shows}
          paused={!homeOnShow}
          notificationsOn={push.enabled}
          pushPermission={push.permission}
          checkNotificationsOn={checkPushOn}
          storeName={APP_INFO.name}
          bottomInset={insets.bottom}
          onPressShow={(show) => nav.navigate("UpcomingLive", { streamId: show.streamingId })}
          onTurnOnPush={push.turnOn}
          onOpenSettings={push.openSettings}
          onAddToCalendar={openShowInCalendar}
          onReminded={(show) => reminders.remind(show.streamingId)}
          remindedIds={reminders.remindedIds}
          onUnremind={async (show) => {
            // Only the count comes down: the go-live push still reaches this phone. The toast once it's taken
            // back: a failed one leaves the reminder set, and the button says so.
            const count = await reminders.unremind(show.streamingId);
            if (typeof count === "number") showToast(unsubscribedWords(upcomingStrip.unsubscribedMessage), "info");
            return count;
          }}
        />
        <CollectionsGrid01
          llPath="home.tile5"
          {...homeTile5}
          onPress={(handle) => nav.navigate("Collection", { handle })}
        />
        <CollectionHeader01
          llPath="home.tile4"
          {...header}
          filters={products.availableFilters}
          selectedFilters={products.selectedFilters}
          onApplyFilters={products.setFilters}
          onRemoveFilter={products.removeFilter}
          sortId={products.sortId}
          onSelectSort={products.setSortId}
          columns={columns}
          onChangeColumns={setColumns}
        />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
