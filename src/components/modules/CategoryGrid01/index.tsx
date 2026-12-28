import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TNumber, TShopifyCollectionList, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface CategoryGrid01Props {
  llPath?: string;
  /** Default: off. */
  hide?: TBoolean;
  /** The heading above the grid, at its start. Empty: none. */
  title?: TText;
  /** The collections, at most 20: each its picture and, under it, its name. */
  items?: TShopifyCollectionList;
  /** Pictures to a line, 2–5 (default 4). */
  columns?: TNumber;
  /** `circle` (the default), `rounded` (by `cornerRadius`) or `square`. */
  pictureShape?: TEnum<"circle" | "rounded" | "square">;
  /** `cover` (the default) fills the shape; `contain` shows the whole picture. */
  pictureFit?: TEnum<"cover" | "contain">;
  /** The picture's share of its place, 50–100 percent (default 100). */
  pictureSize?: TNumber;
  /** Behind a picture that doesn't fill its shape. Default: soft grey, #F8F8F8. */
  pictureColor?: TColor;
  /** The line round each picture, 0–4 (default 1). */
  borderWidth?: TNumber;
  /** Between pictures side by side, 0–24 (default 8). */
  columnGap?: TNumber;
  /** Between lines, 0–32 (default 12). */
  rowGap?: TNumber;
  /** Default: on. */
  showNames?: TBoolean;
  /** Lines of a name, 1–3 (default 2). */
  nameLines?: TNumber;
  /** The heading's place. Default: `start`. */
  titleAlign?: TEnum<"start" | "center">;
  /** Behind the whole section. Default: none. */
  backgroundColor?: TColor;
  /** The rounded shape's corners, 0–24 (default 8). */
  cornerRadius?: TNumber;
  /** The line round each picture. Default: light grey, #D6D4D4. */
  borderColor?: TColor;
  /** Default: the theme's primary. */
  titleColor?: TColor;
  /** Over the default: subheading, size 16. */
  titleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  labelColor?: TColor;
  /** Over the default: body, size 12. */
  labelTypography?: TTypography;
  onPress?: (collectionHandle: string) => void;
}

const MAX_ITEMS = 20;

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

const wordsOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The store's categories on Home: four to a line, each a round picture (or a square one) with its name under it, up to two lines. */
export default function CategoryGrid01({
  hide = false,
  title,
  items,
  columns,
  pictureShape = "circle",
  pictureFit,
  pictureSize,
  pictureColor,
  borderWidth,
  columnGap,
  rowGap,
  showNames = true,
  nameLines,
  titleAlign,
  backgroundColor,
  cornerRadius,
  borderColor,
  titleColor,
  titleTypography,
  labelColor,
  labelTypography,
  onPress,
}: CategoryGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide === true) return null;
  const cards = (Array.isArray(items) ? items : [])
    .map((item) => ({ handle: wordsOf(item?.handle), name: wordsOf(item?.title), picture: wordsOf(item?.image) }))
    .filter((card) => card.handle && card.name)
    .slice(0, MAX_ITEMS);
  if (cards.length === 0) return <EmptyTilePlaceholder tileName="CategoryGrid01" height={120} message="Add collections in the dashboard" />;

  const width = `${100 / Math.round(numberInRange(columns, 2, 5, 4))}%` as const;
  const shape = pictureShape === "rounded" || pictureShape === "square" ? pictureShape : "circle";
  const picture = {
    width: `${numberInRange(pictureSize, 50, 100, 100)}%` as const,
    // More than half of any picture's side is a circle.
    borderRadius: shape === "circle" ? 999 : shape === "square" ? 0 : numberInRange(cornerRadius, 0, 24, 8),
    borderWidth: numberInRange(borderWidth, 0, 4, 1),
    borderColor: getThemeValue(borderColor, "#D6D4D4"),
    backgroundColor: getThemeValue(pictureColor, "#F8F8F8"),
  };
  const cell = { width, paddingHorizontal: numberInRange(columnGap, 0, 24, 8) / 2, paddingBottom: numberInRange(rowGap, 0, 32, 12) };
  const heading = wordsOf(title);
  return (
    <View style={[styles.root, { backgroundColor: getThemeValue(backgroundColor) }]}>
      {heading ? (
        <Text accessibilityRole="header" allowFontScaling={fontScaling} style={[styles.title, titleAlign === "center" && styles.centred, { color: getThemeValue(titleColor, "colors.primary") }, text("subheading", { size: 16, lineHeight: 24 }, titleTypography)]}>
          {heading}
        </Text>
      ) : null}
      <View style={styles.grid}>
        {cards.map((card, index) => (
          <Pressable key={`${index}-${card.handle}`} accessibilityRole="link" accessibilityLabel={card.name} onPress={() => onPress?.(card.handle)} style={({ pressed }) => [styles.cell, cell, pressed && styles.pressed]}>
            {/^https:\/\//i.test(card.picture) ? (
              <Image source={{ uri: card.picture }} resizeMode={pictureFit === "contain" ? "contain" : "cover"} style={[styles.picture, picture]} />
            ) : (
              <View style={[styles.picture, picture]} />
            )}
            {showNames !== false ? (
              <Text allowFontScaling={fontScaling} numberOfLines={Math.round(numberInRange(nameLines, 1, 3, 2))} style={[styles.name, { color: getThemeValue(labelColor, "colors.onBackground") }, text("body", { size: 12, lineHeight: 18 }, labelTypography)]}>
                {card.name}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 10 },
  title: { marginVertical: 10, marginHorizontal: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { alignItems: "center" },
  centred: { textAlign: "center" },
  picture: { aspectRatio: 1, overflow: "hidden" },
  name: { marginTop: 8, marginHorizontal: 2, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
