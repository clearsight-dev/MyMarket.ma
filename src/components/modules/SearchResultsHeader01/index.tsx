import { Ionicons } from "@expo/vector-icons";
import type { Filter } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { FilterSheet } from "./FilterSheet";

type IconName = keyof typeof Ionicons.glyphMap;

export interface SearchResultsHeader01Props {
  llPath?: string;
  /** There are results to head. Nothing but an open filter sheet renders otherwise. */
  visible?: boolean;
  /** The term searched. */
  query?: string;
  /** Every match, not just the loaded page. Hidden when unknown. */
  count?: number | null;
  /** Draws the dot on the filter button. */
  filterActive?: boolean;
  /** The filter button: the screen opens the filter sheet (`filterSheetVisible`). */
  onPressFilter?: () => void;

  /** The filter sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  filterSheetVisible?: boolean;
  /** Shopify's facets for the results (`availableFilters`). */
  filters?: Filter[];
  /** The filters applied: Shopify's `FilterValue.input` strings. */
  selectedFilters?: string[];
  /** Apply: every pick, the price range included. */
  onApplyFilters?: (selected: string[]) => void;
  /** The sheet's close button, a tap on its backdrop, or Android's back button. */
  onCloseFilterSheet?: () => void;

  /** `{query}` becomes the term searched. */
  title?: TText;
  /** `{count}` becomes the number of matches. */
  countLabel?: TText;
  /** The count when exactly one matched. */
  countLabelOne?: TText;
  showCount?: TBoolean;
  showFilter?: TBoolean;
  /** An Ionicons name. An unknown name falls back to the default. */
  filterIcon?: TText;
  filterLabel?: TText;
  /** For screen readers, after the filter button's label when filters are applied. */
  filtersAppliedLabel?: TText;

  titleColor?: TColor;
  titleTypography?: TTypography;
  countColor?: TColor;
  countTypography?: TTypography;
  filterBorderColor?: TColor;
  /** Padding and margin. Default: 16 above and at the sides, 8 below. */
  spacing?: TSpacing;

  // The filter sheet's words and look.
  filterSheetTitle?: TText;
  inStockLabel?: TText;
  clearLabel?: TText;
  applyLabel?: TText;
  /** Shown when the results have no filters. Empty shows nothing there. */
  emptyLabel?: TText;
  /** For screen readers: the sheet's close button and its backdrop. */
  closeLabel?: TText;
  showInStock?: TBoolean;
  /** Show Shopify's list and boolean facets (vendor, type, colour, …) as chips. */
  showListFilters?: TBoolean;
  /** Show Shopify's price facet as min/max fields. */
  showPriceFilter?: TBoolean;
  /** Show each value's product count on its chip (`showCount` is the results' count under the title). */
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
  title: 'Showing Results for "{query}"',
  countLabel: "found {count} items",
  countLabelOne: "found 1 item",
  filterIcon: "options-outline",
  filterLabel: "Filter results",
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
};

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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
 * "Showing Results for "…"", how many were found, and the filter button: the head of a results grid,
 * with the filter sheet the button opens. The screen opens and closes the sheet and applies its picks;
 * the tile draws it.
 */
export default function SearchResultsHeader01({
  visible = true,
  query = "",
  count,
  filterActive = false,
  onPressFilter,
  filterSheetVisible = false,
  filters = [],
  selectedFilters = [],
  onApplyFilters,
  onCloseFilterSheet,
  title = DEFAULTS.title,
  countLabel = DEFAULTS.countLabel,
  countLabelOne = DEFAULTS.countLabelOne,
  showCount = true,
  showFilter = true,
  filterIcon = DEFAULTS.filterIcon,
  filterLabel = DEFAULTS.filterLabel,
  filtersAppliedLabel = DEFAULTS.filtersAppliedLabel,
  titleColor = "colors.text",
  titleTypography,
  countColor = "colors.muted",
  countTypography,
  filterBorderColor = "colors.control",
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
}: SearchResultsHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();

  // The sheet mounts the first time it opens, so it costs the header's first frame nothing.
  const [filterSheetMounted, setFilterSheetMounted] = useState(filterSheetVisible);
  useEffect(() => {
    if (filterSheetVisible) setFilterSheetMounted(true);
  }, [filterSheetVisible]);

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

  // After every hook, so hiding never changes the hook order. With no results to head, an open sheet
  // stays (applying filters can leave none) and slides away as it would otherwise.
  if (!visible) return filterSheet;
  const iconName = (typeof filterIcon === "string" && filterIcon in Ionicons.glyphMap ? filterIcon : DEFAULTS.filterIcon) as IconName;
  const heading = title.split("{query}").join(query);
  const countTemplate = count === 1 ? countLabelOne : countLabel;
  const found = showCount && typeof count === "number" ? countTemplate.split("{count}").join(String(count)) : "";

  return (
    <>
      <View style={[styles.row, spacingStyle(spacing, SPACING)]}>
        <View style={styles.texts}>
          <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: getThemeValue(titleColor) }, text("heading", { size: 21, weight: "700" }, titleTypography)]}>
            {heading}
          </Text>
          {found ? (
            <Text allowFontScaling={fontScaling} style={[styles.count, { color: getThemeValue(countColor) }, text("body", { size: 14 }, countTypography)]}>{found}</Text>
          ) : null}
        </View>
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
            <Ionicons name={iconName} size={22} color={getThemeValue(titleColor)} />
            {filterActive ? <View style={[styles.dot, { backgroundColor: getThemeValue("colors.primary") }]} /> : null}
          </Pressable>
        ) : null}
      </View>
      {filterSheet}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  texts: { flex: 1 },
  count: { paddingTop: 4 },
  filter: { width: 44, height: 44, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: -2, right: -2, width: 8, height: 8, borderRadius: 4 },
  pressed: { opacity: 0.6 },
});
