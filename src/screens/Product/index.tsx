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
  EmptyState01,
  ImageBanner01,
  PdpOverlayControls01,
  ProductDescription01,
  ProductMediaSlider01,
  ProductPageBottomBar01,
  ProductCarousel01,
  ProductReviews01,
  ProductTitle01,
  VariantSelector01,
  type EmptyState01Props,
  type ImageBanner01Props,
  type PdpOverlayControls01Props,
  type ProductDescription01Props,
  type ProductMediaSlider01Props,
  type ProductPageBottomBar01Props,
  type ProductCarousel01Props,
  type ProductReviews01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import { LoadingPicture, MissingProductPicture } from "@/components/states";
import { DefaultEvents, productParams } from "@tiledev/sdk-analytics-core";
import { useNotifyMe } from "@/core/hooks/useNotifyMe";
import { useProductReviews } from "@/core/services/productReviews";
import { openWebPage } from "@/core/services/storeLinks";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import { useCardCart } from "@/core/services/cardCart";
import { tabPage, openScreenByName } from "@/navigation/tabPage";
import PriceUnderTitle from "./PriceUnderTitle";

// Neutral words, translated in the app; what the store publishes goes over them.
const MISSING: EmptyState01Props = {
  title: "This product isn’t available",
  message: "It may have been removed. Have a look at our other products.",
  actionLabel: "Go back",
};

type ProductRoute = RouteProp<{ Product: { handle?: string; playVideo?: "1" } }, "Product">;

/**
 * How long after sharing a link the same link opens nothing (ENG-983, 2026-10-23: on Android a quick double
 * tap opened the share sheet twice, as React Native's share answers as soon as it has started the sheet,
 * before the shopper sees it). The same link a second later is a new share.
 */
const SHARE_AGAIN_AFTER_MS = 1000;

/** The product's stars out of five and how many reviews they average (Shopify's `reviews.rating`); null without any. */
function ratingOf(product: unknown): { stars: number; count: number } | null {
  const rating = (product as { rating?: { value?: unknown; scaleMax?: unknown; count?: unknown } | null } | null)?.rating;
  const stars = (Number(rating?.value) / Number(rating?.scaleMax)) * 5;
  return Number.isFinite(stars) ? { stars, count: Math.max(0, Math.round(Number(rating?.count) || 0)) } : null;
}

/** What a price saves against the one before the sale, in whole percent; 0 without a saving. */
function savingPercent(price?: { amount: string } | null, before?: { amount: string } | null): number {
  const saving = Math.round((1 - Number(price?.amount) / Number(before?.amount)) * 100);
  return saving > 0 && saving <= 100 ? saving : 0;
}

/** PdpOverlayControls01's bar and its line, which the loading outline starts under. */
const BAR_HEIGHT = 58;

/**
 * Product page. sdk-shopify's `useProductPage` owns the product logic: the cache-first product (its
 * preview carries the variants, so the picker and Add to Cart work in the first frame), the variant
 * selection and price, stock and the pre-write stock ceiling (its refusal toasts through the SDK's
 * alerts), the gallery's opening slide, the description, the share link, and buying (`purchase`, 0.15,
 * "Way 1": what the bottom bar offers and what its buttons do, the stepper included). A sold-out size can't be added: the bar offers Notify Me (`useNotifyMe`)
 * (docs/D2C.md).
 *
 * This screen keeps what is the app's own: the Live Layer per tile, navigation, the share
 * sheet, analytics, recording the view for the recently viewed list, and the "Success!" sheet's visibility.
 * The video players, the description and the photo gallery start after the push animation, not in the
 * first frame; the bottom bar's "Success!" sheet mounts the first time it opens.
 *
 * The gallery is the product's own media (ProductMediaSlider01). The app has no live
 * selling (docs/D2C.md).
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

  const missing = useLLGroup(["product", "tile13"], MISSING);
  const reviewWords = useLLGroup<ProductReviews01Props>(["product", "tile14"]);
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
  const notifyMe = useNotifyMe({ product: displayedProduct, variant: selection.variant });
  // After the page has slid in, so they never slow its opening.
  const reviews = useProductReviews(pageFinishedOpening && !reviewWords.hide ? displayedProduct?.id : undefined);

  const slider = useLLGroup<Partial<ProductMediaSlider01Props>>(["product", "tile1"]);
  // The group's `showPriceUnderTitle` is the screen's (story 27): ProductTitle01 declares it and draws nothing for it.
  const title = useLLGroup<Partial<ProductTitle01Props>>(["product", "tile2"]);
  const picker = useLLGroup<Partial<VariantSelector01Props>>(["product", "tile3"]);
  const description = useLLGroup<Partial<ProductDescription01Props>>(["product", "tile4"]);
  const banner = useLLGroup<ImageBanner01Props>(["product", "tile15"]);
  const controls = useLLGroup<Partial<PdpOverlayControls01Props>>(["product", "tile5"], undefined, {
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
  });
  const recommended = useLLGroup<Partial<ProductCarousel01Props>>(["product", "tile9"], undefined, {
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
  const cardCart = useCardCart();
  // The recommendations' stars (ENG-944: "You May Also Like" had none), as Search's row has them.
  const wishlist = useWishlist();
  // "Success!"'s Checkout: the sheet closes once the shopper is on their way.
  const checkout = useCheckout({
    onReady: () => {
      nav.navigate("Checkout");
      setSheetVisible(false);
    },
  });

  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Home")));

  if (!displayedProduct && (productPage.notFound || productPage.error)) {
    return (
      <View style={[styles.root, { backgroundColor: getThemeValue("colors.background") }]}>
        <EmptyState01 llPath="product.tile13" {...missing} illustration={<MissingProductPicture />} visible onAction={goBack} />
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

  // In a bar of their own above the page, or pinned over the photo (the dashboard's Place).
  const inBar = controls.placement === "bar";
  const topButtons = (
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
  );

  return (
    <View style={[styles.root, { backgroundColor: getThemeValue("colors.background") }]}>
      {inBar ? topButtons : null}
      <ScrollView
        style={styles.flex}
        // The media starts just below the notch and status bar (decided 2026-10-08, Head of Engineering: "Just
        // below the notch"; from 2026-10-02 it ran under them, which read as the notch covering the photo).
        // The pinned controls stay where they were.
        contentContainerStyle={[styles.scrollBody, { paddingTop: inBar ? 0 : insets.top }]}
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
          saleBadgeTop={inBar ? 12 : 56}
          salePercent={savingPercent(selection.price.price, selection.price.compareAtPrice)}
        />
        <ProductTitle01
          llPath="product.tile2"
          {...title}
          title={displayedProduct?.title}
          lowStock={selection.lowStock}
          vendor={displayedProduct?.vendor}
          price={selection.price.price}
          compareAtPrice={selection.price.compareAtPrice}
          inStock={displayedProduct && selection.known ? !!selection.variant?.availableForSale : undefined}
          rating={ratingOf(displayedProduct)}
          onShare={() => void share()}
        />
        {title.showPriceUnderTitle === true ? (
          <PriceUnderTitle price={selection.price.price} compareAtPrice={selection.price.compareAtPrice} />
        ) : null}
        <VariantSelector01 llPath="product.tile3" {...picker} groups={selection.optionStates} onSelect={selection.setOption} />
        <ProductDescription01 llPath="product.tile4" {...description} blocks={productPage.description.blocks} />
        {reviews.status === "failed" ? null : (
          <ProductReviews01 llPath="product.tile14" {...reviewWords} reviews={reviews.reviews} total={reviews.total} loading={reviews.status === "loading"} />
        )}
        {/* The store's own banner, above "You May Also Like" as in the live app. */}
        <ImageBanner01
          llPath="product.tile15"
          {...banner}
          onPress={(collectionHandle) => nav.navigate("Collection", { handle: collectionHandle })}
          onPressUrl={openWebPage}
          onOpenProduct={(productHandle) => nav.dispatch(StackActions.push("Product", { handle: productHandle }))}
          onOpenScreen={(screen) => openScreenByName(nav, screen)}
        />
        <ProductCarousel01
          llPath="product.tile9"
          {...recommended}
          products={productPage.recommendations.products}
          favoriteIds={wishlist.ids}
          onToggleFavorite={(product) => void wishlist.toggle(product)}
          onQuickAdd={quickAdd.add}
          addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
          cartQuantities={cardCart.quantities}
          onChangeQuantity={cardCart.change}
          onPressProduct={(product) => {
            // A new page on top, so back returns here.
            nav.dispatch(StackActions.push("Product", { handle: product.handle }));
          }}
        />
      </ScrollView>

      {/* Opened with nothing to show yet (a link, a push): the page's outline. From a card, the product is there at once. */}
      {displayedProduct ? null : (
        <View style={[StyleSheet.absoluteFill, inBar ? { top: insets.top + BAR_HEIGHT } : { paddingTop: insets.top }, { backgroundColor: getThemeValue("colors.background") }]}>
          <LoadingPicture page="pdp" />
        </View>
      )}

      {/* Outside the ScrollView so back, favourite and cart never scroll away. */}
      {inBar ? null : topButtons}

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
        onNotifyMe={notifyMe.ask}
        notifyRequested={notifyMe.requested}
        notifyNeedsSignIn={notifyMe.needsSignIn}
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
});
