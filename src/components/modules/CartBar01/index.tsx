import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TText } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface CartBar01Props {
  llPath?: string;
  /** Default: off. */
  hide?: TBoolean;
  /** Items in the cart. At 0 the bar isn't there. */
  cartCount?: number;
  /** The cart's product photos; the first three show. */
  photos?: string[];
  onPress?: () => void;
  title?: TText;
  /** `{count}` becomes how many items. */
  countLabel?: TText;
  /** With exactly one item. */
  countLabelOne?: TText;
  /** Default: on. */
  showPhotos?: TBoolean;
  /** Default: white, #FFFFFF. */
  backgroundColor?: TColor;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Default: grey, #707070. */
  countColor?: TColor;
  /** The arrow's circle. Default: the theme's primary. */
  arrowColor?: TColor;
}

const DEFAULTS = { title: "View Cart", countLabel: "{count} items", countLabelOne: "1 item" };

/** A pill that floats at the page's foot while the cart holds something: its photos, how many items, and a tap to the cart. */
export default function CartBar01({
  hide = false,
  cartCount = 0,
  photos = [],
  onPress,
  title = DEFAULTS.title,
  countLabel = DEFAULTS.countLabel,
  countLabelOne = DEFAULTS.countLabelOne,
  showPhotos = true,
  backgroundColor,
  titleColor,
  countColor,
  arrowColor,
}: CartBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const count = Math.max(0, Math.round(Number(cartCount) || 0));
  if (hide === true || count === 0) return null;
  const words = title || DEFAULTS.title;
  const items = (count === 1 ? countLabelOne || DEFAULTS.countLabelOne : countLabel || DEFAULTS.countLabel).replace("{count}", String(count));
  return (
    <View pointerEvents="box-none" style={styles.place}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${words}, ${items}`}
        onPress={onPress}
        style={({ pressed }) => [styles.bar, { backgroundColor: getThemeValue(backgroundColor, "#FFFFFF") }, pressed && styles.pressed]}
      >
        {showPhotos !== false && photos.length > 0 ? (
          <View style={styles.photos}>
            {photos.slice(0, 3).map((uri, index) => (
              <View key={uri} style={[styles.photo, index > 0 && styles.overlap, { zIndex: 3 - index }]}>
                <Image source={{ uri }} resizeMode="cover" style={styles.picture} />
              </View>
            ))}
          </View>
        ) : null}
        <View>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("body", { size: 15, lineHeight: 19, weight: "700" })]}>{words}</Text>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: getThemeValue(countColor, "#707070") }, text("body", { size: 12, lineHeight: 16 })]}>{items}</Text>
        </View>
        <View style={[styles.arrow, { backgroundColor: getThemeValue(arrowColor, "colors.primary") }]}>
          <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={16} color={getThemeValue("colors.onPrimary")} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 0, right: 0, bottom: 16, alignItems: "center" },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 30,
    paddingVertical: 8,
    paddingHorizontal: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  photos: { flexDirection: "row" },
  photo: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: "#FFFFFF", backgroundColor: "#F1F1F1", overflow: "hidden" },
  overlap: { marginStart: -8 },
  picture: { width: "100%", height: "100%" },
  arrow: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.8 },
});
