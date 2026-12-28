import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Money } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductTitle01Props {
  llPath?: string;
  title?: string;
  /**
   * The chosen variant ("Olive / Small": sdk-shopify's `selection.label`), drawn after the title when
   * `showSelectedVariant` is on: "Lauren Dress Olive / Small".
   */
  selectedVariantLabel?: string;
  /** Few left: shows the low-stock line. */
  lowStock?: boolean;
  /** The brand, over the title when `showVendor` is on. */
  vendor?: string;
  /** The chosen variant's price, under the title when `showPrice` is on. */
  price?: Money | null;
  /** Before the sale; null when it isn't on sale. */
  compareAtPrice?: Money | null;
  /** Whether it can be bought, for the stock line; undefined while unknown. */
  inStock?: boolean;
  /** Out of five, and how many reviews it is the average of; null without any. */
  rating?: { stars: number; count: number } | null;
  onShare?: () => void;
  /** A photo of the chosen variant, beside the title (the variant page). Without one, the title has the row. */
  imageUrl?: string | null;
  /** The product is in the shopper's favourites: the star is filled. */
  isFavorite?: boolean;
  /** Omitted where there is nothing to favourite, rather than an inert star. */
  onToggleFavorite?: () => void;

  /** Default: off. */
  showVendor?: TBoolean;
  /** Default: off. */
  showPrice?: TBoolean;
  /** Default: off. */
  showStock?: TBoolean;
  /** Stars, on a product with reviews. Default: off. */
  showRating?: TBoolean;
  /** After the price: "incl. VAT". */
  taxLabel?: TText;
  /** On a sale: `{percent}` becomes what it saves. Empty: none. */
  saleLabel?: TText;
  inStockLabel?: TText;
  outOfStockLabel?: TText;
  /** For screen readers: the stars. `{rating}` is out of 5 and `{count}` the reviews. */
  ratingAccessibilityLabel?: TText;
  /** Default: light grey, #999999. */
  vendorColor?: TColor;
  /** Default: the theme's primary. */
  priceColor?: TColor;
  priceTypography?: TTypography;
  /** The sale label. Default: red, #C62828. */
  saleColor?: TColor;
  /** Default: green, #2E7D32. */
  inStockColor?: TColor;
  /** Default: amber, #FFC700. */
  ratingColor?: TColor;
  showShare?: TBoolean;
  /** The chosen variant after the title, when the screen gives one. Off by default. */
  showSelectedVariant?: TBoolean;
  /**
   * The chosen variant's price under the title, with the compare-at price on a sale. Read by the Product screen,
   * which draws it (fleet-lift-2 story 27); the tile itself draws nothing for it. Off by default.
   */
  showPriceUnderTitle?: TBoolean;
  showLowStock?: TBoolean;
  /** The photo beside the title, when the screen gives one. */
  showImage?: TBoolean;
  /** The favourite star, when the screen gives it something to do. */
  showFavorite?: TBoolean;
  lowStockMessage?: TText;
  shareLabel?: TText;
  /** For screen readers: the star on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star on a favourite. */
  removeFavoriteLabel?: TText;
  /** The star on a favourite. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteSavedIcon?: TText;
  /** The star on a product that isn't a favourite yet. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteNotSavedIcon?: TText;

  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The low-stock line. Default: red, #B3261E. */
  lowStockColor?: TColor;
  /** The share icon. Default: the theme's onBackground. */
  shareIconColor?: TColor;
  /**
   * The share button's ring. Default: the theme's onBackground, the icon's own default. Until 2026-10-19 it was
   * `shareIconColor`'s: a ring never takes the icon's field (§6.2 rule 17), so a PM who sets one sets both.
   */
  shareBorderColor?: TColor;
  /** The share button's size, 32–56. Default 44. */
  shareButtonSize?: TNumber;
  /** The share icon's size, 14–28. Default 20. */
  shareIconSize?: TNumber;
  /** The star, saved or not: it fills in rather than changing colour. Default: the theme's primary. */
  favoriteColor?: TColor;
  /** The photo's shape, width to height. */
  imageAspectRatio?: TAspectRatio;
  /** The photo's corner radius, 0–24. */
  imageRadius?: TNumber;
  /** Behind the photo while it loads. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** Padding and margin. Default: 20 above (under the media's rule), 16 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  lowStockMessage: "Hurry! Only a few pieces left.",
  saleLabel: "Save {percent}%",
  inStockLabel: "In stock",
  outOfStockLabel: "Out of stock",
  ratingAccessibilityLabel: "Rated {rating} out of 5, {count} reviews",
  shareLabel: "Share",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
  favoriteSavedIcon: "heart" as IconName,
  favoriteNotSavedIcon: "heart-outline" as IconName,
};

/** The photo beside the title: a thumbnail's width. */
const PHOTO_WIDTH = 96;

/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

const SPACING: TSpacing = { paddingTop: 20, paddingRight: 16, paddingLeft: 16 };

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

/** An icon the app can draw, else the tile's own. */
const iconOr = (name: unknown, fallback: IconName) =>
  (typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? name : fallback) as IconName;

/**
 * The PDP's title row: the title (and, when the PM turns it on, the chosen variant after it), a share
 * button, and the low-stock line under it.
 * On the variant page it is the product sheet's header (2026-10-05): the chosen variant's
 * photo beside the title and the favourite star at the end of the row. Each shows only when the screen
 * gives it one (a photo, something for the star to do), so the product page's row is unchanged.
 */
export default function ProductTitle01({
  title,
  selectedVariantLabel,
  lowStock = false,
  vendor,
  price,
  compareAtPrice,
  inStock,
  rating,
  showVendor = false,
  showPrice = false,
  showStock = false,
  showRating = false,
  taxLabel,
  saleLabel = DEFAULTS.saleLabel,
  inStockLabel = DEFAULTS.inStockLabel,
  outOfStockLabel = DEFAULTS.outOfStockLabel,
  ratingAccessibilityLabel = DEFAULTS.ratingAccessibilityLabel,
  vendorColor,
  priceColor,
  priceTypography,
  saleColor,
  inStockColor,
  ratingColor,
  onShare,
  imageUrl,
  isFavorite = false,
  onToggleFavorite,
  showShare = true,
  showSelectedVariant = false,
  showLowStock = true,
  showImage = true,
  showFavorite = true,
  lowStockMessage = DEFAULTS.lowStockMessage,
  shareLabel = DEFAULTS.shareLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  titleColor,
  titleTypography,
  lowStockColor,
  shareIconColor,
  shareBorderColor,
  shareButtonSize,
  shareIconSize,
  favoriteColor,
  imageAspectRatio,
  imageRadius,
  imageBackgroundColor,
  spacing,
}: ProductTitle01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = {
    text: getThemeValue(titleColor, "colors.onBackground"),
  };
  const shareInk = getThemeValue(shareIconColor, "colors.onBackground");
  const shareSize = clamp(shareButtonSize, 32, 56, 44);
  const shareButtonStyle = { width: shareSize, height: shareSize, borderColor: getThemeValue(shareBorderColor, "colors.onBackground") };
  // The chosen variant follows the title as part of the heading, only once the title is there.
  const chosenVariant = showSelectedVariant === true && title && typeof selectedVariantLabel === "string" ? selectedVariantLabel.trim() : "";
  const photo = showImage && imageUrl ? imageUrl : null;
  const photoStyle = {
    width: PHOTO_WIDTH,
    height: Math.round(PHOTO_WIDTH / (aspectOf(imageAspectRatio) ?? 3 / 4)),
    borderRadius: clamp(imageRadius, 0, 24, 12),
    backgroundColor: getThemeValue(imageBackgroundColor, "#F1F1F1"),
  };
  const saving = price && compareAtPrice ? Math.round((1 - Number(price.amount) / Number(compareAtPrice.amount)) * 100) : 0;
  const stockInk = inStock ? getThemeValue(inStockColor, "#2E7D32") : "#707070";
  const stars = showRating === true && rating && rating.count > 0 ? rating : null;

  return (
    <View style={[styles.root, spacingStyle(spacing, SPACING)]}>
      <View style={styles.row}>
        {/* The title beside it names the product, so a screen reader passes over the photo. */}
        {photo && <Image source={{ uri: photo }} style={photoStyle} resizeMode="cover" transition={0} />}
        <View style={styles.titleCol}>
          {showVendor === true && vendor ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.atStart, { color: getThemeValue(vendorColor, "#999999") }, text("body", { size: 14 })]}>{vendor}</Text>
          ) : null}
          <Text
            allowFontScaling={fontScaling}
            // The page's heading, for a screen reader to jump to; none while the name is still loading.
            accessibilityRole={title ? "header" : undefined}
            style={[styles.atStart, { color: colors.text }, text("heading", { size: 17.5, lineHeight: 24.5 }, titleTypography)]}
          >
            {chosenVariant ? `${title} ${chosenVariant}` : title}
          </Text>
        </View>
        {showFavorite && !!onToggleFavorite && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? removeFavoriteLabel || DEFAULTS.removeFavoriteLabel : addFavoriteLabel || DEFAULTS.addFavoriteLabel}
            accessibilityState={{ selected: isFavorite }}
            // A 22pt star with a 44pt reach.
            hitSlop={11}
            onPress={onToggleFavorite}
            style={({ pressed }) => [styles.favorite, pressed && styles.pressed]}
          >
            <Ionicons
              name={isFavorite ? iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon) : iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon)}
              size={22}
              color={getThemeValue(favoriteColor, "colors.primary")}
            />
          </Pressable>
        )}
        {showShare && !!onShare && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shareLabel || DEFAULTS.shareLabel}
            // A smaller button keeps a 44pt reach.
            hitSlop={Math.max(0, (44 - shareSize) / 2)}
            onPress={onShare}
            style={({ pressed }) => [styles.share, shareButtonStyle, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={clamp(shareIconSize, 14, 28, 20)} color={shareInk} />
          </Pressable>
        )}
      </View>
      {stars ? (
        <View
          accessible
          accessibilityLabel={(ratingAccessibilityLabel || DEFAULTS.ratingAccessibilityLabel).split("{rating}").join(String(Math.round(stars.stars * 10) / 10)).split("{count}").join(String(stars.count))}
          style={styles.line}
        >
          {[0, 1, 2, 3, 4].map((index) => (
            <Ionicons key={index} name={stars.stars >= index + 0.75 ? "star" : stars.stars >= index + 0.25 ? "star-half" : "star-outline"} size={16} color={getThemeValue(ratingColor, "#FFC700")} />
          ))}
          <Text allowFontScaling={fontScaling} style={[{ color: "#707070" }, text("body", { size: 14 })]}>{`(${stars.count})`}</Text>
        </View>
      ) : null}
      {showPrice === true && price ? (
        <View style={styles.price}>
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(priceColor, "colors.primary") }, text("heading", { size: 26, lineHeight: 32, weight: "700" }, priceTypography)]}>{formatMoney(price)}</Text>
          {compareAtPrice ? <Text allowFontScaling={fontScaling} style={[styles.strike, { color: "#707070" }, text("body", { size: 16 })]}>{formatMoney(compareAtPrice)}</Text> : null}
          {taxLabel ? <Text allowFontScaling={fontScaling} style={[{ color: colors.text }, text("body", { size: 12 })]}>{taxLabel}</Text> : null}
          {saving > 0 && saleLabel ? (
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(saleColor, "#C62828") }, text("body", { size: 14, weight: "700" })]}>{saleLabel.split("{percent}").join(String(saving))}</Text>
          ) : null}
        </View>
      ) : null}
      {showStock === true && inStock !== undefined ? (
        <View style={styles.line}>
          <View style={[styles.dot, { backgroundColor: stockInk }]} />
          <Text allowFontScaling={fontScaling} style={[{ color: stockInk }, text("body", { size: 14, weight: "500" })]}>{inStock ? inStockLabel || DEFAULTS.inStockLabel : outOfStockLabel || DEFAULTS.outOfStockLabel}</Text>
        </View>
      ) : null}
      {showLowStock && lowStock && (
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(lowStockColor, "#B3261E") }, text("body", { size: 14 })]}>
          {lowStockMessage}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  line: { flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginEnd: 2 },
  price: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 10 },
  strike: { textDecorationLine: "line-through" },
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  titleCol: { flex: 1, gap: 8 },
  // As wide as its words, from the line's start: a Latin brand sits at the right on an Arabic page.
  atStart: { alignSelf: "flex-start", maxWidth: "100%" },
  // 2pt down puts the star level with the title's capitals.
  favorite: { paddingTop: 2 },
  share: { alignItems: "center", justifyContent: "center", borderRadius: 9999, borderWidth: 1 },
  pressed: { opacity: 0.7 },
});
