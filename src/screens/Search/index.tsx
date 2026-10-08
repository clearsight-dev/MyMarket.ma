import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ProductGrid01,
  ProductRecommendations01,
  SearchHeader01,
  SearchResultsHeader01,
  SuggestionPills01,
  type EmptyState01Props,
  type ProductGrid01Props,
  type ProductRecommendations01Props,
  type SearchHeader01Props,
  type SearchResultsHeader01Props,
  type SuggestionPills01Props,
} from "@/components/modules";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useSearchPage } from "@/core/hooks/useSearchPage";
import { useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`search.tile<N>`).
const HEADER: SearchHeader01Props = {};
const PROMPT: EmptyState01Props = {
  icon: "search-outline",
  title: "Looking for something? Start searching!",
  titleStyle: "display",
  circleSize: 160,
  iconSize: 72,
};
// The grid is only a grid; the results header (its child) heads it.
// Amore's start page, before anything is typed: its categories and its "Recommended for you" row.
const CATEGORIES: SuggestionPills01Props = {
  title: "Shop by category",
  items: [
    { title: "Tops", collectionHandle: "tops" },
    { title: "T-Shirts", collectionHandle: "t-shirts" },
    { title: "Active Tops", collectionHandle: "active-tops" },
    { title: "Active Bottoms", collectionHandle: "active-bottoms" },
    { title: "Cardigans", collectionHandle: "cardigans" },
    { title: "Shoes & Accessories", collectionHandle: "shoes-accessories" },
    { title: "Sale", collectionHandle: "sale" },
  ],
};
const RECOMMENDED: ProductRecommendations01Props = {
  title: "Recommended for you",
  collectionHandle: "most-popular",
  cardWidthFraction: 0.46,
};
const GRID: ProductGrid01Props = {};
const RESULTS: SearchResultsHeader01Props = {};
const NO_MATCH: EmptyState01Props = {
  icon: "close-circle-outline",
  title: "We couldn’t find any results for \"{query}\"",
  message: "But don’t worry! Check out our products to discover something new!",
  titleStyle: "display",
  circleSize: 160,
  iconSize: 72,
  fill: false,
};

/**
 * Search: the field, then one of four states. Before anything is typed, Amore's start page: category
 * pills (each opens its collection) and a row of one collection's products; the prompt only when a PM
 * hides both. With matches,
 * "Showing Results for …", the count and a filter, over the results. With none, "We couldn't find
 * any results" over a row of the store's products. The grid is the page's scroller, so the results
 * header and the no-match message are its children. Wiring is `useSearchPage`; the search is
 * sdk-shopify's `useSearch`.
 */
export default function Search() {
  const { theme } = useTheme();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup(["search", "tile1"], HEADER, commonButtons.headers);
  const prompt = useLLGroup(["search", "tile2"], PROMPT);
  const grid = useLLGroup(["search", "tile3"], GRID, commonButtons.productCards);
  const results = useLLGroup(["search", "tile4"], RESULTS);
  const noMatch = useLLGroup(["search", "tile5"], NO_MATCH);
  const categories = useLLGroup(["search", "tile7"], CATEGORIES);
  const recommended = useLLGroup(["search", "tile8"], RECOMMENDED, commonButtons.productRecommendations);
  const search = useSearchPage({ recommendedCollection: recommended.collectionHandle, defaultColumns: grid.columns });
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <SearchHeader01 llPath="search.tile1" {...header} {...search.header} />
      <SuggestionPills01
        llPath="search.tile7"
        {...categories}
        {...search.categories}
        hide={!search.showStartPage || !!categories.hide}
      />
      <ProductRecommendations01
        llPath="search.tile8"
        {...recommended}
        {...search.recommended}
        hide={!search.showStartPage || !!recommended.hide}
      />
      <EmptyState01
        llPath="search.tile2"
        {...prompt}
        {...search.prompt}
        visible={search.prompt.visible && !!categories.hide && !!recommended.hide}
      />
      <ProductGrid01 llPath="search.tile3" {...grid} {...search.grid} bottomInset={insets.bottom}>
        <SearchResultsHeader01 llPath="search.tile4" {...results} {...search.results} />
        <EmptyState01
          llPath="search.tile5"
          {...noMatch}
          {...search.noMatch}
          title={(noMatch.title ?? "").split("{query}").join(search.query)}
        />
      </ProductGrid01>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
