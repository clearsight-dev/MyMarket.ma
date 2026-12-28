import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText } from "@tiledev/types";
import { I18nManager, Pressable, StyleSheet, Text, View, type AccessibilityState } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface PdpOverlayControls01Props {
  llPath?: string;
  /** Where the photo starts, from the top of the screen; the screen passes the safe-area inset. */
  top?: number;
  isFavorite?: boolean;
  /** Cart line count; hidden at zero. */
  cartCount?: number;
  onBack?: () => void;
  /** Omitted where there is nothing to favourite, rather than an inert star. */
  onToggleFavorite?: () => void;
  onCart?: () => void;

  /**
   * `overlay` (the default): pinned over the photo. `bar`: a bar of its own above the page, 58 tall with a line
   * under it, its buttons outlined; the screen draws it above the page instead of over it.
   */
  placement?: TEnum<"overlay" | "bar">;
  showFavorite?: TBoolean;
  showCart?: TBoolean;
  /** An Ionicons name; a name Ionicons doesn't have draws the default. */
  backIcon?: TText;
  /** An Ionicons name; a name Ionicons doesn't have draws the default. */
  cartIcon?: TText;
  /** The star on a favourite. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteSavedIcon?: TText;
  /** The star on a product that isn't a favourite yet. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteNotSavedIcon?: TText;
  backLabel?: TText;
  /** For screen readers, the cart with items: `{count}` becomes how many. */
  cartLabel?: TText;
  /** For screen readers, the cart with one item. */
  cartLabelOne?: TText;
  /** For screen readers, the cart when empty. */
  emptyCartLabel?: TText;
  addFavoriteLabel?: TText;
  removeFavoriteLabel?: TText;

  /** Circle behind each glyph. Default: see-through dark, rgba(17,17,17,0.45). */
  scrimColor?: TColor;
  /** The icons. Default: the theme's onPrimary. */
  iconColor?: TColor;
  /** The star once favourited. Default: the theme's primary. */
  favoriteColor?: TColor;
  /** The cart's count badge. Default: the theme's primary. */
  badgeColor?: TColor;
  /** The count on the cart's badge (§6.2 rule 17: the words on the badge's fill). Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** The buttons' outline. Default: none over the photo; dark, #232323, in the bar. */
  buttonBorderColor?: TColor;
  /** The bar. Default: the theme's background. */
  barColor?: TColor;
  /** The line under the bar. Default: light grey, #E5E5E5. */
  barLineColor?: TColor;
  /** Button size, 32–56. Default: 40, and 38 in the bar. */
  buttonSize?: TNumber;
  /**
   * Padding and margin round the row of buttons, below `top`. Default: 8 above (the buttons 8 below the
   * photo's top) and 12 at the sides; in the bar, 16 at the sides.
   */
  spacing?: TSpacing;
}

const DEFAULTS = {
  backIcon: "chevron-back",
  cartIcon: "cart-outline",
  favoriteSavedIcon: "heart",
  favoriteNotSavedIcon: "heart-outline",
  backLabel: "Go back",
  cartLabel: "Cart, {count} items",
  cartLabelOne: "Cart, 1 item",
  emptyCartLabel: "Cart",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
};

/**
 * The buttons sit 8 below the photo's top (ENG-944, decided 2026-10-22, Head of Engineering: "8pt
 * below"), 12 in from each side. Until then they sat on the photo's top edge.
 */
const SPACING: TSpacing = { paddingTop: 8, paddingRight: 12, paddingLeft: 12 };

/** In the bar: centred in its height, 16 in from each side. */
const BAR_SPACING: TSpacing = { paddingRight: 16, paddingLeft: 16 };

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

function ScrimButton({
  name,
  label,
  accessibilityState,
  onPress,
  badge = 0,
  color,
  scrim,
  badgeColor,
  badgeText,
  badgeWords,
  size,
  border,
}: {
  name: IconName;
  label: string;
  accessibilityState?: AccessibilityState;
  onPress?: () => void;
  badge?: number;
  color: string;
  scrim: string;
  badgeColor: string;
  badgeText: object;
  /** The count's colour on the badge. */
  badgeWords: string;
  size: number;
  /** The outline's colour; null for none. */
  border: string | null;
}) {
  const { fontScaling } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={accessibilityState}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { width: size, height: size, backgroundColor: scrim }, !!border && { borderWidth: 1.5, borderColor: border }, pressed && styles.pressed]}
    >
      <Ionicons name={name} size={size * 0.55} color={color} />
      {badge > 0 && (
        <View style={[styles.badge, !!border && styles.badgeOutside, { backgroundColor: badgeColor }]}>
          <Text allowFontScaling={fontScaling} style={[badgeText, { color: badgeWords }]}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * Back, favourite and cart, pinned over the PDP's media, or in a bar of their own above it (`placement`).
 * Over the media, the screen places it outside its
 * ScrollView so it never scrolls away; `box-none` lets scrolls through the gaps between buttons.
 */
export default function PdpOverlayControls01({
  top = 0,
  isFavorite = false,
  cartCount = 0,
  onBack,
  onToggleFavorite,
  onCart,
  placement = "overlay",
  showFavorite = true,
  showCart = true,
  backIcon = DEFAULTS.backIcon,
  cartIcon = DEFAULTS.cartIcon,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  backLabel = DEFAULTS.backLabel,
  cartLabel = DEFAULTS.cartLabel,
  cartLabelOne = DEFAULTS.cartLabelOne,
  emptyCartLabel = DEFAULTS.emptyCartLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  scrimColor,
  iconColor,
  favoriteColor,
  badgeColor,
  badgeTextColor,
  buttonBorderColor,
  barColor,
  barLineColor,
  buttonSize,
  spacing,
}: PdpOverlayControls01Props) {
  const { getThemeValue, text } = useTheme();
  const inBar = placement === "bar";
  const size = clamp(buttonSize, 32, 56, inBar ? 38 : 40);
  const shared = {
    scrim: getThemeValue(scrimColor, inBar ? "#FFFFFF" : "rgba(17,17,17,0.45)"),
    badgeColor: getThemeValue(badgeColor, "colors.primary"),
    badgeText: text("caption", { size: 10, weight: "700" }),
    badgeWords: getThemeValue(badgeTextColor, "colors.onPrimary"),
    size,
    border: inBar || buttonBorderColor ? getThemeValue(buttonBorderColor, inBar ? "#232323" : "transparent") : null,
  };
  const onScrim = getThemeValue(iconColor, inBar ? "colors.onBackground" : "colors.onPrimary");
  const backIconName = (typeof backIcon === "string" && backIcon in Ionicons.glyphMap ? backIcon : DEFAULTS.backIcon) as IconName;
  // Read right to left, back points right: `chevron-back` draws `chevron-forward`, `arrow-back` `arrow-forward`.
  const pointedRight = backIconName.replace("-back", "-forward");
  const backIconDrawn = I18nManager.isRTL && pointedRight in Ionicons.glyphMap ? (pointedRight as IconName) : backIconName;
  const cartIconName = (typeof cartIcon === "string" && cartIcon in Ionicons.glyphMap ? cartIcon : DEFAULTS.cartIcon) as IconName;
  const favoriteSavedIconName = (
    typeof favoriteSavedIcon === "string" && favoriteSavedIcon in Ionicons.glyphMap ? favoriteSavedIcon : DEFAULTS.favoriteSavedIcon
  ) as IconName;
  const favoriteNotSavedIconName = (
    typeof favoriteNotSavedIcon === "string" && favoriteNotSavedIcon in Ionicons.glyphMap ? favoriteNotSavedIcon : DEFAULTS.favoriteNotSavedIcon
  ) as IconName;
  // A screen reader hears how many are in the cart: "Cart, 2 items", "Cart, 1 item", "Cart" (the real count past 99).
  const cartButtonLabel =
    cartCount === 1 ? cartLabelOne : cartCount > 0 ? cartLabel.split("{count}").join(String(cartCount)) : emptyCartLabel;

  return (
    <View
      pointerEvents="box-none"
      style={
        inBar
          ? [
              styles.bar,
              { marginTop: top, backgroundColor: getThemeValue(barColor, "colors.background"), borderBottomColor: getThemeValue(barLineColor, "#E5E5E5") },
              spacingStyle(spacing, BAR_SPACING),
            ]
          : [styles.root, { top }, spacingStyle(spacing, SPACING)]
      }
    >
      <ScrimButton name={backIconDrawn} label={backLabel} onPress={onBack} color={onScrim} {...shared} />
      <View style={styles.right}>
        {showFavorite && !!onToggleFavorite && (
          <ScrimButton
            name={isFavorite ? favoriteSavedIconName : favoriteNotSavedIconName}
            label={isFavorite ? removeFavoriteLabel : addFavoriteLabel}
            accessibilityState={{ selected: isFavorite }}
            onPress={onToggleFavorite}
            color={isFavorite ? getThemeValue(favoriteColor, "colors.primary") : onScrim}
            {...shared}
          />
        )}
        {showCart && (
          <ScrimButton
            name={cartIconName}
            label={cartButtonLabel}
            badge={cartCount}
            onPress={onCart}
            color={onScrim}
            {...shared}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bar: { height: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth },
  // Off the outlined button's corner, clear of its icon.
  badgeOutside: { top: -6, right: -6 },
  right: { flexDirection: "row", alignItems: "center", gap: 12 },
  button: { alignItems: "center", justifyContent: "center", borderRadius: 9999 },
  pressed: { opacity: 0.8 },
  badge: {
    position: "absolute",
    right: 0,
    top: 0,
    height: 18,
    minWidth: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9999,
    paddingHorizontal: 4,
  },
});
