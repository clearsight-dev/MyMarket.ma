import {
  StackActions,
  useFocusEffect,
  useNavigation,
  useNavigationState,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from "@react-navigation/native";
import { waitlistSubscriptionEvent, type AddedFromShow } from "@tiledev/sdk-analytics-core";
import { reportShowAdd, useLiveSession, useLiveShow, type LiveRoomAnnouncement } from "@tiledev/sdk-apptile-live-selling";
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
  useWishlist,
} from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Platform, ScrollView, StyleSheet } from "react-native";
import { InteractionManager } from "@/core/afterInteractions";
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
import { announcePreRecordedAdd, knownShow } from "@/core/services/preRecorded";
import { useAnalytics, useAppSettings, useLLGroup } from "@/core/providers";
import { usePreRecordedPlayer } from "@/core/providers/PreRecordedPlayerProvider";

const COPY = { closeLabel: "Close", backLabel: "Back to all products" };
/** The bar's own Notify Me words (ProductPageBottomBar01 `notifyMeLabel` / `loginToNotifyLabel` defaults). */
const NOTIFY_ME = "Notify Me";
const LOGIN_TO_NOTIFY = "Login to Get Notified";

/** The photo beside the title: up to 96pt wide at 3×. */
const THUMB_PIXELS = 288;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const LOAD_ERROR: EmptyState01Props = {
  title: "Couldn't load this product",
  message: "Check your connection and try again.",
  actionLabel: "Close",
};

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
 *   **Proceed to Checkout**, once the cart is ready, closes it too: Checkout takes the page's place, over
 *   the screen it was opened from (ENG-954); sent to the cart instead, the Cart opens over the page, which
 *   stays under it. **View Cart** and **joining the waitlist** close the page; View Cart then opens the cart.
 * - **Over a live show** (the Live screen's credit, `addedFromShow` a live stream), Checkout and View Cart
 *   first shrink the show into the in-app bubble, as the Live header's cart does, so it plays on over them
 *   (decided 2026-10-22, Head of Engineering: "Shrink into the bubble"). Only a show on air shrinks; one
 *   joining or ended has no bubble, and the page goes on as without it. A Replay's page doesn't shrink.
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
 * - **Over a show** (the screen under the page is Live or Replay): a ← beside the ✕, and Android's back,
 *   close the page and open the show's products, as the old app's product sheet did: Live's All Products
 *   (ENG-971, decided 2026-10-22, Head of Engineering: "Back arrow → All Products"), and a recording's
 *   "Shop this show" (ENG-1000, 2026-10-26: ENG-971 was built for live shows only). The ✕ and a tap
 *   outside only close it. Each screen opens its sheet on its `openAllProducts` param.
 */
export default function VariantSelector() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { handle, variantId, lineAttributes, addedFromShow, attributionSource, announceToLiveRoom, beingAuctioned } =
    useRoute<VariantSelectorRoute>().params;
  const close = () => nav.goBack();
  // The screen under this page, if any: over a show, ← goes back to its products.
  const pageKey = useRoute().key;
  const screenUnder = useNavigationState((state) => {
    const at = state.routes.findIndex((route) => route.key === pageKey);
    return at > 0 ? state.routes[at - 1].name : null;
  });
  const showUnder = screenUnder === "Live" || screenUnder === "Replay" ? screenUnder : null;
  const backToShowProducts = useCallback(() => {
    if (showUnder) nav.dispatch(StackActions.popTo(showUnder, { openAllProducts: true }, { merge: true }));
  }, [nav, showUnder]);
  // Android's back does what the ← does, only while this page is on top (not under the Cart it can open).
  useFocusEffect(
    useCallback(() => {
      if (!showUnder || Platform.OS !== "android") return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        backToShowProducts();
        return true;
      });
      return () => subscription.remove();
    }, [showUnder, backToShowProducts]),
  );
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  // Read before the page: with two buttons the bar shows an add itself, so "Success!" doesn't open.
  const bottomBar = useLLGroup<ProductPageBottomBar01Props>(["variantSelector", "tile4"], undefined, {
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
      // Over a pre-recorded show, its comment room is told instead (a Zego show's is the SDK's, above).
      if (product) announcePreRecordedAdd(addedFromShow, product, variant);
      if (bottomBar.layout !== "twoButtons" && bottomBar.successSheet !== false) setSuccessSheetVisible(true);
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
  // Add to Cart on "You May Also Like" (when Common Buttons turns it on): a new sheet for that product in this
  // one's place, credited to the show as this one is (not to this lot). Not `navigate`: from this page it
  // reuses this page and swaps its params, so the sheet stayed scrolled where it was and only the bar's
  // selection changed, and the show's credit was dropped (DEL-3514).
  const quickAdd = useQuickAdd({
    onChooseVariant: (product) =>
      nav.dispatch(
        StackActions.replace("VariantSelector", {
          handle: product.handle,
          ...(lineAttributes ? { lineAttributes } : {}),
          ...(addedFromShow ? { addedFromShow } : {}),
          ...(attributionSource ? { attributionSource } : {}),
        }),
      ),
  });
  // The recommendations' stars, as on the product page and Search's row (ENG-944).
  const wishlist = useWishlist();
  // The live show under the page, when the Live screen opened it: its credit names the show. Checkout and
  // View Cart shrink it into the bubble before they open, so it plays on over them, as the Live header's
  // cart does (decided 2026-10-22, Head of Engineering: "Shrink into the bubble"). The header's rule: only a
  // show on air (playing, or waiting for its host) shrinks; one joining or ended has no bubble, and the page
  // goes on as before. Shrunk first, then the page opens, so the bubble is up as Checkout or the Cart comes.
  const liveShowId = addedFromShow?.streamType === "live-stream" ? addedFromShow.streamId : null;
  const liveShow = useLiveShow(liveShowId);
  const liveSession = useLiveSession();
  // A pre-recorded show shrinks into its own bubble (docs/pre-recorded-live.md), when on air: the app-wide
  // session may sit in its empty Zego room, which would shrink into a bubble with nothing to play.
  const preRecordedPlayer = usePreRecordedPlayer();
  const shrinkLiveShow = () => {
    if (liveShowId && knownShow(liveShowId)) {
      preRecordedPlayer.shrink(liveShowId);
      return;
    }
    if (liveShowId && liveShow.onAir && liveShow.capabilities.canPip) liveSession.actions.enterPip();
  };
  // "Success!"'s Proceed to Checkout. Ready: "Success!" closes and Checkout takes the page's place, over the
  // screen the page was opened from (a Replay, a live show), so back from Checkout returns there. In one
  // step (ENG-954): opening Checkout and then closing the page closed Checkout, as the page's `goBack` takes
  // whatever is on top, and the shopper saw nothing happen. Only while the page is still on top: closed
  // while the cart was getting ready, nothing opens and nothing shrinks (a replace then would take the
  // show's place). Sent to the cart instead (a lapsed hold): "Success!" closes and the Cart opens over the
  // page, which stays under it, the show not shrunk (decided 2026-10-22, Head of Engineering: "Keep it over
  // the sheet").
  const checkout = useCheckout({
    onReady: () => {
      setSuccessSheetVisible(false);
      if (!nav.isFocused()) return;
      shrinkLiveShow();
      nav.dispatch(StackActions.replace("Checkout"));
    },
    onLapsedHold: () => {
      nav.navigate("Cart", { screen: "CartItems", params: { expired: true } });
      setSuccessSheetVisible(false);
    },
  });

  const title = useLLGroup<ProductTitle01Props>(["variantSelector", "tile1"], undefined, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
  });
  const picker = useLLGroup<VariantSelector01Props>(["variantSelector", "tile2"]);
  const description = useLLGroup<ProductDescription01Props>(["variantSelector", "tile3"]);
  const photoStrip = useLLGroup<ProductPhotoStrip01Props>(["variantSelector", "tile8"]);
  const recommended = useLLGroup<ProductRecommendations01Props>(["variantSelector", "tile9"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const loadError = useLLGroup(["variantSelector", "tile7"], LOAD_ERROR);

  return (
    <SheetPage onClose={close} closeLabel={COPY.closeLabel} onBack={showUnder ? backToShowProducts : undefined} backLabel={COPY.backLabel}>
      <ScrollView style={styles.scroller} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ProductPhotoStrip01
          llPath="variantSelector.tile8"
          {...photoStrip}
          media={productPage.media.items}
          // Each variant picked brings its photo to the strip's start, as the product page's gallery moves to it.
          pickedIndex={selection.mediaIndex}
          pickCount={selection.pickCount}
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
          favoriteIds={wishlist.ids}
          onToggleFavorite={(product) => void wishlist.toggle(product)}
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
        // Sold out, the waitlist button reads as the Product page's does (twoButtons): Notify Me, not
        // Add to Waitlist (DEL-4175). Fully Reserved keeps Add to Waitlist there and here.
        {...(purchase.mode === "soldOut"
          ? { waitlistLabel: bottomBar.notifyMeLabel ?? NOTIFY_ME, loginToWaitlistLabel: bottomBar.loginToNotifyLabel ?? LOGIN_TO_NOTIFY }
          : {})}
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
          shrinkLiveShow();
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
