import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

export interface SearchHeader01Props {
  llPath?: string;
  /** What the shopper has typed. */
  value?: string;
  onChangeText?: (next: string) => void;
  /** The keyboard's search key, and the Search button. */
  onSubmit?: () => void;
  /** Leaving: the back arrow or the Cancel word. None (the Search tab, with nowhere to go back to): neither shows. */
  onBack?: () => void;
  onPressCart?: () => void;
  cartCount?: TNumber;

  placeholder?: TText;
  /** Opens with the keyboard up. */
  autoFocus?: TBoolean;
  showCart?: TBoolean;
  /**
   * How the shopper leaves: `backArrow`, an arrow at the left (the default), or `cancelWord`, a word
   * after the field (`cancelLabel`). Both call `onBack`.
   */
  closeButton?: TEnum<"backArrow" | "cancelWord">;
  /** The `cancelWord` button's words, which screen readers also hear. Empty: "Cancel". */
  cancelLabel?: TText;
  /** A Search button after the field, for `onSubmit`. Default: off. */
  showSearchButton?: TBoolean;
  /** The Search button's fill. Default: the theme's primary. */
  searchButtonColor?: TColor;
  /** The Search button's magnifier. Default: the theme's onPrimary. */
  searchButtonIconColor?: TColor;
  /** The Search button's corners, 0–28. Default: 28, round. */
  searchButtonRadius?: TNumber;
  /** The magnifier at the start of the field. Default: on. */
  showFieldIcon?: TBoolean;

  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** Default: grey, #D4D4D4. */
  fieldBorderColor?: TColor;
  /** The field's fill. Default: none. */
  fieldColor?: TColor;
  /** The typed words and the Cancel word. Default: the theme's onBackground. */
  textColor?: TColor;
  /** The field's placeholder words and its clear ✕. Default: grey, #707070. */
  placeholderColor?: TColor;
  /** Back, the magnifier and the cart. Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The cart button's outline. Default: grey, #D4D4D4. */
  buttonBorderColor?: TColor;
  /** Default: the theme's primary. */
  badgeColor?: TColor;
  /** Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** The cart button's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the cart. */
  cartIcon?: TText;
  inputTypography?: TTypography;
  /** Field height, 32–56. Default 40, the height of the back and cart buttons beside it. */
  fieldHeight?: TNumber;
  /** Padding and margin of the row. Default: 10 above, 12 at the sides, 8 below. */
  spacing?: TSpacing;

  backLabel?: TText;
  inputLabel?: TText;
  clearLabel?: TText;
  searchLabel?: TText;
  cartLabel?: TText;
}

const DEFAULTS = {
  placeholder: "Search",
  cancelLabel: "Cancel",
  cartIcon: "cart-outline",
  backLabel: "Go back",
  inputLabel: "Search products",
  clearLabel: "Clear search",
  searchLabel: "Search",
  cartLabel: "Cart",
};

type IconName = keyof typeof Ionicons.glyphMap;

const SPACING: TSpacing = { paddingTop: 10, paddingRight: 12, paddingBottom: 8, paddingLeft: 12 };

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
 * Back, a pill-shaped search field with a clear button, and the cart; or the field, a Cancel word and
 * the cart. The field opens focused.
 */
export default function SearchHeader01({
  value = "",
  onChangeText,
  onSubmit,
  onBack,
  onPressCart,
  cartCount = 0,
  placeholder = DEFAULTS.placeholder,
  autoFocus = true,
  showCart = true,
  closeButton = "backArrow",
  cancelLabel,
  showFieldIcon = true,
  showSearchButton = false,
  searchButtonColor,
  searchButtonIconColor,
  searchButtonRadius,
  backgroundColor,
  fieldBorderColor,
  fieldColor,
  textColor,
  placeholderColor,
  iconColor,
  buttonBorderColor,
  badgeColor,
  badgeTextColor,
  cartIcon = DEFAULTS.cartIcon,
  inputTypography,
  fieldHeight,
  spacing,
  backLabel = DEFAULTS.backLabel,
  inputLabel = DEFAULTS.inputLabel,
  clearLabel = DEFAULTS.clearLabel,
  searchLabel = DEFAULTS.searchLabel,
  cartLabel = DEFAULTS.cartLabel,
}: SearchHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = {
    icon: getThemeValue(iconColor, "colors.onBackground"),
    secondaryText: getThemeValue(placeholderColor, "#707070"),
  };
  const height = clamp(fieldHeight, 32, 56, 40);
  const count = Math.max(0, Math.floor(Number(cartCount) || 0));
  const cartIconName = (typeof cartIcon === "string" && cartIcon in Ionicons.glyphMap ? cartIcon : DEFAULTS.cartIcon) as IconName;
  // Anything but "cancelWord" (a bad publish included) is the arrow.
  // Somewhere to go back to: the Search tab has none, and shows neither the arrow nor the word.
  const backShown = typeof onBack === "function";
  const cancelWordShown = backShown && closeButton === "cancelWord";
  const backArrowShown = backShown && !cancelWordShown;
  const cancelWords = typeof cancelLabel === "string" && cancelLabel.trim() ? cancelLabel.trim() : DEFAULTS.cancelLabel;
  const textStyle = [{ color: getThemeValue(textColor, "colors.onBackground") }, text("body", { size: 15 }, inputTypography)];

  return (
    <SafeAreaView edges={["top"]} style={{ backgroundColor: getThemeValue(backgroundColor, "colors.background") }}>
      <View style={[styles.row, spacingStyle(spacing, SPACING)]}>
        {!backArrowShown ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Ionicons name={I18nManager.isRTL ? "chevron-forward" : "chevron-back"} size={26} color={colors.icon} />
          </Pressable>
        )}
        <View
          style={[
            styles.field,
            {
              height,
              borderColor: getThemeValue(fieldBorderColor, "#D4D4D4"),
              backgroundColor: getThemeValue(fieldColor),
            },
          ]}
        >
          {showFieldIcon ? <Ionicons name="search-outline" size={18} color={colors.icon} /> : null}
          <TextInput
            allowFontScaling={fontScaling}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={onSubmit}
            placeholder={placeholder}
            placeholderTextColor={colors.secondaryText}
            autoFocus={autoFocus}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            accessibilityLabel={inputLabel}
            style={[styles.input, ...textStyle]}
          />
          {value.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={clearLabel}
              hitSlop={8}
              onPress={() => onChangeText?.("")}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Ionicons name="close-circle" size={18} color={colors.secondaryText} />
            </Pressable>
          ) : null}
        </View>
        {showSearchButton === true ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchLabel || DEFAULTS.searchLabel}
            hitSlop={4}
            onPress={onSubmit}
            style={({ pressed }) => [
              styles.search,
              { width: height, height, borderRadius: clamp(searchButtonRadius, 0, 28, 28), backgroundColor: getThemeValue(searchButtonColor, "colors.primary") },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="search" size={20} color={getThemeValue(searchButtonIconColor, "colors.onPrimary")} />
          </Pressable>
        ) : null}
        {cancelWordShown ? (
          // In the field's text colour and font; screen readers hear its words.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cancelWords}
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={textStyle}>
              {cancelWords}
            </Text>
          </Pressable>
        ) : null}
        {showCart ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count > 0 ? `${cartLabel}, ${count}` : cartLabel}
            hitSlop={8}
            onPress={onPressCart}
            style={({ pressed }) => [styles.cart, { borderColor: getThemeValue(buttonBorderColor, "#D4D4D4") }, pressed && styles.pressed]}
          >
            <Ionicons name={cartIconName} size={20} color={colors.icon} />
            {count > 0 ? (
              <View style={[styles.badge, { backgroundColor: getThemeValue(badgeColor, "colors.primary") }]}>
                <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(badgeTextColor, "colors.onPrimary") }, text("body", { size: 10, weight: "700" })]}>
                  {count > 99 ? "99+" : String(count)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  back: { width: 32, height: 40, alignItems: "center", justifyContent: "center" },
  cancel: { height: 40, justifyContent: "center" },
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: { flex: 1, height: "100%" },
  search: { alignItems: "center", justifyContent: "center" },
  cart: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
});
