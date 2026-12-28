import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface CoverageInfoSheetProps {
  visible: boolean;
  /** The ✕, a tap on the backdrop, and Android's back. */
  onClose?: () => void;
  title: string;
  /** The ✕'s name for screen readers. */
  closeLabel: string;
  /** What this offer carries, as its row says it; empty for a product the app can't name. */
  subtitle: string;
  body: string;
  /** The screen's bottom safe-area inset: room under the words. */
  bottomInset: number;
}

/**
 * What Checkout+ is: a sheet at the foot over a dimmed backdrop, drawn as "Bill Details" is (BillDetailsSheet.tsx).
 * Read-only: the row's ⓘ opens it, and nothing in the cart changes (spec `redo-checkout-plus.md` story 3).
 */
export function CoverageInfoSheet({ visible, onClose, title, closeLabel, subtitle, body, bottomInset }: CoverageInfoSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const ink = getThemeValue("colors.onBackground");
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          testID="coverage-info-sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
        />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: 16 + bottomInset }]}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={24} color={ink} />
            </Pressable>
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              style={[styles.title, { color: ink }, text("subheading", { size: 15.75, weight: "700" })]}
            >
              {title}
            </Text>
          </View>
          <View style={styles.words}>
            {subtitle ? (
              <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, weight: "600" })]}>
                {subtitle}
              </Text>
            ) : null}
            <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, lineHeight: 20 })]}>
              {body}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "80%", backgroundColor: "#FFFFFF", borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomColor: "#E2E2E2",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { flex: 1 },
  words: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  pressed: { opacity: 0.7 },
});
