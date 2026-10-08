import { Ionicons } from "@expo/vector-icons";
import { formatMoney, getCurrencyCode, isPriceFilterInput, parsePriceFilterInput, type Filter } from "@tiledev/sdk-shopify";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useTheme } from "@/core/providers";

/** Products per row the switch offers. */
export type GridColumns = "1" | "2" | "3";

/** A filter the shopper applied, as its chip shows it. */
export interface AppliedFilter {
  /** Shopify's `FilterValue.input`: what the screen takes off. */
  input: string;
  label: string;
}

/** How a price filter reads on its chip. `{min}` and `{max}` become the amounts. */
export interface PriceChipWords {
  between: string;
  from: string;
  upTo: string;
}

/** A filter input's own words, when the facets no longer list it: `{"variantOption":{…,"value":"Yellow"}}` → "Yellow". */
function wordsOfInput(input: string): string {
  try {
    const parsed = JSON.parse(input) as Record<string, unknown>;
    const first = Object.values(parsed)[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object") {
      const value = (first as Record<string, unknown>).value;
      if (typeof value === "string") return value;
    }
  } catch {
    // Not JSON: shown as it is.
  }
  return input;
}

/**
 * The chips for the filters applied, in the order they were applied: each value's own label from
 * Shopify's facets, a price range as its amounts, and any value the facets no longer list by its own
 * words.
 */
export function appliedFiltersOf(filters: Filter[], selected: string[], priceWords: PriceChipWords): AppliedFilter[] {
  const currencyCode = getCurrencyCode() ?? "USD";
  const money = (amount: number) => formatMoney({ amount: String(amount), currencyCode });
  return selected.map((input) => {
    if (isPriceFilterInput(input)) {
      const price = parsePriceFilterInput(input);
      const min = price?.min;
      const max = price?.max;
      const template = min !== undefined && max !== undefined ? priceWords.between : min !== undefined ? priceWords.from : priceWords.upTo;
      return {
        input,
        label: template
          .split("{min}")
          .join(min !== undefined ? money(min) : "")
          .split("{max}")
          .join(max !== undefined ? money(max) : ""),
      };
    }
    for (const filter of filters) {
      const value = filter.values.find((candidate) => candidate.input === input);
      if (value) return { input, label: value.label };
    }
    return { input, label: wordsOfInput(input) };
  });
}

export interface GridToolbarProps {
  showSort: boolean;
  showFilter: boolean;
  showLayoutSwitch: boolean;
  showAppliedFilters: boolean;
  sortLabel: string;
  filterLabel: string;
  /** For screen readers: the filter button with filters applied. `{count}` becomes how many. */
  filterAppliedAccessibilityLabel: string;
  onPressSort?: () => void;
  onPressFilter?: () => void;
  columns: GridColumns;
  onChangeColumns?: (columns: GridColumns) => void;
  /** For screen readers: the switch as a whole, and each of its three choices. */
  layoutSwitchLabel: string;
  oneColumnLabel: string;
  twoColumnsLabel: string;
  threeColumnsLabel: string;
  appliedFilters: AppliedFilter[];
  onRemoveFilter?: (input: string) => void;
  /** For screen readers: a chip. `{filter}` becomes its words. */
  removeFilterLabel: string;
  /** The page's own color, which the chip row fades into at its ends. */
  backgroundColor: string;
  buttonColor: string;
  buttonTextColor: string;
  chipColor: string;
  chipTextColor: string;
  /** The switch's chosen layout. */
  activeColor: string;
  /** Its other two. */
  inactiveColor: string;
  /** The tile's side padding: the chip row runs under it, to the screen's edges. */
  edgeLeft: number;
  edgeRight: number;
  /** Words at the bar's right, where the switch goes when it's hidden: the Waitlist's "5 items". */
  note?: string;
  noteColor?: string;
}

/**
 * The page's color, see-through, for the fades' clear end: a hex color with its alpha at 0. Any other
 * form (a name, rgb()) fades to plain transparent.
 */
function clearOf(color: string): string {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!hex) return "transparent";
  const digits = hex[1].length === 3 ? hex[1].split("").map((digit) => digit + digit).join("") : hex[1];
  return `#${digits}00`;
}

/** A picture of `count` products per row, drawn from squares. */
function LayoutPicture({ count, color }: { count: 1 | 2 | 3; color: string }) {
  if (count === 1) {
    return (
      <View style={styles.picture}>
        <View style={[styles.oneTop, { backgroundColor: color }]} />
        <View style={[styles.oneBottom, { backgroundColor: color }]} />
      </View>
    );
  }
  const size = count === 2 ? 8 : 5;
  return (
    <View style={[styles.picture, styles.squares, { gap: count === 2 ? 2 : 1.5 }]}>
      {Array.from({ length: count * count }, (_, index) => (
        <View key={index} style={{ width: size, height: size, borderRadius: 1, backgroundColor: color }} />
      ))}
    </View>
  );
}

/**
 * The bar over a product grid (decided 2026-10-08, Head of Engineering, from a recording of another
 * store's app): Sort and Filter as two rounded buttons, the products-per-row switch at the right, and
 * under them a chip for each filter applied, whose ✕ takes it off. The chips run to the screen's edges
 * and fade into the page where there are more to scroll to.
 */
export function GridToolbar({
  showSort,
  showFilter,
  showLayoutSwitch,
  showAppliedFilters,
  sortLabel,
  filterLabel,
  filterAppliedAccessibilityLabel,
  onPressSort,
  onPressFilter,
  columns,
  onChangeColumns,
  layoutSwitchLabel,
  oneColumnLabel,
  twoColumnsLabel,
  threeColumnsLabel,
  appliedFilters,
  onRemoveFilter,
  removeFilterLabel,
  backgroundColor,
  buttonColor,
  buttonTextColor,
  chipColor,
  chipTextColor,
  activeColor,
  inactiveColor,
  edgeLeft,
  edgeRight,
  note,
  noteColor,
}: GridToolbarProps) {
  const { text, fontScaling } = useTheme();
  // Which ends of the chip row have more chips beyond them: those ends fade.
  const [rowWidth, setRowWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [scrolledTo, setScrolledTo] = useState(0);
  const moreOnLeft = scrolledTo > 1;
  const moreOnRight = contentWidth - rowWidth - scrolledTo > 1;

  const button = (label: string, accessibilityLabel: string, onPress?: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: buttonColor }, pressed && styles.pressed]}
    >
      <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: buttonTextColor }, text("body", { size: 14 })]}>
        {label}
      </Text>
      <Ionicons name="chevron-down" size={16} color={buttonTextColor} />
    </Pressable>
  );

  const layouts: { value: GridColumns; count: 1 | 2 | 3; label: string }[] = [
    { value: "1", count: 1, label: oneColumnLabel },
    { value: "2", count: 2, label: twoColumnsLabel },
    { value: "3", count: 3, label: threeColumnsLabel },
  ];
  const chips = showAppliedFilters ? appliedFilters : [];

  return (
    <View style={styles.root}>
      {showSort || showFilter || showLayoutSwitch || note ? (
        <View style={styles.bar}>
          {showSort ? button(sortLabel, sortLabel, onPressSort) : null}
          {showFilter
            ? button(
                filterLabel,
                appliedFilters.length
                  ? `${filterLabel}, ${filterAppliedAccessibilityLabel.split("{count}").join(String(appliedFilters.length))}`
                  : filterLabel,
                onPressFilter,
              )
            : null}
          {note ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.note, { color: noteColor }, text("body", { size: 13 })]}>
              {note}
            </Text>
          ) : null}
          {showLayoutSwitch ? (
            <View accessibilityRole="radiogroup" accessibilityLabel={layoutSwitchLabel} style={styles.layouts}>
              {layouts.map((layout) => {
                const chosen = layout.value === columns;
                return (
                  <Pressable
                    key={layout.value}
                    accessibilityRole="radio"
                    accessibilityLabel={layout.label}
                    accessibilityState={{ selected: chosen }}
                    hitSlop={4}
                    onPress={() => onChangeColumns?.(layout.value)}
                    style={({ pressed }) => [styles.layout, pressed && styles.pressed]}
                  >
                    <LayoutPicture count={layout.count} color={chosen ? activeColor : inactiveColor} />
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}

      {chips.length ? (
        <View style={{ marginLeft: -edgeLeft, marginRight: -edgeRight }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // With the search box's keyboard up, a chip's ✕ takes the first tap (platform doc, "Traps found building
            // the listing"): every scroller around a control needs this, the grid's too.
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.chips, { paddingLeft: edgeLeft, paddingRight: edgeRight }]}
            onLayout={(event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width)}
            onContentSizeChange={(width) => setContentWidth(width)}
            onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => setScrolledTo(event.nativeEvent.contentOffset.x)}
            scrollEventThrottle={32}
          >
            {chips.map((chip) => (
              <Pressable
                key={chip.input}
                accessibilityRole="button"
                accessibilityLabel={removeFilterLabel.split("{filter}").join(chip.label)}
                onPress={() => onRemoveFilter?.(chip.input)}
                style={({ pressed }) => [styles.chip, { backgroundColor: chipColor }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: chipTextColor }, text("body", { size: 14 })]}>
                  {chip.label}
                </Text>
                <View style={[styles.chipCross, { backgroundColor: chipTextColor }]}>
                  <Ionicons name="close" size={13} color={chipColor} />
                </View>
              </Pressable>
            ))}
          </ScrollView>
          {moreOnLeft ? (
            <LinearGradient
              pointerEvents="none"
              colors={[backgroundColor, clearOf(backgroundColor)]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[styles.fade, styles.fadeLeft]}
            />
          ) : null}
          {moreOnRight ? (
            <LinearGradient
              pointerEvents="none"
              colors={[clearOf(backgroundColor), backgroundColor]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[styles.fade, styles.fadeRight]}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8 },
  button: { flexDirection: "row", alignItems: "center", gap: 10, height: 34, paddingLeft: 16, paddingRight: 12, borderRadius: 17, flexShrink: 1 },
  // At the bar's right end.
  note: { marginLeft: "auto", flexShrink: 0 },
  layouts: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 10 },
  layout: { padding: 2 },
  picture: { width: 20, height: 20, justifyContent: "center", alignItems: "center" },
  squares: { flexDirection: "row", flexWrap: "wrap", alignContent: "center" },
  oneTop: { width: 20, height: 13, borderRadius: 1.5 },
  oneBottom: { width: 20, height: 4, borderRadius: 1, marginTop: 2 },
  chips: { flexDirection: "row", alignItems: "center", gap: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 10, height: 36, paddingLeft: 18, paddingRight: 10, borderRadius: 18 },
  chipCross: { width: 18, height: 18, borderRadius: 3, alignItems: "center", justifyContent: "center" },
  fade: { position: "absolute", top: 0, bottom: 0, width: 32 },
  fadeLeft: { left: 0 },
  fadeRight: { right: 0 },
  pressed: { opacity: 0.7 },
});
