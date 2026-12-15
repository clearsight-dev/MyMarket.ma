import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { formatMoney, type Money } from "@tiledev/sdk-shopify";
import { Fragment, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface FreeShippingBar01Props {
  llPath?: string;
  /** The Cart hides the bar: an empty cart, or the 24-hour window not yet read. Nothing renders. */
  hidden?: boolean;
  /** The PM's switch for the whole bar: opt-in, only a real true shows it. Default: off. */
  show?: TBoolean;
  /** What an order must come to for free shipping, in dollars, 1–1000. Anything else counts as 75. */
  threshold?: TNumber;
  /** What the order counts toward the threshold (the cart's subtotal less its order discounts); null when unknown. */
  amount?: Money | null;
  /** The PM's switch for the 24-hour window. Default: off, and the Cart then reads no tags and the window never shows. */
  windowEnabled?: TBoolean;
  /** The Cart says the shopper is in the 24-hour window after an order (tagged): the window words and a full bar at any amount. */
  inWindow?: boolean;
  /** The words in the 24-hour window after an order (drawn from SUP-947). `**…**` is bold. */
  copyWindow?: TText;
  /** The words under the threshold. `{amount}` is the amount left; `**…**` is bold. */
  copyUnder?: TText;
  /** The words at or over the threshold. `**…**` is bold. */
  copyReached?: TText;
  textColor?: TColor;
  boldColor?: TColor;
  trackColor?: TColor;
  fillColor?: TColor;
  reachedFillColor?: TColor;
  backgroundColor?: TColor;
  typography?: TTypography;
  /** The bar's height in points, 2–12. Anything else counts as 8. */
  barHeight?: TNumber;
  spacing?: TSpacing;
}

/** The default words: the website's for the threshold states; `**…**` is bold. */
export const COPY_DEFAULTS = {
  window: "**Free shipping** on everything you add for 24 hours after your order",
  under: "Spend **{amount}** more for **free shipping**!",
  reached: "Your order is eligible for free shipping!",
};

const DEFAULT_THRESHOLD = 75;
const LOWEST_THRESHOLD = 1;
const HIGHEST_THRESHOLD = 1000;
const DEFAULT_BAR_HEIGHT = 8;
const LOWEST_BAR_HEIGHT = 2;
const HIGHEST_BAR_HEIGHT = 12;
/** How long the fill takes to move to a new amount. */
export const FILL_MS = 300;

const SPACING: TSpacing = {
  paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0,
  marginTop: 12, marginRight: 16, marginBottom: 4, marginLeft: 16,
};

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/** A number the PM set when it is one within range; otherwise the default. Never clamped. */
function inRangeOr(value: unknown, lowest: number, highest: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= lowest && asNumber <= highest
    ? asNumber
    : fallback;
}

/** The PM's spacing over this tile's own, side by side; a side that isn't a number of 0 or more keeps the default. */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * The fill's width, as a percent of the track: it starts where the bar first draws and moves over FILL_MS
 * when the amount changes, or at once under reduce-motion.
 */
function useFillPercent(percent: number) {
  const reduceMotion = useReduceMotion();
  const value = useRef(new Animated.Value(percent)).current;
  const drawn = useRef(percent);
  useEffect(() => {
    if (drawn.current === percent) return;
    drawn.current = percent;
    if (reduceMotion) {
      value.setValue(percent);
      return;
    }
    const animation = Animated.timing(value, { toValue: percent, duration: FILL_MS, useNativeDriver: false });
    animation.start();
    return () => {
      // Stopped part-way (the amount moved again, or reduce-motion flipped): land on the target, never stick.
      animation.stop();
      value.setValue(drawn.current);
    };
  }, [percent, reduceMotion, value]);
  return value.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] });
}

/**
 * The free-shipping bar for the top of the Cart: how far the order is from the threshold. Under it, the
 * amount left in words above a part-filled rounded bar; at or over it, the reached words and a full bar.
 * The screen passes the amount (the subtotal less order discounts, so pre-orders count in
 * full); the tile owns the threshold and its fallback, the boundary, the words and the look.
 */
export default function FreeShippingBar01({ hidden = false, show = false, threshold = 75, windowEnabled = false, barHeight = 8, amount, ...look }: FreeShippingBar01Props) {
  if (hidden || show !== true || !amount) return null;
  const haveCents = Math.round(Number(amount.amount) * 100);
  if (!Number.isFinite(haveCents)) return null;
  return <Bar {...look} threshold={threshold} barHeight={barHeight} amount={amount} haveCents={haveCents} inWindow={windowEnabled === true && look.inWindow === true} />;
}

function Bar({
  threshold,
  amount,
  haveCents,
  inWindow,
  copyWindow,
  copyUnder,
  copyReached,
  textColor,
  boldColor,
  trackColor,
  fillColor,
  reachedFillColor,
  backgroundColor,
  typography,
  barHeight,
  spacing,
}: FreeShippingBar01Props & { amount: Money; haveCents: number }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const limitCents = Math.round(inRangeOr(threshold, LOWEST_THRESHOLD, HIGHEST_THRESHOLD, DEFAULT_THRESHOLD) * 100);
  const reached = haveCents >= limitCents;
  const percent = reached || inWindow ? 100 : Number((Math.max(0, haveCents / limitCents) * 100).toFixed(2));
  const width = useFillPercent(percent);

  const words = inWindow
    ? textOr(copyWindow, COPY_DEFAULTS.window)
    : reached
      ? textOr(copyReached, COPY_DEFAULTS.reached)
      : textOr(copyUnder, COPY_DEFAULTS.under)
        .split("{amount}")
        .join(formatMoney({ amount: ((limitCents - haveCents) / 100).toFixed(2), currencyCode: amount.currencyCode }));
  const color = getThemeValue(textColor, "colors.onBackground");
  const style = [{ color }, text("body", { size: 14 }, typography)];
  const fill = getThemeValue(fillColor, "colors.primary");
  const height = inRangeOr(barHeight, LOWEST_BAR_HEIGHT, HIGHEST_BAR_HEIGHT, DEFAULT_BAR_HEIGHT);
  const rounded = { height, borderRadius: height / 2 };

  return (
    <View
      testID="free-shipping-root"
      style={[styles.root, spacingStyle(spacing, SPACING), backgroundColor ? { backgroundColor: getThemeValue(backgroundColor) } : null]}
    >
      <Text allowFontScaling={fontScaling} style={style}>
        {words.split("**").map((run, index) =>
          index % 2 === 1 ? (
            <Text key={index} allowFontScaling={fontScaling} style={[style, styles.bold, { color: getThemeValue(boldColor, color) }]}>
              {run}
            </Text>
          ) : (
            <Fragment key={index}>{run}</Fragment>
          ),
        )}
      </Text>
      <View
        testID="free-shipping-bar"
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: reached || inWindow ? 100 : Math.floor(percent) }}
        style={[styles.track, rounded, { backgroundColor: getThemeValue(trackColor, "#E2E2E2") }]}
      >
        <Animated.View
          testID="free-shipping-fill"
          style={[styles.fill, rounded, { width, backgroundColor: reached ? getThemeValue(reachedFillColor, fill) : fill }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  bold: { fontWeight: "700" },
  track: { overflow: "hidden" },
  fill: { height: "100%" },
});
