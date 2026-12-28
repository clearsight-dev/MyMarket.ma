import { useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { CARD_IMAGE, useCart, useCollectionProducts, useQuickAdd, useWishlist } from "@tiledev/sdk-shopify";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import {
  AnnouncementBar01,
  BannerCarousel01,
  CategoryGrid01,
  ImageBanner01,
  ProductCarousel01,
  UspList01,
  type AnnouncementBar01Props,
  type BannerCarousel01Props,
  type CategoryGrid01Props,
  type ImageBanner01Props,
  type ProductCarousel01Props,
  type UspList01Props,
} from "@/components/modules";
import { openWebPage } from "@/core/services/storeLinks";
import { useAppSettings, useLL, useLLGroup, useTheme } from "@/core/providers";
import { useCardCart } from "@/core/services/cardCart";
import { openScreenByName } from "@/navigation/tabPage";

/** How many products a row reads: its `productCount`, 2–12, 8 when unset. */
const productCountOf = (count: unknown) => Math.min(12, Math.max(2, Math.round(Number(count) || 8)));

/** The bubble's height, its 16 from the foot, and air above it. */
const CART_BAR_ROOM = 88;

/**
 * Home, in the live MyMarket app's order: the delivery announcement, the banners, the categories, a banner, two
 * product rows, a second grid of collections (Arabic's "Essentials"; hidden in the other languages), a banner, two more
 * rows and the store's promises. What each tile shows is the store's Live Layer, one file per language. A pull reads
 * the product rows again.
 */
export default function Home() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { theme } = useTheme();
  // The banners play only while Home is the screen on show.
  const screenOnShow = useIsFocused();

  // The Settings panel's Common Buttons and product photos: each product tile's default for these.
  const app = useAppSettings();

  const announcement = useLLGroup<AnnouncementBar01Props>(["home", "tile15"]);
  const banners = useLLGroup<BannerCarousel01Props>(["home", "tile6"]);
  const categories = useLLGroup<CategoryGrid01Props>(["home", "tile5"]);
  const firstBanner = useLLGroup<ImageBanner01Props>(["home", "tile9"]);
  const essentials = useLLGroup<CategoryGrid01Props>(["home", "tile16"]);
  const secondBanner = useLLGroup<ImageBanner01Props>(["home", "tile17"]);
  const promises = useLLGroup<UspList01Props>(["home", "tile20"]);
  const firstRow = useLLGroup<ProductCarousel01Props>(["home", "tile8"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const secondRow = useLLGroup<ProductCarousel01Props>(["home", "tile10"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const thirdRow = useLLGroup<ProductCarousel01Props>(["home", "tile18"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const fourthRow = useLLGroup<ProductCarousel01Props>(["home", "tile19"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });

  // Each product row reads its own collection, as many products as it shows.
  const firstRowProducts = useCollectionProducts({
    handle: firstRow.collectionHandle,
    pageSize: productCountOf(firstRow.productCount),
    imageTransform: CARD_IMAGE,
  });
  const secondRowProducts = useCollectionProducts({
    handle: secondRow.collectionHandle,
    pageSize: productCountOf(secondRow.productCount),
    imageTransform: CARD_IMAGE,
  });
  const thirdRowProducts = useCollectionProducts({
    handle: thirdRow.collectionHandle,
    pageSize: productCountOf(thirdRow.productCount),
    imageTransform: CARD_IMAGE,
  });
  const fourthRowProducts = useCollectionProducts({
    handle: fourthRow.collectionHandle,
    pageSize: productCountOf(fourthRow.productCount),
    imageTransform: CARD_IMAGE,
  });
  const wishlist = useWishlist();
  const cardCart = useCardCart();
  // The View Cart bubble (HomeLayout's CartBar01) floats over the page's foot once something is in the cart: room for it
  // under the last section, so nothing stays hidden behind it.
  const { itemCount } = useCart();
  const cartBarHidden = useLL<unknown>(["homeLayout", "tile5", "hide"]) === true;
  const cartBarRoom = itemCount > 0 && !cartBarHidden ? CART_BAR_ROOM : 0;
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });

  const openCollection = (handle: string) => nav.navigate("Collection", { handle });
  const openProduct = (handle: string) => nav.navigate("Product", { handle });
  const openScreen = (screen: string) => openScreenByName(nav, screen);
  const readProductRowsAgain = () => {
    firstRowProducts.refresh();
    secondRowProducts.refresh();
    thirdRowProducts.refresh();
    fourthRowProducts.refresh();
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      showsVerticalScrollIndicator={false}
      testID="home-scroll"
      contentContainerStyle={{ paddingBottom: cartBarRoom }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={readProductRowsAgain} />}
    >
      <AnnouncementBar01 llPath="home.tile15" {...announcement} />
      <BannerCarousel01
        llPath="home.tile6"
        {...banners}
        playing={screenOnShow}
        onPress={openCollection}
        onPressUrl={openWebPage}
        onOpenProduct={openProduct}
        onOpenScreen={openScreen}
      />
      <CategoryGrid01 llPath="home.tile5" {...categories} onPress={openCollection} />
      <ImageBanner01 llPath="home.tile9" {...firstBanner} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
      <ProductCarousel01
        llPath="home.tile8"
        {...firstRow}
        products={firstRowProducts.products}
        loading={firstRowProducts.loading}
        error={firstRowProducts.error}
        onRetry={firstRowProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(firstRow.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
      />
      <ProductCarousel01
        llPath="home.tile10"
        {...secondRow}
        products={secondRowProducts.products}
        loading={secondRowProducts.loading}
        error={secondRowProducts.error}
        onRetry={secondRowProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(secondRow.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
      />
      <CategoryGrid01 llPath="home.tile16" {...essentials} onPress={openCollection} />
      <ImageBanner01 llPath="home.tile17" {...secondBanner} onPress={openCollection} onPressUrl={openWebPage} onOpenProduct={openProduct} onOpenScreen={openScreen} />
      <ProductCarousel01
        llPath="home.tile18"
        {...thirdRow}
        products={thirdRowProducts.products}
        loading={thirdRowProducts.loading}
        error={thirdRowProducts.error}
        onRetry={thirdRowProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(thirdRow.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
      />
      <ProductCarousel01
        llPath="home.tile19"
        {...fourthRow}
        products={fourthRowProducts.products}
        loading={fourthRowProducts.loading}
        error={fourthRowProducts.error}
        onRetry={fourthRowProducts.retry}
        favoriteIds={wishlist.ids}
        onPressProduct={(product) => openProduct(product.handle)}
        onPressViewAll={() => openCollection(fourthRow.collectionHandle ?? "")}
        onToggleFavorite={(product) => void wishlist.toggle(product)}
        onQuickAdd={quickAdd.add}
        addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
        cartQuantities={cardCart.quantities}
        onChangeQuantity={cardCart.change}
      />
      <UspList01 llPath="home.tile20" {...promises} onPress={openCollection} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
