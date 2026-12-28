import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { Confetti } from "./Confetti";

type IconName = keyof typeof Ionicons.glyphMap;

export interface OrderConfirmation01Props {
  llPath?: string;
  /** The order's number, without "#" ("1042"). None (a guest, or not found yet): its line is left out. */
  orderNumber?: string | null;
  /** Where Shopify sent the confirmation. None (a guest): the message that doesn't name it. */
  email?: string | null;
  /** "Continue Shopping": the page takes the shopper back to the shop. */
  onContinue: () => void;
  /**
   * "View Orders": the page opens the shopper's orders. The page passes it only for a signed-in
   * shopper; without it there is no link, whatever `showViewOrders` says.
   */
  onViewOrders?: () => void;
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
  /** A link to the shopper's orders above the button, when the page passes `onViewOrders`. Default: off. */
  showViewOrders?: TBoolean;
  viewOrdersLabel?: TText;
  /** One burst of confetti as the page opens; never with the phone's reduce motion on. Default: off. */
  showConfetti?: TBoolean;

  /**
   * A picture (an https address; an animated GIF plays) in place of the icon and its circle: the
   * column's width, twice as wide as tall, shown whole. Empty (the default): the icon.
   */
  illustration?: TImage;
  /** An Ionicons name, in the tinted circle. An unknown name falls back to the tick. */
  icon?: TText;
  /** Icon size, 32–120. */
  iconSize?: TNumber;
  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** The circle round the icon. Default: light grey, #E2E2E2. */
  circleColor?: TColor;
  /** Default: the theme's primary. */
  iconColor?: TColor;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  orderNumberColor?: TColor;
  /** Default: grey, #707070. */
  messageColor?: TColor;
  messageTypography?: TTypography;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** Button corner radius, 0–24 (default 8). */
  buttonRadius?: TNumber;
  /** `full` (the default): the column's width, up to 340. `80%`: four fifths of it, up to 340. */
  buttonWidth?: TEnum<"full" | "80%">;
  /** The View Orders link. Default: the theme's onBackground. */
  viewOrdersColor?: TColor;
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
  viewOrdersLabel: "View Orders",
  icon: "checkmark-circle",
};

/** Production's circle, 134 across. */
const CIRCLE = 134;
/** The ui-kit's burst: 80 pieces. */
const CONFETTI_PIECES = 80;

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

/** A picture's address the app can draw (https, or an inline picture); null for anything else. */
function drawableAddress(imageUrl: unknown): string | null {
  if (typeof imageUrl !== "string") return null;
  const address = imageUrl.trim();
  return /^https:\/\//i.test(address) || /^data:image\//i.test(address) ? address : null;
}

/**
 * Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations): null until
 * it has said, so nothing moves before it has.
 */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => {
        if (mounted) setReduceMotion(true);
      });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * The app's own thank-you page, shown in place of Shopify's once the order is placed (production's
 * OrderConfirmed screen): a tick in a tinted circle (or the PM's picture), a thank-you, the order's
 * number when it's known, where the confirmation went, an optional View Orders link, and Continue
 * Shopping; optionally one burst of confetti. A centred column, clear of the status bar and the home
 * indicator.
 */
export default function OrderConfirmation01({
  orderNumber,
  email,
  onContinue,
  onViewOrders,
  topInset = 0,
  bottomInset = 0,
  title,
  orderNumberPrefix,
  messageWithEmail,
  messageWithoutEmail,
  continueLabel,
  showOrderNumber = true,
  showViewOrders = false,
  viewOrdersLabel,
  showConfetti = false,
  illustration,
  icon = DEFAULTS.icon,
  iconSize,
  backgroundColor,
  circleColor,
  iconColor,
  titleColor,
  titleTypography,
  orderNumberColor,
  messageColor,
  messageTypography,
  buttonColor,
  buttonTextColor,
  buttonRadius,
  buttonWidth = "full",
  viewOrdersColor,
  spacing,
}: OrderConfirmation01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  const picture = drawableAddress(illustration);
  const viewOrdersWords = textOr(viewOrdersLabel, DEFAULTS.viewOrdersLabel);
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
    <View style={[styles.column, { backgroundColor: getThemeValue(backgroundColor, "colors.background") }, space, insets]}>
      {picture ? (
        <Image source={{ uri: picture }} resizeMode="contain" style={styles.illustration} />
      ) : (
        <View style={[styles.circle, { backgroundColor: getThemeValue(circleColor, "#E2E2E2") }]}>
          <Ionicons name={iconName} size={clamp(iconSize, 32, 120, 82)} color={getThemeValue(iconColor, "colors.primary")} />
        </View>
      )}
      <Text
        allowFontScaling={fontScaling}
        accessibilityRole="header"
        style={[styles.title, { color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 17.5, weight: "700" }, titleTypography)]}
      >
        {textOr(title, DEFAULTS.title)}
      </Text>
      {number && showOrderNumber !== false ? (
        <Text allowFontScaling={fontScaling} style={[styles.orderNumber, { color: getThemeValue(orderNumberColor, "#707070") }, text("body", { size: 14, weight: "600" })]}>
          {`${textOr(orderNumberPrefix, DEFAULTS.orderNumberPrefix)}${number}`}
        </Text>
      ) : null}
      <Text
        allowFontScaling={fontScaling}
        style={[styles.message, { color: getThemeValue(messageColor, "#707070") }, text("body", { size: 14, lineHeight: 22 }, messageTypography)]}
      >
        {message}
      </Text>
      {showViewOrders === true && onViewOrders ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={viewOrdersWords}
          onPress={onViewOrders}
          style={({ pressed }) => [styles.viewOrders, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[styles.underlined, { color: getThemeValue(viewOrdersColor, "colors.onBackground") }, text("body", { size: 14 })]}>
            {viewOrdersWords}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={continueWords}
        onPress={onContinue}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: getThemeValue(buttonColor, "colors.primary"),
            borderRadius: clamp(buttonRadius, 0, 24, 8),
            // Anything but the other choice (a bad publish included) is the full width.
            width: buttonWidth === "80%" ? "80%" : "100%",
          },
          pressed && styles.pressed,
        ]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(buttonTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
          {continueWords}
        </Text>
      </Pressable>
      {/* Last, so it falls over the column; it takes no touches. */}
      {showConfetti === true && reduceMotion === false ? <Confetti count={CONFETTI_PIECES} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, alignItems: "center", justifyContent: "center" },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: "center", justifyContent: "center" },
  illustration: { width: "100%", aspectRatio: 2 },
  title: { marginTop: 24, textAlign: "center" },
  orderNumber: { marginTop: 6, textAlign: "center" },
  message: { marginTop: 10, textAlign: "center" },
  viewOrders: { marginTop: 12, minHeight: 44, paddingHorizontal: 12, justifyContent: "center" },
  underlined: { textDecorationLine: "underline" },
  button: { marginTop: 28, maxWidth: 340, height: 46, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8 },
});
