import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

/**
 * How the sheet is laid out. `radioButtons`: a grabber, ✕ at the left and the title in the middle, a
 * radio button per order, and Apply. `tickList`: the title at the left and ✕ at the right, a row per
 * order with a ✓ on the chosen one and a line under each; a tap sorts and closes the sheet.
 */
export type SortSheetLayout = "radioButtons" | "tickList";

/** One order the products can be in, with its words. */
export interface SortSheetOption {
  id: string;
  label: string;
}

export interface SortSheetProps {
  /** Default "radioButtons". */
  layout?: SortSheetLayout;
  visible: boolean;
  options: SortSheetOption[];
  /** The order the products are in now: its row is chosen when the sheet opens. */
  selected: string;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM left out.
  title: string;
  closeLabel: string;
  applyLabel: string;
  backgroundColor: TColor;
  /** The title, ✕, the orders' words and their radio buttons. */
  textColor: TColor;
  /** The chosen row's ✓ and the Apply button. */
  accentColor: TColor;
  /** Apply's words, on the accent's fill. */
  accentTextColor: TColor;
  titleTypography?: TTypography;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
  /** The Apply button's corner radius, 0–24. Default 4. */
  buttonCornerRadius?: TNumber;
  /** Apply (or, in the tick list, a row's tap), with the order chosen. */
  onSelect?: (id: string) => void;
  onClose?: () => void;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * The sort sheet, laid out as the 2026-10-08 listing (decided by the Head of Engineering, from a
 * recording of another store's app): a grabber, ✕ at the left, the title in the middle, a round
 * radio button per order, and Apply. A row only chooses; Apply puts the products in that order, and
 * closing the sheet leaves them as they were. The tick list (2026-10-14) is the other layout: a tap on
 * an order sorts and closes. Part of the header that opens it (§6.2 rule 13), drawn as its filter
 * sheet is; SearchResultsHeader01 and CollectionHeader01 each hold a copy.
 */
export function SortSheet({
  layout = "radioButtons",
  visible,
  options,
  selected,
  title,
  closeLabel,
  applyLabel,
  backgroundColor,
  textColor,
  accentColor,
  accentTextColor,
  titleTypography,
  cornerRadius,
  buttonCornerRadius,
  onSelect,
  onClose,
}: SortSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const radius = clamp(cornerRadius, 0, 24, 16);
  const buttonRadius = clamp(buttonCornerRadius, 0, 24, 4);
  const tickList = layout === "tickList";
  const colors = {
    text: getThemeValue(textColor),
    ink: getThemeValue(accentColor),
    onInk: getThemeValue(accentTextColor),
    line: getThemeValue("colors.border"),
    grabber: getThemeValue("colors.control"),
  };

  // The row chosen in the sheet, from the current order each time it opens.
  const [chosen, setChosen] = useState(selected);
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible && !wasVisible.current) setChosen(selected);
    wasVisible.current = visible;
  }, [visible, selected]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
            inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its rows. It is
            no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="sort-sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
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
          {tickList ? null : <View style={[styles.grabber, { backgroundColor: colors.grabber }]} />}
          <View style={tickList ? styles.headerTitleAtLeft : styles.header}>
            {tickList ? null : (
              <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8} onPress={onClose} style={styles.close}>
                <Ionicons name="close" size={26} color={colors.text} />
              </Pressable>
            )}
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              style={[
                tickList ? styles.titleAtLeft : styles.title,
                { color: colors.text },
                text("heading", { size: 17, weight: "500" }, titleTypography),
              ]}
            >
              {title}
            </Text>
            {tickList ? (
              <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={8} onPress={onClose} style={styles.closeAtRight}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            ) : null}
          </View>
          {/* Opened with the search box's keyboard up, an order takes the first tap, not the keyboard. */}
          <ScrollView
            accessibilityRole="radiogroup"
            contentContainerStyle={tickList ? styles.tickRows : styles.rows}
            keyboardShouldPersistTaps="handled"
          >
            {options.map((option) => {
              const isChosen = option.id === chosen;
              return tickList ? (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: isChosen }}
                  // One choice replaces the last: the tap sorts and closes, with no Apply to press.
                  onPress={() => onSelect?.(option.id)}
                  style={({ pressed }) => [styles.tickRow, { borderBottomColor: colors.line }, pressed && styles.pressed]}
                >
                  <Text allowFontScaling={fontScaling} style={[styles.tickLabel, { color: colors.text }, text("body", { size: 16 })]}>
                    {option.label}
                  </Text>
                  {isChosen ? <Ionicons name="checkmark" size={20} color={colors.ink} /> : null}
                </Pressable>
              ) : (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: isChosen }}
                  onPress={() => setChosen(option.id)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <View style={[styles.radio, { borderColor: colors.text }]}>
                    {isChosen ? <View style={[styles.radioDot, { backgroundColor: colors.text }]} /> : null}
                  </View>
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 16 })]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {tickList ? null : (
            <View style={[styles.footer, { borderTopColor: colors.line }]}>
              <Pressable
                accessibilityRole="button"
                onPress={() => onSelect?.(chosen)}
                style={({ pressed }) => [styles.apply, { backgroundColor: colors.ink, borderRadius: buttonRadius }, pressed && styles.pressed]}
              >
                <Text allowFontScaling={fontScaling} style={[{ color: colors.onInk }, text("body", { size: 15 })]}>{applyLabel}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "80%" },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginTop: 10 },
  // The title is centred on the sheet, the ✕ at its left.
  header: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  close: { position: "absolute", left: 16, width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { textTransform: "uppercase", letterSpacing: 0.5 },
  rows: { paddingHorizontal: 20, paddingBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  apply: { height: 48, alignItems: "center", justifyContent: "center" },
  // The tick list: the title at the left and ✕ at the right, a line under each row.
  headerTitleAtLeft: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  titleAtLeft: { flex: 1 },
  closeAtRight: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  tickRows: { paddingBottom: 8 },
  tickRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tickLabel: { flex: 1 },
  pressed: { opacity: 0.7 },
});
