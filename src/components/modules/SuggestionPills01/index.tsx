import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TList, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTheme } from "@/core/providers";

/** The most pills drawn: they're laid out without recycling, so 15 at most (§6.4's list rule; the Live Layer field's `maxItems`). */
const MAX_ITEMS = 15;

/** One pill: words, and the collection a tap opens. */
export interface SuggestionPill {
  /** The pill's words. A pill without them is left out. */
  title: string;
  /** The collection the pill opens, by its Shopify handle. A pill without one is left out. */
  collectionHandle: string;
}

export interface SuggestionPills01Props {
  llPath?: string;
  /** The heading above the pills. Empty shows no heading. */
  title?: TText;
  /** Default: on. */
  showTitle?: TBoolean;
  /** Default: off. */
  hide?: TBoolean;
  /** The pills, in order. */
  items?: TList<SuggestionPill>;
  /** The icon before each pill's words (Ionicons). Default: "trending-up". */
  icon?: TText;
  /** Default: on. */
  showIcon?: TBoolean;

  /** Default: "colors.text". */
  titleColor?: TColor;
  /** Over the default: heading, size 17.5, semibold. */
  titleTypography?: TTypography;
  /** Default: "colors.text". */
  labelColor?: TColor;
  /** Over the default: body, size 17. */
  labelTypography?: TTypography;
  /** Default: "colors.text". */
  iconColor?: TColor;
  /** Padding and margin of the section. Default: 16 above. */
  spacing?: TSpacing;

  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { title: "", icon: "trending-up" };

const SPACING: TSpacing = { marginTop: 16 };

/** A pill is at most this share of the screen; longer words end in "…". */
const PILL_MAX_WIDTH_FRACTION = 0.72;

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

/**
 * A sideways row of word pills under an optional heading, each with an icon before its words, as a
 * search page's "Shop by category". A tap reports the pill's collection and the screen opens it. A
 * pill without words or a collection is left out; with none left the tile draws nothing.
 */
export default function SuggestionPills01({
  title = DEFAULTS.title,
  showTitle = true,
  hide = false,
  items = [],
  icon = DEFAULTS.icon,
  showIcon = true,
  titleColor = "colors.text",
  titleTypography,
  labelColor = "colors.text",
  labelTypography,
  iconColor = "colors.text",
  spacing,
  onPress,
}: SuggestionPills01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const pills = (Array.isArray(items) ? items : []).flatMap((item) => {
    const handle = typeof item?.collectionHandle === "string" ? item.collectionHandle.trim() : "";
    const words = typeof item?.title === "string" ? item.title.trim() : "";
    return handle && words ? [{ handle, words }] : [];
  }).slice(0, MAX_ITEMS);
  if (hide || pills.length === 0) return null;

  const headingShown = showTitle && typeof title === "string" && !!title.trim();
  const iconName = (typeof icon === "string" && icon.trim() ? icon.trim() : DEFAULTS.icon) as keyof typeof Ionicons.glyphMap;
  const colors = { title: getThemeValue(titleColor), label: getThemeValue(labelColor), icon: getThemeValue(iconColor) };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {headingShown ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[styles.heading, { color: colors.title }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
        >
          {title}
        </Text>
      ) : null}
      {/* "handled": with the search field's keyboard up, the first tap opens the pill rather than only
          closing the keyboard. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
        {pills.map((pill) => (
          <Pressable
            key={pill.handle}
            accessibilityRole="link"
            accessibilityLabel={pill.words}
            onPress={() => onPress?.(pill.handle)}
            style={({ pressed }) => [styles.pill, { maxWidth: Math.round(screenWidth * PILL_MAX_WIDTH_FRACTION) }, pressed && styles.pressed]}
          >
            {showIcon ? <Ionicons name={iconName} size={16} color={colors.icon} /> : null}
            {/* Shrinks only when the cap bites, so a pill is as wide as its words until then. */}
            <View style={styles.labelBox}>
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[{ color: colors.label }, text("body", { size: 17 }, labelTypography)]}
              >
                {pill.words}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: 16, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6, paddingHorizontal: 8 },
  labelBox: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
