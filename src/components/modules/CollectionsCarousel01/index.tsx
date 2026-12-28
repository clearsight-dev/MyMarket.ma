import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TNumber, TShopifyCollectionList, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme, withAlpha } from "@/core/providers";

/** The most circles drawn: they're laid out without recycling, so 15 at most (§6.4's list rule; the Live Layer field's `max`). */
const MAX_ITEMS = 15;

export interface CollectionsCarousel01Props {
  llPath?: string;
  /** The heading above the row. Empty shows no heading. */
  title?: TText;
  /** Default: on. */
  showTitle?: TBoolean;
  /**
   * The circles, in order: collections the PM picked (the dashboard's collection list, 2026-10-18). A
   * circle shows its `title` and `image`, which start as the collection's and the PM can change, and opens
   * its `handle`. A circle without words or a handle is left out; one without an image is plain.
   */
  items?: TShopifyCollectionList;
  /** Each circle's width, 80–160 (default 125). */
  circleSize?: TNumber;

  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: heading, size 18, semibold. */
  titleTypography?: TTypography;
  /** The words on a circle. Default: the theme's background. */
  labelColor?: TColor;
  /** Over the default: body, size 12. */
  labelTypography?: TTypography;
  /** The pill behind the words. Default: the theme's onBackground at 29%, so the photo shows through. */
  pillColor?: TColor;
  /** Padding and margin of the row. Default: 16 above, below and at the left. */
  spacing?: TSpacing;

  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { title: "", circleSize: 125 };

const SPACING: TSpacing = { paddingTop: 16, paddingBottom: 16, paddingLeft: 16 };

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

/** A circle's width: 80–160, a number or a number in words; anything else is the default. */
function circleWidth(requested: unknown): number {
  const asNumber = typeof requested === "string" && requested.trim() !== "" ? Number(requested) : requested;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(160, Math.max(80, asNumber)) : DEFAULTS.circleSize;
}

/**
 * A sideways row of round collection photos, each with the collection's name in a see-through pill,
 * under an optional heading. A tap reports the circle's collection and the screen opens it. A circle
 * without words or a collection is left out; with none left the tile draws nothing.
 */
export default function CollectionsCarousel01({
  title = DEFAULTS.title,
  showTitle = true,
  items = [],
  circleSize,
  titleColor,
  titleTypography,
  labelColor,
  labelTypography,
  pillColor,
  spacing,
  onPress,
}: CollectionsCarousel01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const circles = (Array.isArray(items) ? items : []).flatMap((item) => {
    const handle = typeof item?.handle === "string" ? item.handle.trim() : "";
    const words = typeof item?.title === "string" ? item.title.trim() : "";
    return handle && words ? [{ handle, words, imageUrl: typeof item.image === "string" && item.image ? item.image : null }] : [];
  }).slice(0, MAX_ITEMS);
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (circles.length === 0) return <EmptyTilePlaceholder tileName="CollectionsCarousel01" height={140} />;

  const headingShown = showTitle && typeof title === "string" && !!title.trim();
  const size = circleWidth(circleSize);
  const colors = {
    title: getThemeValue(titleColor, "colors.onBackground"),
    label: getThemeValue(labelColor, "colors.background"),
    pill: getThemeValue(pillColor, withAlpha(getThemeValue("colors.onBackground"), 0.29)),
    placeholder: "#F1F1F1",
  };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {headingShown ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[styles.title, { color: colors.title }, text("heading", { size: 18, weight: "600", lineHeight: 27 }, titleTypography)]}
        >
          {title}
        </Text>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {circles.map((circle) => (
          <Pressable
            key={circle.handle}
            accessibilityRole="link"
            accessibilityLabel={circle.words}
            onPress={() => onPress?.(circle.handle)}
            style={({ pressed }) => [
              styles.circle,
              { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.placeholder },
              pressed && styles.pressed,
            ]}
          >
            {circle.imageUrl ? <Image source={{ uri: circle.imageUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
            {/* Its own box, so the pill's 90% is of the circle, not of the words. */}
            <View style={styles.pillHolder}>
              <View style={[styles.pill, { backgroundColor: colors.pill }]}>
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={2}
                  style={[styles.label, { color: colors.label }, text("body", { size: 12, lineHeight: 18 }, labelTypography)]}
                >
                  {circle.words}
                </Text>
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: 8, paddingRight: 10 },
  circle: { overflow: "hidden", marginRight: 16, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7 },
  pillHolder: { maxWidth: "90%" },
  pill: { borderRadius: 50, paddingVertical: 4, paddingHorizontal: 6 },
  label: { textAlign: "center" },
});
