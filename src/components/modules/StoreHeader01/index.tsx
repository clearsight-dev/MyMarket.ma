import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TImage, TNumber, TText, TTypography } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { useEffect, useState } from "react";
import { type ImageSourcePropType, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/core/providers";

export interface StoreHeader01Props {
  llPath?: string;
  /**
   * Hide the header: no buttons, logo or divider, only the room the phone's status bar needs (the top
   * safe area, in the header's colour), so the page never slides under it. Default: off.
   */
  hide?: TBoolean;
  /** The brand logo, passed in by the screen (the Theme panel's `brand.logo`); never a per-tile field. */
  logo?: TImage | ImageSourcePropType;
  /** Logo width in px (the Theme panel's logo size, 40–200). Wins over `logoHeight`. */
  logoWidth?: TNumber;
  /** How tall the logo draws when it isn't sized by its width, 24–48. Default: 35. */
  logoHeight?: TNumber;
  /** Tallest a logo sized by its width may draw (24–48), so a large brand logo can't blow up the header. */
  logoMaxHeight?: TNumber;
  /**
   * Width ÷ height (¼ to 10), from code only: no field sets it (the bundled wordmark's shape did, until the
   * base went neutral on 2026-10-19). Measured from the image when omitted, which is every case today.
   */
  logoAspectRatio?: number;
  /** The store's name: shown when there is no logo, and what screen readers hear for the logo. */
  title?: TText;
  /** Default: the theme's primary, the badges' colour. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  showAccount?: TBoolean;
  showNotifications?: TBoolean;
  showSearch?: TBoolean;
  /** A menu button. Default: off. */
  showMenu?: TBoolean;
  /** A Favorites button (the saved products, the SDK's wishlist), with their count. Default: off. */
  showWishlist?: TBoolean;
  /** The cart button. Default: on (the shopper's way to checkout). */
  showCart?: TBoolean;
  /**
   * Where the buttons sit. `accountLeft` (default): account and notifications left, search, Favorites
   * and cart right (the menu first on the left). `menuLeft`: menu and search left; notifications,
   * Favorites, account and cart right.
   */
  buttonLayout?: TEnum<"accountLeft" | "menuLeft">;
  /** The notifications button's unread mark: the `count` (default) or a `dot`. */
  notificationBadge?: TEnum<"count" | "dot">;
  /** The unread dot's colour. Default: the theme's accent. */
  dotColor?: TColor;
  /**
   * With the notifications button hidden, mark the account button with the unread dot instead, while there are
   * unread notifications. Default off; only a real `true` turns it on.
   */
  accountUnreadDot?: TBoolean;
  /**
   * The Favorites button's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the star.
   * Default: "star-outline", as a star is Favorites and a heart the Waitlist (ENG-682, 2026-10-19; a
   * heart until then). The screens pass Common Buttons' not-saved icon, which this field overrides.
   */
  wishlistIcon?: TText;
  wishlistCount?: TNumber;
  /** Draw the round outline on the account and cart buttons. */
  showButtonRings?: TBoolean;
  showDivider?: TBoolean;
  unreadCount?: TNumber;
  cartCount?: TNumber;
  /** Default: white, #FFFFFF. */
  backgroundColor?: TColor;
  /** The divider below. Default: light grey, #E2E2E2. */
  borderColor?: TColor;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The rings on the account and cart buttons. Default: grey, #D4D4D4. */
  buttonBorderColor?: TColor;
  /** Default: the theme's primary. */
  badgeColor?: TColor;
  /** Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** The most a badge counts before it shows "+": `"99"` (default, 100 shows "99+") or `"999"` (1000 shows "999+"). */
  maxBadgeCount?: TEnum<"99" | "999">;
  /** The cart button's icon, an Ionicons name; one Ionicons doesn't have, or none, draws the cart. */
  cartIcon?: TText;
  accountLabel?: TText;
  notificationsLabel?: TText;
  searchLabel?: TText;
  cartLabel?: TText;
  menuLabel?: TText;
  /** For screen readers: the Favorites button. Empty: "Favorites" ("Wishlist" until 2026-10-19). */
  wishlistLabel?: TText;
  /** For screen readers, the logo when the store's name is empty. */
  logoLabel?: TText;
  onPressAccount?: () => void;
  onPressNotifications?: () => void;
  onPressSearch?: () => void;
  onPressCart?: () => void;
  onPressMenu?: () => void;
  onPressWishlist?: () => void;
}

const DEFAULTS = {
  title: "",
  cartIcon: "cart-outline",
  accountLabel: "Account",
  notificationsLabel: "Notifications",
  searchLabel: "Search",
  cartLabel: "Cart",
  logoLabel: "Store logo",
  menuLabel: "Menu",
  wishlistLabel: "Favorites",
  wishlistIcon: "star-outline",
};

type IconName = keyof typeof Ionicons.glyphMap;

const BUTTON = 40;
/** The Theme panel's logo size slider. */
const LOGO_WIDTH = { min: 40, max: 200 };
/** How tall a logo may be, by its height or as a cap: the header's 40-point buttons, give or take. */
const LOGO_HEIGHT = { min: 24, max: 48, default: 35 };
/** From a logo four times taller than wide to one ten times wider than tall. */
const LOGO_SHAPE = { min: 0.25, max: 10 };

/**
 * The shapes (width ÷ height) measured so far, by image address: a header mounting on another screen
 * draws its logo at once instead of measuring again. Kept for the app's run only, not on the device.
 */
const measuredShapes = new Map<string, number>();

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The number sent, or undefined when none was sent or it isn't a number (a word). */
function givenNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? asNumber : undefined;
}

/** A count as a whole number of 0 or more: a word, a negative or a fraction never draws a wrong badge. */
const wholeCount = (value: unknown) => Math.max(0, Math.floor(Number(value) || 0));

/** The most a badge counts: 99 unless the PM chose 999 (a publish may send it as a number). */
const badgeLimitOf = (maxBadgeCount: unknown) => (String(maxBadgeCount) === "999" ? 999 : 99);

/** A count as its badge shows it: past the limit, the limit and "+". */
function badgeText(count: number, limit: number) {
  return count > limit ? `${limit}+` : String(count);
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  color: string;
  bordered?: boolean;
  borderColor: string;
  badge?: number;
  badgeColor: string;
  badgeTextColor: string;
  /** The most the badge counts before it shows "+". */
  badgeLimit: number;
  /** Draw the badge as a dot of this colour instead of the count. */
  dot?: string;
  onPress?: () => void;
}

function IconButton({ icon, label, color, bordered, borderColor, badge = 0, badgeColor, badgeTextColor, badgeLimit, dot, onPress }: IconButtonProps) {
  const { text, fontScaling } = useTheme();
  const a11y = badge > 0 ? `${label}, ${badge}` : label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        bordered && { borderWidth: 1, borderColor, borderRadius: BUTTON / 2 },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={icon} size={22} color={color} />
      {badge > 0 && dot ? (
        <View style={[styles.dot, { backgroundColor: dot }]} />
      ) : badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: badgeColor }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: badgeTextColor }, text("body", { size: 10, weight: "700" })]}>{badgeText(badge, badgeLimit)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * Account and notifications on the left, the brand logo in the middle, search and cart on the right;
 * or, laid out menu-first, menu and search on the left and the rest on the right. A menu and a
 * Favorites button are there to switch on, and the cart (shown by default) to switch off. A PM can hide
 * the whole header (`hide`), which keeps only the status bar's room.
 */
export default function StoreHeader01({
  hide = false,
  logo,
  logoWidth,
  logoHeight = LOGO_HEIGHT.default,
  logoMaxHeight = LOGO_HEIGHT.default,
  logoAspectRatio,
  title = DEFAULTS.title,
  titleColor,
  titleTypography,
  showAccount = true,
  showNotifications = true,
  showSearch = true,
  showMenu = false,
  showWishlist = false,
  showCart = true,
  buttonLayout = "accountLeft",
  notificationBadge = "count",
  dotColor,
  accountUnreadDot = false,
  wishlistIcon = DEFAULTS.wishlistIcon,
  wishlistCount = 0,
  showButtonRings = true,
  showDivider = true,
  unreadCount = 0,
  cartCount = 0,
  backgroundColor,
  borderColor,
  iconColor,
  buttonBorderColor,
  badgeColor,
  badgeTextColor,
  maxBadgeCount = "99",
  cartIcon = DEFAULTS.cartIcon,
  accountLabel = DEFAULTS.accountLabel,
  notificationsLabel = DEFAULTS.notificationsLabel,
  searchLabel = DEFAULTS.searchLabel,
  cartLabel = DEFAULTS.cartLabel,
  logoLabel = DEFAULTS.logoLabel,
  menuLabel = DEFAULTS.menuLabel,
  wishlistLabel = DEFAULTS.wishlistLabel,
  onPressAccount,
  onPressNotifications,
  onPressSearch,
  onPressCart,
  onPressMenu,
  onPressWishlist,
}: StoreHeader01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const shared = {
    color: getThemeValue(iconColor, "colors.onBackground"),
    borderColor: getThemeValue(buttonBorderColor, "#D4D4D4"),
    badgeColor: getThemeValue(badgeColor, "colors.primary"),
    badgeTextColor: getThemeValue(badgeTextColor, "colors.onPrimary"),
    badgeLimit: badgeLimitOf(maxBadgeCount),
  };

  const source = typeof logo === "string" ? { uri: logo } : logo;
  const uri = typeof logo === "string" ? logo : undefined;
  // The logo's width and shape, kept in bounds so the logo never disappears. A shape that isn't a
  // number is measured, as when none is sent; a width that isn't a number, or 0, sizes it by its height.
  const givenShape = givenNumber(logoAspectRatio);
  const givenWidth = givenNumber(logoWidth);
  const [measured, setMeasured] = useState<number | null>(null);
  // An image that can't be measured draws as a square, as the base does, rather than staying hidden.
  const [measureFailed, setMeasureFailed] = useState(false);
  const cachedShape = uri ? measuredShapes.get(uri) : undefined;
  const hidden = hide === true;
  useEffect(() => {
    // A hidden header draws no logo, so it measures none; nor does a logo whose shape is given or known.
    if (hidden || givenShape !== undefined || !uri || measuredShapes.has(uri)) return;
    let stillMounted = true;
    setMeasureFailed(false);
    Image.getSize(
      uri,
      (imageWidth, imageHeight) => {
        if (imageHeight <= 0) return;
        const shape = imageWidth / imageHeight;
        measuredShapes.set(uri, shape);
        if (stillMounted) setMeasured(shape);
      },
      () => stillMounted && setMeasureFailed(true),
    );
    return () => {
      stillMounted = false;
    };
  }, [hidden, uri, givenShape]);

  // After every hook, so hiding never changes the hook order. Only a PM's "on" hides it: a bad publish
  // never takes the store's top bar away.
  if (hidden) {
    return <SafeAreaView edges={["top"]} style={{ backgroundColor: getThemeValue(backgroundColor, "#FFFFFF") }} />;
  }

  // The shape, when it is known: given, else cached, else measured. Until then a square is only a guess.
  const knownShape = givenShape ?? cachedShape ?? measured ?? undefined;
  const aspect = clamp(knownShape ?? 1, LOGO_SHAPE.min, LOGO_SHAPE.max, 1);
  const maxHeight = clamp(logoMaxHeight, LOGO_HEIGHT.min, LOGO_HEIGHT.max, LOGO_HEIGHT.default);
  const widthInBounds = givenWidth ? clamp(givenWidth, LOGO_WIDTH.min, LOGO_WIDTH.max, LOGO_WIDTH.min) : undefined;
  // Sized by its width, the logo stops at the cap; sized by its height, that height is held in bounds
  // (a height cleared or in words is the default).
  const height = widthInBounds
    ? Math.min(widthInBounds / aspect, maxHeight)
    : clamp(givenNumber(logoHeight) ?? LOGO_HEIGHT.default, LOGO_HEIGHT.min, LOGO_HEIGHT.max, LOGO_HEIGHT.default);
  // While the shape is unknown a logo sized by its width is drawn in the box it can fill, the width by
  // the cap, and `contain` fits the image to where it lands once measured. One sized by its height can't
  // be boxed, so it waits (hidden, its room held) for the measure, unless that failed or can't be made.
  const shapeUnknown = knownShape === undefined;
  const logoStyle =
    shapeUnknown && widthInBounds
      ? { height: maxHeight, width: widthInBounds }
      : shapeUnknown && uri && !measureFailed
        ? { height, width: height, opacity: 0 }
        : { height, width: height * aspect };
  // What screen readers hear for the heading: the store's name, or for a logo without one, the logo's label.
  const headingLabel = title || (source ? logoLabel || DEFAULTS.logoLabel : "");
  const cartIconName = (typeof cartIcon === "string" && cartIcon in Ionicons.glyphMap ? cartIcon : DEFAULTS.cartIcon) as IconName;
  const wishlistIconName = (
    typeof wishlistIcon === "string" && wishlistIcon in Ionicons.glyphMap ? wishlistIcon : DEFAULTS.wishlistIcon
  ) as IconName;
  const menuFirst = buttonLayout === "menuLeft";
  // `false` is off; anything else a bad publish could send keeps the default.
  const cartShown = showCart !== false;

  const menuButton = showMenu === true ? (
    <IconButton icon="menu-outline" label={menuLabel || DEFAULTS.menuLabel} onPress={onPressMenu} {...shared} />
  ) : null;
  // With the bell hidden, the account button can carry the unread dot instead (off unless the PM turns it on).
  const accountUnread = accountUnreadDot === true && !showNotifications ? wholeCount(unreadCount) : 0;
  const accountButton = showAccount ? (
    <IconButton
      icon="person-outline"
      label={accountLabel || DEFAULTS.accountLabel}
      bordered={showButtonRings}
      badge={accountUnread}
      dot={getThemeValue(dotColor, "colors.accent")}
      onPress={onPressAccount}
      {...shared}
    />
  ) : null;
  const notificationsButton = showNotifications ? (
    <IconButton
      icon="notifications-outline"
      label={notificationsLabel || DEFAULTS.notificationsLabel}
      badge={wholeCount(unreadCount)}
      dot={notificationBadge === "dot" ? getThemeValue(dotColor, "colors.accent") : undefined}
      onPress={onPressNotifications}
      {...shared}
    />
  ) : null;
  const searchButton = showSearch ? (
    <IconButton icon="search-outline" label={searchLabel || DEFAULTS.searchLabel} onPress={onPressSearch} {...shared} />
  ) : null;
  const wishlistButton = showWishlist === true ? (
    <IconButton
      icon={wishlistIconName}
      label={wishlistLabel || DEFAULTS.wishlistLabel}
      badge={wholeCount(wishlistCount)}
      onPress={onPressWishlist}
      {...shared}
    />
  ) : null;
  const cartButton = cartShown ? (
    <IconButton
      icon={cartIconName}
      label={cartLabel || DEFAULTS.cartLabel}
      bordered={showButtonRings}
      badge={wholeCount(cartCount)}
      onPress={onPressCart}
      {...shared}
    />
  ) : null;

  return (
    <SafeAreaView
      edges={["top"]}
      style={{
        backgroundColor: getThemeValue(backgroundColor, "#FFFFFF"),
        borderBottomWidth: showDivider ? StyleSheet.hairlineWidth : 0,
        borderBottomColor: getThemeValue(borderColor, "#E2E2E2"),
      }}
    >
      <View style={styles.row}>
        <View style={styles.side}>
          {menuButton}
          {menuFirst ? searchButton : accountButton}
          {menuFirst ? null : notificationsButton}
        </View>

        <View
          accessible={!!headingLabel}
          accessibilityRole={headingLabel ? "header" : undefined}
          accessibilityLabel={headingLabel || undefined}
          style={styles.center}
        >
          {source ? (
            <Image source={source} resizeMode="contain" style={logoStyle} />
          ) : (
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[styles.title, { color: getThemeValue(titleColor, "colors.primary") }, text("heading", { size: 20, weight: "700" }, titleTypography)]}
            >
              {title}
            </Text>
          )}
        </View>

        <View style={[styles.side, styles.end]}>
          {menuFirst ? notificationsButton : searchButton}
          {wishlistButton}
          {menuFirst ? accountButton : null}
          {cartButton}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8 },
  side: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
  end: { justifyContent: "flex-end" },
  center: { alignItems: "center", justifyContent: "center" },
  title: { letterSpacing: 0.5 },
  button: { width: BUTTON, height: BUTTON, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.5 },
  // The unread mark as a dot, at the bell's top right.
  dot: { position: "absolute", top: 8, right: 9, width: 8, height: 8, borderRadius: 4 },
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
});
