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
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  /** Show Shopify's list and boolean facets (vendor, type, colour, …), each a section of tick boxes. */
  showListFilters: boolean;
  /** Show Shopify's price facet, a section with min/max fields. */
  showPriceFilter: boolean;
  /** Show each value's product count beside it. */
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
/** The price section's key among the sections; Shopify's facet ids never start with "_". */
const PRICE_SECTION = "_price";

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
 * The filter button's bottom sheet over Shopify's own facets, laid out as the 2026-10-08 listing
 * (decided by the Head of Engineering, from a recording of another store's app): a grabber, ✕ at the
 * left, the title in the middle, then a section per facet, "Colour (10)" with its count of values,
 * that opens to a tick box per value with its product count. One section is open at a time. Price is
 * a section with min/max fields; availability is the "Show In Stock Only" tick box above them. Clear
 * and Apply Filters at the foot. Edits are a draft until Apply. Part of the header, the tile whose
 * filter button opens it (docs/ARCHITECTURE.md §6.2 rule 13); SearchResultsHeader01,
 * CollectionHeader01 and WaitlistHeader01 each hold a copy.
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
  // The one section open, by its facet's id; none when the sheet opens.
  const [openSection, setOpenSection] = useState<string | null>(null);

  // Seed the draft only when the sheet opens, so a parent re-render can't wipe edits in progress.
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible && !wasVisible.current) {
      const price = selected.map(parsePriceFilterInput).find((priceFilter) => priceFilter !== null);
      setDraft(selected.filter((input) => !isPriceFilterInput(input)));
      setMinText(price?.min !== undefined ? String(price.min) : "");
      setMaxText(price?.max !== undefined ? String(price.max) : "");
      setOpenSection(null);
    }
    wasVisible.current = visible;
  }, [visible, selected]);

  const colors = {
    ink: getThemeValue(accentColor),
    text: getThemeValue("colors.text"),
    border: getThemeValue("colors.control"),
    line: getThemeValue("colors.border"),
    secondaryText: getThemeValue("colors.muted"),
    onInk: getThemeValue("colors.onPrimary"),
  };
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
  // renders as the tick box above.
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

  const tickBox = (input: string, label: string, count: number | null) => {
    const isSelected = draft.includes(input);
    // A value no product has would only empty the grid; it stays visible but can't be picked.
    const empty = count === 0 && !isSelected;
    return (
      <Pressable
        key={input}
        accessibilityRole="checkbox"
        accessibilityLabel={showCounts && count !== null ? `${label} (${count})` : label}
        accessibilityState={{ checked: isSelected, disabled: empty }}
        disabled={empty}
        onPress={() => toggle(input)}
        style={[styles.tickRow, empty && styles.empty]}
      >
        <View style={[styles.tickBox, { borderColor: isSelected ? colors.ink : colors.text, backgroundColor: isSelected ? colors.ink : "transparent" }]}>
          {isSelected ? <Ionicons name="checkmark" size={16} color={colors.onInk} /> : null}
        </View>
        <Text allowFontScaling={fontScaling} style={[styles.tickLabel, { color: colors.text }, text("body", { size: 15 })]}>
          {label}
          {showCounts && count !== null ? (
            <Text allowFontScaling={fontScaling} style={{ color: colors.secondaryText }}>{`  (${count})`}</Text>
          ) : null}
        </Text>
      </Pressable>
    );
  };

  /** A facet's row, which opens and closes its section; `content` shows while it is open. */
  const section = (id: string, label: string, valueCount: number | null, content: () => ReactNode) => {
    const open = openSection === id;
    return (
      <View key={id} style={[styles.section, { borderBottomColor: colors.line }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={valueCount !== null ? `${label} (${valueCount})` : label}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpenSection(open ? null : id)}
          style={({ pressed }) => [styles.sectionRow, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[styles.sectionLabel, { color: colors.text }, text("body", { size: 16 })]}>
            {label}
            {valueCount !== null ? (
              <Text allowFontScaling={fontScaling} style={{ color: colors.secondaryText }}>{`  (${valueCount})`}</Text>
            ) : null}
          </Text>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.text} />
        </Pressable>
        {open ? <View style={styles.sectionBody}>{content()}</View> : null}
      </View>
    );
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
                paddingBottom: 12 + insets.bottom,
              },
            ]}
          >
            <View style={[styles.grabber, { backgroundColor: colors.border }]} />
            <View style={[styles.header, { borderBottomColor: colors.line }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8} onPress={onClose} style={styles.close}>
                <Ionicons name="close" size={26} color={colors.text} />
              </Pressable>
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="header"
                style={[styles.title, { color: colors.text }, text("heading", { size: 17, weight: "500" }, titleTypography)]}
              >
                {title}
              </Text>
            </View>

            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {!inStock && !range && choices.length === 0 ? (
                <Text allowFontScaling={fontScaling} style={[styles.emptyLabel, { color: colors.secondaryText }, text("body", { size: 14 })]}>
                  {emptyLabel}
                </Text>
              ) : null}

              {inStock ? <View style={[styles.inStock, { borderBottomColor: colors.line }]}>{tickBox(inStock.input, inStockLabel, null)}</View> : null}

              {priceFacet && range
                ? section(PRICE_SECTION, priceFacet.label, null, () => (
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
                  ))
                : null}

              {choices.map((filter) =>
                section(filter.id, filter.label, filter.values.length, () =>
                  filter.values.map((value) => tickBox(value.input, value.label, value.count)),
                ),
              )}
            </ScrollView>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={clearAll}
                style={({ pressed }) => [styles.action, styles.clear, { borderColor: colors.ink }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.ink }, text("body", { size: 15 })]}>{clearLabel}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={applyFilters}
                style={({ pressed }) => [styles.action, { backgroundColor: colors.ink, borderColor: colors.ink }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.onInk }, text("body", { size: 15 })]}>{applyLabel}</Text>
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
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginTop: 10 },
  // The title is centred on the sheet, the ✕ at its left.
  header: { alignItems: "center", justifyContent: "center", paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  close: { position: "absolute", left: 16, width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { textTransform: "uppercase", letterSpacing: 0.5 },
  body: { paddingBottom: 8 },
  emptyLabel: { paddingVertical: 24, paddingHorizontal: 20, textAlign: "center" },
  inStock: { paddingHorizontal: 20, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  section: { borderBottomWidth: StyleSheet.hairlineWidth },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 18 },
  sectionLabel: { flex: 1 },
  sectionBody: { paddingHorizontal: 20, paddingBottom: 12 },
  tickRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10 },
  tickBox: { width: 24, height: 24, borderRadius: 3, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  tickLabel: { flex: 1 },
  empty: { opacity: 0.4 },
  priceRow: { flexDirection: "row", gap: 12, paddingTop: 4 },
  // minWidth 0 on both: a web <input> otherwise keeps its ~20-character default width and pushes
  // the row off a narrow screen, however it is flexed.
  priceField: { flex: 1, minWidth: 0, gap: 6 },
  priceInput: { minWidth: 0, borderWidth: 1, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 10 },
  actions: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  action: { flex: 1, alignItems: "center", justifyContent: "center", height: 48, borderRadius: 4, borderWidth: 1 },
  clear: { backgroundColor: "transparent" },
  pressed: { opacity: 0.8 },
});
