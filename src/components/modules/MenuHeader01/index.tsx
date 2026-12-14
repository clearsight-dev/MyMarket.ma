import type { TColor, TEnum, TSpacing, TText, TTypography } from "@tiledev/types";
import { Text } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface MenuHeader01Props {
  llPath?: string;
  title?: TText;
  align?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  textColor?: TColor;
  titleTypography?: TTypography;
  /** Padding and margin around the heading. Default: 24 above, 8 below, 16 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = { title: "" };

const SPACING: TSpacing = { paddingTop: 24, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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

/** A heading over a group of menu rows ("Account", "Settings", "Links"). Renders nothing without a title. */
export default function MenuHeader01({
  title = DEFAULTS.title,
  align = "left",
  textColor,
  titleTypography,
  spacing,
}: MenuHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!title) return <EmptyTilePlaceholder tileName="MenuHeader01" height={48} message="Add a heading in the dashboard" />;
  return (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        spacingStyle(spacing, SPACING),
        { color: getThemeValue(textColor, "colors.onBackground"), textAlign: align === "center" ? "center" : "left" },
        text("subheading", { size: 15.75, weight: "700" }, titleTypography),
      ]}
    >
      {title}
    </Text>
  );
}
