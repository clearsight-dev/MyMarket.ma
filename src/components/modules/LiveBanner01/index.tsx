import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface LiveBanner01Props {
  llPath?: string;
  visible?: boolean;
  hide?: TBoolean;
  /**
   * `card` (the default): a rounded gradient card with a camera, the title and the message, and the ✕.
   * `strip`: a full-width bar in `fromColor` with the title only: no camera, message, ✕ or corners.
   */
  layout?: TEnum<"card" | "strip">;
  /** The words' alignment. Default: left on a card, centred on a strip. */
  textAlign?: TEnum<"left" | "center">;
  /**
   * Padding inside the banner's colour and margin outside it, per side, over the layout's own: a card
   * is 12 in from the screen's sides with 12 round its words; a strip 8 round its words.
   */
  spacing?: TSpacing;
  /** Show the ✕ so the shopper can dismiss the banner for this show. */
  dismissible?: TBoolean;
  title?: TText;
  message?: TText;
  dismissLabel?: TText;
  fromColor?: TColor;
  toColor?: TColor;
  textColor?: TColor;
  /** The ✕ on the dismiss button. */
  dismissIconColor?: TColor;
  /** The circle behind the ✕. */
  dismissButtonColor?: TColor;
  titleTypography?: TTypography;
  messageTypography?: TTypography;
  /** Corner radius, 0–20. */
  radius?: TNumber;
  onPress?: () => void;
  onDismiss?: () => void;
}

/** A card: 12 in from the screen's sides, 12 round its words (36 on the right, the ✕'s room, when it has one). */
const CARD_SPACING: TSpacing = { marginLeft: 12, marginRight: 12, paddingTop: 12, paddingBottom: 12, paddingLeft: 12, paddingRight: 12 };
/** A strip: the screen's full width, 8 round its words. */
const STRIP_SPACING: TSpacing = { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 };

const DEFAULTS = {
  title: "We are live now!",
  message: "Join us now for a live shopping experience.",
  dismissLabel: "Dismiss live banner",
};

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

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

/** The margin sides of a spacing box (outside the banner's colour), and the padding sides (inside it). */
function splitSpacing(box: TSpacing) {
  const { marginTop, marginRight, marginBottom, marginLeft, ...padding } = box;
  return { margin: { marginTop, marginRight, marginBottom, marginLeft }, padding };
}

/** "We are live now!" — shown while a show is on air. Dismissal is the caller's state. */
export default function LiveBanner01({
  visible = false,
  hide = false,
  layout = "card",
  textAlign,
  spacing,
  dismissible = true,
  title = DEFAULTS.title,
  message = DEFAULTS.message,
  dismissLabel = DEFAULTS.dismissLabel,
  fromColor = "#c8202b",
  toColor = "#e8555f",
  textColor = "#ffffff",
  dismissIconColor = "#fff",
  dismissButtonColor = "#00000055",
  titleTypography,
  messageTypography,
  radius = 10,
  onPress,
  onDismiss,
}: LiveBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide) return null;
  if (!visible) return <EmptyTilePlaceholder tileName="LiveBanner01" height={72} message="Shows while a live show is on" />;
  const colors = {
    text: getThemeValue(textColor),
  };

  if (layout === "strip") {
    const { margin, padding } = splitSpacing(spacingStyle(spacing, STRIP_SPACING));
    return (
      <View style={margin}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={onPress}
          style={[padding, { backgroundColor: getThemeValue(fromColor) }]}
        >
          <Text
            allowFontScaling={fontScaling}
            style={[{ color: colors.text, textAlign: textAlign === "left" ? "left" : "center" }, text("heading", { size: 16, weight: "700" }, titleTypography)]}
          >
            {title}
          </Text>
        </Pressable>
      </View>
    );
  }

  const { margin, padding } = splitSpacing(spacingStyle(spacing, { ...CARD_SPACING, paddingRight: dismissible ? 36 : 12 }));
  const align = textAlign === "center" ? "center" : "left";
  return (
    <View style={margin}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title} ${message}`} onPress={onPress}>
        <LinearGradient
          colors={[getThemeValue(fromColor), getThemeValue(toColor)]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.banner, padding, { borderRadius: clamp(radius, 0, 20, 10) }]}
        >
          <Ionicons name="videocam" size={24} color={colors.text} />
          <View style={styles.copy}>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.text, textAlign: align }, text("heading", { size: 16, weight: "700" }, titleTypography)]}>{title}</Text>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.text, textAlign: align }, text("body", { size: 14 }, messageTypography)]}>{message}</Text>
          </View>
        </LinearGradient>
      </Pressable>
      {/* A sibling, not a child, so VoiceOver can reach it. */}
      {dismissible ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
          hitSlop={8}
          onPress={onDismiss}
          style={[styles.dismiss, { backgroundColor: getThemeValue(dismissButtonColor) }]}
        >
          <Ionicons name="close" size={15} color={getThemeValue(dismissIconColor)} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  copy: { flex: 1 },
  dismiss: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
