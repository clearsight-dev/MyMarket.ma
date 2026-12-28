import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SheetModal, SheetPanel, useTheme } from "@/core/providers";

/** One line of the bill as the bar shows it: its words, its amount and the amount's colour (resolved). */
export interface BillRow {
  label: string;
  amount: string;
  amountColor: string;
}

export interface BillDetailsSheetProps {
  visible: boolean;
  /** The ✕, a tap on the backdrop, and Android's back. */
  onClose: () => void;
  title: string;
  /** The ✕'s name for screen readers. */
  closeLabel: string;
  /** The bar's lines: the subtotal, then what came off. */
  rows: BillRow[];
  /** The last line, in bold: what the shopper pays. */
  payableLabel: string;
  payableAmount: string;
  /** The lines' words, resolved. */
  labelColor: string;
  /** The last line's words and amount, resolved. */
  payableColor: string;
  /** The screen's bottom safe-area inset: room under the last line. */
  bottomInset: number;
}

/**
 * "Bill Details": a sheet at the foot over a dimmed backdrop, with ✕ and the title over a line, then the
 * bar's lines two to a row (the words at the left, the amount at the right), and the amount to pay in
 * bold under a hairline. Read-only. Part of CartSummaryBar01, whose "View details" link opens it
 * (docs/ARCHITECTURE.md §6.2 rule 13), drawn as the listing headers' sort sheet is.
 */
export function BillDetailsSheet({
  visible,
  onClose,
  title,
  closeLabel,
  rows,
  payableLabel,
  payableAmount,
  labelColor,
  payableColor,
  bottomInset,
}: BillDetailsSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const ink = getThemeValue("colors.onBackground");
  // No field sets these: the lines, the wash behind the sheet and the sheet.
  const line = "#E2E2E2";
  const payableWords = text("body", { size: 14, weight: "700" });
  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
            inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its lines. It is
            no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="bill-details-sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
        />
        <SheetPanel
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: "#FFFFFF", paddingBottom: 16 + bottomInset }]}
        >
          <View style={[styles.header, { borderBottomColor: line }]}>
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
          <View style={styles.rows}>
            {rows.map((row, index) => (
              <View key={`${index}-${row.label}`} accessible accessibilityLabel={`${row.label}, ${row.amount}`} style={styles.row}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.rowLabel, { color: labelColor }, text("body", { size: 14 })]}>
                  {row.label}
                </Text>
                <Text allowFontScaling={fontScaling} style={[styles.rowAmount, { color: row.amountColor }, text("body", { size: 14, weight: "600" })]}>
                  {row.amount}
                </Text>
              </View>
            ))}
            <View
              accessible
              accessibilityLabel={`${payableLabel}, ${payableAmount}`}
              style={[styles.row, styles.payableRow, { borderTopColor: line }]}
            >
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.rowLabel, { color: payableColor }, payableWords]}>
                {payableLabel}
              </Text>
              <Text allowFontScaling={fontScaling} style={[styles.rowAmount, { color: payableColor }, payableWords]}>
                {payableAmount}
              </Text>
            </View>
          </View>
        </SheetPanel>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "80%", borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  // ✕ at the left, the title beside it, a line under both.
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  close: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { flex: 1 },
  rows: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLabel: { flexShrink: 1 },
  rowAmount: { flexShrink: 0 },
  payableRow: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4, paddingTop: 12 },
  pressed: { opacity: 0.7 },
});
