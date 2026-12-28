import { Ionicons } from "@expo/vector-icons";
import type { TColor, TNumber, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface CartCoupon01Props {
  llPath?: string;
  /** The cart is empty. Nothing renders. */
  hidden?: boolean;
  /** The codes that take money off this cart, each with an ✕. */
  codes?: string[];
  /** The code going on or coming off now: a spinner, and nothing else can be pressed. */
  busyCode?: string | null;
  /** Puts a code on the cart: `applied`, `notUsable` (this cart can't use it) or `failed` (no answer). */
  onApply?: (code: string) => Promise<"applied" | "notUsable" | "failed">;
  /** Takes a code off; false when it couldn't. */
  onRemove?: (code: string) => Promise<boolean>;
  /** Hears the field open and close, so the Cart keeps room for the keyboard only then. */
  onEditingChange?: (editing: boolean) => void;

  /** The row that opens the field. Cleared, it falls back to the default; so does every label below. */
  title?: TText;
  placeholder?: TText;
  applyLabel?: TText;
  /** For screen readers: a code's ✕. `{code}` becomes the code. */
  removeLabel?: TText;
  /** For screen readers: the spinner. */
  busyLabel?: TText;
  notUsableText?: TText;
  failedText?: TText;

  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** The line along the top. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** The title and the codes. Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The button, the field's outline and the codes'. Default: the theme's primary. */
  accentColor?: TColor;
  /** The words on the button. Default: the theme's onPrimary. */
  accentTextColor?: TColor;
  /** The field's corner radius, 0–24; the button inside it follows. */
  borderRadius?: TNumber;
  /** Default: red, #B3261E. */
  errorColor?: TColor;
}

const DEFAULTS = {
  title: "Coupon code",
  placeholder: "Coupon code",
  applyLabel: "Apply",
  removeLabel: "Remove {code}",
  busyLabel: "Updating your coupon",
  notUsableText: "This coupon can't be used with this cart.",
  failedText: "We couldn't update your coupon. Try again.",
};

const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);
const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = value === null || value === "" ? NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * The cart's coupon code, with Leziter's rules and the website's look: a heading with an arrow, an outlined field with
 * Apply inside it, and the codes on the cart under it, each with an ✕. A code that goes on folds the field away; one the cart can't use stays typed, with why under it.
 */
export default function CartCoupon01({
  hidden = false,
  codes = [],
  busyCode = null,
  onApply,
  onRemove,
  onEditingChange,
  title,
  placeholder,
  applyLabel,
  removeLabel,
  busyLabel,
  notUsableText,
  failedText,
  backgroundColor,
  borderColor,
  titleColor,
  titleTypography,
  accentColor,
  accentTextColor,
  borderRadius,
  errorColor,
}: CartCoupon01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<"notUsable" | "failed" | null>(null);
  if (hidden) return null;

  const code = typed.trim();
  const busy = Boolean(busyCode);
  const canApply = Boolean(code) && !busy;

  const fold = () => {
    // The field goes before its blur is heard: say the typing is over here.
    Keyboard.dismiss();
    onEditingChange?.(false);
    setOpen(false);
  };
  const apply = async () => {
    if (!canApply || !onApply) return;
    Keyboard.dismiss();
    setProblem(null);
    const result = await onApply(code);
    if (result !== "applied") return setProblem(result);
    setTyped("");
    fold();
  };
  const remove = async (entry: string) => {
    setProblem(null);
    if ((await onRemove?.(entry)) === false) setProblem("failed");
  };

  const ink = getThemeValue(titleColor, "colors.onBackground");
  const accent = getThemeValue(accentColor, "colors.primary");
  const line = getThemeValue(borderColor, "#E2E2E2");
  const radius = clamp(borderRadius, 0, 24, 8);
  const titleWords = textOr(title, DEFAULTS.title);
  const applyWords = textOr(applyLabel, DEFAULTS.applyLabel);
  const fieldWords = textOr(placeholder, DEFAULTS.placeholder);
  const spinner = (color: string) => (
    <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(busyLabel, DEFAULTS.busyLabel)} size="small" color={color} />
  );

  return (
    <View style={[styles.box, { backgroundColor: getThemeValue(backgroundColor, "colors.background"), borderTopColor: line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={titleWords}
        onPress={() => {
          setProblem(null);
          if (open) fold();
          else setOpen(true);
        }}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[styles.title, { color: ink }, text("body", { size: 15, weight: "500" }, titleTypography)]}>
          {titleWords}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={ink} />
      </Pressable>

      {open ? (
        <View style={[styles.field, { borderColor: accent, borderRadius: radius }]}>
          <TextInput
            allowFontScaling={fontScaling}
            value={typed}
            onChangeText={(next) => {
              setTyped(next);
              setProblem(null);
            }}
            placeholder={fieldWords}
            placeholderTextColor="#707070"
            accessibilityLabel={fieldWords}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void apply()}
            onFocus={() => onEditingChange?.(true)}
            onBlur={() => onEditingChange?.(false)}
            style={[styles.input, { color: ink }, text("body", { size: 14 })]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={applyWords}
            accessibilityState={{ disabled: !canApply }}
            disabled={!canApply}
            onPress={() => void apply()}
            style={({ pressed }) => [styles.apply, { backgroundColor: accent, borderRadius: Math.max(0, radius - 3) }, !code && styles.off, pressed && styles.pressed]}
          >
            {busy && busyCode === code ? (
              spinner(getThemeValue(accentTextColor, "colors.onPrimary"))
            ) : (
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(accentTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
                {applyWords}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {problem ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[{ color: getThemeValue(errorColor, "#B3261E") }, text("body", { size: 12.25 })]}
        >
          {problem === "notUsable" ? textOr(notUsableText, DEFAULTS.notUsableText) : textOr(failedText, DEFAULTS.failedText)}
        </Text>
      ) : null}

      {codes.length ? (
        <View style={styles.codes}>
          {codes.map((entry) => (
            <View key={entry} style={[styles.code, { borderColor: accent }]}>
              <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13, weight: "600" })]}>{entry}</Text>
              {busyCode === entry ? (
                spinner(accent)
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={textOr(removeLabel, DEFAULTS.removeLabel).split("{code}").join(entry)}
                  accessibilityState={{ disabled: busy }}
                  disabled={busy}
                  hitSlop={12}
                  onPress={() => void remove(entry)}
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <Ionicons name="close" size={16} color={ink} />
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, gap: 8 },
  toggle: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32 },
  title: { flex: 1 },
  field: { flexDirection: "row", alignItems: "center", height: 46, borderWidth: 1, padding: 3 },
  // Android pads a field top and bottom by itself, which cuts the text at this height.
  input: { flex: 1, height: 38, paddingHorizontal: 13, paddingVertical: 0, textAlignVertical: "center" },
  apply: { height: 38, minWidth: 88, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.35 },
  codes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  code: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  pressed: { opacity: 0.6 },
});
