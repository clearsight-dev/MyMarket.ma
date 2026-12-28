import type { CollectionSortId, Filter } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { FilterSheet } from "./FilterSheet";
import { appliedFiltersOf, GridToolbar, type GridColumns } from "./GridToolbar";
import { SortSheet } from "./SortSheet";

/**
 * The orders the sort sheet offers by default, in its order (the 2026-10-08 listing's: Recommended,
 * What's New, Best Selling, and price both ways): sdk-shopify's `CollectionSortId`s.
 * `featured` is the collection's own order.
 */
const SORT_CHOICES = [
  "featured", "created-descending", "best-selling", "price-ascending", "price-descending",
] as const satisfies readonly CollectionSortId[];
/** Every order sdk-shopify has: those above, and by name and oldest first for a screen that asks for them (`sortChoices`). */
const KNOWN_SORTS: readonly CollectionSortId[] = [...SORT_CHOICES, "title-ascending", "title-descending", "created-ascending"];
const isKnownSort = (id: CollectionSortId) => KNOWN_SORTS.includes(id);

/** The orders a screen asked for that sdk-shopify has, each once, in its order; all five when none are left. */
function sortChoicesOf(requested: readonly CollectionSortId[] | undefined): CollectionSortId[] {
  const known = (requested ?? []).filter((id, index, all) => isKnownSort(id) && all.indexOf(id) === index);
  return known.length ? known : [...SORT_CHOICES];
}

export interface CollectionHeader01Props {
  llPath?: string;
  /**
   * Shopify's facets for the collection (`useCollectionPage().availableFilters`): what the filter
   * sheet offers. The filter button opens the sheet, part of this tile (§6.2 rule 13).
   */
  filters?: Filter[];
  /**
   * The filters applied: Shopify's `FilterValue.input` strings (`useCollectionPage().selectedFilters`).
   * Each is a chip under the buttons.
   */
  selectedFilters?: string[];
  /** The filter sheet's Apply: every pick, the price range included. The sheet closes after it. */
  onApplyFilters?: (selected: string[]) => void;
  /** A chip's ✕: take that one filter off. */
  onRemoveFilter?: (input: string) => void;

  /**
   * The order the products are in now: sdk-shopify's `CollectionSortId` (`useCollectionPage().sortId`).
   * Default: "featured", the collection's own. The sort button opens the sort sheet, part of this tile.
   */
  sortId?: CollectionSortId;
  /** The sort sheet's Apply: the order to put the products in. The sheet closes after it. */
  onSelectSort?: (id: CollectionSortId) => void;
  /**
   * The orders the sort sheet offers, in its order: sdk-shopify's `CollectionSortId`s. Default: all
   * five, Recommended first. The screen's, not a Live Layer field.
   */
  sortChoices?: CollectionSortId[];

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
  /** A chip under the buttons for each filter applied, whose ✕ takes it off. Default: off, the Filter button says how many. */
  showAppliedFilters?: TBoolean;
  /**
   * The Sort and Filter buttons' look: "pills" (default), Sort ▾ and Filter ▾ as rounded buttons;
   * "outlined", an outlined Sort button with an icon and its words, and a square outlined Filter
   * button with only its icon and a dot while filters are applied.
   */
  toolbarLayout?: TEnum<"pills" | "outlined">;
  /** The rounded Sort and Filter buttons share the whole width. Default: off. */
  fullWidthButtons?: TBoolean;
  /** The filter button's words; the outlined layout draws only its icon and reads them to screen readers. */
  filterLabel?: TText;
  /** For screen readers, after the filter button's label when filters are applied. `{count}` becomes how many. */
  filtersAppliedLabel?: TText;
  /** The sort button's words. `{sort}` becomes the order chosen ("Sort: {sort}" reads "Sort: What's New"). */
  sortLabel?: TText;
  /** For screen readers: the sort button. `{sort}` becomes the order chosen. Empty reads the button's words. */
  sortAccessibilityLabel?: TText;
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
  /** The Sort and Filter buttons. Default: soft grey, #F1F1F1 (pills); none, the page's own (outlined). */
  toolbarButtonColor?: TColor;
  /** Their words and arrows. Default: the theme's onBackground. */
  toolbarButtonTextColor?: TColor;
  /** The outlined buttons' border. Default: grey, #D4D4D4. */
  toolbarButtonBorderColor?: TColor;
  /** The buttons' height, 28–52. Default: 34 (pills), 36 (outlined). */
  toolbarButtonHeight?: TNumber;
  /** The buttons' corner radius, 0–26. Default: round ends (pills), 6 (outlined). */
  toolbarButtonCornerRadius?: TNumber;
  /**
   * The chips, and the dot on Filter while one is applied. Default: the theme's primary (the brand look,
   * decided 2026-10-22, Head of Engineering; a dark pill until then).
   */
  appliedFilterColor?: TColor;
  /** The chips' words and ✕ box. Default: the theme's onPrimary, the words on the primary. */
  appliedFilterTextColor?: TColor;
  /** The switch's chosen layout; the other two are grey, #D4D4D4. Default: the theme's onBackground. */
  layoutSwitchColor?: TColor;

  /**
   * The sort sheet's layout: "radioButtons" (default), a radio button per order and Apply; "tickList",
   * a row per order with a ✓ on the chosen one, where a tap sorts and closes the sheet.
   */
  sortSheetLayout?: TEnum<"radioButtons" | "tickList">;
  sortSheetTitle?: TText;
  /** For screen readers: the sort sheet's close button. */
  sortCloseLabel?: TText;
  sortApplyLabel?: TText;
  // The orders' words, as the sort sheet lists them.
  sortFeaturedLabel?: TText;
  sortCreatedDescendingLabel?: TText;
  sortBestSellingLabel?: TText;
  sortPriceAscendingLabel?: TText;
  sortPriceDescendingLabel?: TText;
  sortTitleAscendingLabel?: TText;
  sortTitleDescendingLabel?: TText;
  sortCreatedAscendingLabel?: TText;

  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The heading's alignment, `left` or `center`. Unset: the layout's own. */
  titleAlign?: TEnum<"left" | "center">;
  /** Padding and margin. Default: 12 above and below, 16 at the sides. */
  spacing?: TSpacing;

  /**
   * The filter sheet's layout: "sections" (default), a section per facet that opens to tick boxes and
   * Min and Max price fields; "chips", every facet open as a group of chips and a two-thumb price slider;
   * "columns", the facets down the left and the open one's values down the right.
   */
  filterSheetLayout?: TEnum<"sections" | "chips" | "columns">;
  // The filter sheet's words and look.
  filterSheetTitle?: TText;
  inStockLabel?: TText;
  clearLabel?: TText;
  applyLabel?: TText;
  /** Shown when the products have no filters. Empty shows nothing there. */
  emptyLabel?: TText;
  /** For screen readers: the sheet's close button. */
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
  /** The sheets' background. Default: white, #FFFFFF. */
  filterSheetBackgroundColor?: TColor;
  /** The sheets' words and icons: titles, ✕, facets, options, chevrons, tick boxes and radio buttons, price fields and amounts. Default: the theme's onBackground. */
  filterSheetTextColor?: TColor;
  /** The filter sheet's counts, price labels and hints, and its note when there are no filters. Default: grey, #707070. */
  filterSheetHintColor?: TColor;
  /** The sheets' ticks and buttons. Default: the theme's onBackground. */
  filterSheetAccentColor?: TColor;
  /** What is drawn on the accent's fill: Apply's words, a picked chip's words, a picked tick box's ✓. Default: the theme's onPrimary. */
  filterSheetAccentTextColor?: TColor;
  filterSheetTitleTypography?: TTypography;
  /** The sheets' top corner radius, 0–24. */
  filterSheetCornerRadius?: TNumber;
  /** The sheets' buttons' corner radius (Clear, Apply), 0–24. Default 4. */
  filterSheetButtonCornerRadius?: TNumber;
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
  clearLabel: "Reset",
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
  sortTitleAscendingLabel: "Name: A to Z",
  sortTitleDescendingLabel: "Name: Z to A",
  sortCreatedAscendingLabel: "Oldest First",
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
 * and filter sheets the buttons open: the tile opens and closes them itself (a sheet is part of the
 * tile that opens it, §6.2 rule 13). The screen applies their picks and keeps the shopper's layout.
 * Each part has a second layout (2026-10-14: "Layout as an option in tiles itself"): outlined buttons
 * (`toolbarLayout`), a tick list that sorts on a tap (`sortSheetLayout`) and a sheet of chips with a
 * price slider (`filterSheetLayout`).
 */
export default function CollectionHeader01({
  filters = [],
  selectedFilters = [],
  onApplyFilters,
  onRemoveFilter,
  sortId = "featured",
  onSelectSort,
  sortChoices,
  columns = "2",
  onChangeColumns,
  title = DEFAULTS.title,
  showTitle = true,
  showFilter = true,
  showSort = true,
  showLayoutSwitch = true,
  showAppliedFilters = false,
  toolbarLayout = "pills",
  fullWidthButtons = false,
  filterLabel = DEFAULTS.filterLabel,
  filtersAppliedLabel = DEFAULTS.filtersAppliedLabel,
  sortLabel = DEFAULTS.sortLabel,
  sortAccessibilityLabel = "",
  layoutSwitchLabel = DEFAULTS.layoutSwitchLabel,
  oneColumnLabel = DEFAULTS.oneColumnLabel,
  twoColumnsLabel = DEFAULTS.twoColumnsLabel,
  threeColumnsLabel = DEFAULTS.threeColumnsLabel,
  removeFilterLabel = DEFAULTS.removeFilterLabel,
  priceChipBetweenLabel = DEFAULTS.priceChipBetweenLabel,
  priceChipFromLabel = DEFAULTS.priceChipFromLabel,
  priceChipUpToLabel = DEFAULTS.priceChipUpToLabel,
  toolbarButtonColor,
  toolbarButtonTextColor,
  toolbarButtonBorderColor,
  toolbarButtonHeight,
  toolbarButtonCornerRadius,
  appliedFilterColor,
  appliedFilterTextColor,
  layoutSwitchColor,
  sortSheetLayout = "radioButtons",
  sortSheetTitle = DEFAULTS.sortSheetTitle,
  sortCloseLabel = DEFAULTS.sortCloseLabel,
  sortApplyLabel = DEFAULTS.sortApplyLabel,
  sortFeaturedLabel = DEFAULTS.sortFeaturedLabel,
  sortCreatedDescendingLabel = DEFAULTS.sortCreatedDescendingLabel,
  sortBestSellingLabel = DEFAULTS.sortBestSellingLabel,
  sortPriceAscendingLabel = DEFAULTS.sortPriceAscendingLabel,
  sortPriceDescendingLabel = DEFAULTS.sortPriceDescendingLabel,
  sortTitleAscendingLabel = DEFAULTS.sortTitleAscendingLabel,
  sortTitleDescendingLabel = DEFAULTS.sortTitleDescendingLabel,
  sortCreatedAscendingLabel = DEFAULTS.sortCreatedAscendingLabel,
  titleColor,
  titleTypography,
  titleAlign,
  spacing,
  filterSheetLayout = "sections",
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
  filterSheetBackgroundColor,
  filterSheetTextColor,
  filterSheetHintColor,
  filterSheetAccentColor,
  filterSheetAccentTextColor,
  filterSheetTitleTypography,
  filterSheetCornerRadius = 16,
  filterSheetButtonCornerRadius = 4,
}: CollectionHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  // Each sheet mounts the first time its button opens it, so it costs the header's first frame
  // nothing, and stays mounted after, so it slides away when it closes.
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [filterSheetMounted, setFilterSheetMounted] = useState(false);
  const openFilterSheet = () => {
    setFilterSheetMounted(true);
    setFilterSheetOpen(true);
  };
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [sortSheetMounted, setSortSheetMounted] = useState(false);
  const openSortSheet = () => {
    setSortSheetMounted(true);
    setSortSheetOpen(true);
  };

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
    "title-ascending": sortTitleAscendingLabel || DEFAULTS.sortTitleAscendingLabel,
    "title-descending": sortTitleDescendingLabel || DEFAULTS.sortTitleDescendingLabel,
    "created-ascending": sortCreatedAscendingLabel || DEFAULTS.sortCreatedAscendingLabel,
  };
  const offered = sortChoicesOf(sortChoices);
  const currentSort = isKnownSort(sortId) ? sortId : "featured";
  // The sheets' colours, worked out once for both.
  const sheetColours = {
    backgroundColor: getThemeValue(filterSheetBackgroundColor, "#FFFFFF"),
    textColor: getThemeValue(filterSheetTextColor, "colors.onBackground"),
    accentColor: getThemeValue(filterSheetAccentColor, "colors.onBackground"),
    accentTextColor: getThemeValue(filterSheetAccentTextColor, "colors.onPrimary"),
  };
  const sortSheet = sortSheetMounted ? (
    <SortSheet
      layout={sortSheetLayout === "tickList" ? "tickList" : "radioButtons"}
      visible={sortSheetOpen}
      options={offered.map((id) => ({ id, label: sortWords[id] }))}
      selected={currentSort}
      title={sortSheetTitle || DEFAULTS.sortSheetTitle}
      closeLabel={sortCloseLabel || DEFAULTS.sortCloseLabel}
      applyLabel={sortApplyLabel || DEFAULTS.sortApplyLabel}
      {...sheetColours}
      titleTypography={filterSheetTitleTypography}
      cornerRadius={filterSheetCornerRadius}
      buttonCornerRadius={filterSheetButtonCornerRadius}
      onSelect={(id) => {
        onSelectSort?.(id as CollectionSortId);
        setSortSheetOpen(false);
      }}
      onClose={() => setSortSheetOpen(false)}
    />
  ) : null;

  // A heading, a control's words and a screen-reader label a PM emptied fall back to the default.
  const filterSheet = filterSheetMounted ? (
    <FilterSheet
      layout={filterSheetLayout === "chips" || filterSheetLayout === "columns" ? filterSheetLayout : "sections"}
      visible={filterSheetOpen}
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
      {...sheetColours}
      hintColor={getThemeValue(filterSheetHintColor, "#707070")}
      titleTypography={filterSheetTitleTypography}
      cornerRadius={filterSheetCornerRadius}
      buttonCornerRadius={filterSheetButtonCornerRadius}
      onApply={(selected) => {
        onApplyFilters?.(selected);
        setFilterSheetOpen(false);
      }}
      onClose={() => setFilterSheetOpen(false)}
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
  const outlined = toolbarLayout === "outlined";
  // The sort button's words and name, with the order chosen in place of `{sort}`.
  const withSort = (template: string) => template.split("{sort}").join(sortWords[currentSort]);

  return (
    <>
      <View style={[styles.root, layout]}>
        {heading ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 17.5, weight: "600" }, titleTypography), (titleAlign === "left" || titleAlign === "center") && { textAlign: titleAlign }]}
          >
            {heading}
          </Text>
        ) : null}
        <GridToolbar
          fullWidth={fullWidthButtons === true}
          layout={outlined ? "outlined" : "pills"}
          showSort={showSort}
          showFilter={showFilter}
          showLayoutSwitch={showLayoutSwitch}
          showAppliedFilters={showAppliedFilters}
          sortLabel={withSort(sortLabel || DEFAULTS.sortLabel)}
          sortAccessibilityLabel={sortAccessibilityLabel ? withSort(sortAccessibilityLabel) : undefined}
          filterLabel={filterLabel || DEFAULTS.filterLabel}
          filterAppliedAccessibilityLabel={filtersAppliedLabel || DEFAULTS.filtersAppliedLabel}
          onPressSort={openSortSheet}
          onPressFilter={openFilterSheet}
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
          buttonColor={getThemeValue(toolbarButtonColor, outlined ? undefined : "#F1F1F1")}
          buttonTextColor={getThemeValue(toolbarButtonTextColor, "colors.onBackground")}
          buttonBorderColor={getThemeValue(toolbarButtonBorderColor, "#D4D4D4")}
          buttonHeight={toolbarButtonHeight}
          buttonCornerRadius={toolbarButtonCornerRadius}
          chipColor={getThemeValue(appliedFilterColor, "colors.primary")}
          chipTextColor={getThemeValue(appliedFilterTextColor, "colors.onPrimary")}
          activeColor={getThemeValue(layoutSwitchColor, "colors.onBackground")}
          inactiveColor="#D4D4D4"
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
