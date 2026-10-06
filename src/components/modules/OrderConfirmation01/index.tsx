import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface OrderConfirmation01Props {
  llPath?: string;
  /** The order's number, without "#" ("1042"). None (a guest, or not found yet): its line is left out. */
  orderNumber?: string | null;
  /** Where Shopify sent the confirmation. None (a guest): the message that doesn't name it. */
  email?: string | null;
  /** "Continue Shopping": the page takes the shopper back to the shop. */
  onContinue: () => void;
  /** Safe-area insets; the page passes them (it runs under the status bar and the home indicator). */
  topInset?: number;
  bottomInset?: number;

  title?: TText;
  /** Before the number: "Order #" makes "Order #1042". */
  orderNumberPrefix?: TText;
  /** `{email}` becomes where the confirmation went. */
  messageWithEmail?: TText;
  messageWithoutEmail?: TText;
  continueLabel?: TText;
  showOrderNumber?: TBoolean;

  /** An Ionicons name, in the tinted circle. An unknown name falls back to the tick. */
  icon?: TText;
  /** Icon size, 32–120. */
  iconSize?: TNumber;
  backgroundColor?: TColor;
  circleColor?: TColor;
  iconColor?: TColor;
  titleColor?: TColor;
  titleTypography?: TTypography;
  orderNumberColor?: TColor;
  messageColor?: TColor;
  messageTypography?: TTypography;
  buttonColor?: TColor;
  buttonTextColor?: TColor;
  /** Padding and margin, on top of the safe-area insets. Default: 24 at the sides. */
  spacing?: TSpacing;
}

/** Production's words (its OrderConfirmed screen). */
const DEFAULTS = {
  title: "Thank you for your order!",
  orderNumberPrefix: "Order #",
  messageWithEmail: "We've sent your confirmation to {email}. It's on its way!",
  messageWithoutEmail: "We've emailed your confirmation. It's on its way!",
  continueLabel: "Continue Shopping",
  icon: "checkmark-circle",
};

/** Production's circle, 134 across. */
const CIRCLE = 134;

const SPACING: TSpacing = { paddingRight: 24, paddingLeft: 24 };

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

/** A safe-area inset the page passes, or 0 when it isn't a number of 0 or more. */
const insetOrZero = (value: unknown) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) && asNumber > 0 ? asNumber : 0;
};

/** Words the page passes (a number, an email), or null when there are none. */
const filledIn = (words: unknown) => (typeof words === "string" && words.trim() ? words.trim() : null);

/**
 * The app's own thank-you page, shown in place of Shopify's once the order is placed (production's
 * OrderConfirmed screen): a tick in a tinted circle, a thank-you, the order's number when it's known,
 * where the confirmation went, and Continue Shopping. A centred column, clear of the status bar and the
 * home indicator.
 */
export default function OrderConfirmation01({
  orderNumber,
  email,
  onContinue,
  topInset = 0,
  bottomInset = 0,
  title,
  orderNumberPrefix,
  messageWithEmail,
  messageWithoutEmail,
  continueLabel,
  showOrderNumber = true,
  icon = DEFAULTS.icon,
  iconSize,
  backgroundColor = "colors.background",
  circleColor = "colors.brandSoft",
  iconColor = "colors.primary",
  titleColor = "colors.text",
  titleTypography,
  orderNumberColor = "colors.muted",
  messageColor = "colors.muted",
  messageTypography,
  buttonColor = "colors.primary",
  buttonTextColor = "colors.onPrimary",
  spacing,
}: OrderConfirmation01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const iconName = (typeof icon === "string" && icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as IconName;
  const number = filledIn(orderNumber);
  const sentTo = filledIn(email);
  const message = sentTo
    ? textOr(messageWithEmail, DEFAULTS.messageWithEmail).split("{email}").join(sentTo)
    : textOr(messageWithoutEmail, DEFAULTS.messageWithoutEmail);
  const continueWords = textOr(continueLabel, DEFAULTS.continueLabel);
  const space = spacingStyle(spacing, SPACING);
  // The insets keep the column clear of the status bar and the home indicator; the PM's padding adds to them.
  const insets = {
    paddingTop: insetOrZero(topInset) + Number(space.paddingTop ?? 0),
    paddingBottom: insetOrZero(bottomInset) + Number(space.paddingBottom ?? 0),
  };

  return (
    <View style={[styles.column, { backgroundColor: getThemeValue(backgroundColor) }, space, insets]}>
      <View style={[styles.circle, { backgroundColor: getThemeValue(circleColor) }]}>
        <Ionicons name={iconName} size={clamp(iconSize, 32, 120, 82)} color={getThemeValue(iconColor)} />
      </View>
      <Text
        allowFontScaling={fontScaling}
        accessibilityRole="header"
        style={[styles.title, { color: getThemeValue(titleColor) }, text("heading", { size: 17.5, weight: "700" }, titleTypography)]}
      >
        {textOr(title, DEFAULTS.title)}
      </Text>
      {number && showOrderNumber !== false ? (
        <Text allowFontScaling={fontScaling} style={[styles.orderNumber, { color: getThemeValue(orderNumberColor) }, text("body", { size: 14, weight: "600" })]}>
          {`${textOr(orderNumberPrefix, DEFAULTS.orderNumberPrefix)}${number}`}
        </Text>
      ) : null}
      <Text
        allowFontScaling={fontScaling}
        style={[styles.message, { color: getThemeValue(messageColor) }, text("body", { size: 14, lineHeight: 22 }, messageTypography)]}
      >
        {message}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={continueWords}
        onPress={onContinue}
        style={({ pressed }) => [styles.button, { backgroundColor: getThemeValue(buttonColor) }, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(buttonTextColor) }, text("body", { size: 14, weight: "600" })]}>
          {continueWords}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, alignItems: "center", justifyContent: "center" },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center" },
  title: { marginTop: 24, textAlign: "center" },
  orderNumber: { marginTop: 6, textAlign: "center" },
  message: { marginTop: 10, textAlign: "center" },
  button: { marginTop: 28, width: "100%", maxWidth: 340, height: 46, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8 },
});
