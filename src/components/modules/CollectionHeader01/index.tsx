import type { Filter } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { FilterSheet } from "./FilterSheet";
import { appliedFiltersOf, GridToolbar, type GridColumns } from "./GridToolbar";
import { SortSheet } from "./SortSheet";

/**
 * The orders the sort sheet offers, in its order (the 2026-10-08 listing's: Recommended, What's New,
 * Best Selling, and price both ways). The screen turns one into Shopify's sort key; `featured` is the
 * collection's own order.
 */
export const COLLECTION_SORT_IDS = ["featured", "created-descending", "best-selling", "price-ascending", "price-descending"] as const;
export type CollectionSortId = (typeof COLLECTION_SORT_IDS)[number];

export interface CollectionHeader01Props {
  llPath?: string;
  /** The filter button: the screen opens the filter sheet (`filterSheetVisible`). */
  onPressFilter?: () => void;

  /** The filter sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  filterSheetVisible?: boolean;
  /** Shopify's facets for the collection (`availableFilters`). */
  filters?: Filter[];
  /** The filters applied: Shopify's `FilterValue.input` strings. Each is a chip under the buttons. */
  selectedFilters?: string[];
  /** Apply: every pick, the price range included. */
  onApplyFilters?: (selected: string[]) => void;
  /** A chip's ✕: take that one filter off. */
  onRemoveFilter?: (input: string) => void;
  /** The sheet's close button, a tap on its backdrop, or Android's back button. */
  onCloseFilterSheet?: () => void;

  /** The sort button: the screen opens the sort sheet (`sortSheetVisible`). */
  onPressSort?: () => void;
  /** The sort sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  sortSheetVisible?: boolean;
  /** The order the products are in now. Default: "featured", the collection's own. */
  sortId?: CollectionSortId;
  /** The sort sheet's Apply: the order to put the products in. */
  onSelectSort?: (id: CollectionSortId) => void;
  /** The sort sheet's close button, a tap on its backdrop, or Android's back button. */
  onCloseSortSheet?: () => void;

  /** Products per row now: the switch shows it chosen. */
  columns?: TEnum<"1" | "2" | "3">;
  /** The switch: the shopper chose how many products per row. */
  onChangeColumns?: (columns: "1" | "2" | "3") => void;

  /** The collection's heading, e.g. "New Arrivals". */
  title?: TText;
  showTitle?: TBoolean;
  showFilter?: TBoolean;
  showSort?: TBoolean;
  /** The one, two or three products per row switch, at the bar's right. */
  showLayoutSwitch?: TBoolean;
  /** A chip under the buttons for each filter applied, whose ✕ takes it off. */
  showAppliedFilters?: TBoolean;
  filterLabel?: TText;
  /** For screen readers, after the filter button's label when filters are applied. `{count}` becomes how many. */
  filtersAppliedLabel?: TText;
  sortLabel?: TText;
  /** For screen readers: the switch, and each of its three choices. */
  layoutSwitchLabel?: TText;
  oneColumnLabel?: TText;
  twoColumnsLabel?: TText;
  threeColumnsLabel?: TText;
  /** For screen readers: a chip. `{filter}` becomes its words. */
  removeFilterLabel?: TText;
  /** A price filter's chip. `{min}` and `{max}` become the amounts. */
  priceChipBetweenLabel?: TText;
  priceChipFromLabel?: TText;
  priceChipUpToLabel?: TText;
  /** The Sort and Filter buttons. Default: "colors.surface". */
  toolbarButtonColor?: TColor;
  /** Their words and arrows. Default: "colors.text". */
  toolbarButtonTextColor?: TColor;
  /** The chips. Default: "colors.text". */
  appliedFilterColor?: TColor;
  /** The chips' words and ✕ box. Default: "colors.background". */
  appliedFilterTextColor?: TColor;
  /** The switch's chosen layout; the other two are "colors.control". Default: "colors.text". */
  layoutSwitchColor?: TColor;

  sortSheetTitle?: TText;
  /** For screen readers: the sort sheet's close button and its backdrop. */
  sortCloseLabel?: TText;
  sortApplyLabel?: TText;
  // The orders' words, as the sort sheet lists them.
  sortFeaturedLabel?: TText;
  sortCreatedDescendingLabel?: TText;
  sortBestSellingLabel?: TText;
  sortPriceAscendingLabel?: TText;
  sortPriceDescendingLabel?: TText;

  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Padding and margin. Default: 12 above and below, 16 at the sides. */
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
  /** Show Shopify's list and boolean facets (vendor, type, colour, …), each a section of tick boxes. */
  showListFilters?: TBoolean;
  /** Show Shopify's price facet as min/max fields. */
  showPriceFilter?: TBoolean;
  /** Show each value's product count beside it. */
  showFilterCounts?: TBoolean;
  priceMinLabel?: TText;
  priceMaxLabel?: TText;
  priceMinAccessibilityLabel?: TText;
  priceMaxAccessibilityLabel?: TText;
  /** The sheets' background. */
  filterSheetBackgroundColor?: TColor;
  /** The sheets' ticks and buttons. Default: "colors.text". */
  filterSheetAccentColor?: TColor;
  filterSheetTitleTypography?: TTypography;
  /** The sheets' top corner radius, 0–24. */
  filterSheetCornerRadius?: TNumber;
}

const DEFAULTS = {
  title: "",
  filterLabel: "Filter",
  filtersAppliedLabel: "{count} applied",
  sortLabel: "Sort",
  layoutSwitchLabel: "Products per row",
  oneColumnLabel: "One per row",
  twoColumnsLabel: "Two per row",
  threeColumnsLabel: "Three per row",
  removeFilterLabel: "Remove filter: {filter}",
  priceChipBetweenLabel: "{min} – {max}",
  priceChipFromLabel: "{min} and up",
  priceChipUpToLabel: "Up to {max}",
  filterSheetTitle: "Filter",
  inStockLabel: "Show In Stock Only",
  clearLabel: "Clear",
  applyLabel: "Apply Filters",
  emptyLabel: "No filters for these products.",
  closeLabel: "Close filters",
  priceMinLabel: "Min",
  priceMaxLabel: "Max",
  priceMinAccessibilityLabel: "Minimum price",
  priceMaxAccessibilityLabel: "Maximum price",
  sortSheetTitle: "Sort",
  sortCloseLabel: "Close sort",
  sortApplyLabel: "Apply",
  sortFeaturedLabel: "Recommended",
  sortCreatedDescendingLabel: "What's New",
  sortBestSellingLabel: "Best Selling",
  sortPriceAscendingLabel: "Price: Low to High",
  sortPriceDescendingLabel: "Price: High to Low",
};

const SPACING: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };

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
 * Above a collection's grid (the 2026-10-08 listing, decided by the Head of Engineering from a
 * recording of another store's app): the heading when shown, Sort and Filter as two rounded buttons,
 * the one, two or three products per row switch, and a chip for each filter applied. With the sort
 * and filter sheets the buttons open. The screen opens and closes the sheets, applies their picks and
 * keeps the shopper's layout; the tile draws them.
 */
export default function CollectionHeader01({
  onPressFilter,
  filterSheetVisible = false,
  filters = [],
  selectedFilters = [],
  onApplyFilters,
  onRemoveFilter,
  onCloseFilterSheet,
  onPressSort,
  sortSheetVisible = false,
  sortId = "featured",
  onSelectSort,
  onCloseSortSheet,
  columns = "2",
  onChangeColumns,
  title = DEFAULTS.title,
  showTitle = true,
  showFilter = true,
  showSort = true,
  showLayoutSwitch = true,
  showAppliedFilters = true,
  filterLabel = DEFAULTS.filterLabel,
  filtersAppliedLabel = DEFAULTS.filtersAppliedLabel,
  sortLabel = DEFAULTS.sortLabel,
  layoutSwitchLabel = DEFAULTS.layoutSwitchLabel,
  oneColumnLabel = DEFAULTS.oneColumnLabel,
  twoColumnsLabel = DEFAULTS.twoColumnsLabel,
  threeColumnsLabel = DEFAULTS.threeColumnsLabel,
  removeFilterLabel = DEFAULTS.removeFilterLabel,
  priceChipBetweenLabel = DEFAULTS.priceChipBetweenLabel,
  priceChipFromLabel = DEFAULTS.priceChipFromLabel,
  priceChipUpToLabel = DEFAULTS.priceChipUpToLabel,
  toolbarButtonColor = "colors.surface",
  toolbarButtonTextColor = "colors.text",
  appliedFilterColor = "colors.text",
  appliedFilterTextColor = "colors.background",
  layoutSwitchColor = "colors.text",
  sortSheetTitle = DEFAULTS.sortSheetTitle,
  sortCloseLabel = DEFAULTS.sortCloseLabel,
  sortApplyLabel = DEFAULTS.sortApplyLabel,
  sortFeaturedLabel = DEFAULTS.sortFeaturedLabel,
  sortCreatedDescendingLabel = DEFAULTS.sortCreatedDescendingLabel,
  sortBestSellingLabel = DEFAULTS.sortBestSellingLabel,
  sortPriceAscendingLabel = DEFAULTS.sortPriceAscendingLabel,
  sortPriceDescendingLabel = DEFAULTS.sortPriceDescendingLabel,
  titleColor = "colors.text",
  titleTypography,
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
  filterSheetAccentColor = "colors.text",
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

  const priceWords = {
    between: priceChipBetweenLabel || DEFAULTS.priceChipBetweenLabel,
    from: priceChipFromLabel || DEFAULTS.priceChipFromLabel,
    upTo: priceChipUpToLabel || DEFAULTS.priceChipUpToLabel,
  };
  const appliedFilters = useMemo(
    () => appliedFiltersOf(filters, selectedFilters, priceWords),
    // The words are three strings: compared by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, selectedFilters, priceWords.between, priceWords.from, priceWords.upTo],
  );

  // Each order's words; one a PM emptied falls back to the default.
  const sortWords: Record<CollectionSortId, string> = {
    featured: sortFeaturedLabel || DEFAULTS.sortFeaturedLabel,
    "created-descending": sortCreatedDescendingLabel || DEFAULTS.sortCreatedDescendingLabel,
    "best-selling": sortBestSellingLabel || DEFAULTS.sortBestSellingLabel,
    "price-ascending": sortPriceAscendingLabel || DEFAULTS.sortPriceAscendingLabel,
    "price-descending": sortPriceDescendingLabel || DEFAULTS.sortPriceDescendingLabel,
  };
  const currentSort: CollectionSortId = COLLECTION_SORT_IDS.includes(sortId) ? sortId : "featured";
  const sortSheet = sortSheetMounted ? (
    <SortSheet
      visible={sortSheetVisible}
      options={COLLECTION_SORT_IDS.map((id) => ({ id, label: sortWords[id] }))}
      selected={currentSort}
      title={sortSheetTitle || DEFAULTS.sortSheetTitle}
      closeLabel={sortCloseLabel || DEFAULTS.sortCloseLabel}
      applyLabel={sortApplyLabel || DEFAULTS.sortApplyLabel}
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
  const chipsShown = showAppliedFilters && appliedFilters.length > 0;
  // After every hook, so hiding never changes the hook order. A hidden header keeps its sheets.
  if (!heading && !showFilter && !showSort && !showLayoutSwitch && !chipsShown) {
    return (
      <>
        {filterSheet}
        {sortSheet}
      </>
    );
  }
  const layout = spacingStyle(spacing, SPACING);
  const chosenColumns: GridColumns = columns === "1" || columns === "3" ? columns : "2";

  return (
    <>
      <View style={[styles.root, layout]}>
        {heading ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            style={[{ color: getThemeValue(titleColor) }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
          >
            {heading}
          </Text>
        ) : null}
        <GridToolbar
          showSort={showSort}
          showFilter={showFilter}
          showLayoutSwitch={showLayoutSwitch}
          showAppliedFilters={showAppliedFilters}
          sortLabel={sortLabel || DEFAULTS.sortLabel}
          filterLabel={filterLabel || DEFAULTS.filterLabel}
          filterAppliedAccessibilityLabel={filtersAppliedLabel || DEFAULTS.filtersAppliedLabel}
          onPressSort={onPressSort}
          onPressFilter={onPressFilter}
          columns={chosenColumns}
          onChangeColumns={onChangeColumns}
          layoutSwitchLabel={layoutSwitchLabel || DEFAULTS.layoutSwitchLabel}
          oneColumnLabel={oneColumnLabel || DEFAULTS.oneColumnLabel}
          twoColumnsLabel={twoColumnsLabel || DEFAULTS.twoColumnsLabel}
          threeColumnsLabel={threeColumnsLabel || DEFAULTS.threeColumnsLabel}
          appliedFilters={appliedFilters}
          onRemoveFilter={onRemoveFilter}
          removeFilterLabel={removeFilterLabel || DEFAULTS.removeFilterLabel}
          backgroundColor={getThemeValue("colors.background")}
          buttonColor={getThemeValue(toolbarButtonColor)}
          buttonTextColor={getThemeValue(toolbarButtonTextColor)}
          chipColor={getThemeValue(appliedFilterColor)}
          chipTextColor={getThemeValue(appliedFilterTextColor)}
          activeColor={getThemeValue(layoutSwitchColor)}
          inactiveColor={getThemeValue("colors.control")}
          edgeLeft={(layout.paddingLeft ?? 0) + (layout.marginLeft ?? 0)}
          edgeRight={(layout.paddingRight ?? 0) + (layout.marginRight ?? 0)}
        />
      </View>
      {filterSheet}
      {sortSheet}
    </>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
});
