import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

export interface SettingsHeader01Props {
  llPath?: string;
  title?: TText;
  /**
   * Where the title sits: `center`, centred on the bar (the default), or `left`, from beside the back
   * button, as the cart's "Your Cart (3)".
   */
  titleAlign?: TEnum<"center" | "left">;
  /**
   * The back button's icon: `chevron-back`, the arrow (the default), or `close`, a cross, for a page
   * that closes rather than goes back (Checkout, as production's "✕").
   */
  backIcon?: TEnum<"chevron-back" | "close">;
  /** The cart button on the right, with its count. */
  showCart?: TBoolean;
  /** A search button on the right, before the favourites and the cart. Default: off. */
  showSearch?: TBoolean;
  /** The search button's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the magnifier. */
  searchIcon?: TText;
  cartCount?: TNumber;
  /** The favourites button, left of the cart, with the count of saved products. Default: off. */
  showFavorites?: TBoolean;
  favoritesCount?: TNumber;
  /** The favourites button's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the star. */
  favoritesIcon?: TText;
  /**
   * A small padlock and "Secure" on the right, production's Checkout badge. It shows only when the cart
   * button doesn't, as both would take the same place.
   */
  showSecureBadge?: TBoolean;
  secureBadgeLabel?: TText;
  /** The secure badge's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the padlock. */
  secureBadgeIcon?: TText;
  /** The secure badge's icon and words. Default: grey, #707070. */
  secureBadgeColor?: TColor;
  showDivider?: TBoolean;
  /**
   * The back (or close) button on the left. Default: on; only a real false hides it, and its place stays
   * empty so the title and the buttons on the right don't move.
   */
  showBack?: TBoolean;
  /** Default: the theme's background. */
  backgroundColor?: TColor;
  /** The title and the back button. Default: the theme's onBackground. */
  titleColor?: TColor;
  /** The search, favourites and cart icons. Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The ring round the cart button. Default: grey, #D4D4D4. */
  buttonBorderColor?: TColor;
  /** The divider below. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** The cart's and the favourites' count badges. Default: the theme's primary. */
  badgeColor?: TColor;
  /** Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** The cart button's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the cart. */
  cartIcon?: TText;
  titleTypography?: TTypography;
  /** For screen readers. Empty: "Go back", or "Close" with the cross. */
  backLabel?: TText;
  cartLabel?: TText;
  /** For screen readers: the wishlist button. Empty: "Wishlist" (the D2C base, 2026-10-26). */
  favoritesLabel?: TText;
  /** For screen readers: the search button. Empty: "Search". */
  searchLabel?: TText;
  /** Back. None (a tab, with nowhere to go back to): no back button (the D2C base's Account tab, 2026-10-26). */
  onBack?: () => void;
  onPressCart?: () => void;
  onPressFavorites?: () => void;
  onPressSearch?: () => void;
}

const DEFAULTS = {
  title: "",
  backIcon: "chevron-back",
  cartIcon: "cart-outline",
  backLabel: "Go back",
  closeLabel: "Close",
  cartLabel: "Cart",
  favoritesIcon: "heart-outline",
  favoritesLabel: "Wishlist",
  searchIcon: "search-outline",
  searchLabel: "Search",
  secureBadgeLabel: "Secure",
  secureBadgeIcon: "lock-closed",
} as const;

type IconName = keyof typeof Ionicons.glyphMap;

const BUTTON = 40;
/** The row's padding at each side. */
const EDGE = 12;
/** Between the title and a button. */
const TITLE_GAP = 8;
/** Between the buttons on the right (search, favourites, cart). */
const BUTTON_GAP = 4;

/**
 * The title bar of the app's inner pages (Account and its sub-screens, the cart, Checkout): back (or
 * close) on the left, the title, and on the right search, favourites and the cart or a "Secure" badge.
 * A centred title is centred on the bar itself, so it stays put whether or not the cart is shown; a
 * title on the left starts beside the back button and runs up to the buttons or the badge, or to the
 * edge when there is none.
 */
export default function SettingsHeader01({
  title = DEFAULTS.title,
  titleAlign = "center",
  backIcon = DEFAULTS.backIcon,
  showCart = true,
  showSearch = false,
  searchIcon = DEFAULTS.searchIcon,
  cartCount = 0,
  showFavorites = false,
  favoritesCount = 0,
  favoritesIcon = DEFAULTS.favoritesIcon,
  showSecureBadge = false,
  secureBadgeLabel,
  secureBadgeIcon = DEFAULTS.secureBadgeIcon,
  secureBadgeColor,
  showDivider = false,
  showBack = true,
  backgroundColor,
  titleColor,
  iconColor,
  buttonBorderColor,
  borderColor,
  badgeColor,
  badgeTextColor,
  cartIcon = DEFAULTS.cartIcon,
  titleTypography,
  backLabel,
  cartLabel,
  favoritesLabel,
  searchLabel,
  onBack,
  onPressCart,
  onPressFavorites,
  onPressSearch,
}: SettingsHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // The secure badge's width, once laid out: its words are the PM's, so the title keeps clear of it.
  const [secureBadgeWidth, setSecureBadgeWidth] = useState(0);
  const colors = {
    text: getThemeValue(titleColor, "colors.onBackground"),
    icon: getThemeValue(iconColor, "colors.onBackground"),
    badge: getThemeValue(badgeColor, "colors.primary"),
    badgeText: getThemeValue(badgeTextColor, "colors.onPrimary"),
    secureBadge: getThemeValue(secureBadgeColor, "#707070"),
  };
  const count = Math.max(0, Math.floor(Number(cartCount) || 0));
  // Anything but "close" (a bad publish included) is the arrow.
  const backIconName: IconName = backIcon === "close" ? "close" : DEFAULTS.backIcon;
  // A label the PM cleared falls back to the default: a button is never unlabelled, or read as ", 2".
  // The cross's default says what it does: it closes.
  const backButtonLabel = backLabel || (backIconName === "close" ? DEFAULTS.closeLabel : DEFAULTS.backLabel);
  const cartButtonLabel = cartLabel || DEFAULTS.cartLabel;
  const cartIconName = (typeof cartIcon === "string" && cartIcon in Ionicons.glyphMap ? cartIcon : DEFAULTS.cartIcon) as IconName;
  const savedCount = Math.max(0, Math.floor(Number(favoritesCount) || 0));
  const favoritesButtonLabel = favoritesLabel || DEFAULTS.favoritesLabel;
  const favoritesIconName = (
    typeof favoritesIcon === "string" && favoritesIcon in Ionicons.glyphMap ? favoritesIcon : DEFAULTS.favoritesIcon
  ) as IconName;
  // Only a real true shows it: a word from a bad publish keeps it off.
  const searchShown = showSearch === true;
  const searchButtonLabel = searchLabel || DEFAULTS.searchLabel;
  const searchIconName = (
    typeof searchIcon === "string" && searchIcon in Ionicons.glyphMap ? searchIcon : DEFAULTS.searchIcon
  ) as IconName;
  const secureBadgeShown = !showCart && showSecureBadge === true;
  const secureBadgeWords = typeof secureBadgeLabel === "string" && secureBadgeLabel ? secureBadgeLabel : DEFAULTS.secureBadgeLabel;
  const secureBadgeIconName = (
    typeof secureBadgeIcon === "string" && secureBadgeIcon in Ionicons.glyphMap ? secureBadgeIcon : DEFAULTS.secureBadgeIcon
  ) as IconName;
  // Anything but "left" (a bad publish included) centres the title.
  const titleOnLeft = titleAlign === "left";
  // Somewhere to go back to: a tab's header has none, and shows no back button.
  const backShown = typeof onBack === "function";
  // How much of the bar's right side the buttons or the badge take; 0 when none shows.
  const rightTaken =
    (searchShown ? BUTTON + (showFavorites || showCart ? BUTTON_GAP : 0) : 0) +
    (showFavorites ? BUTTON + (showCart ? BUTTON_GAP : 0) : 0) +
    (showCart ? BUTTON : secureBadgeShown ? secureBadgeWidth : 0);
  // A centred title keeps the same room on both sides, enough for back and for whatever is on the right.
  const centredSide = EDGE + Math.max(BUTTON, rightTaken) + TITLE_GAP;

  return (
    <SafeAreaView
      edges={["top"]}
      style={{
        backgroundColor: getThemeValue(backgroundColor, "colors.background"),
        borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
        borderBottomColor: getThemeValue(borderColor, "#E2E2E2"),
      }}
    >
      <View style={styles.row}>
        {title ? (
          <View
            pointerEvents="none"
            style={[
              styles.titleWrap,
              titleOnLeft
                ? { left: EDGE + (backShown ? BUTTON : 0), right: rightTaken > 0 ? EDGE + rightTaken + TITLE_GAP : EDGE }
                : { left: centredSide, right: centredSide },
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              numberOfLines={1}
              style={[
                titleOnLeft ? styles.titleLeft : styles.titleCentredText,
                { color: colors.text },
                text("subheading", { size: 15.75, weight: "600" }, titleTypography),
              ]}
            >
              {title}
            </Text>
          </View>
        ) : null}
        {backShown && showBack !== false ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={backButtonLabel}
            hitSlop={8}
            onPress={onBack}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Ionicons name={backIconName === "chevron-back" && I18nManager.isRTL ? "chevron-forward" : backIconName} size={24} color={colors.text} />
          </Pressable>
        ) : backShown ? (
          // Hidden, its place stays empty, so nothing else moves.
          <View style={styles.button} />
        ) : null}
        {searchShown ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searchButtonLabel}
            hitSlop={8}
            onPress={onPressSearch}
            // First on the right, before the favourites and the cart.
            style={({ pressed }) => [
              styles.button,
              styles.firstOnRight,
              (showFavorites || showCart) && styles.beforeNextButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={searchIconName} size={24} color={colors.icon} />
          </Pressable>
        ) : null}
        {showFavorites ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={savedCount > 0 ? `${favoritesButtonLabel}, ${savedCount}` : favoritesButtonLabel}
            hitSlop={8}
            onPress={onPressFavorites}
            // Beside the cart, which keeps the right edge; after search when it shows.
            style={({ pressed }) => [
              styles.button,
              !searchShown && styles.firstOnRight,
              showCart && styles.beforeNextButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={favoritesIconName} size={24} color={colors.icon} />
            {savedCount > 0 ? (
              <View style={[styles.badge, { backgroundColor: colors.badge }]}>
                <Text allowFontScaling={fontScaling} style={[{ color: colors.badgeText }, text("body", { size: 10, weight: "700" })]}>
                  {savedCount > 99 ? "99+" : String(savedCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        {showCart ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count > 0 ? `${cartButtonLabel}, ${count}` : cartButtonLabel}
            hitSlop={8}
            onPress={onPressCart}
            style={({ pressed }) => [
              styles.button,
              styles.ring,
              { borderColor: getThemeValue(buttonBorderColor, "#D4D4D4") },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={cartIconName} size={22} color={colors.icon} />
            {count > 0 ? (
              <View style={[styles.badge, { backgroundColor: colors.badge }]}>
                <Text allowFontScaling={fontScaling} style={[{ color: colors.badgeText }, text("body", { size: 10, weight: "700" })]}>
                  {count > 99 ? "99+" : String(count)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        {secureBadgeShown ? (
          // Read as one: "Secure". The padlock is decoration.
          <View
            accessible
            accessibilityLabel={secureBadgeWords}
            onLayout={(event) => setSecureBadgeWidth(event.nativeEvent.layout.width)}
            style={styles.secureBadge}
          >
            <Ionicons name={secureBadgeIconName} size={14} color={colors.secureBadge} />
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.secureBadge }, text("body", { size: 10.5 })]}>
              {secureBadgeWords}
            </Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: EDGE,
    paddingVertical: 8,
  },
  titleWrap: { position: "absolute", top: 0, bottom: 0, justifyContent: "center" },
  titleCentredText: { textAlign: "center" },
  titleLeft: { textAlign: "left" },
  button: { width: BUTTON, height: BUTTON, alignItems: "center", justifyContent: "center" },
  ring: { borderWidth: 1, borderRadius: BUTTON / 2 },
  // The back button holds the left; the first of search and favourites starts the right side, before the cart.
  firstOnRight: { marginLeft: "auto" },
  beforeNextButton: { marginRight: BUTTON_GAP },
  pressed: { opacity: 0.5 },
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  // Production's Checkout badge: the padlock 14, its words 10.5, 6 apart, 8 in from the edge.
  secureBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 8 },
});
