import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useEffect, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** A run of a paragraph's words: bold or not, and a link when `href` is set. */
export type PageSpan = { text: string; bold: boolean; href?: string };
/** A paragraph or a bullet. */
export type PageText = { spans: PageSpan[]; bullet: boolean };
/** A piece of a page, in order: a paragraph or bullet, or a picture the page carries. */
export type PageBlock = { kind: "text"; block: PageText } | { kind: "image"; url: string; alt: string };

export interface PageAccordion01Props {
  llPath?: string;
  /** The row's words, and for screen readers the button's name. Empty: the tile draws nothing. */
  title?: TText;
  /** A Shopify page (Online Store → Pages) whose text and pictures open under the row, by its handle. */
  pageHandle?: TText;
  /** The words to show instead of a page, as HTML (paragraphs, bold, links). Wins over the page when set. */
  content?: TText;
  /** What opens under the row: the screen reads `pageHandle` or `content` into this. */
  blocks?: PageBlock[];
  /** The row starts open when the page opens; a tap still closes it. Default: off. */
  startsOpen?: TBoolean;
  hide?: TBoolean;
  /** The words, the title and the chevron. Default: the theme's onBackground. */
  textColor?: TColor;
  titleTypography?: TTypography;
  bodyTypography?: TTypography;
  /** The hairline under the row. Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** Gap between paragraphs and pictures, 4–24. */
  blockGap?: TNumber;
  /** Padding and margin. Default: 16 at the sides. */
  spacing?: TSpacing;
}

const SPACING: TSpacing = { paddingRight: 16, paddingLeft: 16 };

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/** The PM's spacing over the tile's own, side by side; a side that isn't a number of 0 or more keeps the default. */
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

/** A page's picture across the width, at its own proportions once its size is known (square until then). */
function PagePicture({ url, alt }: { url: string; alt: string }) {
  const [ratio, setRatio] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    // The callback form: react-native-web's getSize returns nothing, so a promise would crash the web preview.
    Image.getSize(
      url,
      (width, height) => {
        if (live && width > 0 && height > 0) setRatio(width / height);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [url]);
  return (
    <Image
      testID="page-accordion-image"
      accessibilityRole="image"
      accessibilityLabel={alt || undefined}
      accessibilityElementsHidden={!alt}
      source={{ uri: url }}
      resizeMode="contain"
      style={[styles.picture, { aspectRatio: ratio ?? 1 }]}
    />
  );
}

/**
 * A page section: a row with the title and a chevron, a hairline under it, closed when the screen opens. A tap opens
 * it to paragraphs and pictures across the width; another tap closes it. Nothing to show, or no title, draws nothing.
 * The tile draws the `blocks` the screen gives it; `pageHandle` and `content` are resolved by the placing screen
 * (no base screen places it yet). fleet-lift-2 story 24, from Resort to Style's RtsPageAccordion01 (77961d8).
 */
export default function PageAccordion01({
  title,
  blocks = [],
  startsOpen = false,
  hide,
  textColor,
  titleTypography,
  bodyTypography,
  dividerColor,
  blockGap,
  spacing,
}: PageAccordion01Props) {
  const { getThemeValue, text, font, fontScaling } = useTheme();
  const [open, setOpen] = useState(startsOpen === true);
  const label = typeof title === "string" ? title.trim() : "";
  if (hide === true || !label || !blocks.length) return null;

  const color = getThemeValue(textColor, "colors.onBackground");
  const body = [{ color }, text("body", { size: 14, lineHeight: 21 }, bodyTypography)];
  // A real bold needs the bold face by name: React Native synthesises fontWeight otherwise.
  const bold = font("body", "700");

  const renderText = (block: PageText) => (
    <Text allowFontScaling={fontScaling} style={body}>
      {block.spans.map((span, index) => (
        <Text
          allowFontScaling={fontScaling}
          key={index}
          style={[span.bold && bold, span.href ? styles.link : undefined]}
          onPress={span.href ? () => void Linking.openURL(span.href!).catch(() => undefined) : undefined}
          accessibilityRole={span.href ? "link" : undefined}
        >
          {span.text}
        </Text>
      ))}
    </Text>
  );

  return (
    <View testID="page-accordion" style={spacingStyle(spacing, SPACING)}>
      <View style={[styles.accordion, { borderColor: getThemeValue(dividerColor, "#E2E2E2") }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((wasOpen) => !wasOpen)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[styles.title, { color }, text("body", { size: 14 }, titleTypography)]}>
            {label}
          </Text>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={color} />
        </Pressable>
        {open && (
          <View style={[styles.body, { gap: clamp(blockGap, 4, 24, 10) }]}>
            {blocks.map((piece, index) =>
              piece.kind === "image" ? (
                <PagePicture key={index} url={piece.url} alt={piece.alt} />
              ) : piece.block.bullet ? (
                <View key={index} style={styles.bulletRow}>
                  <Text allowFontScaling={fontScaling} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={body}>
                    •
                  </Text>
                  <View style={styles.bulletBody}>{renderText(piece.block)}</View>
                </View>
              ) : (
                <View key={index}>{renderText(piece.block)}</View>
              ),
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  accordion: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 18 },
  title: { flex: 1 },
  body: { paddingBottom: 20 },
  bulletRow: { flexDirection: "row", gap: 8, paddingLeft: 4 },
  bulletBody: { flex: 1 },
  picture: { width: "100%" },
  link: { textDecorationLine: "underline" },
  pressed: { opacity: 0.6 },
});
