import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TNumber, TTypography } from "@tiledev/types";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface CategorySidebar01Props {
  llPath?: string;
  /** Default: off. */
  hide?: TBoolean;
  /** The collections, top to bottom. */
  categories?: { handle: string; title: string }[];
  /** Each collection's picture, by handle. Without one: the name's first letter. */
  pictures?: Record<string, { imageUrl: string }>;
  /** The collection on screen. */
  selectedHandle?: string;
  onSelect?: (handle: string) => void;
  /** The collections are on their way: the column stands empty. */
  loading?: boolean;
  /** 64–120 (default 80). */
  width?: TNumber;
  /** A picture, 36–72 (default 52); the selected one is larger. */
  pictureSize?: TNumber;
  /** Default: soft grey, #F0F0F0. */
  backgroundColor?: TColor;
  /** Behind the selected one. Default: white, #FFFFFF. */
  selectedBackgroundColor?: TColor;
  /** The selected one's line, ring and name. Default: the theme's primary. */
  selectedColor?: TColor;
  /** Default: grey, #555555. */
  nameColor?: TColor;
  /** Over the default: body, size 11. */
  nameTypography?: TTypography;
}

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** The department's collections in a narrow column beside the product list: a round picture and a name each. */
export default function CategorySidebar01({
  hide = false,
  categories = [],
  pictures,
  selectedHandle,
  onSelect,
  loading = false,
  width,
  pictureSize,
  backgroundColor,
  selectedBackgroundColor,
  selectedColor,
  nameColor,
  nameTypography,
}: CategorySidebar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide === true || (categories.length === 0 && !loading)) return null;
  const column = numberInRange(width, 64, 120, 80);
  const size = Math.min(numberInRange(pictureSize, 36, 72, 52), column - 16);
  const accent = getThemeValue(selectedColor, "colors.primary");
  return (
    <View style={{ height: "100%", width: column, backgroundColor: getThemeValue(backgroundColor, "#F0F0F0") }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        {categories.map(({ handle, title }) => {
          const selected = handle === selectedHandle;
          const side = selected ? Math.min(size + 10, column - 10) : size;
          const picture = pictures?.[handle]?.imageUrl;
          return (
            <Pressable
              key={handle}
              accessibilityRole="tab"
              accessibilityLabel={title}
              accessibilityState={{ selected }}
              onPress={() => onSelect?.(handle)}
              style={({ pressed }) => [
                styles.item,
                { borderStartColor: selected ? accent : "transparent" },
                selected && { backgroundColor: getThemeValue(selectedBackgroundColor, "#FFFFFF") },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.circle, { width: side, height: side, borderColor: selected ? accent : "transparent", backgroundColor: picture ? "#FFFFFF" : "#E0E0E0" }]}>
                {picture ? (
                  <Image source={{ uri: picture }} resizeMode="cover" style={styles.picture} />
                ) : (
                  <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(nameColor, "#555555") }, text("body", { size: 18 })]}>{title.charAt(0)}</Text>
                )}
              </View>
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={3}
                style={[styles.name, { color: selected ? accent : getThemeValue(nameColor, "#555555") }, text("body", { size: 11, lineHeight: 14, weight: selected ? "700" : "500" }, nameTypography)]}
              >
                {title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingTop: 8, paddingBottom: 100 },
  item: { alignItems: "center", paddingVertical: 10, paddingHorizontal: 4, borderStartWidth: 3 },
  circle: { borderRadius: 999, borderWidth: 2.5, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  picture: { width: "100%", height: "100%", borderRadius: 999 },
  name: { marginTop: 6, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
