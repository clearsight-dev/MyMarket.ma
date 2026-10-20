import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface ExpiredDialogProps {
  visible: boolean;
  /** The button, a tap on the backdrop, and Android's back. */
  onClose?: () => void;
  /** An empty title draws no heading. */
  title: string;
  /** An empty message draws nothing. */
  message: string;
  /** The one button. */
  buttonLabel: string;
  /** The panel's colour, resolved. */
  backgroundColor: string;
  /** The title's colour, resolved. */
  titleColor: string;
  /** The message's colour, resolved. */
  messageColor: string;
  /** The icon and the button, resolved. */
  accentColor: string;
  /** The button's words, resolved. */
  buttonTextColor: string;
}

/**
 * "Expired items in your cart": a clock in a tinted circle, the title, the message and one button,
 * centred over a dimmed backdrop, as production's ConfirmDialog01 with its Cancel hidden. Read-only:
 * the shopper sorts the lines out themselves, so there is nothing to decline. Part of
 * CartSummaryBar01, whose Checkout leads to it (docs/ARCHITECTURE.md §6.2 rule 13).
 */
export function ExpiredDialog({
  visible,
  onClose,
  title,
  message,
  buttonLabel,
  backgroundColor,
  titleColor,
  messageColor,
  accentColor,
  buttonTextColor,
}: ExpiredDialogProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onClose?.()} statusBarTranslucent>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop closes it. The panel is a plain view drawn over it, not inside
            it, so a tap on the panel doesn't, and a screen reader reaches its button, the one way out it
            needs: the backdrop is no button to one (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="expired-dialog-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue("colors.backdrop") }]}
        />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor }]}>
          <View style={[styles.circle, { backgroundColor: getThemeValue("colors.brandSoft") }]}>
            <Ionicons name="time-outline" size={26} color={accentColor} />
          </View>
          {title ? (
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              style={[styles.centred, { color: titleColor }, text("subheading", { size: 17.5, weight: "700" })]}
            >
              {title}
            </Text>
          ) : null}
          {message ? (
            <Text
              allowFontScaling={fontScaling}
              style={[styles.centred, { color: messageColor }, text("body", { size: 14, lineHeight: 21 })]}
            >
              {message}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonLabel}
            onPress={onClose}
            style={({ pressed }) => [styles.button, { backgroundColor: accentColor }, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: buttonTextColor }, text("body", { size: 14, weight: "600" })]}>
              {buttonLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  panel: { width: "100%", alignItems: "center", gap: 12, padding: 24, borderRadius: 16 },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  centred: { textAlign: "center" },
  button: { alignSelf: "stretch", alignItems: "center", marginTop: 8, paddingVertical: 14, borderRadius: 8 },
  pressed: { opacity: 0.8 },
});
