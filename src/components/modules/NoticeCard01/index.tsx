import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface NoticeCard01Props {
  llPath?: string;
  /** The screen shows the card only while its notice applies (push refused in the phone's settings). */
  visible?: boolean;
  /** An Ionicons name; one Ionicons doesn't have, or none, draws the default. */
  icon?: TText;
  title?: TText;
  message?: TText;
  /** The link under the message. Empty: no link. */
  actionLabel?: TText;
  /** An arrow after the link's words. Default: on. */
  showActionArrow?: TBoolean;

  /** The panel. Default: soft grey, #F1F1F1. */
  backgroundColor?: TColor;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: body, size 16, semibold. */
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  messageColor?: TColor;
  /** Over the default: body, size 15. */
  messageTypography?: TTypography;
  /** Default: the theme's primary. */
  actionColor?: TColor;
  /** Over the default: body, size 15, semibold. */
  actionTypography?: TTypography;
  /** The panel's corner radius, 0–24 (default 12). */
  cornerRadius?: TNumber;
  /** Padding and margin of the card. Default: 20 above, 16 at the sides. */
  spacing?: TSpacing;

  onPressAction?: () => void;
}

const DEFAULTS = { icon: "notifications-off-outline", title: "", message: "", actionLabel: "" };

const SPACING: TSpacing = { marginTop: 20, marginLeft: 16, marginRight: 16 };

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
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * A notice on a soft panel: an icon, a title, a line of explanation and, if given, a link to act on
 * it ("Open Settings →"). The screen decides when it shows; a tap on the link reports to the screen.
 * With neither a title nor a message it draws nothing.
 */
export default function NoticeCard01({
  visible = false,
  icon = DEFAULTS.icon,
  title = DEFAULTS.title,
  message = DEFAULTS.message,
  actionLabel = DEFAULTS.actionLabel,
  showActionArrow = true,
  backgroundColor,
  iconColor,
  titleColor,
  titleTypography,
  messageColor,
  messageTypography,
  actionColor,
  actionTypography,
  cornerRadius,
  spacing,
  onPressAction,
}: NoticeCard01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const titleWords = typeof title === "string" ? title.trim() : "";
  const messageWords = typeof message === "string" ? message.trim() : "";
  if (!visible || (!titleWords && !messageWords)) return null;

  const iconName = (typeof icon === "string" && icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as keyof typeof Ionicons.glyphMap;
  const actionWords = typeof actionLabel === "string" ? actionLabel.trim() : "";

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: getThemeValue(backgroundColor, "#F1F1F1"), borderRadius: clamp(cornerRadius, 0, 24, 12) },
        spacingStyle(spacing, SPACING),
      ]}
    >
      <Ionicons name={iconName} size={22} color={getThemeValue(iconColor, "colors.onBackground")} />
      <View style={styles.body}>
        {titleWords ? (
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("body", { size: 16, weight: "600" }, titleTypography)]}>
            {titleWords}
          </Text>
        ) : null}
        {messageWords ? (
          <Text
            allowFontScaling={fontScaling}
            style={[{ color: getThemeValue(messageColor, "#707070") }, text("body", { size: 15, lineHeight: 23 }, messageTypography)]}
          >
            {messageWords}
          </Text>
        ) : null}
        {actionWords ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionWords}
            hitSlop={8}
            onPress={onPressAction}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(actionColor, "colors.primary") }, text("body", { size: 15, weight: "600" }, actionTypography)]}>
              {showActionArrow ? `${actionWords} →` : actionWords}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", gap: 12, padding: 16 },
  body: { flex: 1, gap: 6 },
  action: { marginTop: 4, alignSelf: "flex-start" },
  pressed: { opacity: 0.6 },
});
