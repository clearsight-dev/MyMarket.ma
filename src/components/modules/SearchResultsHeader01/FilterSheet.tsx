import { Ionicons } from "@expo/vector-icons";
import {
  formatMoney,
  getCurrencyCode,
  isPriceFilterInput,
  parsePriceFilterInput,
  priceFilterInput,
  priceRange,
  type Filter,
} from "@tiledev/sdk-shopify";
import type { TColor, TNumber, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

export interface FilterSheetProps {
  visible: boolean;
  /** Shopify's facets for the products listed (`availableFilters`). */
  filters: Filter[];
  /** Selected `FilterValue.input` strings. */
  selected: string[];
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM left out.
  title: string;
  inStockLabel: string;
  clearLabel: string;
  applyLabel: string;
  emptyLabel: string;
  closeLabel: string;
  priceMinLabel: string;
  priceMaxLabel: string;
  priceMinAccessibilityLabel: string;
  priceMaxAccessibilityLabel: string;
  showInStock: boolean;
  /** Show Shopify's list and boolean facets (vendor, type, colour, …) as chips. */
  showListFilters: boolean;
  /** Show Shopify's price facet as min/max fields. */
  showPriceFilter: boolean;
  /** Show each value's product count on its chip. */
  showCounts: boolean;
  backgroundColor: TColor;
  accentColor: TColor;
  titleTypography?: TTypography;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
  onApply?: (selected: string[]) => void;
  onClose?: () => void;
}

const AVAILABILITY = "filter.v.availability";

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

function isInStockValue(input: string) {
  try {
    return (JSON.parse(input) as { available?: boolean }).available === true;
  } catch {
    return false;
  }
}

/** A typed price, or undefined for an empty field. Symbols and separators are ignored. */
function priceFromText(value: string): number | undefined {
  const cleaned = value.replace(/[^0-9.]/g, "");
  if (!cleaned) return undefined;
  const asNumber = Number(cleaned);
  return Number.isFinite(asNumber) ? asNumber : undefined;
}

/**
 * The filter button's bottom sheet over Shopify's own facets: every facet the products listed have.
 * Availability is an in-stock toggle, a price facet is min/max fields, and every other facet with
 * values (list, boolean, or a type Shopify adds later) is chips. Edits are a draft until Apply. Part of
 * the header, the tile whose filter button opens it (docs/ARCHITECTURE.md §6.2 rule 13); it was the
 * tile FilterSheet01 until 2026-10-04, and SearchResultsHeader01 and CollectionHeader01 each hold a copy.
 */
export function FilterSheet({
  visible,
  filters,
  selected,
  title,
  inStockLabel,
  clearLabel,
  applyLabel,
  emptyLabel,
  closeLabel,
  priceMinLabel,
  priceMaxLabel,
  priceMinAccessibilityLabel,
  priceMaxAccessibilityLabel,
  showInStock,
  showListFilters,
  showPriceFilter,
  showCounts,
  backgroundColor,
  accentColor,
  titleTypography,
  cornerRadius,
  onApply,
  onClose,
}: FilterSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  // The picked values. The price range lives in its two fields and joins the draft on Apply.
  const [draft, setDraft] = useState<string[]>(() => selected.filter((input) => !isPriceFilterInput(input)));
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");

  // Seed the draft only when the sheet opens, so a parent re-render can't wipe edits in progress.
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible && !wasVisible.current) {
      const price = selected.map(parsePriceFilterInput).find((priceFilter) => priceFilter !== null);
      setDraft(selected.filter((input) => !isPriceFilterInput(input)));
      setMinText(price?.min !== undefined ? String(price.min) : "");
      setMaxText(price?.max !== undefined ? String(price.max) : "");
    }
    wasVisible.current = visible;
  }, [visible, selected]);

  const colors = {
    primary: getThemeValue(accentColor),
    text: getThemeValue("colors.text"),
    border: getThemeValue("colors.control"),
    secondaryText: getThemeValue("colors.muted"),
  };
  const onAccent = getThemeValue("colors.onPrimary");
  const radius = clamp(cornerRadius, 0, 24, 16);

  // Each price field's hint is that end of the range, in the shop's money format. The currency is
  // unknown until the shop's settings load, and a hint then would read " 120.00" (no symbol), so the
  // fields wait for it with no hint.
  const currencyCode = getCurrencyCode();
  const priceHint = (amount: number) => (currencyCode ? formatMoney({ amount: String(amount), currencyCode }) : undefined);

  const inStock = showInStock
    ? filters.find((filter) => filter.id === AVAILABILITY)?.values.find((filterValue) => isInStockValue(filterValue.input))
    : undefined;
  const priceFacet = showPriceFilter ? filters.find((filter) => filter.type === "PRICE_RANGE") : undefined;
  const range = priceFacet ? priceRange(priceFacet) : null;
  // Everything else Shopify sends, whatever its type. Availability is left out only while it
  // renders as the toggle.
  const choices = showListFilters
    ? filters.filter(
        (filter) => filter.type !== "PRICE_RANGE" && filter.values.length > 0 && !(inStock && filter.id === AVAILABILITY),
      )
    : [];

  const toggle = (input: string) =>
    setDraft((prev) => (prev.includes(input) ? prev.filter((selectedInput) => selectedInput !== input) : [...prev, input]));

  const applyFilters = () => {
    const price = range ? priceFilterInput(priceFromText(minText), priceFromText(maxText), range) : null;
    onApply?.(price ? [...draft, price] : draft);
  };
  const clearAll = () => {
    setDraft([]);
    setMinText("");
    setMaxText("");
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Lifts the sheet above the keyboard on both platforms (the price fields; fixed 2026-10-08: the keyboard
          covered them and Apply). It pads only by what the keyboard covers, as EditProfileSheet does. */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <View style={styles.root}>
          {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
              inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its controls. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue("colors.backdrop") }]}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                backgroundColor: getThemeValue(backgroundColor),
                borderTopLeftRadius: radius,
                borderTopRightRadius: radius,
                paddingBottom: 16 + insets.bottom,
              },
            ]}
          >
            <View style={styles.header}>
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="header"
                style={[{ color: colors.text }, text("heading", { size: 17.5, weight: "700" }, titleTypography)]}
              >
                {title}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={styles.close}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {!inStock && !range && choices.length === 0 ? (
                <Text allowFontScaling={fontScaling} style={[styles.empty, { color: getThemeValue("colors.muted") }, text("body", { size: 14 })]}>
                  {emptyLabel}
                </Text>
              ) : null}

              {inStock ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: draft.includes(inStock.input) }}
                  onPress={() => toggle(inStock.input)}
                  style={styles.checkRow}
                >
                  <View style={[styles.checkbox, { borderColor: colors.border }]}>
                    {draft.includes(inStock.input) ? <Ionicons name="checkmark" size={16} color={colors.primary} /> : null}
                  </View>
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 14 })]}>{inStockLabel}</Text>
                </Pressable>
              ) : null}

              {priceFacet && range ? (
                <View style={styles.group}>
                  <Text allowFontScaling={fontScaling} style={[styles.groupLabel, { color: colors.text }, text("heading", { size: 15.75, weight: "700" })]}>
                    {priceFacet.label}
                  </Text>
                  <View style={styles.priceRow}>
                    {[
                      { key: "min", label: priceMinLabel, accessibilityLabel: priceMinAccessibilityLabel, bound: range.min, value: minText, set: setMinText },
                      { key: "max", label: priceMaxLabel, accessibilityLabel: priceMaxAccessibilityLabel, bound: range.max, value: maxText, set: setMaxText },
                    ].map((field) => (
                      <View key={field.key} style={styles.priceField}>
                        <Text allowFontScaling={fontScaling} style={[{ color: colors.secondaryText }, text("body", { size: 12 })]}>{field.label}</Text>
                        <TextInput
                          allowFontScaling={fontScaling}
                          value={field.value}
                          onChangeText={field.set}
                          placeholder={priceHint(field.bound)}
                          placeholderTextColor={colors.secondaryText}
                          keyboardType="decimal-pad"
                          inputMode="decimal"
                          accessibilityLabel={field.accessibilityLabel}
                          style={[styles.priceInput, { borderColor: colors.border, color: colors.text }, text("body", { size: 14 })]}
                        />
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {choices.map((filter) => (
                <View key={filter.id} style={styles.group}>
                  <Text allowFontScaling={fontScaling} style={[styles.groupLabel, { color: colors.text }, text("heading", { size: 15.75, weight: "700" })]}>
                    {filter.label}
                  </Text>
                  <View style={styles.chips}>
                    {filter.values.map((value) => {
                      const isSelected = draft.includes(value.input);
                      // A value no product has would only empty the grid; it stays visible but can't be picked.
                      const empty = value.count === 0 && !isSelected;
                      return (
                        <Pressable
                          key={value.id}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isSelected, disabled: empty }}
                          disabled={empty}
                          onPress={() => toggle(value.input)}
                          style={[
                            styles.chip,
                            { borderColor: isSelected ? colors.primary : colors.border, backgroundColor: isSelected ? colors.primary : "transparent" },
                            empty && styles.chipEmpty,
                          ]}
                        >
                          <Text allowFontScaling={fontScaling} style={[{ color: isSelected ? onAccent : colors.text }, text("body", { size: 12.25 })]}>
                            {showCounts ? `${value.label} (${value.count})` : value.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={clearAll}
                style={({ pressed }) => [styles.action, styles.clear, { borderColor: colors.primary }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.primary }, text("body", { size: 14, weight: "600" })]}>{clearLabel}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={applyFilters}
                style={({ pressed }) => [styles.action, { backgroundColor: colors.primary }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: onAccent }, text("body", { size: 14, weight: "600" })]}>{applyLabel}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "80%" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  body: { paddingHorizontal: 20, paddingBottom: 16 },
  empty: { paddingVertical: 24, textAlign: "center" },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  checkbox: { width: 22, height: 22, borderRadius: 4, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  group: { paddingTop: 12 },
  groupLabel: { paddingBottom: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  chipEmpty: { opacity: 0.4 },
  priceRow: { flexDirection: "row", gap: 12 },
  // minWidth 0 on both: a web <input> otherwise keeps its ~20-character default width and pushes
  // the row off a narrow screen, however it is flexed.
  priceField: { flex: 1, minWidth: 0, gap: 6 },
  priceInput: { minWidth: 0, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingTop: 8 },
  action: { flex: 1, alignItems: "center", borderRadius: 24, paddingVertical: 14 },
  clear: { borderWidth: 1 },
  pressed: { opacity: 0.8 },
});
