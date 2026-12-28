import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useMemo, type ReactElement } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface RecentlyViewed01Props {
  llPath?: string;
  /**
   * The products this phone viewed, newest first, with today's price and stock (sdk-shopify
   * `useRecentlyViewed`), card-sized images.
   */
  products?: TList<Product>;
  /** The products are being read and none are known yet: the heading and a spinner. */
  loading?: boolean;
  /** A tap on a card. The screen opens that product. */
  onPressProduct?: (product: Product) => void;
  /** The Add to Cart button. The screen decides what it does (a variant page, or adding the one variant). */
  onQuickAdd?: (product: Product) => void;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;
  /** IDs of the shopper's favourites: their icon shows as saved. */
  favoriteIds?: TList<string>;
  /** The favourite icon. The screen decides what it does (sdk-shopify's `useWishlist().toggle`). */
  onToggleFavorite?: (product: Product) => void;

  /** Products shown at most, 2–12. The screen reads the same number and never more. Default: 8. */
  productCount?: TNumber;
  /** For screen readers: the spinner while the products load. Default: "Loading recently viewed products". */
  loadingLabel?: TText;

  /** A favourite icon on each photo's top right, in a 34pt circle. Default: off. */
  showFavorites?: TBoolean;
  /** An Ionicons name: the icon on a favourite. */
  favoriteSavedIcon?: TText;
  /** An Ionicons name: the icon on a product that isn't a favourite yet. */
  favoriteNotSavedIcon?: TText;
  /** For screen readers: the icon on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the icon on a favourite. */
  removeFavoriteLabel?: TText;
  /** The favourite icon's colour. Default: the theme's primary. */
  favoriteColor?: TColor;
  /**
   * A circle behind the favourite icon. Default: none, a plain star on the photo (decided 2026-10-22, Head
   * of Engineering: "Plain star" on every product card); a colour draws the 34pt circle in it.
   */
  favoriteBackgroundColor?: TColor;

  /** An Add to Cart button on each card (on unless the PM turns it off; what a tap does is the app's Quick Add setting). */
  showQuickAdd?: TBoolean;
  /**
   * How Add to Cart is drawn: `plusOnPhoto` (the default, as the cards are small), a small round + at the
   * photo's bottom right, with no words; `outlined`, a rounded outline with the cart icon, under the
   * price; `filled`, a square-cornered plate across the card's foot, with no icon.
   */
  quickAddButton?: TEnum<"outlined" | "filled" | "plusOnPhoto">;
  /** The button's colour: its outline, or its plate when filled or a +. Default: the theme's primary. */
  quickAddColor?: TColor;
  /** The button's words and icon. Default: the theme's primary when outlined, else its onPrimary. */
  quickAddTextColor?: TColor;
  /** The disabled button's colour on a product that can't be bought: its outline, or its plate. Default: grey, #D4D4D4. */
  soldOutButtonColor?: TColor;
  /** The disabled button's words and icon. Default: grey, #707070. */
  soldOutButtonTextColor?: TColor;
  addToCartLabel?: TText;
  /**
   * For screen readers: the Add to Cart button. `{addToCartLabel}` becomes the button's word (Add to
   * Cart, or Sold out) and `{title}` the product.
   */
  addToCartAccessibilityLabel?: TText;
  /** The disabled button's word on a product that can't be bought. */
  soldOutLabel?: TText;
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** An Ionicons name: the icon before the outlined button's word. */
  cartIcon?: TText;

  /** The heading. Emptied, the section has none. Default: "Recently Viewed". */
  title?: TText;
  showTitle?: TBoolean;
  /** Where the heading sits: `left` (the default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Hides the section (it hides itself while there is nothing to show). */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;
  /** Card width as a share of the screen, 0.15–0.6. Default: 0.17, five small cards across. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24. Default: 8. */
  gap?: TNumber;

  /** The photo's shape. Default: "5:7", a tall portrait. */
  imageAspectRatio?: TAspectRatio;
  /** The ground behind each photo (seen round a whole photo). Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /**
   * The photo's outline: `rectangle` (the default), the Image Shape; `circle`, a square photo drawn round;
   * `oval`, the Image Shape with fully round ends.
   */
  photoShape?: TEnum<"rectangle" | "circle" | "oval">;
  /** Lines of product title, 1–3. Default: 2. */
  titleLines?: TEnum<"1" | "2" | "3">;
  /** The price under the name. Default: on. */
  showPrice?: TBoolean;
  /** The compare-at price, struck through, beside the price of a product on sale. Default: on. */
  showCompareAtPrice?: TBoolean;
  /** Card corner radius, 0–16. Default: 0. */
  cardRadius?: TNumber;
  /** Default: off. */
  showCardBorder?: TBoolean;
  /** The card's fill. Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's outline, when shown. Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;
  /** Padding inside the card, round the photo, the name and price, and a filled Add to Cart. Default: none. */
  cardSpacing?: TSpacing;
  /** Padding round the product name and price, inside the card. Default: 8 above, none at the sides or below. */
  textSpacing?: TSpacing;
  /** Gap between the product name and the price, 0–12. Default: 2. */
  textGap?: TNumber;
  /** Where the name and price sit across the card: `left` (the default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The price before the sale, struck through beside the price. Default: grey, #707070. */
  compareAtPriceColor?: TColor;
  priceTypography?: TTypography;
}

const DEFAULTS = {
  title: "Recently Viewed",
  productCount: 8,
  loadingLabel: "Loading recently viewed products",
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
  favoriteSavedIcon: "heart",
  favoriteNotSavedIcon: "heart-outline",
} as const;
/** The fewest and the most products the section shows (and the screen reads). */
const FEWEST_PRODUCTS = 2;
const MOST_PRODUCTS = 12;
/** Five small cards across a phone, as the old Recently Viewed Items tile drew them. */
const CARD_WIDTH_FRACTION = 0.17;
const GAP = 8;
const SPACING: TSpacing = { marginTop: 24 };
/** The name sits under the photo, in line with its left edge. */
const TEXT_SPACING: TSpacing = { paddingTop: 8, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 };
/** The section's own room at the screen's left and right, round the heading and the cards. */
const SIDE_ROOM = 16;
/** The favourite icon's circle, and its room from the photo's corner. */
const FAVORITE_SIZE = 34;
const FAVORITE_ROOM = 6;
/** Big enough to round any photo's ends fully: the corners are cut down to half the shorter side. */
const FULLY_ROUND = 9999;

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
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * How many products the section shows: a whole number, 2–12, and 8 when unset or not a number. The
 * wiring reads the same number with the same sum, so the section never shows fewer than it read.
 */
function productCountOf(requested: unknown): number {
  return Math.min(MOST_PRODUCTS, Math.max(FEWEST_PRODUCTS, Math.round(Number(requested) || DEFAULTS.productCount)));
}

/** Words the PM set, or the default when emptied or not words: every button and spinner has a name. */
function wordsOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

const hasDiscount = (product: Product) =>
  Number(product.compareAtPriceRange?.min.amount ?? 0) > Number(product.priceRange.min.amount);

/** The PM's Ionicons name, or the default when the icon set has no icon by that name. */
function iconOrDefault(name: string | undefined, fallback: IconName): IconName {
  return typeof name === "string" && name in Ionicons.glyphMap ? (name as IconName) : fallback;
}

interface CardStyle {
  width: number;
  aspect: number;
  fit: "cover" | "contain";
  /** The photo's outline: the Image Shape, a circle, or the Image Shape with round ends. */
  photoShape: "rectangle" | "circle" | "oval";
  showPrice: boolean;
  radius: number;
  border: boolean;
  /** Inside the card, round the photo and the name and price. */
  spacing: TSpacing;
  /**
   * How far the card's contents sit from its edges (the card's spacing): the favourite icon and the +
   * sit on the photo, and a filled Add to Cart lines up with it.
   */
  inset: { top: number; right: number; bottom: number; left: number };
  /** Round the name and price. */
  textSpacing: TSpacing;
  /** Between the name and the price. */
  textGap: number;
  textAlign: "left" | "center";
  lines: number;
  showCompareAt: boolean;
  quickAddButton: "outlined" | "filled" | "plusOnPhoto";
  colors: {
    card: string;
    border: string;
    lightBackground: string;
    title: string;
    price: string;
    compareAtPrice: string;
    quickAdd: string;
    quickAddText: string;
    soldOutButton: string;
    soldOutButtonText: string;
    favorite: string;
    /** None by default: a plain star. */
    favoriteBackground: string | undefined;
  };
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
}

/** The Add to Cart button's words and icon, for every card. */
interface QuickAddOptions {
  show: boolean;
  addToCartLabel: string;
  addToCartAccessibilityLabel: string;
  soldOutLabel: string;
  addingLabel: string;
  cartIcon: IconName;
}

/** The favourite icon's icons and screen-reader words, for every card. */
interface FavoriteOptions {
  show: boolean;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  addFavoriteLabel: string;
  removeFavoriteLabel: string;
}

interface CardProps {
  product: Product;
  cardStyle: CardStyle;
  quickAdd: QuickAddOptions;
  favoriteButton: FavoriteOptions;
  /** The screen is adding this product to the cart: its button shows a spinner. */
  adding: boolean;
  /** The product is one of the shopper's favourites. */
  favorite: boolean;
  onPress?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  onToggleFavorite?: (product: Product) => void;
}

/**
 * A copy of ProductSection01's card, the product tiles' `ProductCard.tsx` since that tile's split (2026-10-20;
 * a tile never imports another), its photo always above the words.
 */
const Card = memo(function Card({ product, cardStyle, quickAdd, favoriteButton, adding, favorite, onPress, onQuickAdd, onToggleFavorite }: CardProps) {
  const { text, fontScaling } = useTheme();
  const { colors, inset } = cardStyle;
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const price = formatMoney(product.priceRange.min);
  const canBuy = product.availableForSale;
  const buttonLabel = canBuy ? quickAdd.addToCartLabel : quickAdd.soldOutLabel;
  const buttonColor = canBuy ? colors.quickAdd : colors.soldOutButton;
  const buttonContentColor = canBuy ? colors.quickAddText : colors.soldOutButtonText;
  const buttonName = quickAdd.addToCartAccessibilityLabel.split("{addToCartLabel}").join(buttonLabel).split("{title}").join(product.title);
  const filled = cardStyle.quickAddButton === "filled";
  const plusOnPhoto = cardStyle.quickAddButton === "plusOnPhoto";
  // A circle is square, whatever the Image Shape.
  const photoAspect = cardStyle.photoShape === "circle" ? 1 : cardStyle.aspect;
  const photoLook = [
    styles.image,
    { aspectRatio: photoAspect, backgroundColor: colors.lightBackground },
    cardStyle.photoShape !== "rectangle" && styles.roundPhoto,
  ];
  // Outlined: the card's colour inside an outline in the button's colour. Filled: a plate in the
  // button's colour, as wide as the photo above it (the card's spacing on each side and below).
  const buttonLook = filled
    ? [styles.quickAddFilled, { backgroundColor: buttonColor, marginLeft: inset.left, marginRight: inset.right, marginBottom: inset.bottom }]
    : { backgroundColor: colors.card, borderColor: buttonColor };
  const centred = cardStyle.textAlign === "center";

  return (
    <View
      style={[
        styles.card,
        {
          width: cardStyle.width,
          borderRadius: cardStyle.radius,
          borderWidth: cardStyle.border ? 1 : 0,
          borderColor: colors.border,
          backgroundColor: colors.card,
        },
        // With a button at the foot, every card is the row's height, so the buttons line up.
        quickAdd.show && !plusOnPhoto && styles.rowHeight,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${product.title}, ${price}`}
        onPress={() => onPress?.(product)}
        style={({ pressed }) => [cardStyle.spacing, pressed && styles.pressed]}
      >
        {image ? (
          <Image source={{ uri: image }} style={photoLook} resizeMode={cardStyle.fit} transition={0} />
        ) : (
          <View style={photoLook} />
        )}
        <View style={[cardStyle.textSpacing, { gap: cardStyle.textGap }]}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={cardStyle.lines}
            style={[{ color: colors.title }, centred && styles.centred, text("body", { size: 12, weight: "500" }, cardStyle.productTitleTypography)]}
          >
            {product.title}
          </Text>
          {cardStyle.showPrice ? (
            <View style={[styles.priceRow, centred && styles.priceRowCentred]}>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12, weight: "400" }, cardStyle.priceTypography)]}>{price}</Text>
              {cardStyle.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
                <Text allowFontScaling={fontScaling} style={[styles.strike, { color: colors.compareAtPrice }, text("body", { size: 12, weight: "400" }, cardStyle.priceTypography)]}>
                  {formatMoney(product.compareAtPriceRange.min)}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>

      {/* On the photo's top right, beside the card's link, never inside it. */}
      {favoriteButton.show ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? favoriteButton.removeFavoriteLabel : favoriteButton.addFavoriteLabel}
          accessibilityState={{ selected: favorite }}
          // A 44pt target round the 34pt box (a circle when the PM gives it a colour).
          hitSlop={5}
          onPress={() => onToggleFavorite?.(product)}
          style={({ pressed }) => [
            styles.favorite,
            { top: inset.top + FAVORITE_ROOM, right: inset.right + FAVORITE_ROOM, backgroundColor: colors.favoriteBackground },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name={favorite ? favoriteButton.favoriteSavedIcon : favoriteButton.favoriteNotSavedIcon} size={18} color={colors.favorite} />
        </Pressable>
      ) : null}

      {/* A + at the photo's bottom right: a layer the photo's size over the card's link, never inside it. */}
      {quickAdd.show && plusOnPhoto ? (
        <View pointerEvents="box-none" style={[styles.layer, { top: inset.top, left: inset.left, right: inset.right, aspectRatio: photoAspect }]}>
          {adding ? (
            <View style={[styles.plus, { backgroundColor: buttonColor }]}>
              <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={quickAdd.addingLabel} size="small" color={buttonContentColor} />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={buttonName}
              accessibilityState={{ disabled: !canBuy }}
              disabled={!canBuy}
              // A 44pt target round the 32pt circle.
              hitSlop={6}
              onPress={() => onQuickAdd?.(product)}
              style={({ pressed }) => [styles.plus, { backgroundColor: buttonColor }, pressed && styles.pressed]}
            >
              <Ionicons name="add" size={20} color={buttonContentColor} />
            </Pressable>
          )}
        </View>
      ) : null}

      {/* Beside the card's link, never inside it; at the card's foot, so a row's buttons line up. */}
      {quickAdd.show && !plusOnPhoto ? (
        adding ? (
          <View style={[styles.quickAdd, buttonLook]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={quickAdd.addingLabel} color={buttonContentColor} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonName}
            accessibilityState={{ disabled: !canBuy }}
            disabled={!canBuy}
            onPress={() => onQuickAdd?.(product)}
            style={({ pressed }) => [styles.quickAdd, buttonLook, pressed && styles.pressed]}
          >
            {filled ? null : <Ionicons name={quickAdd.cartIcon} size={16} color={buttonContentColor} />}
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.quickAddLabel, { color: buttonContentColor }, text("body", { size: 12, weight: "600" })]}>
              {buttonLabel}
            </Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
});

/**
 * The products this phone viewed lately, newest first, as a sideways row of small cards under a
 * heading (the old catalog's Recently Viewed Items). The screen reads them (sdk-shopify
 * `useRecentlyViewed`, kept on the phone, with today's price and stock) and passes them in. While they
 * load and none are known it shows the heading and a spinner; with none viewed it draws nothing, so it
 * leaves no gap. The card is a copy of ProductSection01's, now the product tiles' (a tile never imports
 * another), with the same fields: a tap opens the product, and it offers Quick Add to Cart and the favourite icon.
 */
export default function RecentlyViewed01({
  products = [],
  loading = false,
  onPressProduct,
  onQuickAdd,
  addingProductIds = [],
  favoriteIds = [],
  onToggleFavorite,
  productCount,
  loadingLabel = DEFAULTS.loadingLabel,
  showFavorites = false,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  favoriteColor,
  favoriteBackgroundColor,
  // On every card unless the PM turns it off (§6.2 rule 15); what a tap does is the app's "Quick Add".
  showQuickAdd = true,
  quickAddButton = "plusOnPhoto",
  quickAddColor,
  quickAddTextColor,
  soldOutButtonColor,
  soldOutButtonTextColor,
  addToCartLabel = DEFAULTS.addToCartLabel,
  addToCartAccessibilityLabel = DEFAULTS.addToCartAccessibilityLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  addingLabel = DEFAULTS.addingLabel,
  cartIcon = DEFAULTS.cartIcon,
  title = DEFAULTS.title,
  showTitle = true,
  titleAlign = "left",
  titleColor,
  titleTypography,
  hide = false,
  spacing,
  cardWidthFraction,
  gap,
  imageAspectRatio = "5:7",
  imageBackgroundColor,
  imageFit = "cover",
  photoShape = "rectangle",
  titleLines = "2",
  showPrice = true,
  showCompareAtPrice = true,
  cardRadius,
  showCardBorder = false,
  cardColor,
  cardBorderColor,
  cardSpacing,
  textSpacing,
  textGap,
  textAlign = "left",
  productTitleColor,
  productTitleTypography,
  priceColor,
  compareAtPriceColor,
  priceTypography,
}: RecentlyViewed01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // One object while nothing it depends on changes: the cards are memoised on it.
  const cardStyle = useMemo<CardStyle>(() => {
    const cardSpacingBox = spacingStyle(cardSpacing, {});
    // Anything but "outlined" or "filled" (a bad publish included) is the + on the photo.
    const buttonKind = quickAddButton === "outlined" || quickAddButton === "filled" ? quickAddButton : "plusOnPhoto";
    return {
      width: Math.round(screenWidth * clamp(cardWidthFraction, 0.15, 0.6, CARD_WIDTH_FRACTION)),
      // Anything off the list (a bad publish included) is the tall portrait.
      aspect: aspectOf(imageAspectRatio) ?? 5 / 7,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      // Anything off the list (a bad publish included) is the plain rectangle.
      photoShape: photoShape === "circle" || photoShape === "oval" ? photoShape : "rectangle",
      // Only a PM's "off" hides the price.
      showPrice: showPrice !== false,
      radius: clamp(cardRadius, 0, 16, 0),
      // Only a PM's "on" draws the border.
      border: showCardBorder === true,
      spacing: cardSpacingBox,
      inset: {
        top: (cardSpacingBox.paddingTop ?? 0) + (cardSpacingBox.marginTop ?? 0),
        right: (cardSpacingBox.paddingRight ?? 0) + (cardSpacingBox.marginRight ?? 0),
        bottom: (cardSpacingBox.paddingBottom ?? 0) + (cardSpacingBox.marginBottom ?? 0),
        left: (cardSpacingBox.paddingLeft ?? 0) + (cardSpacingBox.marginLeft ?? 0),
      },
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: clamp(textGap, 0, 12, 2),
      // Anything but "center" (a bad publish included) is left.
      textAlign: textAlign === "center" ? "center" : "left",
      lines: Math.round(clamp(titleLines, 1, 3, 2)),
      // Only a PM's "off" hides the compare-at price.
      showCompareAt: showCompareAtPrice !== false,
      quickAddButton: buttonKind,
      colors: {
        card: getThemeValue(cardColor, "#FFFFFF"),
        border: getThemeValue(cardBorderColor, "#E2E2E2"),
        lightBackground: getThemeValue(imageBackgroundColor, "#F1F1F1"),
        title: getThemeValue(productTitleColor, "colors.onBackground"),
        price: getThemeValue(priceColor, "colors.onBackground"),
        compareAtPrice: getThemeValue(compareAtPriceColor, "#707070"),
        quickAdd: getThemeValue(quickAddColor, "colors.primary"),
        quickAddText: getThemeValue(quickAddTextColor, buttonKind === "outlined" ? "colors.primary" : "colors.onPrimary"),
        soldOutButton: getThemeValue(soldOutButtonColor, "#D4D4D4"),
        soldOutButtonText: getThemeValue(soldOutButtonTextColor, "#707070"),
        favorite: getThemeValue(favoriteColor, "colors.primary"),
        favoriteBackground: getThemeValue(favoriteBackgroundColor),
      },
      productTitleTypography,
      priceTypography,
    };
  }, [
    screenWidth,
    cardWidthFraction,
    imageAspectRatio,
    imageFit,
    photoShape,
    showPrice,
    cardRadius,
    showCardBorder,
    cardSpacing,
    textSpacing,
    textGap,
    textAlign,
    titleLines,
    showCompareAtPrice,
    quickAddButton,
    getThemeValue,
    cardColor,
    cardBorderColor,
    imageBackgroundColor,
    productTitleColor,
    priceColor,
    compareAtPriceColor,
    quickAddColor,
    quickAddTextColor,
    soldOutButtonColor,
    soldOutButtonTextColor,
    favoriteColor,
    favoriteBackgroundColor,
    productTitleTypography,
    priceTypography,
  ]);
  const quickAdd = useMemo<QuickAddOptions>(
    () => ({
      show: showQuickAdd === true,
      // A label the PM cleared falls back to its default: the button and spinner always have a name.
      addToCartLabel: wordsOr(addToCartLabel, DEFAULTS.addToCartLabel),
      addToCartAccessibilityLabel: wordsOr(addToCartAccessibilityLabel, DEFAULTS.addToCartAccessibilityLabel),
      soldOutLabel: wordsOr(soldOutLabel, DEFAULTS.soldOutLabel),
      addingLabel: wordsOr(addingLabel, DEFAULTS.addingLabel),
      cartIcon: iconOrDefault(cartIcon, DEFAULTS.cartIcon),
    }),
    [showQuickAdd, addToCartLabel, addToCartAccessibilityLabel, soldOutLabel, addingLabel, cartIcon],
  );
  const favoriteButton = useMemo<FavoriteOptions>(
    () => ({
      show: showFavorites === true,
      favoriteSavedIcon: iconOrDefault(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon),
      favoriteNotSavedIcon: iconOrDefault(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon),
      // A label the PM cleared falls back to its default: the icon always has a name.
      addFavoriteLabel: wordsOr(addFavoriteLabel, DEFAULTS.addFavoriteLabel),
      removeFavoriteLabel: wordsOr(removeFavoriteLabel, DEFAULTS.removeFavoriteLabel),
    }),
    [showFavorites, favoriteSavedIcon, favoriteNotSavedIcon, addFavoriteLabel, removeFavoriteLabel],
  );
  const productsBeingAdded = useMemo(() => new Set(addingProductIds), [addingProductIds]);
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const shownProducts = useMemo(
    () => (Array.isArray(products) ? products : []).slice(0, productCountOf(productCount)),
    [products, productCount],
  );
  const gapBetweenCards = clamp(gap, 4, 24, GAP);
  // What the row redraws its cards for: a card's own props say which of them changed.
  const cardInputs = useMemo(
    () => ({ cardStyle, quickAdd, favoriteButton, productsBeingAdded, favorites, gapBetweenCards }),
    [cardStyle, quickAdd, favoriteButton, productsBeingAdded, favorites, gapBetweenCards],
  );

  // The spinner shows only while no products are: a refresh keeps the cards on screen.
  const waiting = loading === true && shownProducts.length === 0;
  // After every hook, so hiding never changes the hook order. Nothing viewed: nothing drawn, no gap.
  if (hide === true) return null;
  if (shownProducts.length === 0 && !waiting) return <EmptyTilePlaceholder tileName="RecentlyViewed01" height={300} message="Shows the products this shopper viewed" />;

  const titleWords = typeof title === "string" ? title.trim() : "";
  const headingShown = showTitle !== false && titleWords !== "";

  let body: ReactElement;
  if (waiting) {
    body = (
      <View style={styles.state}>
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={wordsOr(loadingLabel, DEFAULTS.loadingLabel)}
          color={getThemeValue("colors.primary")}
        />
      </View>
    );
  } else {
    body = (
      // At most 12 cards: FlatList (FlashList is for lists over 15), every card drawn at once.
      <FlatList
        horizontal
        data={shownProducts}
        keyExtractor={(product) => product.id}
        extraData={cardInputs}
        initialNumToRender={MOST_PRODUCTS}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        // Each card carries the gap after it.
        renderItem={({ item, index }) => (
          <View style={index < shownProducts.length - 1 && { paddingRight: gapBetweenCards }}>
            <Card
              product={item}
              cardStyle={cardStyle}
              quickAdd={quickAdd}
              favoriteButton={favoriteButton}
              adding={productsBeingAdded.has(item.id)}
              favorite={favorites.has(item.id)}
              onPress={onPressProduct}
              onQuickAdd={onQuickAdd}
              onToggleFavorite={onToggleFavorite}
            />
          </View>
        )}
      />
    );
  }

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {headingShown ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[
            styles.heading,
            // Anything but "center" (a bad publish included) is left.
            titleAlign === "center" && styles.centred,
            { color: getThemeValue(titleColor, "colors.onBackground") },
            text("heading", { size: 15, weight: "500" }, titleTypography),
          ]}
        >
          {titleWords}
        </Text>
      ) : null}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  row: { paddingHorizontal: SIDE_ROOM },
  // The spinner, where the cards will be.
  state: { alignItems: "center", paddingVertical: 24, paddingHorizontal: SIDE_ROOM },
  card: { overflow: "hidden" },
  // The row stretches each card's holder to its tallest card; this card then fills it.
  rowHeight: { flexGrow: 1 },
  image: { width: "100%" },
  // A circle, or round ends: the photo's corners as round as its shape allows.
  roundPhoto: { borderRadius: FULLY_ROUND, overflow: "hidden" },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  priceRowCentred: { justifyContent: "center" },
  centred: { textAlign: "center" },
  strike: { textDecorationLine: "line-through" },
  // A 34pt circle at the photo's top right (its `top` and `right` follow the card's spacing).
  favorite: { position: "absolute", width: FAVORITE_SIZE, height: FAVORITE_SIZE, borderRadius: FAVORITE_SIZE / 2, alignItems: "center", justifyContent: "center" },
  // A layer over the card's link, the photo's size and place (its edges follow the card's spacing).
  layer: { position: "absolute" },
  // The + at the photo's bottom right: a 32pt circle.
  plus: { position: "absolute", right: 8, bottom: 8, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  // The outlined Add to Cart, at the card's foot.
  quickAdd: {
    height: 40,
    marginTop: "auto",
    marginHorizontal: 8,
    marginBottom: 8,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 20,
  },
  // Filled: a square-cornered plate across the card, at its foot (its sides and foot follow the card's spacing).
  quickAddFilled: { marginHorizontal: 0, marginBottom: 0, borderWidth: 0, borderRadius: 0 },
  quickAddLabel: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
