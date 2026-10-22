import { WAITLIST_READY_FILTER, WAITLIST_WAITING_FILTER, type Filter } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/core/providers";
import { FilterSheet } from "./FilterSheet";
import { appliedFiltersOf, GridToolbar } from "./GridToolbar";

export interface WaitlistHeader01Props {
  llPath?: string;
  /** Every size on the waitlist. */
  count?: number;
  /** How many the filters leave on screen. */
  shownCount?: number;
  /** How many can be bought now (pre-order, back in stock, already in the cart) and how many still wait. */
  readyCount?: number;
  waitingCount?: number;
  /** The lowest and highest price on the waitlist: the price filter's range. None while unknown. */
  lowestPrice?: number | null;
  highestPrice?: number | null;
  /**
   * The filters applied, in the filter sheet's input shape (`useWaitlistPage().selectedFilters`): the
   * Status values are sdk-shopify's `WAITLIST_READY_FILTER` and `WAITLIST_WAITING_FILTER`. Each is a
   * chip under the button. The filter button opens the sheet, part of this tile (§6.2 rule 13).
   */
  selectedFilters?: string[];
  /** The filter sheet's Apply: every pick, the price range included. The sheet closes after it. */
  onApplyFilters?: (selected: string[]) => void;
  /** A chip's ✕: take that one filter off. */
  onRemoveFilter?: (input: string) => void;

  showFilter?: TBoolean;
  /** "5 items" at the bar's right; "2 of 5" while filters are applied. */
  showCount?: TBoolean;
  /** A chip under the button for each filter applied, whose ✕ takes it off. */
  showAppliedFilters?: TBoolean;
  filterLabel?: TText;
  /** For screen readers, after the filter button's label when filters are applied. `{count}` becomes how many. */
  filtersAppliedLabel?: TText;
  /** `{count}` becomes how many sizes are on the waitlist. */
  countLabel?: TText;
  /** The count when there is exactly one. */
  countLabelOne?: TText;
  /** While filters are applied. `{shown}` becomes how many show, `{count}` how many there are. */
  filteredCountLabel?: TText;
  /** For screen readers: a chip. `{filter}` becomes its words. */
  removeFilterLabel?: TText;
  /** A price filter's chip. `{min}` and `{max}` become the amounts. */
  priceChipBetweenLabel?: TText;
  priceChipFromLabel?: TText;
  priceChipUpToLabel?: TText;
  /** The Filter button. Default: soft grey, #F1F1F1. */
  toolbarButtonColor?: TColor;
  /** Its words and arrow. Default: the theme's onBackground. */
  toolbarButtonTextColor?: TColor;
  /**
   * The chips, and the dot on Filter while one is applied. Default: the theme's primary (the brand look,
   * decided 2026-10-22, Head of Engineering; a dark pill until then).
   */
  appliedFilterColor?: TColor;
  /** The chips' words and ✕ box. Default: the theme's onPrimary, the words on the primary. */
  appliedFilterTextColor?: TColor;
  /** The count. Default: grey, #707070. */
  countColor?: TColor;
  /** Padding and margin. Default: 12 above and below, 16 at the sides. */
  spacing?: TSpacing;

  // The filter sheet's words and look.
  filterSheetTitle?: TText;
  /** The Status section and its two options. */
  statusFilterLabel?: TText;
  readyFilterLabel?: TText;
  waitingFilterLabel?: TText;
  /** The Price section. */
  priceFilterLabel?: TText;
  clearLabel?: TText;
  applyLabel?: TText;
  /** Shown when the sheet has no filters to offer. Empty shows nothing there. */
  emptyLabel?: TText;
  /** For screen readers: the sheet's close button. */
  closeLabel?: TText;
  showStatusFilter?: TBoolean;
  showPriceFilter?: TBoolean;
  /** Show how many sizes each option has. */
  showFilterCounts?: TBoolean;
  priceMinLabel?: TText;
  priceMaxLabel?: TText;
  priceMinAccessibilityLabel?: TText;
  priceMaxAccessibilityLabel?: TText;
  /** Default: white, #FFFFFF. */
  filterSheetBackgroundColor?: TColor;
  /** The sheet's words and icons: the title, ✕, filters, options, chevrons, tick boxes, price fields. Default: the theme's onBackground. */
  filterSheetTextColor?: TColor;
  /** The sheet's counts, price labels and hints, and its note when there are no filters. Default: grey, #707070. */
  filterSheetHintColor?: TColor;
  /** The sheet's ticks and buttons. Default: the theme's onBackground. */
  filterSheetAccentColor?: TColor;
  /** What is drawn on the accent's fill: Apply's words, a picked tick box's ✓. Default: the theme's onPrimary. */
  filterSheetAccentTextColor?: TColor;
  filterSheetTitleTypography?: TTypography;
  /** The sheet's top corner radius, 0–24. */
  filterSheetCornerRadius?: TNumber;
}

const DEFAULTS = {
  filterLabel: "Filter",
  filtersAppliedLabel: "{count} applied",
  countLabel: "{count} items",
  countLabelOne: "1 item",
  filteredCountLabel: "{shown} of {count}",
  removeFilterLabel: "Remove filter: {filter}",
  priceChipBetweenLabel: "{min} – {max}",
  priceChipFromLabel: "{min} and up",
  priceChipUpToLabel: "Up to {max}",
  filterSheetTitle: "Filter",
  statusFilterLabel: "Status",
  readyFilterLabel: "Ready for you",
  waitingFilterLabel: "Waiting",
  priceFilterLabel: "Price",
  clearLabel: "Clear",
  applyLabel: "Apply Filters",
  emptyLabel: "No filters for your waitlist yet.",
  closeLabel: "Close filters",
  priceMinLabel: "Min",
  priceMaxLabel: "Max",
  priceMinAccessibilityLabel: "Minimum price",
  priceMaxAccessibilityLabel: "Maximum price",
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

/** A count from the screen, or 0 for anything that isn't one. */
const countOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/**
 * Above the Waitlist's grid (decided 2026-10-08, Head of Engineering, "C6": "a filter tab which has
 * these filters and with price filter doing it in local"): the Filter button, how many sizes show, and
 * a chip for each filter applied; the button opens the collection pages' filter sheet with two
 * sections, Status (Ready for you, Waiting) and Price, and the tile opens and closes it itself. The
 * screen filters the waitlist on the phone (sdk-shopify's `useWaitlistPage`); this tile only draws.
 * Its filters take Shopify's filter shape, so the sheet and the chips are the collection header's own
 * (GridToolbar.tsx and FilterSheet.tsx, byte-identical copies).
 */
export default function WaitlistHeader01({
  count = 0,
  shownCount,
  readyCount = 0,
  waitingCount = 0,
  lowestPrice = null,
  highestPrice = null,
  selectedFilters = [],
  onApplyFilters,
  onRemoveFilter,
  showFilter = true,
  showCount = true,
  showAppliedFilters = true,
  filterLabel = DEFAULTS.filterLabel,
  filtersAppliedLabel = DEFAULTS.filtersAppliedLabel,
  countLabel = DEFAULTS.countLabel,
  countLabelOne = DEFAULTS.countLabelOne,
  filteredCountLabel = DEFAULTS.filteredCountLabel,
  removeFilterLabel = DEFAULTS.removeFilterLabel,
  priceChipBetweenLabel = DEFAULTS.priceChipBetweenLabel,
  priceChipFromLabel = DEFAULTS.priceChipFromLabel,
  priceChipUpToLabel = DEFAULTS.priceChipUpToLabel,
  toolbarButtonColor,
  toolbarButtonTextColor,
  appliedFilterColor,
  appliedFilterTextColor,
  countColor,
  spacing,
  filterSheetTitle = DEFAULTS.filterSheetTitle,
  statusFilterLabel = DEFAULTS.statusFilterLabel,
  readyFilterLabel = DEFAULTS.readyFilterLabel,
  waitingFilterLabel = DEFAULTS.waitingFilterLabel,
  priceFilterLabel = DEFAULTS.priceFilterLabel,
  clearLabel = DEFAULTS.clearLabel,
  applyLabel = DEFAULTS.applyLabel,
  emptyLabel = DEFAULTS.emptyLabel,
  closeLabel = DEFAULTS.closeLabel,
  showStatusFilter = true,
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
}: WaitlistHeader01Props) {
  const { getThemeValue } = useTheme();

  // The sheet mounts the first time the filter button opens it, so it costs the header's first frame
  // nothing, and stays mounted after, so it slides away when it closes.
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [filterSheetMounted, setFilterSheetMounted] = useState(false);
  const openFilterSheet = () => {
    setFilterSheetMounted(true);
    setFilterSheetOpen(true);
  };

  // Words a PM emptied fall back to the default.
  const statusWords = statusFilterLabel || DEFAULTS.statusFilterLabel;
  const readyWords = readyFilterLabel || DEFAULTS.readyFilterLabel;
  const waitingWords = waitingFilterLabel || DEFAULTS.waitingFilterLabel;
  const priceWords = priceFilterLabel || DEFAULTS.priceFilterLabel;

  // The waitlist's two filters in Shopify's facet shape. Price only when the prices differ: one price
  // has nothing to narrow.
  const filters = useMemo<Filter[]>(() => {
    const facets: Filter[] = [
      {
        id: "waitlist.status",
        label: statusWords,
        type: "LIST",
        values: [
          { id: "waitlist.status.ready", label: readyWords, count: countOf(readyCount), input: WAITLIST_READY_FILTER },
          { id: "waitlist.status.waiting", label: waitingWords, count: countOf(waitingCount), input: WAITLIST_WAITING_FILTER },
        ],
      },
    ];
    const low = typeof lowestPrice === "number" && Number.isFinite(lowestPrice) ? Math.max(0, Math.floor(lowestPrice)) : null;
    const high = typeof highestPrice === "number" && Number.isFinite(highestPrice) ? Math.ceil(highestPrice) : null;
    if (low !== null && high !== null && high > low) {
      const input = JSON.stringify({ price: { min: low, max: high } });
      facets.push({ id: "filter.v.price", label: priceWords, type: "PRICE_RANGE", values: [{ id: "filter.v.price", label: priceWords, count: countOf(count), input }] });
    }
    return facets;
  }, [statusWords, readyWords, waitingWords, priceWords, readyCount, waitingCount, lowestPrice, highestPrice, count]);

  const chipWords = {
    between: priceChipBetweenLabel || DEFAULTS.priceChipBetweenLabel,
    from: priceChipFromLabel || DEFAULTS.priceChipFromLabel,
    upTo: priceChipUpToLabel || DEFAULTS.priceChipUpToLabel,
  };
  const appliedFilters = useMemo(
    () => appliedFiltersOf(filters, selectedFilters, chipWords),
    // The words are three strings: compared by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, selectedFilters, chipWords.between, chipWords.from, chipWords.upTo],
  );

  const filterSheet = filterSheetMounted ? (
    <FilterSheet
      visible={filterSheetOpen}
      filters={filters}
      selected={selectedFilters}
      title={filterSheetTitle || DEFAULTS.filterSheetTitle}
      inStockLabel=""
      clearLabel={clearLabel || DEFAULTS.clearLabel}
      applyLabel={applyLabel || DEFAULTS.applyLabel}
      emptyLabel={emptyLabel}
      closeLabel={closeLabel || DEFAULTS.closeLabel}
      priceMinLabel={priceMinLabel}
      priceMaxLabel={priceMaxLabel}
      priceMinAccessibilityLabel={priceMinAccessibilityLabel || DEFAULTS.priceMinAccessibilityLabel}
      priceMaxAccessibilityLabel={priceMaxAccessibilityLabel || DEFAULTS.priceMaxAccessibilityLabel}
      showInStock={false}
      showListFilters={showStatusFilter !== false}
      showPriceFilter={showPriceFilter !== false}
      showCounts={showFilterCounts !== false}
      backgroundColor={getThemeValue(filterSheetBackgroundColor, "#FFFFFF")}
      textColor={getThemeValue(filterSheetTextColor, "colors.onBackground")}
      hintColor={getThemeValue(filterSheetHintColor, "#707070")}
      accentColor={getThemeValue(filterSheetAccentColor, "colors.onBackground")}
      accentTextColor={getThemeValue(filterSheetAccentTextColor, "colors.onPrimary")}
      titleTypography={filterSheetTitleTypography}
      cornerRadius={filterSheetCornerRadius}
      onApply={(selected) => {
        onApplyFilters?.(selected);
        setFilterSheetOpen(false);
      }}
      onClose={() => setFilterSheetOpen(false)}
    />
  ) : null;

  const total = countOf(count);
  const shown = shownCount === undefined ? total : countOf(shownCount);
  const countWords = !showCount
    ? ""
    : selectedFilters.length > 0
      ? (filteredCountLabel || DEFAULTS.filteredCountLabel).split("{shown}").join(String(shown)).split("{count}").join(String(total))
      : total === 1
        ? countLabelOne || DEFAULTS.countLabelOne
        : (countLabel || DEFAULTS.countLabel).split("{count}").join(String(total));
  const chipsShown = showAppliedFilters && appliedFilters.length > 0;
  // After every hook, so hiding never changes the hook order. A hidden header keeps its sheet.
  if (!showFilter && !countWords && !chipsShown) return filterSheet;
  const layout = spacingStyle(spacing, SPACING);

  return (
    <>
      <View style={[styles.root, layout]}>
        <GridToolbar
          showSort={false}
          showFilter={showFilter !== false}
          showLayoutSwitch={false}
          showAppliedFilters={showAppliedFilters !== false}
          sortLabel=""
          filterLabel={filterLabel || DEFAULTS.filterLabel}
          filterAppliedAccessibilityLabel={filtersAppliedLabel || DEFAULTS.filtersAppliedLabel}
          onPressFilter={openFilterSheet}
          columns="2"
          layoutSwitchLabel=""
          oneColumnLabel=""
          twoColumnsLabel=""
          threeColumnsLabel=""
          appliedFilters={appliedFilters}
          onRemoveFilter={onRemoveFilter}
          removeFilterLabel={removeFilterLabel || DEFAULTS.removeFilterLabel}
          backgroundColor={getThemeValue("colors.background")}
          buttonColor={getThemeValue(toolbarButtonColor, "#F1F1F1")}
          buttonTextColor={getThemeValue(toolbarButtonTextColor, "colors.onBackground")}
          chipColor={getThemeValue(appliedFilterColor, "colors.primary")}
          chipTextColor={getThemeValue(appliedFilterTextColor, "colors.onPrimary")}
          activeColor={getThemeValue("colors.onBackground")}
          inactiveColor="#D4D4D4"
          edgeLeft={(layout.paddingLeft ?? 0) + (layout.marginLeft ?? 0)}
          edgeRight={(layout.paddingRight ?? 0) + (layout.marginRight ?? 0)}
          note={countWords || undefined}
          noteColor={getThemeValue(countColor, "#707070")}
        />
      </View>
      {filterSheet}
    </>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
});
