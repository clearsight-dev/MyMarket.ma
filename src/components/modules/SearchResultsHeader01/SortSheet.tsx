import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TTypography } from "@tiledev/types";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

/** One order the products can be in, with its words. */
export interface SortSheetOption {
  id: string;
  label: string;
}

export interface SortSheetProps {
  visible: boolean;
  options: SortSheetOption[];
  /** The order the products are in now: its row is chosen when the sheet opens. */
  selected: string;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM left out.
  title: string;
  closeLabel: string;
  applyLabel: string;
  backgroundColor: TColor;
  /** The chosen row's dot and the Apply button. */
  accentColor: TColor;
  titleTypography?: TTypography;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
  /** Apply, with the order chosen. */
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
 * closing the sheet leaves them as they were. Part of the header that opens it (§6.2 rule 13), drawn
 * as its filter sheet is; SearchResultsHeader01 and CollectionHeader01 each hold a copy.
 */
export function SortSheet({
  visible,
  options,
  selected,
  title,
  closeLabel,
  applyLabel,
  backgroundColor,
  accentColor,
  titleTypography,
  cornerRadius,
  onSelect,
  onClose,
}: SortSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const radius = clamp(cornerRadius, 0, 24, 16);
  const colors = {
    text: getThemeValue("colors.text"),
    ink: getThemeValue(accentColor),
    onInk: getThemeValue("colors.onPrimary"),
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
            inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its rows. */}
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
          <View style={[styles.grabber, { backgroundColor: colors.grabber }]} />
          <View style={styles.header}>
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
          {/* Opened with the search box's keyboard up, an order takes the first tap, not the keyboard. */}
          <ScrollView accessibilityRole="radiogroup" contentContainerStyle={styles.rows} keyboardShouldPersistTaps="handled">
            {options.map((option) => {
              const isChosen = option.id === chosen;
              return (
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
          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onSelect?.(chosen)}
              style={({ pressed }) => [styles.apply, { backgroundColor: colors.ink }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: colors.onInk }, text("body", { size: 15 })]}>{applyLabel}</Text>
            </Pressable>
          </View>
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
  apply: { height: 48, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
});
