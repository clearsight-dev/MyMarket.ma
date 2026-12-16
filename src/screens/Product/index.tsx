import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { shareAddress, useFeaturedClip } from "@tiledev/sdk-apptile-live-selling";
import {
  CARD_IMAGE,
  cardImageUrl,
  isAuctioned,
  PRODUCT_PAGE_IMAGE,
  shopify,
  useCart,
  useCheckout,
  useCustomer,
  useProductPage,
  useQuickAdd,
  useSignIn,
  useWishlist,
} from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  PdpOverlayControls01,
  ProductDescription01,
  ProductGalleryWithLiveClip01,
  ProductPageBottomBar01,
  ProductRecommendations01,
  ProductTitle01,
  VariantSelector01,
  type PdpOverlayControls01Props,
  type ProductDescription01Props,
  type ProductGalleryWithLiveClip01Props,
  type ProductPageBottomBar01Props,
  type ProductRecommendations01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import { DefaultEvents, productParams, waitlistSubscriptionEvent } from "@tiledev/sdk-analytics-core";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";
import PriceUnderTitle from "./PriceUnderTitle";

const COPY = {
  errorLabel: "Couldn't load this product",
  backLabel: "Go back",
};

type ProductRoute = RouteProp<{ Product: { handle?: string; playVideo?: "1" } }, "Product">;

/**
 * Product page. sdk-shopify's `useProductPage` owns the product logic: the cache-first product (its
 * preview carries the variants, so the picker and Add to Cart work in the first frame), the variant
 * selection and price, stock and the pre-write stock ceiling (its refusal toasts through the SDK's
 * alerts), the gallery's opening slide, the description, the share link, and buying (`purchase`, 0.15,
 * "Way 1": what the bottom bar offers, with Cart Hold's held-out sizes through the cart extensions, and
 * what its buttons do, the stepper and the waitlist included).
 *
 * This screen keeps what is the app's own: the Live Layer per tile, the auction rule, navigation, the share
 * sheet, analytics, recording the view for the recently viewed list, and the "Success!" sheet's visibility. Joining the waitlist sends the back-in-stock
 * signal the platform's push automation selects on, then opens the Waitlist tab; signed out, it signs in
 * first (the shopper then taps again). The video players, the description and the photo gallery start
 * after the push animation, not in the first frame; the bottom bar's "Success!" sheet mounts the first
 * time it opens.
 *
 * The gallery leads with the clip the merchant featured for the product in a live show
 * (sdk-apptile-live-selling's `useFeaturedClip`, ProductGalleryWithLiveClip01), playing only its cut;
 * Shopify's copy of it isn't shown twice (decided 2026-10-23, Head of Engineering: "Featured clip from
 * gateway", "ProductGalleryWithLiveClip"). A product without one shows its own media.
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
    waitlistLabel: app.buttons.addToWaitlistLabel,
    cartIcon: app.buttons.cartIcon,
  });

  const customer = useCustomer();
  // Signed out, Add to Waitlist signs in here, as production does; a sheet that can't reach the store says so.
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }), alertOnFailure: true });

  const productPage = useProductPage(handle, {
    imageTransform: PRODUCT_PAGE_IMAGE,
    playVideo: playVideo === "1",
    isBlocked: isAuctioned,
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
    onSignInNeeded: () => void signIn.start(),
    onJoinedWaitlist: (joined) => {
      // What gets the shopper a push when it's back: the platform's automation selects on this event.
      if (joined.added) {
        const subscribed = waitlistSubscriptionEvent(joined);
        analytics.track(subscribed.name, subscribed.properties);
      }
      nav.navigate("Tabs", { screen: "Waitlist" });
    },
  });
  const { shown: displayedProduct, selection, status, purchase } = productPage;
  const featured = useFeaturedClip(displayedProduct?.id);

  const slider = useLLGroup<Partial<ProductGalleryWithLiveClip01Props>>(["product", "tile1"]);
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
    onLapsedHold: () => {
      nav.navigate("Cart", { screen: "CartItems", params: { expired: true } });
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

  // The live-selling SDK's share, as the live card's and Replay's: a double tap opens one share sheet
  // (ENG-983, 2026-10-23: on Android it opened two).
  const share = () => shareAddress(productPage.shareUrl);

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
        <ProductGalleryWithLiveClip01
          llPath="product.tile1"
          {...slider}
          media={productPage.media.items}
          liveClip={featured.clip}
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
          auctioned={status === "blocked"}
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
        signedIn={customer.loggedIn}
        onAddToCart={purchase.add}
        onPreorder={purchase.preorder}
        onAddToWaitlist={purchase.joinWaitlist}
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
