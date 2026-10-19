import type { TColor, TNumber, TTypography } from "@tiledev/types";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface ConfirmDialogProps {
  visible: boolean;
  /**
   * The setting is turning off: a spinner on Confirm, and neither button, the backdrop nor Android's
   * back accepts a tap, so the dialog doesn't read as a dead button.
   */
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** An empty message draws nothing. */
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** For screen readers: the spinner on Confirm. */
  busyLabel: string;
  backgroundColor?: TColor;
  messageColor?: TColor;
  backdropColor?: TColor;
  /** Confirm's fill. */
  accentColor?: TColor;
  /** Confirm's words and spinner. */
  confirmTextColor?: TColor;
  messageTypography?: TTypography;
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
 * The turn-off confirmation: the question, then Confirm above Cancel, each the panel's full width (a
 * whole-sentence Confirm like "Disable General Notifications" doesn't fit beside Cancel), centred over
 * a dimmed backdrop. Part of SettingToggle01, the tile whose switch opens it (docs/ARCHITECTURE.md
 * §6.2 rule 13); production's StackedConfirmDialog01.
 */
export function ConfirmDialog({
  visible,
  busy,
  onCancel,
  onConfirm,
  message,
  confirmLabel,
  cancelLabel,
  busyLabel,
  backgroundColor,
  messageColor,
  backdropColor,
  accentColor,
  confirmTextColor,
  messageTypography,
  borderRadius,
  buttonRadius,
}: ConfirmDialogProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = {
    accent: getThemeValue(accentColor ?? "colors.primary"),
    onAccent: getThemeValue(confirmTextColor ?? "colors.onPrimary"),
    cancelBackground: getThemeValue("colors.surface"),
    cancelText: getThemeValue("colors.muted"),
  };
  const buttonCorner = clamp(buttonRadius, 0, 24, 8);
  const buttonText = text("body", { size: 14, weight: "600" });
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
          {message ? (
            <Text allowFontScaling={fontScaling} style={[styles.message, { color: getThemeValue(messageColor ?? "colors.text") }, text("body", { size: 15.75, lineHeight: 26 }, messageTypography)]}>
              {message}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              onPress={onConfirm}
              style={({ pressed }) => [styles.button, { backgroundColor: colors.accent, borderRadius: buttonCorner }, pressed && styles.pressedStrong]}
            >
              {busy ? (
                <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={busyLabel} color={colors.onAccent} />
              ) : (
                <Text allowFontScaling={fontScaling} style={[styles.center, { color: colors.onAccent }, buttonText]}>{confirmLabel}</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={cancel}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: colors.cancelBackground, borderRadius: buttonCorner },
                busy && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text allowFontScaling={fontScaling} style={[styles.center, { color: colors.cancelText }, buttonText]}>{cancelLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  panel: { width: "100%", gap: 20, padding: 24 },
  message: { textAlign: "center" },
  center: { textAlign: "center" },
  buttons: { gap: 10 },
  button: { alignItems: "center", paddingVertical: 14, paddingHorizontal: 12 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
