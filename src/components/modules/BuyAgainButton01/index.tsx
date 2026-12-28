import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface BuyAgainButton01Props {
  llPath?: string;
  /** The order isn't loaded yet. Nothing renders. */
  hidden?: boolean;
  /** The screen is adding the order's items to the cart: a spinner in place of the label, and no second tap. */
  busy?: boolean;
  /** Nothing to add (an order with no lines): dimmed, and a tap does nothing. */
  disabled?: boolean;
  /** The screen adds the order's items to the cart and says how it went in a toast. */
  onPress?: () => void;
  /** The screen's bottom safe-area inset, for a bar pinned to the bottom: the room under the button is at least this. */
  bottomInset?: number;

  label?: TText;
  /** For screen readers: the spinner while the items are added. */
  busyLabel?: TText;

  /** The button runs the bar's width (default). Off: a pill placed by `align`. */
  fullWidth?: TBoolean;
  /** Where the pill sits when it isn't full width. */
  align?: TEnum<"left" | "center" | "right">;
  /** Behind the button: the bar. Default: white, #FFFFFF. */
  barColor?: TColor;
  /** The line along the bar's top. Default: light grey, #E2E2E2. */
  barBorderColor?: TColor;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** The words and the spinner. Default: the theme's onPrimary. */
  textColor?: TColor;
  labelTypography?: TTypography;
  /** The button's corner radius, 0–40. Unset, it is a pill, as in production. */
  buttonRadius?: TNumber;
  /** The bar's padding and margin. Default: 12 above and below the button, 16 at the sides; below, the screen's inset when that is more. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  label: "Buy again",
  busyLabel: "Adding to your cart",
};

/** Round ends whatever the button's height. */
const PILL = 999;
const SPACING: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
const JUSTIFY = { left: "flex-start", center: "center", right: "flex-end" } as const;

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/**
 * The order page's Buy again, as a bar pinned under the page (redesigned 2026-10-05, Head of
 * Engineering: production's pill sat above the order's status): a full-width button on the bar, with
 * a line along its top and the phone's bottom inset under it. A tap asks the screen to put the order's
 * items back in the cart, which it does and reports in a toast; a spinner shows while it works. With
 * "full width" off it is production's pill, placed left, centre or right.
 */
export default function BuyAgainButton01({
  hidden = false,
  busy = false,
  disabled = false,
  onPress,
  bottomInset = 0,
  label,
  busyLabel,
  fullWidth = true,
  align = "right",
  barColor,
  barBorderColor,
  buttonColor,
  textColor,
  labelTypography,
  buttonRadius,
  spacing,
}: BuyAgainButton01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hidden) return null;

  const words = textOr(label, DEFAULTS.label);
  const inactive = busy === true || disabled === true;
  const ink = getThemeValue(textColor, "colors.onPrimary");
  const radius = buttonRadius == null ? PILL : clamp(buttonRadius, 0, 40, PILL);
  const wide = fullWidth !== false;
  const box = spacingStyle(spacing, SPACING);
  const roomUnder = Math.max(Number(box.paddingBottom ?? 0), clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0));

  return (
    <View
      style={[
        styles.bar,
        box,
        {
          paddingBottom: roomUnder,
          backgroundColor: getThemeValue(barColor, "#FFFFFF"),
          borderTopColor: getThemeValue(barBorderColor, "#E2E2E2"),
          justifyContent: wide ? "center" : JUSTIFY[align] ?? JUSTIFY.right,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words}
        accessibilityState={{ disabled: inactive, busy: busy === true }}
        disabled={inactive}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          wide ? styles.wide : styles.pill,
          { backgroundColor: getThemeValue(buttonColor, "colors.primary"), borderRadius: radius },
          disabled === true && !busy && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        {busy === true ? (
          <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(busyLabel, DEFAULTS.busyLabel)} size="small" color={ink} />
        ) : (
          <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 14, weight: "600" }, labelTypography)]}>
            {words}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth },
  button: { alignItems: "center", justifyContent: "center" },
  // The width of the bar, at the height of the cart's Checkout button.
  wide: { flex: 1, minHeight: 50, paddingHorizontal: 20, paddingVertical: 12 },
  // Production's pill.
  pill: { minWidth: 110, paddingHorizontal: 20, paddingVertical: 9 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
});
