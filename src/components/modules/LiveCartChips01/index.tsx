import { Ionicons } from "@expo/vector-icons";
import type { TColor, TList, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme, withAlpha } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/** One shopper's add to their cart, as the room announced it. */
export interface LiveCartChip {
  id: string;
  /** The shopper's first name, safe to show the room; none when the room doesn't know it. */
  name?: string | null;
  productTitle: string;
  /** The lot's number ("104"), when the shopper's app sent one. */
  lotNumber?: string | null;
}

export interface LiveCartChips01Props {
  llPath?: string;
  /** The screen shows the chips now. Nothing renders otherwise, or with no adds to show. */
  visible?: boolean;
  /** The adds the room has just announced, oldest first. Each goes away on its own after a few seconds. */
  chips?: TList<LiveCartChip>;

  /** An add with a lot number. `{lotNumber}` becomes the number. */
  addedWithLotLabel?: TText;
  /** Before the product, when the room knows who added it. `{name}` becomes the shopper's first name. */
  namedAddedLabel?: TText;
  /** Before the product, when it doesn't. */
  addedLabel?: TText;
  /** An Ionicons name: the icon at the start of each chip. */
  cartIcon?: TText;

  chipColor?: TColor;
  textColor?: TColor;
  /** The product's title, where the eye should land. */
  titleColor?: TColor;
  textTypography?: TTypography;
  /** Padding and margin around the chips. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  addedWithLotLabel: "Sold {lotNumber}",
  namedAddedLabel: "{name} added",
  addedLabel: "Added to cart",
  cartIcon: "cart" as IconName,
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
/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (value: unknown, fallback: IconName) =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? (value as IconName) : fallback;
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);

/**
 * "Added to cart": other shoppers' adds on a live show, as chips over the video, with a cart icon so
 * they read apart from the host's sales (Freckled Poppy's and old Amore's cart chips). An add with a lot
 * number reads "Sold 104", the words a shopper comments to buy it (Freckled Poppy's, DEL-3116); one
 * without names the shopper, by first name, and the product ("Jane added Brushed Knit Cardigan"), or
 * "Added to cart" and the product when the room doesn't know who. The shopper's own adds come back
 * from the room too. The session drops each chip after a few seconds. Old Amore's look: dark pills (the
 * page's ink), who added it at 75% of the light colour and the product in full, bold.
 */
export default function LiveCartChips01({
  visible = true,
  chips = [],
  addedWithLotLabel = DEFAULTS.addedWithLotLabel,
  namedAddedLabel = DEFAULTS.namedAddedLabel,
  addedLabel = DEFAULTS.addedLabel,
  cartIcon = DEFAULTS.cartIcon,
  chipColor = "colors.text",
  textColor = "colors.background",
  titleColor = "colors.background",
  textTypography,
  spacing,
}: LiveCartChips01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible || chips.length === 0) return null;
  const chipFill = getThemeValue(colorOr(chipColor, "colors.text"));
  const ink = getThemeValue(colorOr(textColor, "colors.background"));
  const titleInk = getThemeValue(colorOr(titleColor, "colors.background"));
  // Who added it, held back so the product reads first (old Amore's).
  const whoInk = withAlpha(ink, 0.75);
  const icon = iconOr(cartIcon, DEFAULTS.cartIcon);
  const words = text("body", { size: 13, lineHeight: 18, weight: "600" }, textTypography);

  return (
    <View style={[styles.stack, spacingStyle(spacing, SPACING)]}>
      {chips.map((chip) => (
        <View key={chip.id} style={[styles.chip, { backgroundColor: chipFill }]}>
          <Ionicons name={icon} size={12} color={ink} />
          {chip.lotNumber ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: titleInk }, words, styles.bold]}>
              {fill(wordsOr(addedWithLotLabel, DEFAULTS.addedWithLotLabel), { lotNumber: chip.lotNumber })}
            </Text>
          ) : (
            <>
              {/* The name never shrinks; the title takes the ellipsis, so the chip still says who and roughly what. */}
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.who, { color: whoInk }, words]}>
                {chip.name ? fill(wordsOr(namedAddedLabel, DEFAULTS.namedAddedLabel), { name: chip.name }) : wordsOr(addedLabel, DEFAULTS.addedLabel)}
              </Text>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.title, { color: titleInk }, words, styles.bold]}>
                {chip.productTitle}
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
  chip: { maxWidth: "75%", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  who: { flexShrink: 0 },
  title: { flexShrink: 1 },
  bold: { fontWeight: "700" },
});
