import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import {
  CARD_IMAGE,
  PRODUCT_PAGE_IMAGE,
  sizedImageUrl,
  useCheckout,
  useProductPage,
  useQuickAdd,
  useWishlist,
} from "@tiledev/sdk-shopify";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductDescription01,
  ProductPageBottomBar01,
  ProductPhotoStrip01,
  ProductCarousel01,
  ProductTitle01,
  VariantSelector01,
  type EmptyState01Props,
  type ProductDescription01Props,
  type ProductPageBottomBar01Props,
  type ProductPhotoStrip01Props,
  type ProductCarousel01Props,
  type ProductTitle01Props,
  type VariantSelector01Props,
} from "@/components/modules";
import { SheetPage } from "@/core/layout/SheetPage";
import { useAppSettings, useLLGroup } from "@/core/providers";
import { useCardCart } from "@/core/services/cardCart";
import { openInTab } from "@/navigation/tabPage";

const COPY = { closeLabel: "Close" };

/** The photo beside the title: up to 96pt wide at 3×. */
const THUMB_PIXELS = 288;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const LOAD_ERROR: EmptyState01Props = {
  title: "Couldn't load this product",
  message: "Check your connection and try again.",
  actionLabel: "Close",
};

/** `variantId`: the size to open on; without it, the product's first available. */
type VariantSelectorRoute = RouteProp<{ VariantSelector: { handle: string; variantId?: string } }, "VariantSelector">;

/**
 * The variant page: choose a variant and add it, from anywhere, without leaving the screen (a product
 * card's quick add, "You May Also Like"). A sheet over the screen it opened from, with
 * the product page's photos, title, options, description, "You May Also Like" and bottom bar (decided
 * 2026-10-04, Head of Engineering: docs/ARCHITECTURE.md §6.2 rule 13). The product page's logic is
 * sdk-shopify's `useProductPage` (0.15, "Way 1"), its `purchase` the bottom bar's; the screen keeps
 * what is this page's:
 *
 * - **An add** opens the bottom bar's "Success!" sheet with the one-button bar; the two-button bar
 *   shows the add itself. **Closing "Success!"** closes the page too: the shopper is done here.
 *   **Proceed to Checkout**, once the cart is ready, closes it too: Checkout takes the page's place, over
 *   the screen it was opened from (ENG-954). **View Cart** closes the page, then opens the cart. A sold-out
 *   size can't be added: the bar says Sold out (docs/D2C.md).
 * - A product that can't be read shows the load error, whose button closes the page.
 * - **The photo strip** waits for the full product (the preview has no gallery); a tap on a photo opens
 *   the full-screen gallery on it, inside the strip, so the page stays the route on top.
 */
export default function VariantSelector() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { handle, variantId } = useRoute<VariantSelectorRoute>().params;
  const close = () => nav.goBack();
  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();
  // Read before the page: with two buttons the bar shows an add itself, so "Success!" doesn't open.
  const bottomBar = useLLGroup<ProductPageBottomBar01Props>(["variantSelector", "tile4"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
  });
  const [successSheetVisible, setSuccessSheetVisible] = useState(false);
  // "You May Also Like" is read right after the sheet's first render (`setImmediate`), so it isn't part of it.
  const [sheetOpened, setSheetOpened] = useState(false);
  useEffect(() => {
    const id = setImmediate(() => setSheetOpened(true));
    return () => clearImmediate(id);
  }, []);

  const productPage = useProductPage(handle, {
    imageTransform: PRODUCT_PAGE_IMAGE,
    initialVariantId: variantId,
    // Under the description (2026-10-08): the product page's "You May Also Like", in the grids' card size.
    recommendations: { enabled: sheetOpened, imageTransform: CARD_IMAGE },
    // The SDK's landed add only (a refusal is `onRefused`).
    onAdded: () => {
      if (bottomBar.layout !== "twoButtons" && bottomBar.successSheet !== false) setSuccessSheetVisible(true);
    },
  });
  const { shown: displayedProduct, selection, purchase } = productPage;
  const photoUrl = selection.variant?.image?.url ?? productPage.media.firstImageUrl;
  // Add to Cart on "You May Also Like" (when Common Buttons turns it on): a new sheet for that product in this
  // one's place. Not `navigate`: from this page it reuses this page and swaps its params, so the sheet stayed
  // scrolled where it was and only the bar's selection changed (DEL-3514).
  const quickAdd = useQuickAdd({
    onChooseVariant: (product) => nav.dispatch(StackActions.replace("VariantSelector", { handle: product.handle })),
  });
  const cardCart = useCardCart();
  // The recommendations' stars, as on the product page and Search's row (ENG-944).
  const wishlist = useWishlist();
  // "Success!"'s Proceed to Checkout. Ready: "Success!" closes and Checkout takes the page's place, over the
  // screen the page was opened from, so back from Checkout returns there. In one step (ENG-954): opening
  // Checkout and then closing the page closed Checkout, as the page's `goBack` takes whatever is on top, and
  // the shopper saw nothing happen. Only while the page is still on top: closed while the cart was getting
  // ready, nothing opens (a replace then would take the place of the screen under it).
  const checkout = useCheckout({
    onReady: () => {
      setSuccessSheetVisible(false);
      if (!nav.isFocused()) return;
      nav.dispatch(StackActions.replace("Checkout"));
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
  const recommended = useLLGroup<ProductCarousel01Props>(["variantSelector", "tile9"], undefined, {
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
    <SheetPage onClose={close} closeLabel={COPY.closeLabel}>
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
          lowStock={selection.lowStock}
          imageUrl={sizedImageUrl(photoUrl, THUMB_PIXELS)}
          isFavorite={productPage.favorite.isFavorite}
          onToggleFavorite={displayedProduct ? () => void productPage.favorite.toggle() : undefined}
        />
        <VariantSelector01 llPath="variantSelector.tile2" {...picker} groups={selection.optionStates} onSelect={selection.setOption} />
        <ProductDescription01 llPath="variantSelector.tile3" {...description} blocks={productPage.description.blocks} />
        <ProductCarousel01
          llPath="variantSelector.tile9"
          {...recommended}
          products={productPage.recommendations.products}
          favoriteIds={wishlist.ids}
          onToggleFavorite={(product) => void wishlist.toggle(product)}
          onQuickAdd={quickAdd.add}
          addingProductIds={[...quickAdd.addingProductIds, ...cardCart.changingProductIds]}
          cartQuantities={cardCart.quantities}
          onChangeQuantity={cardCart.change}
          // That product's page, in this sheet's place: back returns to the screen under the sheet.
          onPressProduct={(product) => openInTab(nav, "Product", { handle: product.handle })}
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
        onAddToCart={purchase.add}
        onPreorder={purchase.preorder}
        onIncrease={purchase.increase}
        onDecrease={purchase.removeOne}
        onViewCart={() => openInTab(nav, "Cart")}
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
