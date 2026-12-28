import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { collectionViewParams, DefaultEvents } from "@tiledev/sdk-analytics-core";
import { CARD_IMAGE, useCart, useCollectionPage, useGridColumns, useQuickAdd, useWishlist, type CollectionSortId } from "@tiledev/sdk-shopify";
import { useMemo, useRef, useState } from "react";
import { Animated, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CartBar01,
  CategorySidebar01,
  CollectionBanner01,
  CollectionHeader01,
  ProductGrid01,
  SettingsHeader01,
  type CartBar01Props,
  type CategorySidebar01Props,
  type CollectionBanner01Props,
  type CollectionHeader01Props,
  type ProductGrid01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { EmptyListPicture, LoadingPicture } from "@/components/states";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";
import { useCardCart } from "@/core/services/cardCart";
import { useCategoriesBeside, useCollectionFacts } from "@/core/services/departments";

type CollectionRoute = RouteProp<{ Collection: { handle?: string } }, "Collection">;

/** The website's orders, in its order. */
const SORTS: CollectionSortId[] = [
  "featured",
  "best-selling",
  "title-ascending",
  "title-descending",
  "price-ascending",
  "price-descending",
  "created-ascending",
  "created-descending",
];

/** A page under another one can report no size at all; the size it had stays, so going back moves nothing. */
function keep(event: LayoutChangeEvent, set: (height: number) => void) {
  const { height } = event.nativeEvent.layout;
  if (height > 0) set(height);
}

/**
 * One collection's products: a Shop card, a link (`collections/:handle`) or a push opens it. The bar
 * holds back, the collection's title (Shopify's, empty until the first page arrives), favourites and the
 * cart; the grid pages, refreshes, sorts and filters as on the Home tabs (sdk-shopify's
 * `useCollectionPage`, 0.15, "Way 1"). The collection comes from the route, so it isn't a Live Layer
 * field here. Production's `collectionView` goes once per collection, when its first page has products
 * (its `listName` falls back to the handle while there is no title: production meant to, but never did).
 * As in the old app, the menu's neighbouring collections stand in a column beside the products (the store's
 * main menu in Shopify has them), a tap showing one here; the name and description are on a card above, and the cart bar floats
 * at the foot while the cart holds something.
 * Back returns to where the shopper came from, or the Shop tab from a link.
 */
export default function Collection() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { handle: opened } = useRoute<CollectionRoute>().params ?? {};
  // A tap in the side column shows that collection here, until the page is opened for another.
  const [picked, setPicked] = useState<{ from?: string; handle: string } | null>(null);
  const { categories, handle: first, loading: finding } = useCategoriesBeside(opened);
  const handle = picked && picked.from === opened ? picked.handle : first;
  const facts = useCollectionFacts(useMemo(() => [...categories.map((category) => category.handle), ...(handle ? [handle] : [])], [categories, handle]));
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  const header = useLLGroup<SettingsHeader01Props>(["collection", "tile1"], undefined, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const grid = useLLGroup<ProductGrid01Props>(["collection", "tile2"], undefined, {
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
  const heading = useLLGroup<CollectionHeader01Props>(["collection", "tile3"]);
  const sidebar = useLLGroup<CategorySidebar01Props>(["collection", "tile4"]);
  const banner = useLLGroup<CollectionBanner01Props>(["collection", "tile5"]);
  const cartBar = useLLGroup<CartBar01Props>(["collection", "tile6"]);
  const products = useCollectionPage({
    handle,
    imageTransform: CARD_IMAGE,
    // Every list opens on its bestsellers.
    initialSortId: "best-selling",
    onView: (collection) => analytics.track(DefaultEvents.COLLECTION_VIEW, collectionViewParams(collection)),
  });
  const { columns, setColumns } = useGridColumns(grid.columns);
  const wishlist = useWishlist();
  const { itemCount, cart } = useCart();
  const cardCart = useCardCart();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  // The menu's name for the collection, as the column has it, else the collection's own.
  const title = categories.find((category) => category.handle === handle)?.title ?? products.title ?? "";
  // Its room is kept while the menu loads, and never measured: the cards have their size in the first frame.
  const beside = sidebar.hide !== true && (finding || categories.length > 0);
  const columnWidth = beside ? Math.min(120, Math.max(64, Number(sidebar.width) || 80)) : 0;
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const scrolled = useRef(new Animated.Value(0)).current;
  const [measuredBanner, setMeasuredBanner] = useState(0);
  // No words, no banner (CollectionBanner01), and none of its room: `keep` holds on to the last one's height.
  const description = (handle ? facts[handle]?.description : "") ?? "";
  const bannerHeight = description.trim() && banner.hide !== true ? measuredBanner : 0;
  const [barHeight, setBarHeight] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const lift = useMemo(
    () => (bannerHeight > 0 ? scrolled.interpolate({ inputRange: [0, bannerHeight], outputRange: [0, -bannerHeight], extrapolate: "clamp" }) : 0),
    [scrolled, bannerHeight],
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="collection.tile1"
        {...header}
        title={title}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("CollectionsList")))}
        onPressCart={() => nav.navigate("Cart")}
        // The bar's favourites star (when its tile shows it): the saved count, and the Favorites tab.
        favoritesCount={wishlist.ids.length}
        onPressFavorites={() => nav.navigate("Wishlist")}
      />
      <View style={styles.page} onLayout={(event) => keep(event, setPageHeight)}>
        {/* At the end of a row, so the column's room is on the right in Arabic. */}
        <View style={styles.list}>
          <View style={{ width: windowWidth - columnWidth }}>
            <ProductGrid01
              llPath="collection.tile2"
              {...grid}
              // A new collection starts at its top.
              key={handle}
              products={products.products}
              // Beside the column there is room for two cards a row.
              columns={beside && columns === "3" ? "2" : columns}
              compact={beside}
              favoriteIds={wishlist.ids}
              loading={products.loading}
              loadingPicture={<LoadingPicture page="plp" beside={columnWidth} />}
              emptyPicture={<EmptyListPicture />}
              loadingMore={products.loadingMore}
              error={products.error}
              onRetry={products.retry}
              onEndReached={products.loadMore}
              onRefresh={products.refresh}
              onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
              onToggleFavorite={(product) => void wishlist.toggle(product)}
              onQuickAdd={quickAdd.add}
              addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
              cartQuantities={cardCart.quantities}
              onChangeQuantity={cardCart.change}
              // Clear of the cart bar, which floats over the last row.
              bottomInset={insets.bottom + (itemCount > 0 && cartBar.hide !== true ? 76 : 0)}
              headerInset={bannerHeight + barHeight}
              onScrollTo={(offset) => scrolled.setValue(offset)}
            />
          </View>
        </View>
        {/* Over the list and moved by its scroll: the banner leaves, and the column and the sort bar (above the
            products only) stop at the top. */}
        <Animated.View pointerEvents="box-none" style={[styles.over, { transform: [{ translateY: lift }] }]}>
          <View pointerEvents="none" style={styles.behindBanner} onLayout={(event) => keep(event, setMeasuredBanner)}>
            <CollectionBanner01 llPath="collection.tile5" {...banner} title={title} description={description} />
          </View>
          <View pointerEvents="box-none" style={styles.beside}>
            <View style={[styles.column, { height: pageHeight }]}>
              <CategorySidebar01
                llPath="collection.tile4"
                {...sidebar}
                width={columnWidth}
                loading={finding}
                categories={categories}
                pictures={facts}
                selectedHandle={handle}
                onSelect={(next) => {
                  scrolled.setValue(0);
                  setPicked({ from: opened, handle: next });
                }}
              />
            </View>
            <View style={styles.sortBar} onLayout={(event) => keep(event, setBarHeight)}>
              <CollectionHeader01
                llPath="collection.tile3"
                {...heading}
                title={title}
                filters={products.availableFilters}
                selectedFilters={products.selectedFilters}
                onApplyFilters={products.setFilters}
                onRemoveFilter={products.removeFilter}
                sortChoices={SORTS}
                sortId={products.sortId}
                onSelectSort={products.setSortId}
                {...(beside ? { showLayoutSwitch: false } : {})}
                columns={columns}
                onChangeColumns={setColumns}
              />
            </View>
          </View>
        </Animated.View>
      </View>
      <CartBar01
        llPath="collection.tile6"
        {...cartBar}
        cartCount={itemCount}
        photos={(cart?.lines ?? []).flatMap((line) => line.merchandise.image?.url ?? [])}
        onPress={() => nav.navigate("Cart")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1, overflow: "hidden" },
  over: { position: "absolute", top: 0, start: 0, end: 0 },
  behindBanner: { backgroundColor: "#FFFFFF" },
  beside: { flexDirection: "row", alignItems: "flex-start" },
  sortBar: { flex: 1, backgroundColor: "#FFFFFF" },
  column: { flexShrink: 0 },
  list: { flex: 1, flexDirection: "row", justifyContent: "flex-end" },
});
