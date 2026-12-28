import type { TBoolean, TColor, TNumber, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface CollectionBanner01Props {
  llPath?: string;
  /** Default: off. */
  hide?: TBoolean;
  /** The collection's name. Empty: no banner. */
  title?: string;
  /** The store's words about the collection. Empty: no banner, as the page's bar has the name already. */
  description?: string;
  /** The description, with the round badge before it. Default: on. */
  showDescription?: TBoolean;
  /** Lines of the description, 1–4 (default 2). */
  descriptionLines?: TNumber;
  /** In the round badge; empty: none. Default: "%". */
  badgeText?: TText;
  /** Default: the theme's primary. */
  backgroundColor?: TColor;
  /** Default: the theme's onPrimary. */
  textColor?: TColor;
  /** 0–24 (default 12). */
  cornerRadius?: TNumber;
  /** Over the default: heading, size 20. */
  titleTypography?: TTypography;
  /** Over the default: body, size 13. */
  descriptionTypography?: TTypography;
}

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** The collection's name, and what the store says of it, on a coloured card over its products. */
export default function CollectionBanner01({
  hide = false,
  title = "",
  description = "",
  showDescription = true,
  descriptionLines,
  badgeText = "%",
  backgroundColor,
  textColor,
  cornerRadius,
  titleTypography,
  descriptionTypography,
}: CollectionBanner01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide === true || !title || !description?.trim()) return null;
  const ink = getThemeValue(textColor, "colors.onPrimary");
  return (
    <View style={[styles.card, { backgroundColor: getThemeValue(backgroundColor, "colors.primary"), borderRadius: numberInRange(cornerRadius, 0, 24, 12) }]}>
      <Text accessibilityRole="header" allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: ink }, text("heading", { size: 20, lineHeight: 26, weight: "700" }, titleTypography)]}>
        {title}
      </Text>
      {showDescription !== false ? (
        <View style={styles.line}>
          {badgeText ? (
            <View style={styles.badge}>
              <Text allowFontScaling={fontScaling} style={[{ color: ink }, text("body", { size: 13, weight: "700" })]}>{badgeText}</Text>
            </View>
          ) : null}
          <Text allowFontScaling={fontScaling} numberOfLines={Math.round(numberInRange(descriptionLines, 1, 4, 2))} style={[styles.description, { color: ink }, text("body", { size: 13, lineHeight: 18 }, descriptionTypography)]}>
            {description}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 8, paddingHorizontal: 16, paddingVertical: 14 },
  line: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  badge: { width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.19)", alignItems: "center", justifyContent: "center" },
  description: { flex: 1, opacity: 0.87 },
});
