import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TImage, TList, TNumber, TShopifyCollectionHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** One selling point: a picture, a short heading and a line or two under it. */
export interface UspItem {
  /** An https:// picture, shown square. A point without one shows its words alone. */
  imageUrl?: TImage;
  title?: TText;
  description?: TText;
  /** Optional: the collection a tap opens. Empty: no tap. */
  collectionHandle?: TShopifyCollectionHandle;
}

export interface UspList01Props {
  llPath?: string;
  /** The heading above the points. Empty (the default) shows none. */
  title?: TText;
  /** Default: on (with no heading set, nothing shows). */
  showTitle?: TBoolean;
  /** The points, in order, at most 6. A point needs a title or a description. */
  items?: TList<UspItem>;
  /** Each point's fill. Default: the theme's background. */
  cardColor?: TColor;
  /** 0–24 (default 6). */
  cardRadius?: TNumber;
  /** The picture's side, 24–80 (default 50). */
  iconSize?: TNumber;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Over the default: heading, size 18. */
  titleTypography?: TTypography;
  /** Each point's heading. Default: the theme's onBackground. */
  itemTitleColor?: TColor;
  /** Over the default: subheading, size 14. */
  itemTitleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  descriptionColor?: TColor;
  /** Over the default: body, size 12. */
  descriptionTypography?: TTypography;
  /** Between points, 0–24 (default 12). */
  gap?: TNumber;
  /** Padding and margin round the tile. Default: 14 all round. */
  spacing?: TSpacing;
  /** A point with a collection: the screen opens it. */
  onPress?: (collectionHandle: string) => void;
}

const DEFAULTS = { iconSize: 50, cardRadius: 6, gap: 12, maxItems: 6 };
const SPACING: TSpacing = { paddingTop: 14, paddingRight: 14, paddingBottom: 14, paddingLeft: 14 };
const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

function spacingStyle(requested: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const raw: unknown = requested?.[side];
    const value = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) merged[side] = value;
  }
  return merged;
}

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

interface DrawablePoint {
  key: string;
  image: string;
  title: string;
  description: string;
  collectionHandle: string;
}

function drawablePoints(items: unknown): DrawablePoint[] {
  if (!Array.isArray(items)) return [];
  const out: DrawablePoint[] = [];
  for (const item of items) {
    if (out.length === DEFAULTS.maxItems) break;
    if (!item || typeof item !== "object") continue;
    const { imageUrl, title, description, collectionHandle } = item as UspItem;
    const heading = wordsOf(title);
    const words = wordsOf(description);
    if (!heading && !words) continue;
    const image = wordsOf(imageUrl);
    out.push({
      key: `${out.length}-${heading || words}`,
      image: image.startsWith("https://") ? image : "",
      title: heading,
      description: words,
      collectionHandle: wordsOf(collectionHandle),
    });
  }
  return out;
}

/**
 * A store's selling points, one per line: a square picture at the left, a short heading and a line or two
 * under it (Leziter's "VIRTUÁLIS LAKBERENDEZÉS · SPÓROLJ A SZÁLLÍTÁSON …", 2026-11-26). A point with a
 * collection opens it. Without a point that has words it draws nothing.
 */
export default function UspList01({
  title,
  showTitle = true,
  items,
  cardColor,
  cardRadius,
  iconSize,
  titleColor,
  titleTypography,
  itemTitleColor,
  itemTitleTypography,
  descriptionColor,
  descriptionTypography,
  gap,
  spacing,
  onPress,
}: UspList01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const points = drawablePoints(items);
  if (points.length === 0) return <EmptyTilePlaceholder tileName="UspList01" height={80} />;

  const heading = showTitle !== false ? wordsOf(title) : "";
  const size = numberInRange(iconSize, 24, 80, DEFAULTS.iconSize);
  const card = {
    backgroundColor: getThemeValue(cardColor, "colors.background"),
    borderRadius: numberInRange(cardRadius, 0, 24, DEFAULTS.cardRadius),
  };
  const colors = {
    itemTitle: getThemeValue(itemTitleColor, "colors.onBackground"),
    description: getThemeValue(descriptionColor, "colors.onBackground"),
  };

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {heading ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[styles.heading, { color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 18, lineHeight: 27 }, titleTypography)]}
        >
          {heading}
        </Text>
      ) : null}
      <View style={{ gap: numberInRange(gap, 0, 24, DEFAULTS.gap) }}>
        {points.map((point) => {
          const body = (
            <>
              {point.image ? (
                <Image source={{ uri: point.image }} resizeMode="contain" style={[styles.icon, { width: size, height: size }]} />
              ) : null}
              <View style={styles.words}>
                {point.title ? (
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.itemTitle }, text("subheading", { size: 14, lineHeight: 21 }, itemTitleTypography)]}>
                    {point.title}
                  </Text>
                ) : null}
                {point.description ? (
                  <Text
                    allowFontScaling={fontScaling}
                    numberOfLines={4}
                    style={[styles.description, { color: colors.description }, text("body", { size: 12, lineHeight: 18 }, descriptionTypography)]}
                  >
                    {point.description}
                  </Text>
                ) : null}
              </View>
            </>
          );
          const spoken = [point.title, point.description].filter(Boolean).join(". ");
          return point.collectionHandle && onPress ? (
            <Pressable
              key={point.key}
              accessibilityRole="button"
              accessibilityLabel={spoken}
              onPress={() => onPress(point.collectionHandle)}
              style={[styles.point, card]}
            >
              {body}
            </Pressable>
          ) : (
            <View key={point.key} accessible accessibilityLabel={spoken} style={[styles.point, card]}>
              {body}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { marginBottom: 12 },
  point: { flexDirection: "row", alignItems: "center", padding: 10 },
  icon: { marginRight: 16 },
  words: { flex: 1 },
  description: { marginTop: 4 },
});
