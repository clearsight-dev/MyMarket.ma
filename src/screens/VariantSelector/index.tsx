import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { waitlistSubscriptionEvent, type AddedFromShow } from "@tiledev/sdk-analytics-core";
import { reportShowAdd, type LiveRoomAnnouncement } from "@tiledev/sdk-apptile-live-selling";
import {
  type AttributionSource,
  CARD_IMAGE,
  type CartLineAttribute,
  isAuctioned,
  PRODUCT_PAGE_IMAGE,
  sizedImageUrl,
  useCheckout,
  useCustomer,
  useProductPage,
  useQuickAdd,
  useSignIn,
} from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";
import { InteractionManager, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductDescription01,
  ProductPageBottomBar01,
  ProductPhotoStrip01,
  ProductRecommendations01,
  ProductTitle01,
  VariantSelector01,
  type EmptyState01Props,
  type ProductDescription01Props,
  type ProductPageBottomBar01Props,
  type ProductPhotoStrip01Props,
  type ProductRecommendations01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import { SheetPage } from "@/core/layout/SheetPage";
import { useAnalytics, useAppSettings, useLLGroup } from "@/core/providers";

// Live Layer defaults, one per tile instance (`variantSelector.tile<N>`), laid out as the Add to Bag sheet
// of the 2026-10-08 listing (decided by the Head of Engineering from a recording of another store's app,
// with this page's description and "You May Also Like" kept): the product's photos first, tall, the next
// one peeking in, with a dot per photo; the title; the options as square boxes, the chosen one outlined
// and sold-out ones crossed out; the description; "You May Also Like"; and the dark bar pinned at the
// foot. Until then: Freckled Poppy's product sheet (2026-10-05), the variant's photo beside the title.
// No share button (no `onShare`): this page is for choosing and adding.
const PHOTO_STRIP: ProductPhotoStrip01Props = {
  imageAspectRatio: "2:3",
  cardWidth: 180,
  cardRadius: 0,
  showDots: true,
  spacing: { paddingTop: 8, paddingRight: 0, paddingLeft: 0 },
};
const TITLE: ProductTitle01Props = {
  showImage: false,
  spacing: { paddingTop: 14, paddingRight: 16, paddingLeft: 16 },
  titleTypography: { fontSize: 16, fontWeight: "400" },
};
const VARIANTS: VariantSelector01Props = {
  chipRadius: 0,
  chipHeight: 44,
  selectedStyle: "outlined",
  soldOutStyle: "crossedOut",
  accentColor: "colors.text",
};
const DESCRIPTION: ProductDescription01Props = {};
const RECOMMENDATIONS: ProductRecommendations01Props = {};
// The sheet's footer: the price, then the button right under it, with no line between; the button dark,
// square-cornered and its words in capitals (ADD TO BAG), whatever words Common Buttons gives it.
const BOTTOM_BAR: ProductPageBottomBar01Props = {
  showPriceDivider: false,
  buttonColor: "colors.text",
  buttonTextColor: "colors.background",
  buttonRadius: 2,
  labelTypography: { textTransform: "uppercase", letterSpacing: 0.5 },
};
const LOAD_ERROR: EmptyState01Props = {
  icon: "alert-circle-outline",
  title: "Couldn't load this product",
  message: "Check your connection and try again.",
  actionLabel: "Close",
};

const COPY = { closeLabel: "Close" };

/** The photo beside the title: up to 96pt wide at 3×. */
const THUMB_PIXELS = 288;

/**
 * `lineAttributes`, `addedFromShow` and `attributionSource` credit the adds to a show (the Replay and
 * Live screens' products; `attributionSource` is the cart's `_apptile_attribution` count), and
 * `announceToLiveRoom` tells a live show's room about each add that lands (the Live screen's): all
 * optional, and without them the page adds as it always has. `beingAuctioned` (the Live screen's, for a
 * lot on an auction show) shows the auction notice and no add.
 */
type VariantSelectorRoute = RouteProp<
  {
    VariantSelector: {
      handle: string;
      variantId?: string;
      lineAttributes?: CartLineAttribute[];
      addedFromShow?: AddedFromShow;
      attributionSource?: AttributionSource;
      announceToLiveRoom?: LiveRoomAnnouncement;
      beingAuctioned?: boolean;
    };
  },
  "VariantSelector"
>;

/**
 * The variant page: choose a variant and add it, from anywhere, without leaving the screen (a product
 * card's quick add, a Replay's or a live show's products). A sheet over the screen it opened from, with
 * the product page's photos, title, options, description, "You May Also Like" and bottom bar (decided
 * 2026-10-04, Head of Engineering: docs/ARCHITECTURE.md §6.2 rule 13). The product page's logic is
 * sdk-shopify's `useProductPage` (0.15, "Way 1"), its `purchase` the bottom bar's; the screen keeps
 * what is this page's:
 *
 * - **An add** opens the bottom bar's "Success!" sheet with the one-button bar; the two-button bar
 *   shows the add itself. **Closing "Success!"** closes the page too: the shopper is done here.
 *   Checkout does the same once it opens (sent to the cart instead, the page stays under it). **View
 *   Cart** and **joining the waitlist** close the page; View Cart then opens the cart.
 * - A product that can't be read shows the load error, whose button closes the page.
 * - **The photo strip** waits for the full product (the preview has no gallery); a tap on a photo opens
 *   the full-screen gallery on it, inside the strip, so the page stays the route on top and a Live or
 *   Replay screen under it plays on.
 * - **Credited to a show** when the screen that opened it says so: `lineAttributes` go on every line
 *   this page adds (`_replay_id`, `_stream_id`), `attributionSource` with every add (the cart's
 *   `_apptile_attribution`), and every add that lands also sends the show's copy (`addedFromShow`) and,
 *   from the Live screen, tells the show's room (`announceToLiveRoom`); without them it adds as always.
 * - **A lot on an auction show** (`beingAuctioned`, set only by the Live screen: "Size sheet over
 *   show"): the product page's auction notice and no Add to Cart, whatever the product's tags say.
 */
export default function VariantSelector() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { handle, variantId, lineAttributes, addedFromShow, attributionSource, announceToLiveRoom, beingAuctioned } =
    useRoute<VariantSelectorRoute>().params;
  const close = () => nav.goBack();
  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();
  // Read before the page: with two buttons the bar shows an add itself, so "Success!" doesn't open.
  const bottomBar = useLLGroup(["variantSelector", "tile4"], BOTTOM_BAR, {
    addToCartLabel: app.buttons.addToCartLabel,
    waitlistLabel: app.buttons.addToWaitlistLabel,
    cartIcon: app.buttons.cartIcon,
  });
  const [successSheetVisible, setSuccessSheetVisible] = useState(false);
  // "You May Also Like" is read once the sheet has slid up, so it costs the opening nothing.
  const [sheetOpened, setSheetOpened] = useState(false);
  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => setSheetOpened(true));
    return () => task.cancel();
  }, []);

  const customer = useCustomer();
  // Signed out, Add to Waitlist signs in here; a sheet that can't reach the store says so.
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }), alertOnFailure: true });
  const productPage = useProductPage(handle, {
    imageTransform: PRODUCT_PAGE_IMAGE,
    // The product page's auction rule (the `SEARCH-BLOCKED` tag); a lot on an auction show is always under auction.
    isBlocked: beingAuctioned ? () => true : isAuctioned,
    initialVariantId: variantId,
    // Under the description (2026-10-08): the product page's "You May Also Like", in the grids' card size.
    recommendations: { enabled: sheetOpened, imageTransform: CARD_IMAGE },
    attributes: lineAttributes?.length ? lineAttributes : undefined,
    source: attributionSource,
    // The SDK's landed add only (a refusal is `onRefused`).
    onAdded: (_result, { product, variant }) => {
      if (product) reportShowAdd({ addedFromShow, announceToLiveRoom }, analytics.track, product, variant);
      if (bottomBar.layout !== "twoButtons") setSuccessSheetVisible(true);
    },
    onSignInNeeded: () => void signIn.start(),
    onJoinedWaitlist: (joined) => {
      if (joined.added) {
        const subscribed = waitlistSubscriptionEvent(joined);
        analytics.track(subscribed.name, subscribed.properties);
      }
      close();
    },
  });
  const { shown: displayedProduct, selection, status, purchase } = productPage;
  const photoUrl = selection.variant?.image?.url ?? productPage.media.firstImageUrl;
  // Add to Cart on "You May Also Like" (when Common Buttons turns it on): this sheet, for that product.
  const quickAdd = useQuickAdd({ onChooseVariant: (product) => nav.navigate("VariantSelector", { handle: product.handle }) });
  // "Success!"'s Checkout: the sheet closes; once Checkout opens the shopper is done here (sent to the
  // cart instead, the page stays under it).
  const checkout = useCheckout({
    onReady: () => {
      nav.navigate("Checkout");
      setSuccessSheetVisible(false);
      close();
    },
    onLapsedHold: () => {
      nav.navigate("Cart", { screen: "CartItems", params: { expired: true } });
      setSuccessSheetVisible(false);
    },
  });

  const title = useLLGroup(["variantSelector", "tile1"], TITLE, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
  });
  const picker = useLLGroup(["variantSelector", "tile2"], VARIANTS);
  const description = useLLGroup(["variantSelector", "tile3"], DESCRIPTION);
  const photoStrip = useLLGroup(["variantSelector", "tile8"], PHOTO_STRIP);
  const recommended = useLLGroup(["variantSelector", "tile9"], RECOMMENDATIONS, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    showQuickAdd: app.buttons.allowQuickAdd,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const loadError = useLLGroup(["variantSelector", "tile7"], LOAD_ERROR);

  return (
    <SheetPage onClose={close} closeLabel={COPY.closeLabel}>
      <ScrollView style={styles.scroller} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ProductPhotoStrip01
          llPath="variantSelector.tile8"
          {...photoStrip}
          media={productPage.media.items}
          // The full product, which brings the gallery, is still on its way.
          loading={!productPage.product && !productPage.notFound && !productPage.error}
          // The full-screen photo gallery's controls and thumbnail bar clear the status bar and home indicator.
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
        <ProductTitle01
          llPath="variantSelector.tile1"
          {...title}
          title={displayedProduct?.title}
          auctioned={status === "blocked"}
          lowStock={selection.lowStock}
          imageUrl={sizedImageUrl(photoUrl, THUMB_PIXELS)}
          isFavorite={productPage.favorite.isFavorite}
          onToggleFavorite={displayedProduct ? () => void productPage.favorite.toggle() : undefined}
        />
        <VariantSelector01 llPath="variantSelector.tile2" {...picker} groups={selection.optionStates} onSelect={selection.setOption} />
        <ProductDescription01 llPath="variantSelector.tile3" {...description} blocks={productPage.description.blocks} />
        <ProductRecommendations01
          llPath="variantSelector.tile9"
          {...recommended}
          products={productPage.recommendations.products}
          onQuickAdd={quickAdd.add}
          addingProductIds={quickAdd.addingProductIds}
          // That product's page, in this sheet's place: back returns to the screen under the sheet.
          onPressProduct={(product) => nav.dispatch(StackActions.replace("Product", { handle: product.handle }))}
        />
        <EmptyState01
          llPath="variantSelector.tile7"
          {...loadError}
          visible={!displayedProduct && (productPage.notFound || !!productPage.error)}
          onAction={close}
        />
      </ScrollView>
      <ProductPageBottomBar01
        llPath="variantSelector.tile4"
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
        onViewCart={() => {
          close();
          nav.navigate("Cart");
        }}
        sheetVisible={successSheetVisible}
        sheetTitle={displayedProduct?.title}
        sheetImageUrl={photoUrl}
        checkingOut={checkout.preparing}
        onCloseSheet={() => {
          setSuccessSheetVisible(false);
          close();
        }}
        onCheckout={() => void checkout.start()}
        bottomInset={insets.bottom}
      />
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  // As tall as its tiles, shrinking to scroll once the sheet reaches its height limit, so the bar stays pinned.
  scroller: { flexShrink: 1 },
  body: { paddingBottom: 16 },
});
