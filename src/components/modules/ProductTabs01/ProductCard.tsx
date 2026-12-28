/**
 * A product's card for the product sections: its photo, name, price and stars, a badge, the favourite
 * icon and Add to Cart. `ProductCarousel01`, `ProductGridSection01` and `ProductTabs01` each hold a
 * byte-identical copy (a tile never imports another, §6.2 rule 5), as `BlogsList01` and `ArticleGrid01`
 * do their `ArticleCard.tsx`. It is `ProductSection01`'s card (split into the three on 2026-10-20), with
 * the old catalog's last card options: where the badge sits, a `{percent}` saving, a low-stock badge, the
 * favourite beside Add to Cart and star ratings.
 */
import { Ionicons } from "@expo/vector-icons";
import { formatMoney, isLowStock, type Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useMemo, type ReactElement } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { CartButton, stepperWidth } from "./CartButton";
import { useTheme } from "@/core/providers";

export type IconName = keyof typeof Ionicons.glyphMap;

/** A product's star rating: its average out of `scaleMax`, and how many reviews it is the average of. */
export interface StarRating {
  value: number;
  scaleMax: number;
  count: number;
}

/**
 * A product with its star rating, which sdk-shopify reads from 0.20.0 (`product.rating`, from the store's
 * review metafields; null when it has none). Read through this type, the card builds on an older
 * sdk-shopify too, where every product simply has no stars.
 */
export type ProductWithRating = Product & { rating?: StarRating | null };

/** The words every card falls back to. */
export const CARD_DEFAULTS = {
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  increaseLabel: "Add one more",
  decreaseLabel: "Remove one",
  quantityLabel: "{count} in your cart",
  cartIcon: "cart-outline",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
  favoriteSavedIcon: "heart",
  favoriteNotSavedIcon: "heart-outline",
  saleBadgeLabel: "Save {amount}",
  lowStockLabel: "Low stock",
  arrowIcon: "arrow-forward",
  inStockLabel: "In stock",
  outOfStockLabel: "Out of stock",
  ratingLabel: "({count})",
  ratingAccessibilityLabel: "Rated {rating} out of 5",
} as const;

/** At or below this many units a product is low in stock (sdk-shopify's `DEFAULT_LOW_STOCK_THRESHOLD`). */
const LOW_STOCK_UNITS = 10;
const TEXT_SPACING: TSpacing = { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 };
/** The favourite icon's circle, and its room from what it sits on. */
const FAVORITE_SIZE = 34;
const FAVORITE_ROOM = 6;
/** The favourite's square beside Add to Cart: the button's height. */
const BUTTON_HEIGHT = 40;
/** Between Add to Cart and the favourite's square beside it. */
const BUTTON_GAP = 8;
/**
 * Room under the name and price for Add to Cart when the photo sits beside them: the button (40) and
 * its room underneath (8). The button sits in that room, at the card's foot.
 */
const BUTTON_ROOM_BESIDE_PHOTO = 48;
/** A badge's room from the photo's edges. */
const BADGE_ROOM = 6;
/** A badge at the photo's foot sits over the + on the photo: the +'s room (8), its circle (32) and 6 between. */
const BADGE_OVER_PLUS = 46;
/** In the staggered grid, every other photo's shape (its width over its height) is the Image Shape's times this: a third taller. */
export const TALLER_PHOTO = 3 / 4;
/** Big enough to round any photo's ends fully: the corners are cut down to half the shorter side. */
export const FULLY_ROUND = 9999;
/** The + at the card's bottom right, and the least room round it. */
const PLUS_SIZE = 40;
const PLUS_ROOM = 8;
/** Each star of a rating, and the room between them. */
const STAR_SIZE = 12;
const STAR_GAP = 1;
const STARS = [0, 1, 2, 3, 4];
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
export function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** A number held to its slider's range; the fallback when it isn't a number. */
export const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** Words the PM set, or the default when emptied or not words: every button and message has a name. */
export function wordsOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Words with each `{word}` in them put in: `fillIn("Save {amount}", { amount: "$5.00" })`. */
export function fillIn(template: string, words: Record<string, string>): string {
  return Object.entries(words).reduce((filled, [word, value]) => filled.split(`{${word}}`).join(value), template);
}

/** The PM's Ionicons name, or the default when the icon set has no icon by that name. */
export function iconOrDefault(name: unknown, fallback: IconName): IconName {
  return typeof name === "string" && name in Ionicons.glyphMap ? (name as IconName) : fallback;
}

/** Room per letter of the review count: Android measures "(0)" a hair short in Arabic and cuts it to "(…". */
const COUNT_LETTER = 7;

const hasDiscount = (product: Product) =>
  Number(product.compareAtPriceRange?.min.amount ?? 0) > Number(product.priceRange.min.amount);

/** An amount with the PM's currency word after it, or as Shopify writes it. */
function moneyWords(money: Product["priceRange"]["min"], currency: string): string {
  const amount = Number(money.amount);
  return currency && Number.isFinite(amount) ? `${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} ${currency}` : formatMoney(money);
}

/**
 * What a product on sale saves (its compare-at price less its price): as money, and as a whole percent of
 * the compare-at price (at least 1%). Null when it isn't on sale.
 */
function savingOf(product: Product): { amount: string; percent: string } | null {
  if (!hasDiscount(product) || !product.compareAtPriceRange) return null;
  const was = Number(product.compareAtPriceRange.min.amount);
  const saving = was - Number(product.priceRange.min.amount);
  return {
    amount: formatMoney({ amount: saving.toFixed(2), currencyCode: product.priceRange.min.currencyCode }),
    percent: `${Math.max(1, Math.round((saving / was) * 100))}%`,
  };
}

/**
 * The product's stars out of five: its rating's average over its scale, times five, held to 0–5. Null when
 * it has no rating (sdk-shopify before 0.20.0, a store without review metafields, or a value it can't read).
 */
export function starsOutOfFive(product: ProductWithRating): number | null {
  const rating = product.rating;
  if (!rating || typeof rating !== "object") return null;
  const value = Number(rating.value);
  const scaleMax = Number(rating.scaleMax);
  if (!Number.isFinite(value) || !Number.isFinite(scaleMax) || scaleMax <= 0) return null;
  return Math.min(5, Math.max(0, (value / scaleMax) * 5));
}

/**
 * The tile's props each card reads, by the same names (each tile's props say what they do). The tile
 * passes them on as the PM set them; the card holds each to its range and falls back on a bad publish.
 */
export interface ProductCardFields {
  imageAspectRatio?: TAspectRatio;
  imageBackgroundColor?: TColor;
  imageFit?: TEnum<"cover" | "contain">;
  photoShape?: TEnum<"rectangle" | "circle" | "oval">;
  photoPlacement?: TEnum<"above" | "beside">;
  besidePhotoWidth?: TNumber;
  titleLines?: TEnum<"1" | "2" | "3">;
  showPrice?: TBoolean;
  showCompareAtPrice?: TBoolean;
  showArrow?: TBoolean;
  arrowIcon?: TText;
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  cardColor?: TColor;
  cardBorderColor?: TColor;
  cardSpacing?: TSpacing;
  textSpacing?: TSpacing;
  textGap?: TNumber;
  textAlign?: TEnum<"left" | "center">;
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  priceColor?: TColor;
  compareAtPriceColor?: TColor;
  priceTypography?: TTypography;
  showVendor?: TBoolean;
  showStock?: TBoolean;
  inStockLabel?: TText;
  outOfStockLabel?: TText;
  stockColor?: TColor;
  showEmptyRating?: TBoolean;
  taxLabel?: TText;
  compareAtPlacement?: TEnum<"beside" | "above">;
  currencyLabel?: TText;
  showRating?: TBoolean;
  ratingLabel?: TText;
  ratingAccessibilityLabel?: TText;
  ratingColor?: TColor;
  ratingTextColor?: TColor;
  ratingTypography?: TTypography;
  showFavorites?: TBoolean;
  favoritePlacement?: TEnum<"onPhoto" | "besideName" | "besideButton">;
  favoriteSavedIcon?: TText;
  favoriteNotSavedIcon?: TText;
  addFavoriteLabel?: TText;
  removeFavoriteLabel?: TText;
  favoriteColor?: TColor;
  favoriteBackgroundColor?: TColor;
  showSoldOutBadge?: TBoolean;
  soldOutBadgeColor?: TColor;
  soldOutBadgeTextColor?: TColor;
  showSaleBadge?: TBoolean;
  saleBadgeLabel?: TText;
  saleBadgeColor?: TColor;
  saleBadgeTextColor?: TColor;
  showLowStockBadge?: TBoolean;
  lowStockLabel?: TText;
  lowStockThreshold?: TNumber;
  lowStockBadgeColor?: TColor;
  lowStockBadgeTextColor?: TColor;
  badgePlacement?: TEnum<"photoTopLeft" | "photoBottomRight" | "besidePrice">;
  badgeTypography?: TTypography;
  badgeCornerRadius?: TNumber;
  showQuickAdd?: TBoolean;
  quickAddButton?: TEnum<"outlined" | "filled" | "plusOnPhoto" | "plusAtFoot">;
  quickAddColor?: TColor;
  quickAddTextColor?: TColor;
  soldOutButtonColor?: TColor;
  soldOutButtonTextColor?: TColor;
  addToCartLabel?: TText;
  addToCartAccessibilityLabel?: TText;
  soldOutLabel?: TText;
  addingLabel?: TText;
  increaseLabel?: TText;
  decreaseLabel?: TText;
  quantityLabel?: TText;
  quantityBoxColor?: TColor;
  cartIcon?: TText;
}

/** How every card of the section looks, worked out once from the fields. */
interface CardLook {
  /** The card's width in a row; in a grid, a list or the staggered grid the card fills its place. */
  width?: number;
  aspect: number;
  fit: "cover" | "contain";
  /** The photo's outline: the Image Shape, a circle, or the Image Shape with round ends. */
  photoShape: "rectangle" | "circle" | "oval";
  /** The photo sits at the card's left, beside the name and price, `besidePhotoWidth` wide. */
  photoBeside: boolean;
  besidePhotoWidth: number;
  showPrice: boolean;
  showCompareAt: boolean;
  /** The arrow at the right of the name and price, or null for none. */
  arrow: IconName | null;
  favoritePlace: "onPhoto" | "besideName" | "besideButton";
  radius: number;
  border: boolean;
  /** Inside the card, round the photo and the name and price. */
  spacing: TSpacing;
  /**
   * How far the card's contents sit from its edges (the card's spacing): the badge and the favourite
   * icon sit on the photo, and a filled Add to Cart lines up with it.
   */
  inset: { top: number; right: number; bottom: number; left: number };
  /** Round the name and price. */
  textSpacing: TSpacing;
  /** Between the name, the price and the stars. */
  textGap: number;
  textAlign: "left" | "center";
  lines: number;
  quickAddButton: "outlined" | "filled" | "plusOnPhoto" | "plusAtFoot";
  badges: {
    soldOut: boolean;
    saving: boolean;
    lowStock: boolean;
    savingWords: string;
    lowStockWords: string;
    lowStockUnits: number;
    place: "photoTopLeft" | "photoBottomRight" | "besidePrice";
  };
  vendor: boolean;
  /** Words after the price; empty for none. */
  tax: string;
  /** The price before the sale stands over the price, not after it. */
  compareAtAbove: boolean;
  /** Written after amounts in place of the store's own currency sign; empty for the store's. */
  currency: string;
  stock: { show: boolean; inWords: string; outWords: string };
  /** `empty`: grey stars and "(0)" on a product without reviews. */
  rating: { show: boolean; empty: boolean; words: string; spokenWords: string };
  colors: {
    card: string;
    border: string;
    photoBackground: string;
    title: string;
    price: string;
    compareAtPrice: string;
    stock: string;
    rating: string;
    ratingText: string;
    quickAdd: string;
    quickAddText: string;
    quantityBox: string;
    soldOutButton: string;
    soldOutButtonText: string;
    soldOutBadge: string;
    soldOutBadgeText: string;
    saleBadge: string;
    saleBadgeText: string;
    lowStockBadge: string;
    lowStockBadgeText: string;
    favorite: string;
    /** On the photo or beside the name: none by default, a plain star ("Plain star", 2026-10-22). */
    favoriteBackground: string | undefined;
    /** The square beside Add to Cart: soft grey (#F1F1F1) by default, a button beside the button. */
    favoriteBesideButtonBackground: string;
  };
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  badgeTypography?: TTypography;
  /** The badge's corners, and the room round its words with them. */
  badgeShape: { borderRadius: number } | null;
  ratingTypography?: TTypography;
}

/** The Add to Cart button's words and icon, for every card. */
interface QuickAddOptions {
  show: boolean;
  addToCartLabel: string;
  addToCartAccessibilityLabel: string;
  soldOutLabel: string;
  addingLabel: string;
  increaseLabel: string;
  decreaseLabel: string;
  quantityLabel: string;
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

/** Everything every card of the section shares: one object while none of it changes, so the cards are memoised on it. */
export interface ProductCards {
  look: CardLook;
  quickAdd: QuickAddOptions;
  favoriteButton: FavoriteOptions;
}

/**
 * The section's cards' look and words from the PM's fields. `width` is a card's width in a row (none in a
 * grid). Anything off a field's list, a bad publish included, takes the card's own default.
 */
export function useProductCards(fields: ProductCardFields, width: number | undefined): ProductCards {
  const { getThemeValue } = useTheme();
  const {
    imageAspectRatio, imageBackgroundColor, imageFit, photoShape, photoPlacement, besidePhotoWidth, titleLines, showPrice,
    showCompareAtPrice, showArrow, arrowIcon, cardRadius, showCardBorder, cardColor, cardBorderColor, cardSpacing, textSpacing,
    textGap, textAlign, productTitleColor, productTitleTypography, priceColor, compareAtPriceColor, priceTypography, showRating,
    ratingLabel, ratingAccessibilityLabel, ratingColor, ratingTextColor, ratingTypography, showFavorites, favoritePlacement,
    favoriteSavedIcon, favoriteNotSavedIcon, addFavoriteLabel, removeFavoriteLabel, favoriteColor, favoriteBackgroundColor,
    showSoldOutBadge, soldOutBadgeColor, soldOutBadgeTextColor, showSaleBadge, saleBadgeLabel, saleBadgeColor, saleBadgeTextColor,
    showLowStockBadge, lowStockLabel, lowStockThreshold, lowStockBadgeColor, lowStockBadgeTextColor, badgePlacement, badgeTypography, badgeCornerRadius,
    showQuickAdd, quickAddButton, quickAddColor, quickAddTextColor, soldOutButtonColor, soldOutButtonTextColor, addToCartLabel,
    addToCartAccessibilityLabel, soldOutLabel, addingLabel, cartIcon, showVendor, showStock, inStockLabel, outOfStockLabel, stockColor,
    showEmptyRating, taxLabel, compareAtPlacement, currencyLabel, increaseLabel, decreaseLabel, quantityLabel, quantityBoxColor,
  } = fields;
  const look = useMemo<CardLook>(() => {
    const cardSpacingBox = spacingStyle(cardSpacing, {});
    // Anything but the other three (a bad publish included) is the outline.
    const buttonKind = quickAddButton === "filled" || quickAddButton === "plusOnPhoto" || quickAddButton === "plusAtFoot" ? quickAddButton : "outlined";
    return {
      width,
      aspect: aspectOf(imageAspectRatio) ?? 1,
      // Anything but "contain" fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      photoShape: photoShape === "circle" || photoShape === "oval" ? photoShape : "rectangle",
      // Only "beside" puts the photo beside the words.
      photoBeside: photoPlacement === "beside",
      besidePhotoWidth: clamp(besidePhotoWidth, 48, 160, 80),
      // Only a PM's "off" hides the price or the old price.
      showPrice: showPrice !== false,
      showCompareAt: showCompareAtPrice !== false,
      arrow: showArrow === true ? iconOrDefault(arrowIcon, CARD_DEFAULTS.arrowIcon) : null,
      favoritePlace: favoritePlacement === "besideName" || favoritePlacement === "besideButton" ? favoritePlacement : "onPhoto",
      radius: clamp(cardRadius, 0, 16, 8),
      border: showCardBorder !== false,
      spacing: cardSpacingBox,
      inset: {
        top: (cardSpacingBox.paddingTop ?? 0) + (cardSpacingBox.marginTop ?? 0),
        right: (cardSpacingBox.paddingRight ?? 0) + (cardSpacingBox.marginRight ?? 0),
        bottom: (cardSpacingBox.paddingBottom ?? 0) + (cardSpacingBox.marginBottom ?? 0),
        left: (cardSpacingBox.paddingLeft ?? 0) + (cardSpacingBox.marginLeft ?? 0),
      },
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: clamp(textGap, 0, 12, 3.5),
      textAlign: textAlign === "center" ? "center" : "left",
      lines: Math.round(clamp(titleLines ?? "2", 1, 3, 2)),
      quickAddButton: buttonKind,
      badges: {
        // Only a PM's "on" shows a badge.
        soldOut: showSoldOutBadge === true,
        saving: showSaleBadge === true,
        lowStock: showLowStockBadge === true,
        savingWords: wordsOr(saleBadgeLabel, CARD_DEFAULTS.saleBadgeLabel),
        lowStockWords: wordsOr(lowStockLabel, CARD_DEFAULTS.lowStockLabel),
        lowStockUnits: Math.round(clamp(lowStockThreshold, 1, 50, LOW_STOCK_UNITS)),
        place: badgePlacement === "photoBottomRight" || badgePlacement === "besidePrice" ? badgePlacement : "photoTopLeft",
      },
      vendor: showVendor === true,
      tax: typeof taxLabel === "string" ? taxLabel.trim() : "",
      compareAtAbove: compareAtPlacement === "above",
      currency: typeof currencyLabel === "string" ? currencyLabel.trim() : "",
      stock: {
        show: showStock === true,
        inWords: wordsOr(inStockLabel, CARD_DEFAULTS.inStockLabel),
        outWords: wordsOr(outOfStockLabel, CARD_DEFAULTS.outOfStockLabel),
      },
      rating: {
        show: showRating === true,
        empty: showEmptyRating === true,
        // Emptied words beside the stars mean none: the stars alone.
        words: typeof ratingLabel === "string" ? ratingLabel.trim() : CARD_DEFAULTS.ratingLabel,
        spokenWords: wordsOr(ratingAccessibilityLabel, CARD_DEFAULTS.ratingAccessibilityLabel),
      },
      // Each colour field's default where it is drawn: a bad publish of one draws it too (§6.2 rule 19).
      colors: {
        card: getThemeValue(cardColor, "#FFFFFF"),
        border: getThemeValue(cardBorderColor, "#E2E2E2"),
        photoBackground: getThemeValue(imageBackgroundColor, "#F1F1F1"),
        title: getThemeValue(productTitleColor, "colors.onBackground"),
        price: getThemeValue(priceColor, "colors.onBackground"),
        compareAtPrice: getThemeValue(compareAtPriceColor, "#707070"),
        stock: getThemeValue(stockColor, "colors.primary"),
        rating: getThemeValue(ratingColor, "colors.onBackground"),
        ratingText: getThemeValue(ratingTextColor, "#707070"),
        quickAdd: getThemeValue(quickAddColor, "colors.primary"),
        quantityBox: getThemeValue(quantityBoxColor, "#D4E4FC"),
        quickAddText: getThemeValue(quickAddTextColor, buttonKind === "outlined" ? "colors.primary" : "colors.onPrimary"),
        soldOutButton: getThemeValue(soldOutButtonColor, "#D4D4D4"),
        soldOutButtonText: getThemeValue(soldOutButtonTextColor, "#707070"),
        soldOutBadge: getThemeValue(soldOutBadgeColor, "#E2E2E2"),
        soldOutBadgeText: getThemeValue(soldOutBadgeTextColor, "colors.onBackground"),
        saleBadge: getThemeValue(saleBadgeColor, "colors.primary"),
        saleBadgeText: getThemeValue(saleBadgeTextColor, "colors.onPrimary"),
        lowStockBadge: getThemeValue(lowStockBadgeColor, "#FFFFFF"),
        lowStockBadgeText: getThemeValue(lowStockBadgeTextColor, "#B3261E"),
        favorite: getThemeValue(favoriteColor, "colors.primary"),
        favoriteBackground: getThemeValue(favoriteBackgroundColor),
        favoriteBesideButtonBackground: getThemeValue(favoriteBackgroundColor, "#F1F1F1"),
      },
      productTitleTypography,
      priceTypography,
      badgeTypography,
      badgeShape: clamp(badgeCornerRadius, 0, 20, 0) > 0 ? { borderRadius: clamp(badgeCornerRadius, 0, 20, 0), paddingHorizontal: 9, paddingVertical: 3 } : null,
      ratingTypography,
    };
  }, [
    width, imageAspectRatio, imageBackgroundColor, imageFit, photoShape, photoPlacement, besidePhotoWidth, titleLines, showPrice,
    showCompareAtPrice, showArrow, arrowIcon, cardRadius, showCardBorder, cardColor, cardBorderColor, cardSpacing, textSpacing,
    textGap, textAlign, productTitleColor, productTitleTypography, priceColor, compareAtPriceColor, priceTypography, showRating,
    ratingLabel, ratingAccessibilityLabel, ratingColor, ratingTextColor, ratingTypography, favoritePlacement, favoriteColor,
    favoriteBackgroundColor, showSoldOutBadge, soldOutBadgeColor, soldOutBadgeTextColor, showSaleBadge, saleBadgeLabel,
    saleBadgeColor, saleBadgeTextColor, showLowStockBadge, lowStockLabel, lowStockThreshold, lowStockBadgeColor,
    lowStockBadgeTextColor, badgePlacement, badgeTypography, badgeCornerRadius, quickAddButton, quickAddColor, quickAddTextColor, soldOutButtonColor,
    soldOutButtonTextColor, showVendor, showStock, inStockLabel, outOfStockLabel, stockColor, showEmptyRating, taxLabel, compareAtPlacement, currencyLabel, quantityBoxColor, getThemeValue,
  ]);
  const quickAdd = useMemo<QuickAddOptions>(
    () => ({
      // On unless the PM turns it off (§6.2 rule 15); what a tap does is the app's "Quick Add".
      show: (showQuickAdd ?? true) === true,
      // A label the PM cleared falls back to its default: the button and spinner always have a name.
      addToCartLabel: wordsOr(addToCartLabel, CARD_DEFAULTS.addToCartLabel),
      addToCartAccessibilityLabel: wordsOr(addToCartAccessibilityLabel, CARD_DEFAULTS.addToCartAccessibilityLabel),
      soldOutLabel: wordsOr(soldOutLabel, CARD_DEFAULTS.soldOutLabel),
      addingLabel: wordsOr(addingLabel, CARD_DEFAULTS.addingLabel),
      increaseLabel: wordsOr(increaseLabel, CARD_DEFAULTS.increaseLabel),
      decreaseLabel: wordsOr(decreaseLabel, CARD_DEFAULTS.decreaseLabel),
      quantityLabel: wordsOr(quantityLabel, CARD_DEFAULTS.quantityLabel),
      cartIcon: iconOrDefault(cartIcon, CARD_DEFAULTS.cartIcon),
    }),
    [showQuickAdd, addToCartLabel, addToCartAccessibilityLabel, soldOutLabel, addingLabel, cartIcon, increaseLabel, decreaseLabel, quantityLabel],
  );
  const favoriteButton = useMemo<FavoriteOptions>(
    () => ({
      show: showFavorites === true,
      favoriteSavedIcon: iconOrDefault(favoriteSavedIcon, CARD_DEFAULTS.favoriteSavedIcon),
      favoriteNotSavedIcon: iconOrDefault(favoriteNotSavedIcon, CARD_DEFAULTS.favoriteNotSavedIcon),
      // A label the PM cleared falls back to its default: the icon always has a name.
      addFavoriteLabel: wordsOr(addFavoriteLabel, CARD_DEFAULTS.addFavoriteLabel),
      removeFavoriteLabel: wordsOr(removeFavoriteLabel, CARD_DEFAULTS.removeFavoriteLabel),
    }),
    [showFavorites, favoriteSavedIcon, favoriteNotSavedIcon, addFavoriteLabel, removeFavoriteLabel],
  );
  return useMemo(() => ({ look, quickAdd, favoriteButton }), [look, quickAdd, favoriteButton]);
}

interface ProductCardProps {
  product: ProductWithRating;
  cards: ProductCards;
  /** The screen is adding this product to the cart: its button shows a spinner. */
  adding: boolean;
  /** The product is one of the shopper's favourites. */
  favorite: boolean;
  /** The staggered grid's taller card: its photo is a third taller than the Image Shape. */
  tallPhoto?: boolean;
  onPress?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  /** How many the cart holds. With `onChangeQuantity`, the + at the card's corner becomes − 2 +. */
  quantity?: number;
  onChangeQuantity?: (product: Product, by: 1 | -1) => void;
  onToggleFavorite?: (product: Product) => void;
}

/** One badge: its words and colours. */
interface Badge {
  label: string;
  fill: string;
  ink: string;
}

export const ProductCard = memo(function ProductCard({
  product,
  cards,
  adding,
  favorite,
  tallPhoto = false,
  onPress,
  onQuickAdd,
  quantity = 0,
  onChangeQuantity,
  onToggleFavorite,
}: ProductCardProps) {
  const { text, fontScaling } = useTheme();
  const { look, quickAdd, favoriteButton } = cards;
  const { colors, inset, textSpacing } = look;
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const price = moneyWords(product.priceRange.min, look.currency);
  const canBuy = product.availableForSale;
  const buttonLabel = canBuy ? quickAdd.addToCartLabel : quickAdd.soldOutLabel;
  const buttonColor = canBuy ? colors.quickAdd : colors.soldOutButton;
  const buttonContentColor = canBuy ? colors.quickAddText : colors.soldOutButtonText;
  const buttonName = fillIn(quickAdd.addToCartAccessibilityLabel, { addToCartLabel: buttonLabel, title: product.title });
  const filled = look.quickAddButton === "filled";
  const plusOnPhoto = look.quickAddButton === "plusOnPhoto";
  const plusAtFoot = quickAdd.show && look.quickAddButton === "plusAtFoot";
  // Add to Cart at the card's foot, or a + on the photo.
  // A product with a choice has its + open the variant page, whatever the cart holds.
  const held = onChangeQuantity && product.variants.length === 1 ? quantity : 0;
  const inStock = product.variants[0]?.quantityAvailable;
  const buttonAtFoot = quickAdd.show && !plusOnPhoto && !plusAtFoot;
  const plusShown = quickAdd.show && plusOnPhoto;
  const beside = look.photoBeside;
  const photoWidth = look.besidePhotoWidth;
  // Beside Add to Cart needs a button at the card's foot: without one the favourite sits on the photo.
  const favoritePlace = !favoriteButton.show ? null : look.favoritePlace === "besideButton" && !buttonAtFoot ? "onPhoto" : look.favoritePlace;
  const favoriteBesideButton = favoritePlace === "besideButton";
  // A circle is square; the staggered grid's taller photo is a third taller than the Image Shape.
  const photoAspect = look.photoShape === "circle" ? 1 : tallPhoto ? look.aspect * TALLER_PHOTO : look.aspect;
  const photoLook = [
    beside ? { width: photoWidth } : styles.image,
    { aspectRatio: photoAspect, backgroundColor: colors.photoBackground },
    look.photoShape !== "rectangle" && styles.roundPhoto,
  ];
  // A layer the photo's size and place, over the card's link (never inside it): for the + and a badge at the photo's foot.
  const photoLayer = [styles.layer, { top: inset.top, left: inset.left, aspectRatio: photoAspect }, beside ? { width: photoWidth } : { right: inset.right }];
  const centred = look.textAlign === "center";

  // The stars: out of five, from the product's rating; none without one.
  const stars = look.rating.show ? starsOutOfFive(product) : null;
  const drawnStars = stars ?? (look.rating.show && look.rating.empty ? 0 : null);
  const ratingCount = Math.max(0, Math.round(Number(product.rating?.count) || 0));
  const ratingWords: Record<string, string> = { rating: String(Math.round((stars ?? 0) * 10) / 10), count: String(ratingCount) };
  // Words that count reviews say nothing without a count (a review app that wrote none): the stars alone.
  const ratingShown = drawnStars !== null && look.rating.words && !(look.rating.words.includes("{count}") && ratingCount === 0 && !look.rating.empty) ? fillIn(look.rating.words, ratingWords) : null;
  const ratingSpoken = stars !== null ? fillIn(look.rating.spokenWords, ratingWords) : null;
  const cardName = ratingSpoken ? `${product.title}, ${price}, ${ratingSpoken}` : `${product.title}, ${price}`;

  // One badge at most: sold out, then low in stock, then the saving.
  const saving = look.badges.saving && canBuy ? savingOf(product) : null;
  let badge: Badge | null = null;
  if (look.badges.soldOut && !canBuy) badge = { label: quickAdd.soldOutLabel, fill: colors.soldOutBadge, ink: colors.soldOutBadgeText };
  else if (look.badges.lowStock && isLowStock(product.totalInventory, canBuy, look.badges.lowStockUnits)) {
    badge = { label: look.badges.lowStockWords, fill: colors.lowStockBadge, ink: colors.lowStockBadgeText };
  } else if (saving) badge = { label: fillIn(look.badges.savingWords, saving), fill: colors.saleBadge, ink: colors.saleBadgeText };
  const badgeWords = badge ? (
    <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: badge.ink }, text("body", { size: 12 }, look.badgeTypography)]}>
      {badge.label}
    </Text>
  ) : null;
  const badgeBesidePrice = badge && look.badges.place === "besidePrice" ? <View style={[styles.badgeBesidePrice, look.badgeShape, { backgroundColor: badge.fill }]}>{badgeWords}</View> : null;

  // The name and price. Room at their right for a favourite beside the name (or at the arrow's right),
  // and under them for Add to Cart when the photo sits beside them.
  const roomForFavorite = favoritePlace === "besideName" ? FAVORITE_SIZE + FAVORITE_ROOM : 0;
  const nameAndPriceLook = [
    textSpacing,
    plusAtFoot && !beside && styles.rowHeight,
    { gap: look.textGap },
    beside && buttonAtFoot && { paddingBottom: (textSpacing.paddingBottom ?? 0) + BUTTON_ROOM_BESIDE_PHOTO },
  ];
  const ratingRow =
    drawnStars !== null ? (
        // The stars filled to the rating (a part-filled star cut to its share), then the review count.
        <View testID="product-rating" style={[styles.ratingRow, centred && styles.rowCentred]}>
          <View style={styles.stars}>
            {STARS.map((index) => {
              const share = Math.min(1, Math.max(0, drawnStars - index));
              return (
                <View key={index} style={styles.star}>
                  {look.rating.empty ? <Ionicons name="star" size={STAR_SIZE} color="#C9C9C9" /> : <Ionicons name="star-outline" size={STAR_SIZE} color={colors.rating} />}
                  {share > 0 ? (
                    <View style={[styles.starFill, { width: STAR_SIZE * share }]}>
                      <Ionicons name="star" size={STAR_SIZE} color={colors.rating} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          {ratingShown ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.ratingText, minWidth: ratingShown.length * COUNT_LETTER }, text("body", { size: 12 }, look.ratingTypography)]}>
              {ratingShown}
            </Text>
          ) : null}
        </View>
    ) : null;
  // The stock, then the stars under it.
  const stockRow = look.stock.show ? (
    <View style={[styles.stockRow, centred && styles.stockCentred]}>
      <View style={styles.stock}>
        <View style={[styles.stockDot, { backgroundColor: canBuy ? colors.stock : "#707070" }]} />
        <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.stockWords, { color: canBuy ? colors.stock : "#707070" }, text("body", { size: 10, weight: "500" })]}>
          {canBuy ? look.stock.inWords : look.stock.outWords}
        </Text>
      </View>
      {ratingRow}
    </View>
  ) : null;
  const priceBefore = look.showPrice && look.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
    <Text allowFontScaling={fontScaling} style={[styles.strike, { color: colors.compareAtPrice }, text("body", { size: 12.25, weight: "500" }, look.priceTypography), plusAtFoot && !look.compareAtAbove && styles.smallStrike]}>
      {moneyWords(product.compareAtPriceRange.min, look.currency)}
    </Text>
  ) : null;
  const nameAndPrice = (
    <>
      {look.vendor && product.vendor ? (
        <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: "#999999" }, centred ? styles.centred : styles.atStart, text("body", { size: 12 })]}>{product.vendor}</Text>
      ) : null}
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={look.lines}
        style={[{ color: colors.title }, centred ? styles.centred : styles.atStart, text("body", { size: 12.25, weight: "500" }, look.productTitleTypography)]}
      >
        {product.title}
      </Text>
      {stockRow}
      {look.showPrice || badgeBesidePrice ? (
        // Beside the price, a badge on its line; with the price hidden, on a line of its own.
        <View style={[styles.priceRow, centred && styles.rowCentred, look.compareAtAbove && [styles.priceStacked, centred && styles.stackCentred], plusAtFoot && [styles.priceBesidePlus, centred ? { paddingRight: held > 0 ? stepperWidth(PLUS_SIZE) : PLUS_SIZE } : [styles.atStart, held > 0 ? styles.clearOfBox : styles.clearOfPlus]]]}>
          {look.compareAtAbove ? priceBefore : null}
          {look.showPrice ? (
            <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, look.priceTypography), plusAtFoot && held > 0 && !look.compareAtAbove && styles.priceBesideBox]}>{price}</Text>
          ) : null}
          {look.compareAtAbove ? null : priceBefore}
          {look.showPrice && look.tax ? <Text allowFontScaling={fontScaling} style={[{ color: colors.title }, text("body", { size: 10.5 })]}>{look.tax}</Text> : null}
          {badgeBesidePrice}
        </View>
      ) : null}
      {look.stock.show ? null : ratingRow}
    </>
  );
  // Beside the photo the words take the rest of the card's width, level with the photo's middle (at its
  // top with a favourite beside the name, which is placed from the top).
  const wordsPlace = beside ? [styles.fill, favoritePlace !== "besideName" && styles.middle] : null;
  const words = look.arrow ? (
    <View style={[styles.wordsAndArrow, wordsPlace]}>
      <View style={[nameAndPriceLook, styles.fill]}>{nameAndPrice}</View>
      <Ionicons name={look.arrow} size={20} color={colors.title} style={{ marginRight: (textSpacing.paddingRight ?? 0) + roomForFavorite }} />
    </View>
  ) : (
    <View style={[nameAndPriceLook, wordsPlace, roomForFavorite > 0 && { paddingRight: (textSpacing.paddingRight ?? 0) + roomForFavorite }]}>{nameAndPrice}</View>
  );

  const favoriteIcon = (place: StyleProp<ViewStyle>, background: string | undefined) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorite ? favoriteButton.removeFavoriteLabel : favoriteButton.addFavoriteLabel}
      accessibilityState={{ selected: favorite }}
      // A 44pt target round the 34pt box, a circle when the PM gives it a colour (the square beside Add to Cart is 40).
      hitSlop={5}
      onPress={() => onToggleFavorite?.(product)}
      style={({ pressed }) => [place, { backgroundColor: background }, pressed && styles.pressed]}
    >
      <Ionicons name={favorite ? favoriteButton.favoriteSavedIcon : favoriteButton.favoriteNotSavedIcon} size={18} color={colors.favorite} />
    </Pressable>
  );
  // Beside the name: level with its first line (the circle is 34, the line about 17), at the words' right.
  const favoriteDown = (textSpacing.marginTop ?? 0) + Math.max(0, (textSpacing.paddingTop ?? 0) - 8);
  const favoriteIn = (textSpacing.marginRight ?? 0) + (textSpacing.paddingRight ?? 0);
  let favoriteOnCard: ReactElement | null = null;
  if (favoritePlace === "onPhoto") {
    // On the photo's top right, beside the card's link, never inside it.
    favoriteOnCard = favoriteIcon(
      [
        styles.favorite,
        beside
          ? { top: inset.top + FAVORITE_ROOM, left: inset.left + photoWidth - FAVORITE_SIZE - FAVORITE_ROOM }
          : { top: inset.top + FAVORITE_ROOM, right: inset.right + FAVORITE_ROOM },
      ],
      colors.favoriteBackground,
    );
  } else if (favoritePlace === "besideName" && beside) {
    favoriteOnCard = favoriteIcon([styles.favorite, { top: inset.top + favoriteDown, right: inset.right + favoriteIn }], colors.favoriteBackground);
  } else if (favoritePlace === "besideName") {
    // Under the photo: a layer over the card's link from the photo's top, pushed down by the photo's
    // height (a padding of its width over the photo's shape), so the icon starts where the name does.
    // Taps anywhere else on the layer reach the link beneath.
    favoriteOnCard = (
      <View pointerEvents="box-none" style={[styles.layer, { top: inset.top, left: inset.left, right: inset.right }]}>
        <View pointerEvents="box-none" style={{ paddingTop: `${100 / photoAspect}%` }}>
          {favoriteIcon([styles.favoriteInLine, { marginTop: favoriteDown, marginRight: favoriteIn }], colors.favoriteBackground)}
        </View>
      </View>
    );
  }
  // Beside Add to Cart: a square as tall as the button, as round as it (a circle by the outlined one).
  const favoriteSquare = (place: StyleProp<ViewStyle>) =>
    favoriteIcon([styles.favoriteBesideButton, { borderRadius: filled ? 0 : BUTTON_HEIGHT / 2 }, place], colors.favoriteBesideButtonBackground);
  const roomForSquare = favoriteBesideButton ? BUTTON_HEIGHT + BUTTON_GAP : 0;

  // Outlined: the card's colour inside an outline in the button's colour. Filled: a plate in the
  // button's colour, as wide as the photo above it (the card's spacing on each side and below). Beside
  // the photo, either sits under the name and price, at the card's foot. With the favourite beside it,
  // the two share the foot's row.
  const buttonLook = beside
    ? filled
      ? [styles.quickAddFilled, styles.quickAddBesidePhoto, { backgroundColor: buttonColor, left: inset.left + photoWidth, right: inset.right + roomForSquare, bottom: inset.bottom }]
      : [
          styles.quickAddBesidePhoto,
          { backgroundColor: colors.card, borderColor: buttonColor, left: inset.left + photoWidth + 8, right: inset.right + 8 + roomForSquare, bottom: inset.bottom + 8 },
        ]
    : favoriteBesideButton
      ? [styles.quickAddInRow, filled ? [styles.quickAddFilled, { backgroundColor: buttonColor }] : { backgroundColor: colors.card, borderColor: buttonColor }]
      : filled
        ? [styles.quickAddFilled, { backgroundColor: buttonColor, marginLeft: inset.left, marginRight: inset.right, marginBottom: inset.bottom }]
        : { backgroundColor: colors.card, borderColor: buttonColor };
  const button = adding ? (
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
      <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.quickAddLabel, { color: buttonContentColor }, text("body", { size: 12.25, weight: "600" })]}>
        {buttonLabel}
      </Text>
    </Pressable>
  );
  const plus = () =>
    adding ? (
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
    );
  let foot: ReactElement | null = null;
  if (buttonAtFoot && favoriteBesideButton && beside) {
    foot = (
      <>
        {button}
        {favoriteSquare([styles.layer, { right: inset.right + (filled ? 0 : 8), bottom: inset.bottom + (filled ? 0 : 8) }])}
      </>
    );
  } else if (buttonAtFoot && favoriteBesideButton) {
    foot = (
      <View style={[styles.buttonRow, filled ? { marginLeft: inset.left, marginRight: inset.right, marginBottom: inset.bottom } : styles.buttonRowOutlined]}>
        {button}
        {favoriteSquare(null)}
      </View>
    );
  } else if (buttonAtFoot) foot = button;

  return (
    <View
      style={[
        styles.card,
        {
          width: look.width,
          borderRadius: look.radius,
          borderWidth: look.border ? 1 : 0,
          borderColor: colors.border,
          backgroundColor: colors.card,
        },
        // With a button at the foot, every card is its row's height, so the buttons line up.
        (buttonAtFoot || plusAtFoot) && styles.rowHeight,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={cardName}
        onPress={() => onPress?.(product)}
        style={({ pressed }) => [look.spacing, plusAtFoot && !beside && styles.rowHeight, beside && styles.photoBesideWords, pressed && styles.pressed]}
      >
        {image ? <Image source={{ uri: image }} style={photoLook} resizeMode={look.fit} transition={0} /> : <View style={photoLook} />}
        {words}
      </Pressable>

      {/* On the photo, beside the card's link: square, its words on one line. */}
      {badge && look.badges.place === "photoTopLeft" ? (
        <View pointerEvents="none" style={[styles.badge, look.badgeShape, { top: inset.top + BADGE_ROOM, left: inset.left + BADGE_ROOM, backgroundColor: badge.fill }]}>
          {badgeWords}
        </View>
      ) : null}
      {badge && look.badges.place === "photoBottomRight" ? (
        <View pointerEvents="none" style={photoLayer}>
          <View style={[styles.badge, look.badgeShape, { right: BADGE_ROOM, bottom: plusShown ? BADGE_OVER_PLUS : BADGE_ROOM, backgroundColor: badge.fill }]}>{badgeWords}</View>
        </View>
      ) : null}
      {favoriteOnCard}

      {/* A + at the photo's bottom right, or the card's: never inside the card's link. */}
      {plusShown ? (
        <View pointerEvents="box-none" style={photoLayer}>
          {plus()}
        </View>
      ) : null}
      {plusAtFoot ? (
        // Along the foot, at its end: the right, or in Arabic the left, across from the price.
        <View pointerEvents="box-none" style={[styles.plusFoot, { left: Math.max(inset.left, PLUS_ROOM), right: Math.max(inset.right, PLUS_ROOM), bottom: Math.max(inset.bottom, PLUS_ROOM) }]}>
          <CartButton
            quantity={held}
            busy={adding}
            disabled={!canBuy}
            canAddMore={canBuy && !(typeof inStock === "number" && inStock > 0 && held >= inStock)}
            size={PLUS_SIZE}
            colors={{ button: buttonColor, icon: buttonContentColor, box: colors.quantityBox, boxInk: colors.quickAdd }}
            words={{
              add: buttonName, adding: quickAdd.addingLabel, increase: quickAdd.increaseLabel, decrease: quickAdd.decreaseLabel,
              quantity: quickAdd.quantityLabel, product: product.title,
            }}
            onAdd={() => onQuickAdd?.(product)}
            onChange={(by) => onChangeQuantity?.(product, by)}
            style={null}
          />
        </View>
      ) : null}

      {/* Beside the card's link, never inside it; at the card's foot, so a row's buttons line up. */}
      {foot}
    </View>
  );
});

const styles = StyleSheet.create({
  stockRow: { alignItems: "flex-start", gap: 4, marginTop: 4 },
  stockCentred: { alignItems: "center" },
  stock: { flexDirection: "row", alignItems: "center", gap: 4 },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockWords: { textTransform: "uppercase" },
  card: { overflow: "hidden" },
  // The row (or the grid's line) stretches each card's holder to its tallest card; this card then fills it.
  rowHeight: { flexGrow: 1 },
  image: { width: "100%" },
  // A circle, or round ends: the photo's corners as round as its shape allows.
  roundPhoto: { borderRadius: FULLY_ROUND, overflow: "hidden" },
  // The photo at the card's left and the words at its right, from the top.
  photoBesideWords: { flexDirection: "row", alignItems: "flex-start" },
  fill: { flex: 1 },
  middle: { alignSelf: "center" },
  // The name and price, then the arrow, level with their middle.
  wordsAndArrow: { flexDirection: "row", alignItems: "center" },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  priceStacked: { flexDirection: "column", flexWrap: "nowrap", alignItems: "flex-start", justifyContent: "flex-end", gap: 0 },
  stackCentred: { alignItems: "center" },
  rowCentred: { justifyContent: "center" },
  centred: { textAlign: "center" },
  strike: { textDecorationLine: "line-through" },
  // Beside the + there is less room: the price stands out, the old one is smaller.
  priceBesideBox: { fontSize: 16, lineHeight: 22 },
  smallStrike: { fontSize: 13, lineHeight: 18 },
  // The stars, then the review count, on one line.
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  stars: { flexDirection: "row", gap: STAR_GAP },
  star: { width: STAR_SIZE, height: STAR_SIZE },
  // The filled star over the outline, cut to the rating's share of it.
  starFill: { position: "absolute", top: 0, left: 0, height: STAR_SIZE, overflow: "hidden" },
  // On the photo (its place follows the card's spacing): square, its words on one line.
  badge: { position: "absolute", paddingVertical: 2, paddingHorizontal: 6, maxWidth: "70%" },
  // On the price's line, after the old price.
  badgeBesidePrice: { paddingVertical: 2, paddingHorizontal: 6, flexShrink: 1 },
  // A 34pt circle at the photo's top right (its `top` and `right` follow the card's spacing).
  favorite: { position: "absolute", width: FAVORITE_SIZE, height: FAVORITE_SIZE, borderRadius: FAVORITE_SIZE / 2, alignItems: "center", justifyContent: "center" },
  // The same circle beside the name, at the words' right.
  favoriteInLine: { alignSelf: "flex-end", width: FAVORITE_SIZE, height: FAVORITE_SIZE, borderRadius: FAVORITE_SIZE / 2, alignItems: "center", justifyContent: "center" },
  // Beside Add to Cart: a square the button's height.
  favoriteBesideButton: { width: BUTTON_HEIGHT, height: BUTTON_HEIGHT, alignItems: "center", justifyContent: "center" },
  // A layer over the card's link, placed by the photo (its edges follow the card's spacing).
  layer: { position: "absolute" },
  // The + at the photo's bottom right: a 32pt circle.
  plus: { position: "absolute", right: 8, bottom: 8, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  // The +, a 40pt square level with the price, at the end of the card's foot.
  plusFoot: { position: "absolute", flexDirection: "row", justifyContent: "flex-end" },
  // As wide as its words, from the line's start: a Latin brand sits at the right on an Arabic card.
  atStart: { alignSelf: "flex-start", maxWidth: "100%" },
  // The price's share of the foot beside the +, and beside − 2 +.
  clearOfPlus: { maxWidth: "72%" },
  clearOfBox: { maxWidth: "52%" },
  // At the card's foot, clear of that +, so a row's prices line up.
  priceBesidePlus: { marginTop: "auto", minHeight: PLUS_SIZE, columnGap: 6, rowGap: 0, alignContent: "center" },
  // The outlined Add to Cart, card-sized, at the card's foot.
  quickAdd: {
    height: BUTTON_HEIGHT,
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
  // Beside the photo: under the name and price, at the card's foot (its edges set where it is drawn).
  quickAddBesidePhoto: { position: "absolute", marginTop: 0, marginHorizontal: 0, marginBottom: 0 },
  // Add to Cart and the favourite's square side by side at the card's foot.
  buttonRow: { flexDirection: "row", marginTop: "auto", gap: BUTTON_GAP },
  buttonRowOutlined: { marginHorizontal: 8, marginBottom: 8 },
  quickAddInRow: { flex: 1, marginTop: 0, marginHorizontal: 0, marginBottom: 0 },
  quickAddLabel: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
