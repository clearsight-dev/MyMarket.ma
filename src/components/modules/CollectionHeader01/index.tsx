import { Ionicons } from "@expo/vector-icons";
import type { Filter } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { FilterSheet } from "./FilterSheet";
import { SortSheet } from "./SortSheet";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * The orders the sort sheet offers, in its order. The screen turns one into Shopify's sort key;
 * `featured` is the collection's own order.
 */
export const COLLECTION_SORT_IDS = [
  "featured",
  "best-selling",
  "title-ascending",
  "title-descending",
  "price-ascending",
  "price-descending",
  "created-ascending",
  "created-descending",
] as const;
export type CollectionSortId = (typeof COLLECTION_SORT_IDS)[number];

export interface CollectionHeader01Props {
  llPath?: string;
  /** Draws the dot on the filter button: filters are applied. */
  filterActive?: boolean;
  /** The filter button: the screen opens the filter sheet (`filterSheetVisible`). */
  onPressFilter?: () => void;

  /** The filter sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  filterSheetVisible?: boolean;
  /** Shopify's facets for the collection (`availableFilters`). */
  filters?: Filter[];
  /** The filters applied: Shopify's `FilterValue.input` strings. */
  selectedFilters?: string[];
  /** Apply: every pick, the price range included. */
  onApplyFilters?: (selected: string[]) => void;
  /** The sheet's close button, a tap on its backdrop, or Android's back button. */
  onCloseFilterSheet?: () => void;

  /** The sort button: the screen opens the sort sheet (`sortSheetVisible`). */
  onPressSort?: () => void;
  /** The sort sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  sortSheetVisible?: boolean;
  /** The order the products are in now. Default: "featured", the collection's own. */
  sortId?: CollectionSortId;
  /** A row of the sort sheet: the order to put the products in. */
  onSelectSort?: (id: CollectionSortId) => void;
  /** The sort sheet's close button, a tap on its backdrop, or Android's back button. */
  onCloseSortSheet?: () => void;

  /** The collection's heading, e.g. "New Arrivals". */
  title?: TText;
  showTitle?: TBoolean;
  showFilter?: TBoolean;
  /** An Ionicons name. An unknown name falls back to the default. */
  filterIcon?: TText;
  filterLabel?: TText;
  /** For screen readers, after the filter button's label when filters are applied. */
  filtersAppliedLabel?: TText;
  /** The sort button, to the left of the filter button. Default: off. */
  showSort?: TBoolean;
  /** An Ionicons name. An unknown name falls back to the default. */
  sortIcon?: TText;
  /** The sort button's words. `{sort}` becomes the current order's. */
  sortButtonLabel?: TText;
  /** For screen readers: the sort button. `{sort}` becomes the current order's words. */
  sortAccessibilityLabel?: TText;
  sortSheetTitle?: TText;
  /** For screen readers: the sort sheet's close button and its backdrop. */
  sortCloseLabel?: TText;
  // The orders' words, as the sheet lists them and the button names the current one.
  sortFeaturedLabel?: TText;
  sortBestSellingLabel?: TText;
  sortTitleAscendingLabel?: TText;
  sortTitleDescendingLabel?: TText;
  sortPriceAscendingLabel?: TText;
  sortPriceDescendingLabel?: TText;
  sortCreatedAscendingLabel?: TText;
  sortCreatedDescendingLabel?: TText;
  /** Default: "colors.control", as the filter button's. */
  sortBorderColor?: TColor;
  /** The sort button's icon and words. Default: "colors.text". */
  sortColor?: TColor;

  titleColor?: TColor;
  titleTypography?: TTypography;
  filterBorderColor?: TColor;
  filterIconColor?: TColor;
  /** Padding and margin. Default: 10.5 above and below, 14 at the sides. */
  spacing?: TSpacing;

  // The filter sheet's words and look.
  filterSheetTitle?: TText;
  inStockLabel?: TText;
  clearLabel?: TText;
  applyLabel?: TText;
  /** Shown when the products have no filters. Empty shows nothing there. */
  emptyLabel?: TText;
  /** For screen readers: the sheet's close button and its backdrop. */
  closeLabel?: TText;
  showInStock?: TBoolean;
  /** Show Shopify's list and boolean facets (vendor, type, colour, …) as chips. */
  showListFilters?: TBoolean;
  /** Show Shopify's price facet as min/max fields. */
  showPriceFilter?: TBoolean;
  /** Show each value's product count on its chip. */
  showFilterCounts?: TBoolean;
  priceMinLabel?: TText;
  priceMaxLabel?: TText;
  priceMinAccessibilityLabel?: TText;
  priceMaxAccessibilityLabel?: TText;
  /** The sheet's background. */
  filterSheetBackgroundColor?: TColor;
  /** The sheet's ticks, picked chips and buttons. */
  filterSheetAccentColor?: TColor;
  filterSheetTitleTypography?: TTypography;
  /** The sheet's top corner radius, 0–24. */
  filterSheetCornerRadius?: TNumber;
}

const DEFAULTS = {
  title: "",
  filterIcon: "options-outline",
  filterLabel: "Filter products",
  filtersAppliedLabel: "filters applied",
  filterSheetTitle: "Filters",
  inStockLabel: "Show In Stock Only",
  clearLabel: "Clear All",
  applyLabel: "Apply",
  emptyLabel: "No filters for these products.",
  closeLabel: "Close filters",
  priceMinLabel: "Min",
  priceMaxLabel: "Max",
  priceMinAccessibilityLabel: "Minimum price",
  priceMaxAccessibilityLabel: "Maximum price",
  sortIcon: "swap-vertical-outline",
  sortButtonLabel: "Sort: {sort}",
  sortAccessibilityLabel: "Sort products, currently {sort}",
  sortSheetTitle: "Sort by",
  sortCloseLabel: "Close sort",
  sortFeaturedLabel: "Featured",
  sortBestSellingLabel: "Best selling",
  sortTitleAscendingLabel: "Alphabetically, A-Z",
  sortTitleDescendingLabel: "Alphabetically, Z-A",
  sortPriceAscendingLabel: "Price, low to high",
  sortPriceDescendingLabel: "Price, high to low",
  sortCreatedAscendingLabel: "Date, old to new",
  sortCreatedDescendingLabel: "Date, new to old",
};

const SPACING: TSpacing = { paddingTop: 10.5, paddingRight: 14, paddingBottom: 10.5, paddingLeft: 14 };

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/**
 * A collection's heading and its filter button, above the collection's grid, with the filter sheet
 * the button opens. The screen opens and closes the sheet and applies its picks; the tile draws it.
 */
export default function CollectionHeader01({
  filterActive = false,
  onPressFilter,
  filterSheetVisible = false,
  filters = [],
  selectedFilters = [],
  onApplyFilters,
  onCloseFilterSheet,
  onPressSort,
  sortSheetVisible = false,
  sortId = "featured",
  onSelectSort,
  onCloseSortSheet,
  title = DEFAULTS.title,
  showTitle = true,
  showFilter = true,
  filterIcon = DEFAULTS.filterIcon,
  filterLabel = DEFAULTS.filterLabel,
  filtersAppliedLabel = DEFAULTS.filtersAppliedLabel,
  showSort = false,
  sortIcon = DEFAULTS.sortIcon,
  sortButtonLabel = DEFAULTS.sortButtonLabel,
  sortAccessibilityLabel = DEFAULTS.sortAccessibilityLabel,
  sortSheetTitle = DEFAULTS.sortSheetTitle,
  sortCloseLabel = DEFAULTS.sortCloseLabel,
  sortFeaturedLabel = DEFAULTS.sortFeaturedLabel,
  sortBestSellingLabel = DEFAULTS.sortBestSellingLabel,
  sortTitleAscendingLabel = DEFAULTS.sortTitleAscendingLabel,
  sortTitleDescendingLabel = DEFAULTS.sortTitleDescendingLabel,
  sortPriceAscendingLabel = DEFAULTS.sortPriceAscendingLabel,
  sortPriceDescendingLabel = DEFAULTS.sortPriceDescendingLabel,
  sortCreatedAscendingLabel = DEFAULTS.sortCreatedAscendingLabel,
  sortCreatedDescendingLabel = DEFAULTS.sortCreatedDescendingLabel,
  sortBorderColor = "colors.control",
  sortColor = "colors.text",
  titleColor = "colors.text",
  titleTypography,
  filterBorderColor = "colors.control",
  filterIconColor = "colors.text",
  spacing,
  filterSheetTitle = DEFAULTS.filterSheetTitle,
  inStockLabel = DEFAULTS.inStockLabel,
  clearLabel = DEFAULTS.clearLabel,
  applyLabel = DEFAULTS.applyLabel,
  emptyLabel = DEFAULTS.emptyLabel,
  closeLabel = DEFAULTS.closeLabel,
  showInStock = true,
  showListFilters = true,
  showPriceFilter = true,
  showFilterCounts = true,
  priceMinLabel = DEFAULTS.priceMinLabel,
  priceMaxLabel = DEFAULTS.priceMaxLabel,
  priceMinAccessibilityLabel = DEFAULTS.priceMinAccessibilityLabel,
  priceMaxAccessibilityLabel = DEFAULTS.priceMaxAccessibilityLabel,
  filterSheetBackgroundColor = "colors.elevated",
  filterSheetAccentColor = "colors.primary",
  filterSheetTitleTypography,
  filterSheetCornerRadius = 16,
}: CollectionHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  // The sheet mounts the first time it opens, so it costs the header's first frame nothing.
  const [filterSheetMounted, setFilterSheetMounted] = useState(filterSheetVisible);
  useEffect(() => {
    if (filterSheetVisible) setFilterSheetMounted(true);
  }, [filterSheetVisible]);

  // The sort sheet likewise mounts the first time it opens.
  const [sortSheetMounted, setSortSheetMounted] = useState(sortSheetVisible);
  useEffect(() => {
    if (sortSheetVisible) setSortSheetMounted(true);
  }, [sortSheetVisible]);

  // Each order's words; one a PM emptied falls back to the default.
  const sortWords: Record<CollectionSortId, string> = {
    featured: sortFeaturedLabel || DEFAULTS.sortFeaturedLabel,
    "best-selling": sortBestSellingLabel || DEFAULTS.sortBestSellingLabel,
    "title-ascending": sortTitleAscendingLabel || DEFAULTS.sortTitleAscendingLabel,
    "title-descending": sortTitleDescendingLabel || DEFAULTS.sortTitleDescendingLabel,
    "price-ascending": sortPriceAscendingLabel || DEFAULTS.sortPriceAscendingLabel,
    "price-descending": sortPriceDescendingLabel || DEFAULTS.sortPriceDescendingLabel,
    "created-ascending": sortCreatedAscendingLabel || DEFAULTS.sortCreatedAscendingLabel,
    "created-descending": sortCreatedDescendingLabel || DEFAULTS.sortCreatedDescendingLabel,
  };
  const currentSort: CollectionSortId = COLLECTION_SORT_IDS.includes(sortId) ? sortId : "featured";
  const sortSheet = sortSheetMounted ? (
    <SortSheet
      visible={sortSheetVisible}
      options={COLLECTION_SORT_IDS.map((id) => ({ id, label: sortWords[id] }))}
      selected={currentSort}
      title={sortSheetTitle || DEFAULTS.sortSheetTitle}
      closeLabel={sortCloseLabel || DEFAULTS.sortCloseLabel}
      backgroundColor={filterSheetBackgroundColor}
      accentColor={filterSheetAccentColor}
      titleTypography={filterSheetTitleTypography}
      cornerRadius={filterSheetCornerRadius}
      onSelect={(id) => onSelectSort?.(id as CollectionSortId)}
      onClose={onCloseSortSheet}
    />
  ) : null;

  // A heading, a control's words and a screen-reader label a PM emptied fall back to the default.
  const filterSheet = filterSheetMounted ? (
    <FilterSheet
      visible={filterSheetVisible}
      filters={filters}
      selected={selectedFilters}
      title={filterSheetTitle || DEFAULTS.filterSheetTitle}
      inStockLabel={inStockLabel || DEFAULTS.inStockLabel}
      clearLabel={clearLabel || DEFAULTS.clearLabel}
      applyLabel={applyLabel || DEFAULTS.applyLabel}
      emptyLabel={emptyLabel}
      closeLabel={closeLabel || DEFAULTS.closeLabel}
      priceMinLabel={priceMinLabel}
      priceMaxLabel={priceMaxLabel}
      priceMinAccessibilityLabel={priceMinAccessibilityLabel || DEFAULTS.priceMinAccessibilityLabel}
      priceMaxAccessibilityLabel={priceMaxAccessibilityLabel || DEFAULTS.priceMaxAccessibilityLabel}
      showInStock={showInStock}
      showListFilters={showListFilters}
      showPriceFilter={showPriceFilter}
      showCounts={showFilterCounts}
      backgroundColor={filterSheetBackgroundColor}
      accentColor={filterSheetAccentColor}
      titleTypography={filterSheetTitleTypography}
      cornerRadius={filterSheetCornerRadius}
      onApply={onApplyFilters}
      onClose={onCloseFilterSheet}
    />
  ) : null;

  const heading = showTitle && title ? title : "";
  // After every hook, so hiding never changes the hook order. A hidden header keeps its sheets.
  if (!heading && !showFilter && !showSort) {
    return (
      <>
        {filterSheet}
        {sortSheet}
      </>
    );
  }
  const iconName = (typeof filterIcon === "string" && filterIcon in Ionicons.glyphMap ? filterIcon : DEFAULTS.filterIcon) as IconName;
  const sortIconName = (typeof sortIcon === "string" && sortIcon in Ionicons.glyphMap ? sortIcon : DEFAULTS.sortIcon) as IconName;
  const sortInk = getThemeValue(sortColor);

  return (
    <>
      <View style={[styles.row, spacingStyle(spacing, SPACING)]}>
        {heading ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            style={[styles.title, { color: getThemeValue(titleColor) }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
          >
            {heading}
          </Text>
        ) : null}
        {showSort ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={(sortAccessibilityLabel || DEFAULTS.sortAccessibilityLabel).split("{sort}").join(sortWords[currentSort])}
            onPress={onPressSort}
            style={({ pressed }) => [styles.sort, { borderColor: getThemeValue(sortBorderColor) }, pressed && styles.pressed]}
          >
            <Ionicons name={sortIconName} size={15} color={sortInk} />
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.sortWords, { color: sortInk }, text("body", { size: 11.2 })]}>
              {(sortButtonLabel || DEFAULTS.sortButtonLabel).split("{sort}").join(sortWords[currentSort])}
            </Text>
          </Pressable>
        ) : null}
        {showFilter ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              filterActive
                ? `${filterLabel || DEFAULTS.filterLabel}, ${filtersAppliedLabel || DEFAULTS.filtersAppliedLabel}`
                : filterLabel || DEFAULTS.filterLabel
            }
            onPress={onPressFilter}
            style={({ pressed }) => [styles.filter, { borderColor: getThemeValue(filterBorderColor) }, pressed && styles.pressed]}
          >
            <Ionicons name={iconName} size={20} color={getThemeValue(filterIconColor)} />
            {filterActive ? <View style={[styles.dot, { backgroundColor: getThemeValue("colors.primary") }]} /> : null}
          </Pressable>
        ) : null}
      </View>
      {filterSheet}
      {sortSheet}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { flex: 1 },
  // On the right, with or without a heading beside it.
  filter: { marginLeft: "auto", width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: -2, right: -2, width: 8, height: 8, borderRadius: 4 },
  // The current order's words, so it shrinks before the filter button moves.
  sort: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 5, height: 36, paddingHorizontal: 10, borderRadius: 6, borderWidth: 1 },
  sortWords: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
