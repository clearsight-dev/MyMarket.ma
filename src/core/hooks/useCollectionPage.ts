import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useCart, useWishlist } from "@tiledev/sdk-shopify";
import { useEffect, useRef } from "react";
import { DefaultEvents, productParams } from "@tiledev/sdk-analytics-core";
import { useAnalytics } from "@/core/providers";
import { useCollectionTab } from "./useCollectionTab";

/**
 * Everything the Collection page wires, so the screen stays plain tiles: the grid as on a Home tab
 * (`useCollectionTab`), the header bar with the collection's own title, and production's
 * `collectionView` event.
 *
 * - **The title is the collection's,** from Shopify, empty until the first page arrives.
 * - **Back** returns to where the shopper came from, or to the Shop tab when the page was opened
 *   straight from a link.
 * - **`collectionView`** once per collection, when its first page has products, with the shape
 *   production sent (`listId`, `listName`, `currency`, `items`). `listName` falls back to the handle
 *   while there is no title; production meant to but never did (`title ?? handle` on an empty string).
 */
export function useCollectionPage(handle: string | undefined, defaultColumns?: unknown) {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const analytics = useAnalytics();
  const { itemCount } = useCart();
  const wishlist = useWishlist();
  const tab = useCollectionTab(handle, defaultColumns);
  const title = tab.title ?? "";
  const { products, loading } = tab.grid;

  const reportedHandle = useRef<string | null>(null);
  useEffect(() => {
    if (!handle || loading || !products.length || reportedHandle.current === handle) return;
    reportedHandle.current = handle;
    analytics.track(DefaultEvents.COLLECTION_VIEW, {
      listId: handle,
      listName: title || handle,
      currency: products[0].priceRange.min.currencyCode,
      items: products.map((product) => productParams(product)),
    });
  }, [analytics, handle, loading, products, title]);

  return {
    headerBar: {
      title,
      cartCount: itemCount,
      onBack: () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Shop" })),
      onPressCart: () => nav.navigate("Cart"),
      // The bar's favourites star (when its tile shows it): the saved count, and the Favorites tab.
      favoritesCount: wishlist.ids.length,
      onPressFavorites: () => nav.navigate("Tabs", { screen: "Favorites" }),
    },
    grid: tab.grid,
    // Shown only if a PM turns the heading on: the collection's title, as in the header bar.
    heading: { ...tab.header, title },
  };
}
