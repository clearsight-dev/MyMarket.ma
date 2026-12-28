import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import {
  CARD_IMAGE,
  cardImageUrl,
  PRODUCT_PAGE_IMAGE,
  shopify,
  useCart,
  useCheckout,
  useProductPage,
  useQuickAdd,
  useWishlist,
} from "@tiledev/sdk-shopify";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  PdpOverlayControls01,
  ProductDescription01,
  ProductMediaSlider01,
  ProductPageBottomBar01,
  ProductRecommendations01,
  ProductTitle01,
  VariantSelector01,
  type PdpOverlayControls01Props,
  type ProductDescription01Props,
  type ProductMediaSlider01Props,
  type ProductPageBottomBar01Props,
  type ProductRecommendations01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import { DefaultEvents, productParams } from "@tiledev/sdk-analytics-core";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import PriceUnderTitle from "./PriceUnderTitle";

const COPY = {
  errorLabel: "Couldn't load this product",
  backLabel: "Go back",
};

type ProductRoute = RouteProp<{ Product: { handle?: string; playVideo?: "1" } }, "Product">;

/**
 * How long after sharing a link the same link opens nothing (ENG-983, 2026-10-23: on Android a quick double
 * tap opened the share sheet twice, as React Native's share answers as soon as it has started the sheet,
 * before the shopper sees it). The same link a second later is a new share.
 */
const SHARE_AGAIN_AFTER_MS = 1000;

/**
 * Product page. sdk-shopify's `useProductPage` owns the product logic: the cache-first product (its
 * preview carries the variants, so the picker and Add to Cart work in the first frame), the variant
 * selection and price, stock and the pre-write stock ceiling (its refusal toasts through the SDK's
 * alerts), the gallery's opening slide, the description, the share link, and buying (`purchase`, 0.15,
 * "Way 1": what the bottom bar offers and what its buttons do, the stepper included). A sold-out size can't be added: the bar says Sold out
 * (docs/D2C.md).
 *
 * This screen keeps what is the app's own: the Live Layer per tile, navigation, the share
 * sheet, analytics, recording the view for the recently viewed list, and the "Success!" sheet's visibility.
 * The video players, the description and the photo gallery start after the push animation, not in the
 * first frame; the bottom bar's "Success!" sheet mounts the first time it opens.
 *
 * The gallery is the product's own media (ProductMediaSlider01). amore-v2's led with a live show's featured
 * clip (ProductGalleryWithLiveClip01); the D2C base has no live selling (docs/D2C.md).
 */
export default function Product() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { handle, playVideo } = useRoute<ProductRoute>().params ?? {};
  const { getThemeValue, text, fontScaling } = useTheme();
  const analytics = useAnalytics();

  // False for the page's first render, true right after it (`setImmediate`). The heavy parts wait for it
  // (videos, the description, "You May Also Like", the photo gallery), so the first render is light and the
  // page can start sliding in sooner. It doesn't wait for the slide-in itself: neither did React Native
  // 0.81's InteractionManager, which this replaces (decided 2026-12-16, Head of Engineering).
  const [pageFinishedOpening, setPageFinishedOpening] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);
  // The last link shared and when: the same link within `SHARE_AGAIN_AFTER_MS` opens nothing (a double tap).
  const lastShare = useRef<{ url: string; at: number } | null>(null);

  useEffect(() => {
    const id = setImmediate(() => setPageFinishedOpening(true));
    return () => clearImmediate(id);
  }, []);

  // Read before the product: the two-button bar shows an add itself, so "Success!" doesn't open.
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  // The bottom bar and its "Success!" sheet, one tile (2026-10-03; tile6 and tile7 were the two halves, and
  // their numbers aren't reused).
  const bottomBar = useLLGroup<Partial<ProductPageBottomBar01Props>>(["product", "tile12"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
  });

  const productPage = useProductPage(handle, {
    imageTransform: PRODUCT_PAGE_IMAGE,
    playVideo: playVideo === "1",
    // Below the fold: parsed after the push animation.
    parseDescription: pageFinishedOpening,
    // Once per product, without a variant: the price the card showed. The view also goes on this phone's
    // recently viewed list (sdk-shopify keeps it), which RecentlyViewed01 shows.
    onView: (product) => {
      analytics.track(DefaultEvents.PRODUCT_VIEW, productParams(product));
      void shopify.recentlyViewed.record({ id: product.id, handle: product.handle });
    },
    onAdded: () => {
      // "Success!" after an add, unless the two-button bar shows it itself or the PM turned the sheet off.
      if (bottomBar.layout !== "twoButtons" && bottomBar.successSheet !== false) setSheetVisible(true);
    },
    // "You May Also Like": below the fold, read after the push animation, in the grids' card size.
    recommendations: { enabled: pageFinishedOpening, imageTransform: CARD_IMAGE },
  });
  const { shown: displayedProduct, selection, purchase } = productPage;

  const slider = useLLGroup<Partial<ProductMediaSlider01Props>>(["product", "tile1"]);
  // The group's `showPriceUnderTitle` is the screen's (story 27): ProductTitle01 declares it and draws nothing for it.
  const title = useLLGroup<Partial<ProductTitle01Props>>(["product", "tile2"]);
  const picker = useLLGroup<Partial<VariantSelector01Props>>(["product", "tile3"]);
  const description = useLLGroup<Partial<ProductDescription01Props>>(["product", "tile4"]);
  const controls = useLLGroup<Partial<PdpOverlayControls01Props>>(["product", "tile5"], undefined, {
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
  });
  const recommended = useLLGroup<Partial<ProductRecommendations01Props>>(["product", "tile9"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });

  const { itemCount } = useCart();
  // Quick Add to Cart on "You May Also Like", when Common Buttons turns it on.
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  // The recommendations' stars (ENG-944: "You May Also Like" had none), as Search's row has them.
  const wishlist = useWishlist();
  // "Success!"'s Checkout: the sheet closes once the shopper is on their way.
  const checkout = useCheckout({
    onReady: () => {
      nav.navigate("Checkout");
      setSheetVisible(false);
    },
  });

  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }));

  if (!displayedProduct && (productPage.notFound || productPage.error)) {
    return (
      <View style={[styles.centered, { backgroundColor: getThemeValue("colors.background") }]}>
        <Text allowFontScaling={fontScaling} style={[{ color: "#707070" }, text("body", { size: 14 })]}>{COPY.errorLabel}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={COPY.backLabel}
          onPress={goBack}
          style={({ pressed }) => [styles.retry, { backgroundColor: getThemeValue("colors.primary") }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue("colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
            {COPY.backLabel}
          </Text>
        </Pressable>
      </View>
    );
  }

  // The phone's share sheet with the product's page: iOS takes the link as `url`, Android as text. A double
  // tap opens one sheet (ENG-983); a dismissed sheet, or none (the web preview), is nothing to report.
  async function share() {
    const url = productPage.shareUrl;
    if (!url) return;
    const now = Date.now();
    if (lastShare.current && lastShare.current.url === url && now - lastShare.current.at < SHARE_AGAIN_AFTER_MS) return;
    lastShare.current = { url, at: now };
    try {
      await Share.share(Platform.OS === "ios" ? { url } : { message: url });
    } catch {
      // Dismissed, or no share sheet.
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: getThemeValue("colors.background") }]}>
      <ScrollView
        style={styles.flex}
        // The media starts just below the notch and status bar (decided 2026-10-08, Head of Engineering: "Just
        // below the notch"; from 2026-10-02 it ran under them, which read as the notch covering the photo).
        // The pinned controls stay where they were.
        contentContainerStyle={[styles.scrollBody, { paddingTop: insets.top }]}
        showsVerticalScrollIndicator={false}
      >
        <ProductMediaSlider01
          llPath="product.tile1"
          {...slider}
          media={productPage.media.items}
          initialIndex={productPage.media.initialIndex}
          // Each variant picked shows its photo (sdk-shopify 0.14's selection; "On every pick", 2026-10-12).
          pickedIndex={selection.mediaIndex}
          pickCount={selection.pickCount}
          // Always the card's own size, even when the stored preview already has the gallery's:
          // that is the copy in the image cache.
          placeholderUrl={cardImageUrl(productPage.media.previewImageUrl)}
          playVideos={pageFinishedOpening}
          zoomEnabled={pageFinishedOpening}
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
        <ProductTitle01
          llPath="product.tile2"
          {...title}
          title={displayedProduct?.title}
          lowStock={selection.lowStock}
          onShare={() => void share()}
        />
        {title.showPriceUnderTitle === true ? (
          <PriceUnderTitle price={selection.price.price} compareAtPrice={selection.price.compareAtPrice} />
        ) : null}
        <VariantSelector01 llPath="product.tile3" {...picker} groups={selection.optionStates} onSelect={selection.setOption} />
        <ProductDescription01 llPath="product.tile4" {...description} blocks={productPage.description.blocks} />
        <ProductRecommendations01
          llPath="product.tile9"
          {...recommended}
          products={productPage.recommendations.products}
          favoriteIds={wishlist.ids}
          onToggleFavorite={(product) => void wishlist.toggle(product)}
          onQuickAdd={quickAdd.add}
          addingProductIds={quickAdd.addingProductIds}
          onPressProduct={(product) => {
            // A new page on top, so back returns here.
            nav.dispatch(StackActions.push("Product", { handle: product.handle }));
          }}
        />
      </ScrollView>

      {/* Outside the ScrollView so back, favourite and cart never scroll away. */}
      <PdpOverlayControls01
        llPath="product.tile5"
        {...controls}
        top={insets.top}
        isFavorite={productPage.favorite.isFavorite}
        cartCount={itemCount}
        onBack={goBack}
        onToggleFavorite={displayedProduct ? () => void productPage.favorite.toggle() : undefined}
        onCart={() => nav.navigate("Cart")}
      />

      <ProductPageBottomBar01
        llPath="product.tile12"
        {...bottomBar}
        mode={purchase.mode}
        inCartCount={purchase.inCartCount}
        updating={purchase.updating}
        price={selection.price.price}
        compareAtPrice={selection.price.compareAtPrice}
        selectionLabel={selection.label}
        pending={!selection.known}
        adding={productPage.cart.adding}
        soldOut={selection.known && !selection.variant}
        onAddToCart={purchase.add}
        onPreorder={purchase.preorder}
        onIncrease={purchase.increase}
        onDecrease={purchase.removeOne}
        bottomInset={insets.bottom}
        onViewCart={() => nav.navigate("Cart")}
        sheetVisible={sheetVisible}
        sheetTitle={displayedProduct?.title}
        sheetImageUrl={selection.variant?.image?.url ?? productPage.media.firstImageUrl}
        checkingOut={checkout.preparing}
        onCloseSheet={() => setSheetVisible(false)}
        onCheckout={() => void checkout.start()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrollBody: { paddingBottom: 24 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.8 },
});
