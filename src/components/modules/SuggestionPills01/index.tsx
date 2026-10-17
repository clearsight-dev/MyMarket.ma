import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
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
  /** Each pill's fill. Default: none. */
  pillColor?: TColor;
  /** Each pill's outline, when it has one. Default: "colors.border". */
  pillBorderColor?: TColor;
  /** Each pill's outline: `0` (none, the default), `hairline` (one pixel) or `1` (1pt). */
  pillBorderWidth?: TEnum<"0" | "hairline" | "1">;
  /** 0–24 (default 0, square). */
  pillCornerRadius?: TNumber;
  /** Padding and margin of each pill. Default: 6 above and below, 8 at the sides. */
  pillSpacing?: TSpacing;
  /** Between the pills, 0–16 (default 0). */
  pillGap?: TNumber;
  /** The chosen pill's fill and outline. Default: "colors.text". */
  selectedPillColor?: TColor;
  /** The chosen pill's words and icon. Default: "colors.background". */
  selectedLabelColor?: TColor;

  /** The collection on screen, by its handle: its pill is drawn chosen, and isn't a link. Default: none. */
  selectedHandle?: string;
  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { title: "", icon: "trending-up" };

const SPACING: TSpacing = { marginTop: 16 };

const PILL_SPACING: TSpacing = { paddingTop: 6, paddingRight: 8, paddingBottom: 6, paddingLeft: 8 };

const PILL_BORDER_WIDTHS: Record<string, number> = { "0": 0, hairline: StyleSheet.hairlineWidth, "1": 1 };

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

/** A number from the Live Layer within its field's range; a word or nothing is the fallback. */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/**
 * A sideways row of word pills under an optional heading, each with an icon before its words, as a
 * search page's "Shop by category". A tap reports the pill's collection and the screen opens it. The
 * pill of the collection on screen (`selectedHandle`) is drawn filled and isn't a link. A pill without
 * words or a collection is left out; with none left the tile draws nothing.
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
  pillColor,
  pillBorderColor = "colors.border",
  pillBorderWidth = "0",
  pillCornerRadius,
  pillSpacing,
  pillGap,
  selectedPillColor = "colors.text",
  selectedLabelColor = "colors.background",
  selectedHandle,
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
  const colors = {
    title: getThemeValue(titleColor),
    label: getThemeValue(labelColor),
    icon: getThemeValue(iconColor),
    // An emptied fill is none.
    pill: typeof pillColor === "string" && pillColor.trim() ? getThemeValue(pillColor) : undefined,
    pillBorder: getThemeValue(pillBorderColor),
    selectedPill: getThemeValue(selectedPillColor),
    selectedLabel: getThemeValue(selectedLabelColor),
  };
  const chosenHandle = typeof selectedHandle === "string" ? selectedHandle.trim() : "";
  const borderWidth = PILL_BORDER_WIDTHS[String(pillBorderWidth)] ?? 0;
  const pillLook = [
    styles.pill,
    spacingStyle(pillSpacing, PILL_SPACING),
    {
      maxWidth: Math.round(screenWidth * PILL_MAX_WIDTH_FRACTION),
      borderRadius: numberInRange(pillCornerRadius, 0, 24, 0),
      borderWidth,
    },
  ];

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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.row, { gap: numberInRange(pillGap, 0, 16, 0) }]}
      >
        {pills.map((pill) => {
          const chosen = !!chosenHandle && pill.handle === chosenHandle;
          const inside = (
            <>
              {showIcon ? <Ionicons name={iconName} size={16} color={chosen ? colors.selectedLabel : colors.icon} /> : null}
              {/* Shrinks only when the cap bites, so a pill is as wide as its words until then. */}
              <View style={styles.labelBox}>
                <Text
                  allowFontScaling={fontScaling}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[{ color: chosen ? colors.selectedLabel : colors.label }, text("body", { size: 17 }, labelTypography)]}
                >
                  {pill.words}
                </Text>
              </View>
            </>
          );
          // The collection on screen: filled, its outline the fill's colour so it keeps its size, and not a link.
          return chosen ? (
            <View
              key={pill.handle}
              accessible
              accessibilityLabel={pill.words}
              accessibilityState={{ selected: true }}
              style={[pillLook, { backgroundColor: colors.selectedPill, borderColor: colors.selectedPill }]}
            >
              {inside}
            </View>
          ) : (
            <Pressable
              key={pill.handle}
              accessibilityRole="link"
              accessibilityLabel={pill.words}
              onPress={() => onPress?.(pill.handle)}
              style={({ pressed }) => [
                pillLook,
                colors.pill ? { backgroundColor: colors.pill } : null,
                borderWidth ? { borderColor: colors.pillBorder } : null,
                pressed && styles.pressed,
              ]}
            >
              {inside}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: 16, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4 },
  labelBox: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
});
