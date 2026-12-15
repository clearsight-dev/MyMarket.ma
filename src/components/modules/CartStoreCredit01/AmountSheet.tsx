import { Ionicons } from "@expo/vector-icons";
import type { TNumber } from "@tiledev/types";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { typedAmountToCents } from "@tiledev/sdk-shopify";
import { useTheme } from "@/core/providers";

export interface AmountSheetProps {
  visible: boolean;
  /** An Apply is on its way: the button is a spinner, the field is locked, and nothing closes the sheet. */
  applying: boolean;
  /** The amount the field opens with ("20.00"); empty opens it empty. */
  prefillAmount: string;
  /** Before the field: "$". Nothing when empty. */
  currencySymbol: string;
  /** "Available: $50.00", already worded; nothing when empty. */
  balanceLine: string;
  /** Why the last Apply didn't work, in the shopper's words; shown only after an Apply from this opening. */
  errorText: string;
  /** Called with what the shopper typed, once it reads as an amount above zero. */
  /** What the shopper typed, in whole cents: only an amount above zero. */
  onApply: (amountCents: number) => void;
  /** The close button, a tap on the backdrop, or Android's back button. Never while applying. */
  onClose: () => void;
  // The sheet's words: the tile passes them, its DEFAULTS standing in for any the PM cleared.
  title: string;
  fieldLabel: string;
  buttonLabel: string;
  note: string;
  invalidAmountText: string;
  closeLabel: string;
  applyingLabel: string;
  /** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
  backgroundColor: string;
  /** The title, the currency sign and the typed amount. */
  textColor: string;
  /** The field's "0.00" while it is empty. */
  placeholderColor: string;
  /** The Apply button. */
  accentColor: string;
  accentTextColor: string;
  fieldBorderColor: string;
  noteColor: string;
  errorColor: string;
  /** Top corner radius, 0–24. */
  cornerRadius?: TNumber;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * How much store credit to put on the cart: the amount, prefilled with what this cart can take, and
 * Apply. Part of CartStoreCredit01, whose Apply opens it (§6.2 rule 13), in the app's theme:
 *
 * - **The amount reads as the shopper means it** (`typedAmountToCents`): "1,500.00" is 1500, not 1.5;
 *   letters and a minus are refused and Apply stays off, with a line saying what to type.
 * - **No clamping.** A typed amount is never quietly changed to its maximum: what is typed is what
 *   is asked for: more than the cart needs is fine (only what the order uses comes off the balance), and
 *   the service answers an amount over the balance or outside the store's limits with its own error,
 *   shown here.
 * - **The field clears when tapped** (the fix for ENG-598, where select-all landed after the
 *   first keystroke and swallowed it), and gets the prefilled amount back if left empty.
 * - The sheet stays open while applying and shows how it ended: closed once the credit is on the cart,
 *   or the error in place, with the amount kept for another try.
 */
export function AmountSheet({
  visible,
  applying,
  prefillAmount,
  currencySymbol,
  balanceLine,
  errorText,
  onApply,
  onClose,
  title,
  fieldLabel,
  buttonLabel,
  note,
  invalidAmountText,
  closeLabel,
  applyingLabel,
  backgroundColor,
  textColor,
  placeholderColor,
  accentColor,
  accentTextColor,
  fieldBorderColor,
  noteColor,
  errorColor,
  cornerRadius,
}: AmountSheetProps) {
  const { text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const [amount, setAmount] = useState(prefillAmount);
  // An error belongs to an Apply from this opening; one left from before isn't shown.
  const [triedApply, setTriedApply] = useState(false);
  const input = useRef<TextInputInstance>(null);

  const cents = typedAmountToCents(amount);
  const isAmount = cents !== null && cents > 0;
  const showInvalid = amount.trim() !== "" && !isAmount;
  const showError = triedApply && !applying && errorText !== "";

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (showError && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorText);
  }, [showError, errorText]);

  const close = applying ? undefined : onClose;
  const apply = () => {
    if (!isAmount || cents === null || applying) return;
    input.current?.blur();
    setTriedApply(true);
    onApply(cents);
  };

  const colors = {
    text: textColor,
    note: noteColor,
    accent: accentColor,
    onAccent: accentTextColor,
    fieldBorder: fieldBorderColor,
    // No field sets these: the close button's and the empty button's soft grey, the wash, the footer's line.
    lightBackground: "#F1F1F1",
    backdrop: "rgba(0,0,0,0.2)",
    line: "#E2E2E2",
  };
  const radius = clamp(cornerRadius, 0, 24, 16);
  const small = text("body", { size: 12.25, lineHeight: 17.5 });

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={() => close?.()}>
      {/* Lifts the sheet above the keyboard: `RoomForKeyboard`, below. */}
      <RoomForKeyboard>
        <View style={styles.root}>
          {/* A tap on the dimmed backdrop closes the sheet. The sheet is a plain view drawn over it, not
              inside it, so a tap on the sheet doesn't, and a screen reader reaches each of its controls. It
              is no button to a screen reader: the sheet's ✕ is its one Close (docs/ARCHITECTURE.md §6.2 rule 9). */}
          <Pressable
            testID="store-credit-sheet-backdrop"
            accessible={false}
            importantForAccessibility="no"
            disabled={applying}
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
          />
          <View
            accessibilityViewIsModal
            style={[styles.sheet, { backgroundColor, borderTopLeftRadius: radius, borderTopRightRadius: radius }]}
          >
            <View style={styles.header}>
              <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: colors.text }, text("heading", { size: 17.5, weight: "600" })]}>
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                accessibilityState={{ disabled: applying }}
                disabled={applying}
                hitSlop={8}
                onPress={close}
                style={({ pressed }) => [styles.close, { backgroundColor: colors.lightBackground }, pressed && styles.pressedLight]}
              >
                <Ionicons name="close" size={18} color={colors.note} />
              </Pressable>
            </View>

            <View style={styles.body}>
              {balanceLine ? (
                <Text allowFontScaling={fontScaling} style={[styles.centered, { color: colors.note }, text("body", { size: 14 })]}>
                  {balanceLine}
                </Text>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text allowFontScaling={fontScaling} style={[{ color: colors.note }, text("body", { size: 12.25, weight: "600" })]}>
                  {fieldLabel}
                </Text>
                <View style={[styles.field, { borderColor: showInvalid ? errorColor : colors.fieldBorder }]}>
                  {currencySymbol ? (
                    <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("heading", { size: 21, weight: "600" })]}>
                      {currencySymbol}
                    </Text>
                  ) : null}
                  <TextInput
                    allowFontScaling={fontScaling}
                    ref={input}
                    value={amount}
                    onChangeText={setAmount}
                    // Cleared when tapped, so the first keystroke starts a new amount (ENG-598); left
                    // empty, the prefilled amount comes back.
                    onFocus={() => setAmount("")}
                    onBlur={() => setAmount((typed) => (typed.trim() === "" ? prefillAmount : typed))}
                    onSubmitEditing={apply}
                    editable={!applying}
                    keyboardType="decimal-pad"
                    // No returnKeyType: on iOS a "done" key over a decimal pad makes React Native add a
                    // stock "Done" toolbar above the keyboard, which broke the sheet (fixed 2026-10-08).
                    // Apply stays in view above the keyboard.
                    placeholder="0.00"
                    placeholderTextColor={placeholderColor}
                    accessibilityLabel={fieldLabel}
                    accessibilityState={{ disabled: applying }}
                    style={[styles.input, { color: colors.text }, text("heading", { size: 21, weight: "600" })]}
                  />
                </View>
                {showInvalid ? (
                  <Text allowFontScaling={fontScaling} style={[{ color: errorColor }, small]}>
                    {invalidAmountText}
                  </Text>
                ) : note ? (
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.note }, small]}>
                    {note}
                  </Text>
                ) : null}
              </View>

              {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
              {showError ? (
                <View style={styles.errorRow}>
                  <Ionicons name="alert-circle-outline" size={16} color={errorColor} />
                  <Text
                    allowFontScaling={fontScaling}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={[styles.errorText, { color: errorColor }, text("body", { size: 12.25, lineHeight: 17.5 })]}
                  >
                    {errorText}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={[styles.footer, { borderTopColor: colors.line, paddingBottom: insets.bottom || 12 }]}>
              {/* While applying, the button gives way to its spinner: a spinner inside a button would be a
                  control inside a control, which a screen reader reads as one. */}
              {applying ? (
                <View style={[styles.button, { backgroundColor: colors.accent }]}>
                  <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={applyingLabel} color={colors.onAccent} />
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={buttonLabel}
                  accessibilityState={{ disabled: !isAmount }}
                  disabled={!isAmount}
                  onPress={apply}
                  style={({ pressed }) => [
                    styles.button,
                    { backgroundColor: isAmount ? colors.accent : colors.lightBackground },
                    isAmount && pressed && styles.pressedStrong,
                  ]}
                >
                  <Text allowFontScaling={fontScaling} style={[{ color: isAmount ? colors.onAccent : colors.note }, text("body", { size: 14, weight: "600" })]}>
                    {buttonLabel}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </RoomForKeyboard>
    </Modal>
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
  const insets = useSafeAreaInsets();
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
  sheet: { maxHeight: "90%" },
  header: { alignItems: "center", justifyContent: "center", paddingHorizontal: 56, paddingTop: 20, paddingBottom: 4 },
  close: {
    position: "absolute",
    right: 16,
    top: 16,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  body: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 20 },
  centered: { textAlign: "center" },
  fieldGroup: { gap: 8 },
  field: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 14, height: 56 },
  input: { flex: 1, paddingVertical: 0, paddingHorizontal: 0 },
  errorRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  errorText: { flex: 1 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
  button: { height: 52, alignItems: "center", justifyContent: "center", borderRadius: 26 },
  pressedLight: { opacity: 0.7 },
  pressedStrong: { opacity: 0.8 },
});
