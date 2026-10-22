import { Ionicons } from "@expo/vector-icons";
import type { TColor, TText } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface FloatingCartButton01Props {
  llPath?: string;
  /** False renders nothing: the screen has nothing for it to float over. */
  visible?: boolean;
  /** Items in the cart. No badge at 0; "99+" above 99. */
  cartCount?: number;
  onPress?: () => void;

  /** For screen readers, with items: `{count}` becomes how many. */
  cartLabel?: TText;
  /** For screen readers, with exactly one item. */
  cartLabelOne?: TText;
  /** For screen readers, when the cart is empty. */
  emptyCartLabel?: TText;
  /** An Ionicons name. */
  icon?: TText;
  /** The circle. Default: white, #FFFFFF. */
  buttonColor?: TColor;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The count's badge. Default: the theme's primary. */
  badgeColor?: TColor;
  /** The count. Default: white, #FFFFFF. */
  badgeTextColor?: TColor;
}

const DEFAULTS = {
  cartLabel: "Cart, {count} items",
  cartLabelOne: "Cart, 1 item",
  emptyCartLabel: "Cart",
  icon: "cart-outline",
};

const SIZE = 36;

/**
 * The cart as a round button that floats over a picture (a video, a photo), where a header bar
 * would cover it: a filled circle so it reads on any frame, with the count in a badge that breaks
 * the circle's edge, so two digits never cover the icon. The screen places it.
 */
export default function FloatingCartButton01({
  visible = true,
  cartCount = 0,
  onPress,
  cartLabel = DEFAULTS.cartLabel,
  cartLabelOne = DEFAULTS.cartLabelOne,
  emptyCartLabel = DEFAULTS.emptyCartLabel,
  icon = DEFAULTS.icon,
  buttonColor,
  iconColor,
  badgeColor,
  badgeTextColor,
}: FloatingCartButton01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible) return null;
  const count = Math.max(0, Math.round(Number(cartCount) || 0));
  const iconName = (icon in Ionicons.glyphMap ? icon : DEFAULTS.icon) as IconName;
  // A label a PM cleared falls back to the default: the button needs a name for screen readers.
  const withItemsLabel = count === 1 ? cartLabelOne || DEFAULTS.cartLabelOne : cartLabel || DEFAULTS.cartLabel;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? withItemsLabel.replace("{count}", String(count)) : emptyCartLabel || DEFAULTS.emptyCartLabel}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: getThemeValue(buttonColor, "#FFFFFF") }, pressed && styles.pressed]}
    >
      <Ionicons name={iconName} size={19} color={getThemeValue(iconColor, "colors.onBackground")} />
      {count > 0 && (
        <View style={[styles.badge, { backgroundColor: getThemeValue(badgeColor, "colors.primary") }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(badgeTextColor, "#FFFFFF") }, text("caption", { size: 10, weight: "700" })]}>
            {count > 99 ? "99+" : count}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.8 },
});
