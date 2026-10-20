import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TTypography } from "@tiledev/types";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export type IconName = keyof typeof Ionicons.glyphMap;

export interface ConfirmDialogProps {
  visible: boolean;
  /**
   * The confirmed action is running: a spinner on Confirm, and neither button, the backdrop nor
   * Android's back accepts a tap, so the dialog doesn't read as a dead button.
   */
  busy: boolean;
  onCancel: () => void;
  onConfirm?: () => void;
  /** An empty title draws no heading. */
  title: string;
  /** An empty message draws nothing. */
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** In the tinted circle above the title. */
  icon: IconName;
  showIcon: boolean;
  /** Tints the circle and Confirm with the theme's destructive colour. */
  destructive: boolean;
  backgroundColor?: TColor;
  titleColor?: TColor;
  messageColor?: TColor;
  backdropColor?: TColor;
  accentColor?: TColor;
  /** Confirm's words and spinner. */
  confirmTextColor?: TColor;
  titleTypography?: TTypography;
  /** Panel corner radius, 0–24. */
  borderRadius?: TNumber;
  /** Button corner radius, 0–24. */
  buttonRadius?: TNumber;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * The logout confirmation: an icon in a tinted circle, the title, the message, then Cancel and
 * Confirm, centred over a dimmed backdrop. Part of LogoutButton01, the tile whose tap opens it
 * (docs/ARCHITECTURE.md §6.2 rule 13); it was the tile ConfirmDialog01 until 2026-10-04.
 */
export function ConfirmDialog({
  visible,
  busy,
  onCancel,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  icon,
  showIcon,
  destructive,
  backgroundColor,
  titleColor,
  messageColor,
  backdropColor,
  accentColor,
  confirmTextColor,
  titleTypography,
  borderRadius,
  buttonRadius,
}: ConfirmDialogProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = {
    primary: getThemeValue(accentColor ?? (destructive ? "colors.destructive" : "colors.primary")),
    lightBackground: getThemeValue("colors.surface"),
    secondaryText: getThemeValue("colors.muted"),
  };
  const circle = getThemeValue(destructive ? "colors.surface" : "colors.brandSoft");
  const onAccent = getThemeValue(confirmTextColor ?? "colors.onPrimary");
  const buttonCorner = clamp(buttonRadius, 0, 24, 8);
  const action = text("body", { size: 14, weight: "600" });
  const cancel = busy ? undefined : onCancel;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => cancel?.()} statusBarTranslucent>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop cancels. The panel is a plain view drawn over it, not inside it,
            so a tap on the panel doesn't, and a screen reader reaches each of its buttons. It is no button
            to a screen reader: the dialog's Cancel is its one Cancel (docs/ARCHITECTURE.md §6.2 rule 9). */}
        <Pressable
          testID="confirm-dialog-backdrop"
          accessible={false}
          importantForAccessibility="no"
          disabled={busy}
          onPress={cancel}
          style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue(backdropColor ?? "colors.backdrop") }]}
        />
        <View
          accessibilityViewIsModal
          style={[styles.panel, { backgroundColor: getThemeValue(backgroundColor ?? "colors.elevated"), borderRadius: clamp(borderRadius, 0, 24, 16) }]}
        >
          {showIcon ? (
            <View style={[styles.circle, { backgroundColor: circle }]}>
              <Ionicons name={icon} size={26} color={colors.primary} />
            </View>
          ) : null}
          {title ? (
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: getThemeValue(titleColor ?? "colors.text") }, text("subheading", { size: 17.5, weight: "700" }, titleTypography)]}>
              {title}
            </Text>
          ) : null}
          {message ? (
            <Text allowFontScaling={fontScaling} style={[styles.message, { color: getThemeValue(messageColor ?? "colors.muted") }, text("body", { size: 14, lineHeight: 21 })]}>{message}</Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={cancel}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.lightBackground, borderRadius: buttonCorner },
                busy && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: colors.secondaryText }, action]}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={onConfirm}
              style={({ pressed }) => [styles.action, { backgroundColor: colors.primary, borderRadius: buttonCorner }, pressed && styles.pressedStrong]}
            >
              {busy ? <ActivityIndicator color={onAccent} /> : <Text allowFontScaling={fontScaling} style={[{ color: onAccent }, action]}>{confirmLabel}</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  panel: { width: "100%", alignItems: "center", gap: 12, padding: 24 },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  message: { textAlign: "center" },
  actions: { flexDirection: "row", gap: 12, alignSelf: "stretch", marginTop: 8 },
  action: { flex: 1, alignItems: "center", paddingVertical: 14 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
