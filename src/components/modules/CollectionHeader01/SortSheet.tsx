import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TTypography } from "@tiledev/types";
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
  /** The order the products are in now: its row is ticked. */
  selected: string;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM left out.
  title: string;
  closeLabel: string;
  backgroundColor: TColor;
  /** The tick on the chosen row. */
  accentColor: TColor;
  titleTypography?: TTypography;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
  onSelect?: (id: string) => void;
  onClose?: () => void;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * The sort sheet: every order as a row, the current one bold and ticked. A row applies at once and
 * the screen closes the sheet. Part of `CollectionHeader01` (§6.2 rule 13), drawn as its filter sheet is.
 */
export function SortSheet({
  visible,
  options,
  selected,
  title,
  closeLabel,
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
    tick: getThemeValue(accentColor),
    line: getThemeValue("colors.border"),
  };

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
          <ScrollView>
            {options.map((option) => {
              const chosen = option.id === selected;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: chosen }}
                  onPress={() => onSelect?.(option.id)}
                  style={({ pressed }) => [styles.row, { borderBottomColor: colors.line }, pressed && styles.pressed]}
                >
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 14, weight: chosen ? "600" : "400" })]}>
                    {option.label}
                  </Text>
                  {chosen ? <Ionicons name="checkmark" size={20} color={colors.tick} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
});
