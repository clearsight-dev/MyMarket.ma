import type { TBoolean, TColor, TEnum, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface AnnouncementBar01Props {
  llPath?: string;
  message?: TText;
  hide?: TBoolean;
  backgroundColor?: TColor;
  textColor?: TColor;
  messageTypography?: TTypography;
  /** The PM's "Max Lines" list: "0" = no truncation; at most "3". */
  numberOfLines?: TEnum<"0" | "1" | "2" | "3">;
  textAlign?: TEnum<"left" | "center">;
  /** Padding and margin of the bar. Default: 10.5 above and below, 14 at the sides. */
  spacing?: TSpacing;
  onPress?: () => void;
}

const SPACING: TSpacing = { paddingTop: 10.5, paddingRight: 14, paddingBottom: 10.5, paddingLeft: 14 };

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

/**
 * A full-width strip of copy. Decorative unless `onPress` is given: then the whole strip is one
 * button. Without it the strip is a plain view, so screen readers read the message and never call
 * it a dimmed button.
 */
export default function AnnouncementBar01({
  message = "",
  hide = false,
  backgroundColor = "colors.primary",
  textColor = "colors.onPrimary",
  messageTypography,
  numberOfLines = "0",
  textAlign = "center",
  spacing,
  onPress,
}: AnnouncementBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide || !message.trim()) return null;
  // The list sends words ("2"); a stale publish may still send a number. Either way, 0 to 3.
  const lines = Math.round(clamp(numberOfLines, 0, 3, 0));
  const barStyle = [spacingStyle(spacing, SPACING), { backgroundColor: getThemeValue(backgroundColor) }];
  const messageText = (
    <Text
      allowFontScaling={fontScaling}
      numberOfLines={lines || undefined}
      style={[
        { color: getThemeValue(textColor), textAlign: textAlign === "left" ? "left" : "center" },
        text("body", { size: 14, weight: "500", lineHeight: 21 }, messageTypography),
      ]}
    >
      {message}
    </Text>
  );

  if (!onPress) return <View style={barStyle}>{messageText}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={barStyle}>
      {messageText}
    </Pressable>
  );
}
