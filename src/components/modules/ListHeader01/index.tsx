import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface ListHeader01Props {
  llPath?: string;
  /** The screen shows this heading now (default). False: nothing renders, e.g. "Live now" with no show on air. */
  visible?: boolean;
  /** How many items the list holds. The count is hidden while unknown. */
  count?: number | null;

  /** The list's name, e.g. "Favorites". */
  title?: TText;
  /** `{count}` becomes the number of items, e.g. "{count} saved". */
  countLabel?: TText;
  showCount?: TBoolean;
  /** A line under the title, e.g. "Watch a sale back and shop everything the host held up." Empty: no line. */
  subtitle?: TText;

  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  countColor?: TColor;
  countTypography?: TTypography;
  /** Default: grey, #707070. */
  subtitleColor?: TColor;
  subtitleTypography?: TTypography;
  /** Space between the title and the line under it, 0–16 (default 4). */
  subtitleGap?: TNumber;
  /** Padding and margin. Default: 10.5 above and below, 14 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = { title: "", countLabel: "{count}", subtitle: "", subtitleGap: 4 };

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
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * A list's name and, on the right, how many items it holds: "Favorites · 3 saved". An optional line
 * under the name says what the list is.
 */
export default function ListHeader01({
  visible = true,
  count,
  title = DEFAULTS.title,
  countLabel = DEFAULTS.countLabel,
  showCount = true,
  subtitle = DEFAULTS.subtitle,
  titleColor,
  titleTypography,
  countColor,
  countTypography,
  subtitleColor,
  subtitleTypography,
  subtitleGap = DEFAULTS.subtitleGap,
  spacing,
}: ListHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const counted = showCount && typeof count === "number" ? countLabel.split("{count}").join(String(count)) : "";
  // Words only: a publish that sent spaces, or something that isn't words, draws no line.
  const subtitleShown = typeof subtitle === "string" && subtitle.trim() !== "";
  if (!visible || (!title && !counted && !subtitleShown)) return null;

  return (
    // The line under the title sits close to it: one heading, two lines.
    <View style={[{ gap: clamp(subtitleGap, 0, 16, DEFAULTS.subtitleGap) }, spacingStyle(spacing, SPACING)]}>
      {title || counted ? (
        <View style={styles.row}>
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            style={[styles.title, { color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
          >
            {title}
          </Text>
          {counted ? (
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(countColor, "#707070") }, text("body", { size: 12.25 }, countTypography)]}>{counted}</Text>
          ) : null}
        </View>
      ) : null}
      {subtitleShown ? (
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(subtitleColor, "#707070") }, text("body", { size: 13, lineHeight: 18 }, subtitleTypography)]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  title: { flex: 1 },
});
