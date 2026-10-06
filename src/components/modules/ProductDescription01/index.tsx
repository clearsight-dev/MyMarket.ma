import type { DescriptionBlock } from "@tiledev/sdk-shopify";
import type { TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface ProductDescription01Props {
  llPath?: string;
  /** Paragraphs and bullets: `useProductPage().description.blocks` / `parseDescriptionHtml` (sdk-shopify). */
  blocks?: DescriptionBlock[];
  textColor?: TColor;
  bodyTypography?: TTypography;
  /** Gap between blocks, 4–24. */
  blockGap?: TNumber;
  bulletGlyph?: TText;
  /** Padding and margin. Default: 16 above and at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = { bulletGlyph: "•" };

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

/**
 * The PDP's rich description: paragraphs and bullets with their bold runs (the "Details:" /
 * "Fit:" labels), as nested Text so a weight can change inside one paragraph.
 */
export default function ProductDescription01({
  blocks = [],
  textColor,
  bodyTypography,
  blockGap,
  bulletGlyph = DEFAULTS.bulletGlyph,
  spacing,
}: ProductDescription01Props) {
  const { getThemeValue, text, font, fontScaling } = useTheme();
  if (!blocks.length) return null;

  const colors = {
    text: getThemeValue(textColor ?? "colors.text"),
  };
  const body = [{ color: colors.text }, text("body", { size: 14, lineHeight: 21 }, bodyTypography)];
  // A real bold needs the bold face by name: React Native synthesises fontWeight otherwise.
  const bold = font("body", "700");

  const renderTextRuns = (block: DescriptionBlock) => (
    <Text allowFontScaling={fontScaling} style={body}>
      {block.spans.map((span, index) => (
        <Text allowFontScaling={fontScaling} key={index} style={span.bold ? bold : undefined}>
          {span.text}
        </Text>
      ))}
    </Text>
  );

  return (
    <View style={[{ gap: clamp(blockGap, 4, 24, 10) }, spacingStyle(spacing, SPACING)]}>
      {blocks.map((block, index) =>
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bulletRow: { flexDirection: "row", gap: 8, paddingLeft: 4 },
  bulletBody: { flex: 1 },
});
