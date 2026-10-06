import { useFocusEffect, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useShopify, useWishlist, type Product } from "@tiledev/sdk-shopify";
import { useCallback, useMemo, useRef, useState } from "react";
import { cardPhotoUrl } from "@/core/utils/images";
import { usePrefetchPhotos } from "./usePrefetchPhotos";
import { useQuickAdd } from "./useQuickAdd";

/** The photo a Favorites card draws. */
const cardPhoto = (product: Product) => cardPhotoUrl(product.featuredImage?.url ?? product.images[0]?.url);

/**
 * Everything the Favorites tab wires, so the screen stays plain tiles. The list is sdk-shopify's
 * wishlist: kept on the device with each saved product (`WISHLIST` in src/config), so the tab draws
 * offline; every star in the app writes to it, and the provider refreshes the products at launch.
 * Each card's photo goes to the image cache as soon as the list has it (`usePrefetchPhotos`).
 *
 * Three states: the grid, with the products that still exist; a spinner while saved products are
 * being filled in; the empty state when nothing is saved, or nothing saved still exists. Filling in
 * runs again when the tab opens with any product missing (offline at launch, or a product starred by
 * id), and a failure is the grid's Retry. Production spun forever in both cases.
 */
export function useFavoritesPage() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { ready } = useShopify();
  const wishlist = useWishlist();
  const { items, refresh } = wishlist;
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [failed, setFailed] = useState(false);

  // Saved order, newest first. `null` is a product the store no longer has; `undefined`, one not
  // filled in yet.
  const products = useMemo(() => items.map((item) => item.product).filter((product): product is Product => !!product), [items]);
  const hasUnloadedProducts = items.some((item) => item.product === undefined);

  usePrefetchPhotos(useMemo(() => products.map(cardPhoto), [products]));

  const loadMissingProducts = useCallback(() => {
    setLoadingProducts(true);
    setFailed(false);
    refresh()
      .catch(() => setFailed(true))
      .finally(() => setLoadingProducts(false));
  }, [refresh]);

  // On focus and when the stored list arrives, never on every change: a failure waits for the next
  // visit or the shopper's Retry rather than looping. Read through a ref, so a later focus sees now.
  const latestValues = useRef({ missing: hasUnloadedProducts, filling: loadingProducts });
  latestValues.current = { missing: hasUnloadedProducts, filling: loadingProducts };
  useFocusEffect(
    useCallback(() => {
      if (ready && latestValues.current.missing && !latestValues.current.filling) loadMissingProducts();
    }, [ready, loadMissingProducts]),
  );

  const empty = ready && products.length === 0 && !hasUnloadedProducts;

  // Quick Add to Cart on the cards, when Common Buttons turns it on.
  const quickAdd = useQuickAdd();

  return {
    grid: {
      ...quickAdd,
      hidden: empty,
      products,
      favoriteIds: wishlist.ids,
      loading: !ready || (products.length === 0 && hasUnloadedProducts && !failed),
      error: products.length === 0 && failed,
      onRetry: loadMissingProducts,
      onPressProduct: (product: Product, { playVideo }: { playVideo: boolean }) =>
        nav.navigate("Product", { handle: product.handle, ...(playVideo ? { playVideo: "1" } : {}) }),
      onToggleFavorite: (product: Product) => void wishlist.toggle(product),
    },
    heading: { count: products.length },
    empty: {
      visible: empty,
      onAction: () => nav.navigate("Tabs", { screen: "Home" }),
    },
  };
}
