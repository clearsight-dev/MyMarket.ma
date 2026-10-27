import { useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { CARD_IMAGE, openWebPage, useCollectionProducts, useQuickAdd, useRecentlyViewed, useWishlist } from "@tiledev/sdk-shopify";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import {
  BannerCarousel01,
  CollectionsCarousel01,
  CollectionsGrid01,
  ImageBanner01,
  ProductCarousel01,
  ProductGridSection01,
  RecentlyViewed01,
  SocialLinks01,
  VideoBanner01,
  type BannerCarousel01Props,
  type CollectionsCarousel01Props,
  type CollectionsGrid01Props,
  type ImageBanner01Props,
  type ProductCarousel01Props,
  type ProductGridSection01Props,
  type RecentlyViewed01Props,
  type SocialLinks01Props,
  type VideoBanner01Props,
} from "@/components/modules";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";

/** How many products a carousel or grid section reads: its `productCount`, 2–12, 8 when unset. */
const productCountOf = (count: unknown) => Math.min(12, Math.max(2, Math.round(Number(count) || 8)));

/**
 * Home, "Classic D2C" (decided 2026-10-26, Head of Engineering: a standard home screen, as Nike's or
 * Sparkl's, not a boutique's collection tabs): one scrolling page under the pinned header and announcement
 * (`HomeLayout`). In order: the banners carousel, the category circles, New Arrivals, an image banner,
 * Best Sellers, a grid of collections, a video banner, Trending, what the shopper viewed lately, and the
 * store's social links. Each tile is wired as its own `wiring.json` says; what it shows (collections,
 * pictures, words) is the store's Live Layer. A pull reads the three product rows again.
 */
export default function Home() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The banners play only while Home is the screen on show.
  const screenOnShow = useIsFocused();

  // The Settings panel's Common Buttons and product photos: each product tile's default for these.
  const app = useAppSettings();

  const banners = useLLGroup<BannerCarousel01Props>(["home", "tile6"]);
  const categories = useLLGroup<CollectionsCarousel01Props>(["home", "tile7"]);
  const newArrivals = useLLGroup<ProductCarousel01Props>(["home", "tile8"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const imageBanner = useLLGroup<ImageBanner01Props>(["home", "tile9"]);
  const bestSellers = useLLGroup<ProductCarousel01Props>(["home", "tile10"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const collections = useLLGroup<CollectionsGrid01Props>(["home", "tile5"]);
  const videoBanner = useLLGroup<VideoBanner01Props>(["home", "tile11"]);
  const trending = useLLGroup<ProductGridSection01Props>(["home", "tile12"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const recentlyViewed = useLLGroup<RecentlyViewed01Props>(["home", "tile13"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const socialLinks = useLLGroup<SocialLinks01Props>(["home", "tile14"]);

  // Each product row reads its own collection, as many products as it shows.
  const newArrivalsProducts = useCollectionProducts({
    handle: newArrivals.collectionHandle,
    pageSize: productCountOf(newArrivals.productCount),
    imageTransform: CARD_IMAGE,
  });
  const bestSellersProducts = useCollectionProducts({
    handle: bestSellers.collectionHandle,
    pageSize: productCountOf(bestSellers.productCount),
    imageTransform: CARD_IMAGE,
  });
  const trendingProducts = useCollectionProducts({
    handle: trending.collectionHandle,
    pageSize: productCountOf(trending.productCount),
    imageTransform: CARD_IMAGE,
  });
  const viewedLately = useRecentlyViewed({ limit: productCountOf(recentlyViewed.productCount), imageTransform: CARD_IMAGE });
  const wishlist = useWishlist();
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });
  const openProduct = (handle: string) => nav.navigate("Product", { handle });
  const openScreen = (screen: string) => nav.navigate(screen);
  const readProductRowsAgain = () => {
    newArrivalsProducts.refresh();
    bestSellersProducts.refresh();
    trendingProducts.refresh();
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.page}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={false} onRefresh={readProductRowsAgain} />}
    >
      <BannerCarousel01
        llPath="home.tile6"
        {...banners}
        playing={screenOnShow}
        onPress={openCollection}
        onPressUrl={openWebPage}
        onOpenProduct={openProduct}
        onOpenScreen={openScreen}
      />
      <CollectionsCarousel01 llPath="home.tile7" {...categories} onPress={openCollection} />
      <ProductCarousel01
        llPath="home.tile8"
        {...newArrivals}
        products={newArrivalsProducts.products}
        loading={newArrivalsProducts.loading}
        error={newArrivalsProducts.error}
        onRetry={newArrivalsProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(newArrivals.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      />
      <ImageBanner01 llPath="home.tile9" {...imageBanner} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
      <ProductCarousel01
        llPath="home.tile10"
        {...bestSellers}
        products={bestSellersProducts.products}
        loading={bestSellersProducts.loading}
        error={bestSellersProducts.error}
        onRetry={bestSellersProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(bestSellers.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      />
      <CollectionsGrid01 llPath="home.tile5" {...collections} onPress={openCollection} />
      <VideoBanner01
        llPath="home.tile11"
        {...videoBanner}
        playing={screenOnShow}
        onPress={openCollection}
        onPressUrl={openWebPage}
        onOpenProduct={openProduct}
        onOpenScreen={openScreen}
      />
      <ProductGridSection01
        llPath="home.tile12"
        {...trending}
        products={trendingProducts.products}
        loading={trendingProducts.loading}
        error={trendingProducts.error}
        onRetry={trendingProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(trending.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      />
      <RecentlyViewed01
        llPath="home.tile13"
        {...recentlyViewed}
        products={viewedLately.products}
        loading={viewedLately.loading}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={quickAdd.addingProductIds}
      />
      <SocialLinks01 llPath="home.tile14" {...socialLinks} onPressUrl={openWebPage} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { paddingBottom: 24 },
});
