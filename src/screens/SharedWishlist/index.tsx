import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { Image } from "@tiledev/react-native-performant-image";
import { isWishlistShareCode, useCart, useQuickAdd, useWishlist, type Product } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ListHeader01,
  ProductGrid01,
  SettingsHeader01,
  type EmptyState01Props,
  type ListHeader01Props,
  type ProductGrid01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { useSharedFavourites } from "@/integrations/sharedWishlist";

type SharedWishlistRoute = RouteProp<{ SharedWishlist: { wishlistshare?: string } }, "SharedWishlist">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
/** The bar says what this is; the sharer's name heads the grid. */
const HEADER: SettingsHeader01Props = { title: "Shared wishlist" };
const HEADING: ListHeader01Props = { countLabel: "{count} saved" };
const NOT_SHARED: EmptyState01Props = {
  title: "This wishlist isn't shared anymore.",
  message: "Whoever shared it has stopped, or the link is incomplete. There's plenty more to explore!",
  actionLabel: "Explore Products",
};
const NOTHING_LEFT: EmptyState01Props = {
  title: "Nothing in this wishlist is for sale right now.",
  message: "Everything on it has sold out or left the store. There's plenty more to explore!",
  actionLabel: "Explore Products",
};

/**
 * A wishlist someone shared (sdk-shopify 0.29, docs/shopper-profile.md). Its link is on the store's own site,
 * `https://{store}/pages/wishlist?wishlistshare={code}`; the app opens the same path (`pages/wishlist`) here,
 * from the app's own scheme or a store link in the app (`screenForLink`), and from the store's domain once the
 * app has universal links for it.
 *
 * The sharer's photo and "{name}'s wishlist" head the grid. Its cards come from the link's snapshot at once and
 * turn into the store's live products as they're read; one the store no longer sells is left out. Its tiles are
 * its own (`sharedWishlist.tile1–5`, §6.4), so the store styles this grid apart from the Favorites tab's. Stars
 * save to the viewer's own favourites, and Quick Add works as anywhere else. No sign-in needed.
 */
export default function SharedWishlist() {
  const { theme } = useTheme();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const code = useRoute<SharedWishlistRoute>().params?.wishlistshare;
  const shared = useSharedFavourites(isWishlistShareCode(code) ? code : null);
  const { itemCount } = useCart();
  const wishlist = useWishlist();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  const insets = useSafeAreaInsets();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  const header = useLLGroup<SettingsHeader01Props>(["sharedWishlist", "tile1"], HEADER, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const grid = useLLGroup<ProductGrid01Props>(["sharedWishlist", "tile2"], undefined, {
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
  const heading = useLLGroup(["sharedWishlist", "tile3"], HEADING);
  const notSharedMessage = useLLGroup(["sharedWishlist", "tile4"], NOT_SHARED);
  const nothingLeftMessage = useLLGroup(["sharedWishlist", "tile5"], NOTHING_LEFT);

  const notShared = shared.status === "notFound";
  const nothingLeft = shared.status === "ready" && shared.products.length === 0;
  // A card still drawn from the snapshot is starred by id, so the phone fetches the product rather than keeping the card.
  const toggleFavorite = (product: Product) => void wishlist.toggle(shared.fromSnapshot.has(product.id) ? product.id : product);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SettingsHeader01
        llPath="sharedWishlist.tile1"
        {...header}
        cartCount={itemCount}
        onBack={() => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }))}
        onPressCart={() => nav.navigate("Cart")}
        favoritesCount={wishlist.ids.length}
        onPressFavorites={() => nav.navigate("Tabs", { screen: "Favorites" })}
      />
      <EmptyState01
        llPath="sharedWishlist.tile4"
        {...notSharedMessage}
        visible={notShared}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      <EmptyState01
        llPath="sharedWishlist.tile5"
        {...nothingLeftMessage}
        visible={nothingLeft}
        onAction={() => nav.navigate("Tabs", { screen: "Home" })}
      />
      {/* The grid is the scroller (FlashList); who shared it scrolls above it as its child. */}
      <ProductGrid01
        llPath="sharedWishlist.tile2"
        {...grid}
        hidden={notShared || nothingLeft}
        products={shared.products}
        favoriteIds={wishlist.ids}
        loading={shared.status === "loading"}
        error={shared.status === "failed"}
        onRetry={shared.reload}
        prefetchPhotos
        onPressProduct={(product, { playVideo }) => nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) })}
        onToggleFavorite={toggleFavorite}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
        bottomInset={insets.bottom}
      >
        <View style={styles.sharer}>
          {shared.photoUrl ? (
            <Image
              testID="shared-wishlist-photo"
              source={{ uri: shared.photoUrl }}
              style={styles.photo}
              resizeMode="cover"
              transition={0}
            />
          ) : null}
          <View style={styles.heading}>
            <ListHeader01 llPath="sharedWishlist.tile3" {...heading} title={shared.title} count={shared.products.length} />
          </View>
        </View>
      </ProductGrid01>
    </View>
  );
}

const PHOTO = 48;

const styles = StyleSheet.create({
  root: { flex: 1 },
  sharer: { flexDirection: "row", alignItems: "center", paddingLeft: 14 },
  photo: { width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2 },
  heading: { flex: 1 },
});
