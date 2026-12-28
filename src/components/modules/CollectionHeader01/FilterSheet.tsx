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
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SheetModal, SheetPanel, useSheetInsets, useTheme } from "@/core/providers";
import { PriceSlider } from "./PriceSlider";

/**
 * How the sheet is laid out. `sections`: a grabber, ✕ at the left and the title in the middle, a
 * section per facet that opens to tick boxes, and the price as Min and Max fields. `chips`: the title
 * at the left and ✕ at the right, every facet open as a group of chips, and the price as a slider with
 * two thumbs at the foot. `columns`: the facets down the left and the open one's values down the right,
 * each with a tick box, the price as the slider.
 */
export type FilterSheetLayout = "sections" | "chips" | "columns";

export interface FilterSheetProps {
  /** Default "sections". */
  layout?: FilterSheetLayout;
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
  /** The words and icons on the sheet: the title, ✕, facets, values, chevrons, empty tick boxes, the price fields and amounts. */
  textColor: TColor;
  /** The counts, the price fields' labels and hints, and the note when there are no filters. */
  hintColor: TColor;
  accentColor: TColor;
  /** What is drawn on the accent's fill: Apply's words, a picked chip's words, a picked tick box's ✓. */
  accentTextColor: TColor;
  titleTypography?: TTypography;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
  /** Clear's and Apply's corner radius, 0–24. Default 4. */
  buttonCornerRadius?: TNumber;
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
 * and Apply Filters at the foot. Edits are a draft until Apply. The chips layout (2026-10-14, from
 * K-Marie's earlier sheet) draws the same facets and draft another way: every facet open as a group of
 * chips, and the price as a two-thumb slider (`PriceSlider.tsx`). Part of the header, the tile whose
 * filter button opens it (docs/ARCHITECTURE.md §6.2 rule 13); SearchResultsHeader01 and
 * CollectionHeader01 each hold a copy.
 */
export function FilterSheet({
  layout = "sections",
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
  textColor,
  hintColor,
  accentColor,
  accentTextColor,
  titleTypography,
  cornerRadius,
  buttonCornerRadius,
  onApply,
  onClose,
}: FilterSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSheetInsets();
  // The picked values. The price range lives in its two fields and joins the draft on Apply.
  const [draft, setDraft] = useState<string[]>(() => selected.filter((input) => !isPriceFilterInput(input)));
  const [minText, setMinText] = useState("");
  const [maxText, setMaxText] = useState("");
  // The one section open, by its facet's id; none when the sheet opens.
  const [openSection, setOpenSection] = useState<string | null>(null);
  // A price thumb is held: the sheet doesn't scroll until it is let go.
  const [sliding, setSliding] = useState(false);
  const chipsLayout = layout === "chips";
  const columnsLayout = layout === "columns";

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
    text: getThemeValue(textColor),
    border: "#D4D4D4",
    line: "#E2E2E2",
    secondaryText: getThemeValue(hintColor),
    onInk: getThemeValue(accentTextColor),
  };
  const radius = clamp(cornerRadius, 0, 24, 16);
  const buttonRadius = clamp(buttonCornerRadius, 0, 24, 4);

  // Each price field's hint is that end of the range, in the shop's money format. The currency is
  // unknown until the shop's settings load, and a hint then would read " 120.00" (no symbol), so the
  // fields wait for it with no hint.
  const currencyCode = getCurrencyCode();
  const priceHint = (amount: number) => (currencyCode ? formatMoney({ amount: String(amount), currencyCode }) : undefined);
  const amountWords = (amount: number) => priceHint(amount) ?? String(amount);

  // In columns, availability is a facet like the others.
  const inStock = showInStock && !columnsLayout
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

  const price = range ? priceFilterInput(priceFromText(minText), priceFromText(maxText), range) : null;
  const picks = price ? [...draft, price] : draft;
  // Nothing to apply until something is picked. With filters applied already, unpicking them all is a change too.
  const canApply = picks.length > 0 || selected.length > 0;
  const applyFilters = () => onApply?.(picks);
  // Reset takes every filter off at once, the ones applied too, with no Apply after it.
  const reset = () => {
    setDraft([]);
    setMinText("");
    setMaxText("");
    onApply?.([]);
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

  /** The chips layout's pick: a rounded chip, filled while picked. Like a tick box, a value no product has can't be picked. */
  const chip = (input: string, label: string, count: number | null) => {
    const isSelected = draft.includes(input);
    const empty = count === 0 && !isSelected;
    const words = showCounts && count !== null ? `${label} (${count})` : label;
    return (
      <Pressable
        key={input}
        accessibilityRole="checkbox"
        accessibilityLabel={words}
        accessibilityState={{ checked: isSelected, disabled: empty }}
        disabled={empty}
        onPress={() => toggle(input)}
        style={({ pressed }) => [
          styles.chip,
          { borderColor: isSelected ? colors.ink : colors.border, backgroundColor: isSelected ? colors.ink : "transparent" },
          empty && styles.empty,
          pressed && styles.pressed,
        ]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: isSelected ? colors.onInk : colors.text }, text("body", { size: 14 })]}>
          {words}
        </Text>
      </Pressable>
    );
  };

  /** The chips layout's facet: its name over its values, always open. */
  const chipGroup = (id: string, label: string, content: ReactNode) => (
    <View key={id} style={styles.chipGroup}>
      <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.text }, text("body", { size: 16 })]}>
        {label}
      </Text>
      {content}
    </View>
  );

  // The slider's ends: the typed range, kept within the facet's, or the facet's own ends while no price is picked.
  const sliderLow = range ? Math.min(range.max, Math.max(range.min, priceFromText(minText) ?? range.min)) : 0;
  const sliderHigh = range ? Math.min(range.max, Math.max(sliderLow, priceFromText(maxText) ?? range.max)) : 0;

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

  const slider = range ? (
    <PriceSlider
      min={range.min}
      max={range.max}
      low={sliderLow}
      high={sliderHigh}
      onChange={(low, high) => {
        // An end at the facet's own is no bound.
        setMinText(low <= range.min ? "" : String(low));
        setMaxText(high >= range.max ? "" : String(high));
      }}
      onDragStart={() => setSliding(true)}
      onDragEnd={() => setSliding(false)}
      formatAmount={amountWords}
      lowAccessibilityLabel={priceMinAccessibilityLabel}
      highAccessibilityLabel={priceMaxAccessibilityLabel}
      trackColor={colors.border}
      fillColor={colors.ink}
      thumbColor={getThemeValue(backgroundColor)}
      textColor={colors.text}
    />
  ) : null;

  /** The columns layout: Shopify's own order of facets, the first one open until another is tapped. */
  const columnsBody = () => {
    const facets = filters.filter((filter) => (filter.type === "PRICE_RANGE" ? filter === priceFacet && range : choices.includes(filter)));
    const openFacet = facets.find((facet) => facet.id === openSection) ?? facets[0];
    if (!openFacet) return null;
    const priceMoved = minText !== "" || maxText !== "";
    return (
      <View style={styles.columns}>
        <View style={[styles.facets, { borderRightColor: colors.line }]}>
        <ScrollView>
          {facets.map((facet) => {
            const open = facet === openFacet;
            const picked = facet === priceFacet ? priceMoved : facet.values.some((value) => draft.includes(value.input));
            return (
              <Pressable
                key={facet.id}
                accessibilityRole="tab"
                accessibilityLabel={facet.label}
                accessibilityState={{ selected: open }}
                onPress={() => setOpenSection(facet.id)}
                style={[styles.facet, { borderBottomColor: colors.line }, open && styles.facetOpen]}
              >
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={2}
                  style={[styles.facetLabel, { color: open ? colors.ink : colors.text }, text("body", { size: 14, weight: open ? "600" : "400" })]}
                >
                  {facet.label}
                </Text>
                {picked ? <View style={[styles.facetDot, { backgroundColor: colors.ink }]} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
        </View>
        {openFacet === priceFacet ? (
          <View style={[styles.values, styles.priceValues]}>{slider}</View>
        ) : (
          <ScrollView style={styles.values}>
            {openFacet.values.map((value) => {
              const picked = draft.includes(value.input);
              const none = value.count === 0 && !picked;
              return (
                <Pressable
                  key={value.input}
                  accessibilityRole="checkbox"
                  accessibilityLabel={showCounts ? `${value.label} (${value.count})` : value.label}
                  accessibilityState={{ checked: picked, disabled: none }}
                  disabled={none}
                  onPress={() => toggle(value.input)}
                  style={[styles.valueRow, { borderBottomColor: colors.line }, none && styles.empty]}
                >
                  <View style={[styles.smallTick, { borderColor: picked ? colors.ink : colors.secondaryText, backgroundColor: picked ? colors.ink : "transparent" }]}>
                    {picked ? <Ionicons name="checkmark" size={13} color={colors.onInk} /> : null}
                  </View>
                  <Text allowFontScaling={fontScaling} numberOfLines={2} style={[styles.tickLabel, { color: colors.text }, text("body", { size: 14 })]}>
                    {value.label}
                  </Text>
                  {showCounts ? (
                    <Text allowFontScaling={fontScaling} style={[{ color: colors.secondaryText }, text("body", { size: 13 })]}>{`(${value.count})`}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    );
  };

  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      {/* Lifts the sheet above the keyboard (the price fields; fixed 2026-10-08: the keyboard covered them
          and Apply): `RoomForKeyboard`, below. */}
      <RoomForKeyboard>
        <View style={styles.root}>
          {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
              inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its controls. It
              is no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
          <Pressable
            testID="filter-sheet-backdrop"
            accessible={false}
            importantForAccessibility="no"
            onPress={onClose}
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
          />
          <SheetPanel
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                backgroundColor: getThemeValue(backgroundColor),
                borderTopLeftRadius: radius,
                borderTopRightRadius: radius,
                paddingBottom: 12 + insets.bottom,
              },
              columnsLayout && styles.columnsSheet,
            ]}
          >
            {chipsLayout || columnsLayout ? (
              <View style={[styles.headerTitleAtLeft, columnsLayout && [styles.columnsHeader, { borderBottomColor: colors.line }]]}>
                <Text
                  allowFontScaling={fontScaling}
                  accessibilityRole="header"
                  style={[styles.titleAtLeft, { color: colors.text }, text("heading", { size: 17, weight: "500" }, titleTypography)]}
                >
                  {title}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8} onPress={onClose} style={styles.closeAtRight}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>
            ) : (
              <>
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
              </>
            )}

            {columnsLayout && choices.length + (range ? 1 : 0) > 0 ? columnsBody() : (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" scrollEnabled={!sliding}>
              {!inStock && !range && choices.length === 0 ? (
                <Text allowFontScaling={fontScaling} style={[styles.emptyLabel, { color: colors.secondaryText }, text("body", { size: 14 })]}>
                  {emptyLabel}
                </Text>
              ) : null}

              {inStock ? (
                <View style={chipsLayout ? styles.inStockAbove : [styles.inStock, { borderBottomColor: colors.line }]}>
                  {tickBox(inStock.input, inStockLabel, null)}
                </View>
              ) : null}

              {/* The chips layout: every facet open as a group of chips, then the price as a slider. */}
              {chipsLayout
                ? choices.map((filter) =>
                    chipGroup(
                      filter.id,
                      filter.label,
                      <View style={styles.chips}>{filter.values.map((value) => chip(value.input, value.label, value.count))}</View>,
                    ),
                  )
                : null}
              {chipsLayout && priceFacet && range
                ? chipGroup(
                    PRICE_SECTION,
                    priceFacet.label,
                    slider,
                  )
                : null}

              {!chipsLayout && priceFacet && range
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

              {chipsLayout
                ? null
                : choices.map((filter) =>
                    section(filter.id, filter.label, filter.values.length, () =>
                      filter.values.map((value) => tickBox(value.input, value.label, value.count)),
                    ),
                  )}
            </ScrollView>
            )}

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={reset}
                style={({ pressed }) => [styles.action, styles.clear, { borderColor: colors.ink, borderRadius: buttonRadius }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.ink }, text("body", { size: 15 })]}>{clearLabel}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canApply }}
                disabled={!canApply}
                onPress={applyFilters}
                style={({ pressed }) => [styles.action, { backgroundColor: colors.ink, borderColor: colors.ink, borderRadius: buttonRadius }, !canApply && styles.off, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.onInk }, text("body", { size: 15 })]}>{applyLabel}</Text>
              </Pressable>
            </View>
          </SheetPanel>
        </View>
      </RoomForKeyboard>
    </SheetModal>
  );
}

/**
 * Room for the keyboard under a sheet in a Modal (ENG-942, decided 2026-10-22, Head of Engineering: "fix
 * inside each tile"; the same lines are in every tile with such a sheet). iOS keeps React Native's
 * KeyboardAvoidingView. On Android it left the sheet short of the screen's foot once the keyboard had
 * closed, a see-through gap over the screen behind (React Native 0.81 reports the keyboard going with the
 * visible area's height, not the screen's), so there the sheet is padded by what the keyboard covers,
 * from React Native's keyboard events (a Modal is a window Reanimated's keyboard watcher doesn't see), and
 * by nothing once it has closed. Android's height leaves out the navigation bar under the keyboard, so the
 * bottom safe area is added back (docs/00-platform-context.md, "Three layout and keyboard traps").
 */
function RoomForKeyboard({ children }: { children: ReactNode }) {
  const insets = useSheetInsets();
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(() =>
    Platform.OS === "android" && Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0,
  );
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", (event) => setAndroidKeyboardHeight(event.endCoordinates.height));
    const gone = Keyboard.addListener("keyboardDidHide", () => setAndroidKeyboardHeight(0));
    return () => {
      shown.remove();
      gone.remove();
    };
  }, []);
  if (Platform.OS !== "android") {
    return (
      <KeyboardAvoidingView testID="keyboard-room" behavior="padding" style={styles.fill}>
        {children}
      </KeyboardAvoidingView>
    );
  }
  const keyboardRoom = androidKeyboardHeight > 0 ? androidKeyboardHeight + insets.bottom : 0;
  return (
    <View testID="keyboard-room" style={[styles.fill, { paddingBottom: keyboardRoom }]}>
      {children}
    </View>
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
  action: { flex: 1, alignItems: "center", justifyContent: "center", height: 48, borderWidth: 1 },
  clear: { backgroundColor: "transparent" },
  pressed: { opacity: 0.8 },
  off: { opacity: 0.35 },
  // The chips layout: the title at the left and ✕ at the right; every facet a group of chips.
  headerTitleAtLeft: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  titleAtLeft: { flex: 1 },
  closeAtRight: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  inStockAbove: { paddingHorizontal: 20 },
  columnsSheet: { height: "72%" },
  columnsHeader: { paddingTop: 14, paddingBottom: 12, borderBottomWidth: 1 },
  columns: { flex: 1, flexDirection: "row" },
  facets: { width: "36%", borderRightWidth: 1 },
  facet: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 48, paddingLeft: 14, paddingRight: 10, paddingVertical: 10, borderBottomWidth: 1 },
  facetOpen: { backgroundColor: "#F6F6F6" },
  facetLabel: { flex: 1 },
  facetDot: { width: 7, height: 7, borderRadius: 4 },
  values: { flex: 1 },
  priceValues: { paddingHorizontal: 16, paddingTop: 16 },
  valueRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, marginHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  smallTick: { width: 18, height: 18, borderRadius: 3, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  chipGroup: { gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9 },
});
