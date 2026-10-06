import type { TColor, TList, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

/** One sale the host closed, as the room announced it. */
export interface LiveSoldChip {
  id: string;
  /** How many were sold. */
  quantity: number;
  productName: string;
  /** The lot's number ("104"), when the room's announcement carried one. */
  lotNumber?: string | null;
}

export interface LiveSoldChips01Props {
  llPath?: string;
  /** The screen shows the chips now. Nothing renders otherwise, or with no sales to show. */
  visible?: boolean;
  /** The sales the room has just announced, oldest first. Each goes away on its own after a few seconds. */
  chips?: TList<LiveSoldChip>;

  /** A sale with a lot number. `{lotNumber}` becomes the number. */
  soldWithLotLabel?: TText;
  /** The count before the product's name on a sale without a lot number. `{quantity}` becomes how many. */
  countLabel?: TText;

  chipColor?: TColor;
  textColor?: TColor;
  /** The count on a sale without a lot number. */
  countColor?: TColor;
  textTypography?: TTypography;
  /** Padding and margin around the chips. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  soldWithLotLabel: "Sold {lotNumber}",
  countLabel: "{quantity} SOLD",
};

const SPACING: TSpacing = { paddingRight: 12, paddingLeft: 12 };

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

/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);

/**
 * "Just sold": the sales the host closes on a live show, as chips over the video (Freckled Poppy's and
 * old Amore's sold chips). A sale with a lot number reads "Sold 104", the words a shopper comments to buy
 * it; one without reads "2 SOLD", then the product's name. The session drops each chip after a few
 * seconds, so the tile only draws what it is given. Old Amore's look: dark pills (the page's ink), the
 * count in the light colour and the product's name at 75%, at most three quarters of the width.
 */
export default function LiveSoldChips01({
  visible = true,
  chips = [],
  soldWithLotLabel = DEFAULTS.soldWithLotLabel,
  countLabel = DEFAULTS.countLabel,
  chipColor = "colors.text",
  textColor = "colors.background",
  countColor = "colors.background",
  textTypography,
  spacing,
}: LiveSoldChips01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible || chips.length === 0) return null;
  const chipFill = getThemeValue(colorOr(chipColor, "colors.text"));
  const ink = getThemeValue(colorOr(textColor, "colors.background"));
  // The product's name held back, so the count reads first (old Amore's, in place of production's gold).
  const nameInk = withAlpha(ink, 0.75);
  const words = text("body", { size: 13, weight: "600" }, textTypography);

  return (
    <View style={[styles.stack, spacingStyle(spacing, SPACING)]}>
      {chips.map((chip) => (
        <View key={chip.id} style={[styles.chip, { backgroundColor: chipFill }]}>
          {chip.lotNumber ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: ink }, words, styles.bold]}>
              {fill(wordsOr(soldWithLotLabel, DEFAULTS.soldWithLotLabel), { lotNumber: chip.lotNumber })}
            </Text>
          ) : (
            <>
              <Text allowFontScaling={fontScaling} style={[styles.count, { color: getThemeValue(colorOr(countColor, "colors.background")) }, words, styles.bold]}>
                {fill(wordsOr(countLabel, DEFAULTS.countLabel), { quantity: String(chip.quantity) })}
              </Text>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.name, { color: nameInk }, words]}>
                {chip.productName}
              </Text>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { alignItems: "flex-start", gap: 6 },
  // Old Amore's chip: at most three quarters of the width.
  chip: { maxWidth: "75%", flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  count: { flexShrink: 0 },
  bold: { fontWeight: "700" },
  name: { flexShrink: 1 },
});
