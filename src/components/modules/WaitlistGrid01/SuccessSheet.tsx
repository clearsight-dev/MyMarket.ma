import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TTypography } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ToastHost, useTheme } from "@/core/providers";

const THUMB = 96;

export interface SuccessSheetProps {
  visible: boolean;
  /** The line just added: its product's title, formatted price and photo. */
  title?: string;
  price?: string;
  imageUrl?: string | null;
  /** Checkout is opening: spinner on that button, and both actions wait. */
  checkingOut: boolean;
  /** Bottom safe-area inset; the screen passes it (a Modal has none of its own). */
  bottomInset: number;
  onClose?: () => void;
  onCheckout?: () => void;
  heading: string;
  checkoutLabel: string;
  continueLabel: string;
  closeLabel: string;
  backdropColor?: TColor;
  backgroundColor?: TColor;
  /** The heading, and the line's title and price. */
  textColor?: TColor;
  accentColor?: TColor;
  /** Proceed to Checkout's words and spinner. */
  buttonTextColor?: TColor;
  headingTypography?: TTypography;
  /** Sheet corner radius, 0–24. */
  borderRadius?: TNumber;
  /** Thumbnail corner radius, 0–16. */
  thumbRadius?: TNumber;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * The grid's "Success!" sheet, once a card's add lands: "Success!", the line just added, then
 * "Proceed to Checkout" and "Continue Shopping". It stays up with a spinner while checkout opens,
 * rather than dismissing onto an unchanged screen. Part of the grid, the tile whose buttons open it
 * (docs/ARCHITECTURE.md §6.2 rule 13); it was the tile AddToCartSheet01 until 2026-10-04.
 */
export function SuccessSheet({
  visible,
  title,
  price,
  imageUrl,
  checkingOut,
  bottomInset,
  onClose,
  onCheckout,
  heading,
  checkoutLabel,
  continueLabel,
  closeLabel,
  backdropColor,
  backgroundColor,
  textColor,
  accentColor,
  buttonTextColor,
  headingTypography,
  borderRadius,
  thumbRadius,
}: SuccessSheetProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const sheet = getThemeValue(backgroundColor ?? "colors.elevated");
  const colors = {
    primary: getThemeValue(accentColor ?? "colors.primary"),
    text: getThemeValue(textColor ?? "colors.text"),
    secondaryText: getThemeValue("colors.muted"),
    border: getThemeValue("colors.border"),
    lightBackground: getThemeValue("colors.surface"),
  };
  const onAccent = getThemeValue(buttonTextColor ?? "colors.onPrimary");
  const radius = clamp(borderRadius, 0, 24, 16);
  const thumb = { width: THUMB, height: THUMB, borderRadius: clamp(thumbRadius, 0, 16, 8), backgroundColor: colors.lightBackground };
  const action = text("body", { size: 14, weight: "600" });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      // Android otherwise hides the status bar when the sheet opens and doesn't always restore it.
      statusBarTranslucent
    >
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
            inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its buttons. It is
            no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="success-sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue(backdropColor ?? "colors.backdrop") }]}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: sheet,
            borderTopLeftRadius: radius,
            borderTopRightRadius: radius,
            paddingBottom: Math.max(bottomInset, 16),
          }}
        >
          {/* The heading is centred on the sheet; the close button sits over the right edge. */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.text }, text("heading", { size: 17.5, weight: "600" }, headingTypography)]}>
              {heading}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.close, { backgroundColor: colors.lightBackground }, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={18} color={colors.secondaryText} />
            </Pressable>
          </View>
          <View style={[styles.line, { borderBottomColor: colors.border }]}>
            {imageUrl ? (
              <Image source={{ uri: imageUrl }} style={thumb} resizeMode="cover" transition={0} />
            ) : (
              <View style={thumb} />
            )}
            <View style={styles.lineBody}>
              <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.text }, text("body", { size: 14, lineHeight: 21 })]}>
                {title}
              </Text>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 14, weight: "700" })]}>{price}</Text>
            </View>
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={checkoutLabel}
              accessibilityState={{ disabled: checkingOut, busy: checkingOut }}
              disabled={checkingOut}
              onPress={onCheckout}
              style={({ pressed }) => [styles.action, { backgroundColor: colors.primary }, pressed && styles.pressedStrong]}
            >
              {checkingOut ? <ActivityIndicator color={onAccent} /> : <Text allowFontScaling={fontScaling} style={[{ color: onAccent }, action]}>{checkoutLabel}</Text>}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={continueLabel}
              accessibilityState={{ disabled: checkingOut }}
              disabled={checkingOut}
              onPress={onClose}
              style={({ pressed }) => [
                styles.action,
                styles.outlined,
                { backgroundColor: sheet, borderColor: colors.primary },
                checkingOut && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: colors.primary }, action]}>{continueLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
      {/* Its own host: a Modal draws above the app-root toast. */}
      <ToastHost />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  header: { alignItems: "center", justifyContent: "center", padding: 16, borderBottomWidth: 1 },
  close: {
    position: "absolute",
    right: 16,
    // Centred by the header (justifyContent: "center"). It was `top: "50%"` with a negative margin, which on
    // a phone resolved against the header's inner height and put the button above the sheet (fixed 2026-10-08).
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9999,
  },
  line: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderBottomWidth: 1 },
  lineBody: { flex: 1, gap: 6 },
  actions: { gap: 12, padding: 16 },
  action: { height: 52, alignItems: "center", justifyContent: "center", borderRadius: 26 },
  outlined: { borderWidth: 1 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
