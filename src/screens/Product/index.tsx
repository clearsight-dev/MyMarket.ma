import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import {
  CARD_IMAGE,
  cardImageUrl,
  isAuctioned,
  PRODUCT_PAGE_IMAGE,
  useCart,
  useCheckout,
  useCustomer,
  useProductPage,
  useQuickAdd,
  useSignIn,
} from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";
import { InteractionManager, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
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
import { DefaultEvents, productParams, waitlistSubscriptionEvent } from "@tiledev/sdk-analytics-core";
import { useAnalytics, useAppSettings, useLLGroup, useTheme } from "@/core/providers";

const SLIDER: Partial<ProductMediaSlider01Props> = {};
const TITLE: Partial<ProductTitle01Props> = {};
// Amore's chosen option: an ink chip (2026-10-05).
const VARIANTS: Partial<VariantSelector01Props> = { accentColor: "colors.text" };
const DESCRIPTION: Partial<ProductDescription01Props> = {};
// Amore's buttons over the photo: solid ink circles, white icons (2026-10-05).
const CONTROLS: Partial<PdpOverlayControls01Props> = { scrimColor: "colors.text" };
// The bottom bar and its "Success!" sheet, one tile (2026-10-03; tile6 and tile7 were the two halves,
// and their numbers aren't reused).
// Amore's filled button: the brand colour, white words (2026-10-05). The two-button bar (View Cart beside a
// quantity stepper once the cart holds the size; Notify Me / Add to Waitlist beside the disabled state),
// not production's one button (decided 2026-10-05, Head of Engineering).
const BOTTOM_BAR: Partial<ProductPageBottomBar01Props> = {
  layout: "twoButtons",
  buttonColor: "colors.primary",
  buttonTextColor: "colors.onPrimary",
};
const RECOMMENDATIONS: Partial<ProductRecommendations01Props> = {};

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
 * sheet, analytics and the "Success!" sheet's visibility. Joining the waitlist sends the back-in-stock
 * signal the platform's push automation selects on, then opens the Waitlist tab; signed out, it signs in
 * first (the shopper then taps again). The video players, the description and the photo gallery start
 * after the push animation, not in the first frame; the bottom bar's "Success!" sheet mounts the first
 * time it opens.
 */
export default function Product() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { handle, playVideo } = useRoute<ProductRoute>().params ?? {};
  const { getThemeValue, text, fontScaling } = useTheme();
  const analytics = useAnalytics();

  // False while the product page is still sliding in over the previous screen (the navigation
  // transition after a product is tapped); true once it has finished opening. Heavy work waits for it
  // (videos, the description, "You May Also Like", the photo gallery), so the page appears
  // at once and slides in smoothly.
  const [pageFinishedOpening, setPageFinishedOpening] = useState(false);
  const [sheetVisible, setSheetVisible] = useState(false);

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => setPageFinishedOpening(true));
    return () => task.cancel();
  }, []);

  // Read before the product: the two-button bar shows an add itself, so "Success!" doesn't open.
  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();
  const bottomBar = useLLGroup(["product", "tile12"], BOTTOM_BAR, {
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
    // Once per product, without a variant: the price the card showed.
    onView: (product) => analytics.track(DefaultEvents.PRODUCT_VIEW, productParams(product)),
    onAdded: () => {
      if (bottomBar.layout !== "twoButtons") setSheetVisible(true);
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

  const slider = useLLGroup(["product", "tile1"], SLIDER);
  const title = useLLGroup(["product", "tile2"], TITLE);
  const picker = useLLGroup(["product", "tile3"], VARIANTS);
  const description = useLLGroup(["product", "tile4"], DESCRIPTION);
  const controls = useLLGroup(["product", "tile5"], CONTROLS, {
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
  });
  const recommended = useLLGroup(["product", "tile9"], RECOMMENDATIONS, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    showQuickAdd: app.buttons.allowQuickAdd,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });

  const { itemCount } = useCart();
  // Quick Add to Cart on "You May Also Like", when Common Buttons turns it on.
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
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
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue("colors.muted") }, text("body", { size: 14 })]}>{COPY.errorLabel}</Text>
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

  async function share() {
    if (!productPage.shareUrl) return;
    try {
      // The link is the payload: iOS takes it as `url`, Android as text.
      await Share.share(Platform.OS === "ios" ? { url: productPage.shareUrl } : { message: productPage.shareUrl });
    } catch {
      // A dismissed share sheet rejects on some platforms.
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
          auctioned={status === "blocked"}
          lowStock={selection.lowStock}
          onShare={() => void share()}
        />
        <VariantSelector01 llPath="product.tile3" {...picker} groups={selection.optionStates} onSelect={selection.setOption} />
        <ProductDescription01 llPath="product.tile4" {...description} blocks={productPage.description.blocks} />
        <ProductRecommendations01
          llPath="product.tile9"
          {...recommended}
          products={productPage.recommendations.products}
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
