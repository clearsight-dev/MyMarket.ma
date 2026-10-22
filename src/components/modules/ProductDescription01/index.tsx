import { Ionicons } from "@expo/vector-icons";
import type { DescriptionBlock } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductDescription01Props {
  llPath?: string;
  /** Paragraphs and bullets: `useProductPage().description.blocks` / `parseDescriptionHtml` (sdk-shopify). */
  blocks?: DescriptionBlock[];
  /**
   * `open` (the default): the description itself, always shown. `accordion`: a closed row (an icon, the
   * title and a chevron between two hairlines) that opens to the description when tapped, and closes again.
   */
  layout?: TEnum<"open" | "accordion">;
  /** The accordion's row: its words, and for screen readers the button's name. Emptied, it keeps its default. */
  accordionTitle?: TText;
  /** The icon before the accordion's title. An Ionicons name; a name Ionicons doesn't have draws the default. */
  accordionIcon?: TText;
  showAccordionIcon?: TBoolean;
  /** The accordion starts open, its description shown, when the page opens; a tap still closes it. Default: off. */
  accordionStartsOpen?: TBoolean;
  /** The words, and the accordion's title and icons. Default: the theme's onBackground. */
  textColor?: TColor;
  bodyTypography?: TTypography;
  /** The accordion's title. */
  accordionTitleTypography?: TTypography;
  /** The accordion's hairlines, above and below it. Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** Gap between blocks, 4–24. */
  blockGap?: TNumber;
  bulletGlyph?: TText;
  /** Padding and margin. Default: 16 above and at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  bulletGlyph: "•",
  accordionTitle: "Description",
  accordionIcon: "document-text-outline" as IconName,
};

const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingLeft: 16 };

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

/** An icon the app can draw, else the tile's own. */
const iconOr = (name: unknown, fallback: IconName) =>
  (typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? name : fallback) as IconName;

/**
 * The PDP's rich description: paragraphs and bullets with their bold runs (the "Details:" /
 * "Fit:" labels), as nested Text so a weight can change inside one paragraph.
 *
 * `layout: "accordion"` folds it under one row (icon, title, chevron, a hairline above and below),
 * closed when the page opens (or open, with `accordionStartsOpen`); a tap opens it and another closes
 * it. The row is a button that tells a screen reader whether it is open.
 */
export default function ProductDescription01({
  blocks = [],
  layout = "open",
  accordionTitle,
  accordionIcon,
  showAccordionIcon = true,
  accordionStartsOpen = false,
  textColor,
  bodyTypography,
  accordionTitleTypography,
  dividerColor,
  blockGap,
  bulletGlyph = DEFAULTS.bulletGlyph,
  spacing,
}: ProductDescription01Props) {
  const { getThemeValue, text, font, fontScaling } = useTheme();
  // How it starts; only a PM's "on" opens it (a bad publish keeps it closed, as before).
  const [open, setOpen] = useState(accordionStartsOpen === true);
  if (!blocks.length) return null;

  const colors = {
    text: getThemeValue(textColor, "colors.onBackground"),
  };
  const body = [{ color: colors.text }, text("body", { size: 14, lineHeight: 21 }, bodyTypography)];
  // A real bold needs the bold face by name: React Native synthesises fontWeight otherwise.
  const bold = font("body", "700");
  const gap = { gap: clamp(blockGap, 4, 24, 10) };

  const renderTextRuns = (block: DescriptionBlock) => (
    <Text allowFontScaling={fontScaling} style={body}>
      {block.spans.map((span, index) => (
        <Text allowFontScaling={fontScaling} key={index} style={span.bold ? bold : undefined}>
          {span.text}
        </Text>
      ))}
    </Text>
  );

  const description = blocks.map((block, index) =>
    block.bullet ? (
      // A row, not an inline "• ", so wrapped lines stay indented past the marker. The marker is
      // only drawn: a screen reader reads the bullet's text alone.
      <View key={index} style={styles.bulletRow}>
        <Text allowFontScaling={fontScaling} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={body}>
          {bulletGlyph}
        </Text>
        <View style={styles.bulletBody}>{renderTextRuns(block)}</View>
      </View>
    ) : (
      <View key={index}>{renderTextRuns(block)}</View>
    ),
  );

  if (layout !== "accordion") {
    return <View style={[gap, spacingStyle(spacing, SPACING)]}>{description}</View>;
  }

  const title = accordionTitle || DEFAULTS.accordionTitle;
  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <View style={[styles.accordion, { borderColor: getThemeValue(dividerColor, "#E2E2E2") }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((wasOpen) => !wasOpen)}
          style={({ pressed }) => [styles.accordionRow, pressed && styles.pressed]}
        >
          {showAccordionIcon !== false && <Ionicons name={iconOr(accordionIcon, DEFAULTS.accordionIcon)} size={22} color={colors.text} />}
          <Text allowFontScaling={fontScaling} style={[styles.accordionTitle, { color: colors.text }, text("body", { size: 14 }, accordionTitleTypography)]}>
            {title}
          </Text>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.text} />
        </Pressable>
        {open && <View style={[gap, styles.accordionBody]}>{description}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bulletRow: { flexDirection: "row", gap: 8, paddingLeft: 4 },
  bulletBody: { flex: 1 },
  accordion: { borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  accordionRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 18 },
  accordionTitle: { flex: 1 },
  accordionBody: { paddingBottom: 20 },
  pressed: { opacity: 0.6 },
});
