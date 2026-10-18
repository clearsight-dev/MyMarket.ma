import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TList, TNumber, TShopifyCollectionHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useEffect, useMemo, type ReactElement } from "react";
import { AccessibilityInfo, ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductSection01Props {
  llPath?: string;
  /** The collection whose products the section shows. The screen loads them and passes `products` in. */
  collectionHandle?: TShopifyCollectionHandle;
  /** The collection's first products (sdk-shopify `useCollectionProducts`), card-sized images. */
  products?: TList<Product>;
  /** The first products are being read and none are known yet: the heading and a spinner. */
  loading?: boolean;
  /** The products couldn't be read: the heading, a line and Retry (while no products are shown). */
  error?: boolean;
  /** Retry, under the error line. The screen reads the products again. */
  onRetry?: () => void;
  onPressProduct?: (product: Product) => void;
  /** The Add to Cart button. The screen decides what it does (a variant page, or adding the one variant). */
  onQuickAdd?: (product: Product) => void;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;
  /** IDs of the shopper's favourites: their icon shows as saved. */
  favoriteIds?: TList<string>;
  /** The favourite icon. The screen decides what it does (sdk-shopify's `useWishlist().toggle`). */
  onToggleFavorite?: (product: Product) => void;
  /** View All, at the heading's right: the way to the rest of the collection. The screen decides where it goes. */
  onPressViewAll?: () => void;

  /** Products shown at most, 2–12. The screen loads the same number and never more. Default: 8. */
  productCount?: TNumber;
  /** `row` (the default): a sideways row of cards; `grid`: rows of `columns` cards. */
  layout?: TEnum<"row" | "grid">;
  /** Cards per row in the grid: 2 (the default) or 3. */
  columns?: TEnum<"2" | "3">;
  /** Words over the error line's Retry. Default: "Couldn't load products". */
  errorLabel?: TText;
  /** Retry's words. Default: "Retry". */
  retryLabel?: TText;
  /** For screen readers: the spinner while the products load. Default: "Loading products". */
  loadingLabel?: TText;

  /** A View All button at the heading's right. Shown only with `onPressViewAll`. Default: on. */
  showViewAll?: TBoolean;
  /** View All's words. Default: "View All". */
  viewAllLabel?: TText;
  /** For screen readers: View All. `{viewAllLabel}` becomes its words and `{title}` the heading. */
  viewAllAccessibilityLabel?: TText;
  /** The colour of View All's words. Default: "colors.text". */
  viewAllColor?: TColor;
  /** The colour of View All's outline. Default: "colors.text". */
  viewAllBorderColor?: TColor;
  /** View All's outline, 0–2. Default: 1. */
  viewAllBorderWidth?: TNumber;
  /** View All's corner radius, 0–20. Default: 0 (square). */
  viewAllCornerRadius?: TNumber;
  viewAllTypography?: TTypography;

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
  /** The favourite icon's colour. Default: "colors.primary". */
  favoriteColor?: TColor;
  /** The circle behind the favourite icon. Default: "colors.elevated". */
  favoriteBackgroundColor?: TColor;

  /** A badge at the photo's top left on a product that can't be bought, in `soldOutLabel`'s words. Default: off. */
  showSoldOutBadge?: TBoolean;
  /** Default: "colors.border". */
  soldOutBadgeColor?: TColor;
  /** Default: "colors.text". */
  soldOutBadgeTextColor?: TColor;
  /** A badge at the photo's top left on a product on sale, with what it saves. Default: off. */
  showSaleBadge?: TBoolean;
  /** The sale badge's words: `{amount}` becomes the saving. Default: "Save {amount}". */
  saleBadgeLabel?: TText;
  /** Default: "colors.primary". */
  saleBadgeColor?: TColor;
  /** Default: "colors.onPrimary". */
  saleBadgeTextColor?: TColor;
  /** Both badges' font and size. */
  badgeTypography?: TTypography;

  /** An Add to Cart button under each card's price (the app's "Allow Quick Add to Cart" setting). */
  showQuickAdd?: TBoolean;
  /**
   * How Add to Cart is drawn: `outlined` (the default), a rounded outline with the cart icon; `filled`, a
   * square-cornered plate across the card (inside the card's spacing, in line with the photo), with no icon.
   */
  quickAddButton?: TEnum<"outlined" | "filled">;
  /** The button's colour: its outline, or its plate when filled. Default: "colors.primary". */
  quickAddColor?: TColor;
  /** The button's words and icon. Default: "colors.primary", or "colors.onPrimary" when filled. */
  quickAddTextColor?: TColor;
  /**
   * The disabled button's colour on a product that can't be bought: its outline, or its plate when
   * filled. Default: "colors.control".
   */
  soldOutButtonColor?: TColor;
  /** The disabled button's words and icon. Default: "colors.muted". */
  soldOutButtonTextColor?: TColor;
  addToCartLabel?: TText;
  /**
   * For screen readers: the Add to Cart button. `{addToCartLabel}` becomes the button's word (Add to
   * Cart, or Sold out) and `{title}` the product.
   */
  addToCartAccessibilityLabel?: TText;
  /** The disabled button's word on a product that can't be bought (and the sold-out badge's). */
  soldOutLabel?: TText;
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** An Ionicons name: the icon before the button's word. */
  cartIcon?: TText;

  /** The heading. Emptied, the section has none. Default: "Featured Products". */
  title?: TText;
  showTitle?: TBoolean;
  /** Hides the section (it hides itself while there is nothing to show). */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;
  /** Card width in the row, as a share of the screen, 0.3–0.6. Default: 0.42. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24: across the row, and across and down the grid. Default: 12. */
  gap?: TNumber;
  imageAspectRatio?: TEnum<"1:1" | "4:5" | "3:4" | "2:3" | "5:7">;
  /** The ground behind each photo (seen round a whole photo). Default: "colors.surface". */
  imageBackgroundColor?: TColor;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /** Lines of product title, 1–3. */
  titleLines?: TEnum<"1" | "2" | "3">;
  showCompareAtPrice?: TBoolean;
  /** Card corner radius, 0–16. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  cardColor?: TColor;
  /** Default: "colors.border". */
  cardBorderColor?: TColor;
  /** Padding inside the card, round the photo, the name and price, and a filled Add to Cart. Default: none. */
  cardSpacing?: TSpacing;
  /** Padding round the product name and price, inside the card. Default: 8 on every side. */
  textSpacing?: TSpacing;
  /** Gap between the product name and the price, 0–12. Default: 3.5. */
  textGap?: TNumber;
  /** Where the name and price sit across the card: `left` (default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  titleColor?: TColor;
  titleTypography?: TTypography;
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  priceColor?: TColor;
  priceTypography?: TTypography;
}

const DEFAULTS = {
  title: "Featured Products",
  productCount: 8,
  columns: 2,
  errorLabel: "Couldn't load products",
  retryLabel: "Retry",
  loadingLabel: "Loading products",
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline",
  viewAllLabel: "View All",
  viewAllAccessibilityLabel: "{viewAllLabel}: {title}",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  favoriteSavedIcon: "star",
  favoriteNotSavedIcon: "star-outline",
  saleBadgeLabel: "Save {amount}",
} as const;
/** The fewest and the most products the section shows (and the screen loads). */
const FEWEST_PRODUCTS = 2;
const MOST_PRODUCTS = 12;
const SPACING: TSpacing = { marginTop: 24 };
const TEXT_SPACING: TSpacing = { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 };
/** The section's own room at the screen's left and right, round the heading and the cards. */
const SIDE_ROOM = 16;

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
const ASPECT: Record<string, number> = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "2:3": 2 / 3, "5:7": 5 / 7 };

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * How many products the section shows: a whole number, 2–12, and 8 when unset or not a number. The
 * wiring loads the same number with the same sum, so the section never shows fewer than it loaded.
 */
function productCountOf(requested: unknown): number {
  return Math.min(MOST_PRODUCTS, Math.max(FEWEST_PRODUCTS, Math.round(Number(requested) || DEFAULTS.productCount)));
}

/** Cards per row in the grid: 3 when asked for (a publish may send "3" or 3), else 2. */
function columnsOf(requested: unknown): number {
  return requested === "3" || requested === 3 ? 3 : DEFAULTS.columns;
}

/** Words the PM set, or the default when emptied or not words: every button and message has a name. */
function wordsOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

const hasDiscount = (product: Product) =>
  Number(product.compareAtPriceRange?.min.amount ?? 0) > Number(product.priceRange.min.amount);

/** What a product on sale saves (its compare-at price less its price), as money; null when it isn't on sale. */
function savingOf(product: Product): string | null {
  if (!hasDiscount(product) || !product.compareAtPriceRange) return null;
  const saving = Number(product.compareAtPriceRange.min.amount) - Number(product.priceRange.min.amount);
  return formatMoney({ amount: saving.toFixed(2), currencyCode: product.priceRange.min.currencyCode });
}

/** The PM's Ionicons name, or the default when the icon set has no icon by that name. */
function iconOrDefault(name: string | undefined, fallback: IconName): IconName {
  return typeof name === "string" && name in Ionicons.glyphMap ? (name as IconName) : fallback;
}

interface CardStyle {
  /** The card's width in the row; in the grid the card fills its cell. */
  width?: number;
  aspect: number;
  fit: "cover" | "contain";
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
  /** Between the name and the price. */
  textGap: number;
  textAlign: "left" | "center";
  lines: number;
  showCompareAt: boolean;
  quickAddButton: "outlined" | "filled";
  showSoldOutBadge: boolean;
  showSaleBadge: boolean;
  saleBadgeLabel: string;
  colors: {
    card: string;
    border: string;
    lightBackground: string;
    title: string;
    price: string;
    secondaryText: string;
    quickAdd: string;
    quickAddText: string;
    soldOutButton: string;
    soldOutButtonText: string;
    soldOutBadge: string;
    soldOutBadgeText: string;
    saleBadge: string;
    saleBadgeText: string;
    favorite: string;
    favoriteBackground: string;
  };
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  badgeTypography?: TTypography;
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

const Card = memo(function Card({ product, cardStyle, quickAdd, favoriteButton, adding, favorite, onPress, onQuickAdd, onToggleFavorite }: CardProps) {
  const { text, fontScaling } = useTheme();
  const { colors, inset } = cardStyle;
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const price = formatMoney(product.priceRange.min);
  const canBuy = product.availableForSale;
  const buttonLabel = canBuy ? quickAdd.addToCartLabel : quickAdd.soldOutLabel;
  const buttonColor = canBuy ? colors.quickAdd : colors.soldOutButton;
  const buttonContentColor = canBuy ? colors.quickAddText : colors.soldOutButtonText;
  const filled = cardStyle.quickAddButton === "filled";
  // Outlined: the card's colour inside an outline in the button's colour. Filled: a plate in the
  // button's colour, as wide as the photo above it (the card's spacing on each side and below).
  const buttonLook = filled
    ? [styles.quickAddFilled, { backgroundColor: buttonColor, marginLeft: inset.left, marginRight: inset.right, marginBottom: inset.bottom }]
    : { backgroundColor: colors.card, borderColor: buttonColor };
  const centred = cardStyle.textAlign === "center";
  // One badge at most: sold out, then the saving.
  const saving = cardStyle.showSaleBadge && canBuy ? savingOf(product) : null;
  const badge: { label: string; fill: string; ink: string } | null =
    cardStyle.showSoldOutBadge && !canBuy
      ? { label: quickAdd.soldOutLabel, fill: colors.soldOutBadge, ink: colors.soldOutBadgeText }
      : saving
        ? { label: cardStyle.saleBadgeLabel.split("{amount}").join(saving), fill: colors.saleBadge, ink: colors.saleBadgeText }
        : null;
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
        // With a button, every card is its row's height, so the buttons line up.
        quickAdd.show && styles.rowHeight,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${product.title}, ${price}`}
        onPress={() => onPress?.(product)}
        style={({ pressed }) => [cardStyle.spacing, pressed && styles.pressed]}
      >
        {image ? (
          <Image
            source={{ uri: image }}
            style={[styles.image, { aspectRatio: cardStyle.aspect, backgroundColor: colors.lightBackground }]}
            resizeMode={cardStyle.fit}
            transition={0}
          />
        ) : (
          <View style={[styles.image, { aspectRatio: cardStyle.aspect, backgroundColor: colors.lightBackground }]} />
        )}
        <View style={[cardStyle.textSpacing, { gap: cardStyle.textGap }]}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={cardStyle.lines}
            style={[{ color: colors.title }, centred && styles.centred, text("body", { size: 12.25, weight: "500" }, cardStyle.productTitleTypography)]}
          >
            {product.title}
          </Text>
          <View style={[styles.priceRow, centred && styles.priceRowCentred]}>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, cardStyle.priceTypography)]}>{price}</Text>
            {cardStyle.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
              <Text allowFontScaling={fontScaling} style={[styles.strike, { color: colors.secondaryText }, text("body", { size: 12.25, weight: "500" }, cardStyle.priceTypography)]}>
                {formatMoney(product.compareAtPriceRange.min)}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>

      {/* On the photo's top left, beside the card's link: square, its words on one line. */}
      {badge ? (
        <View
          pointerEvents="none"
          style={[styles.badge, { top: inset.top + 6, left: inset.left + 6, backgroundColor: badge.fill }]}
        >
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: badge.ink }, text("body", { size: 12 }, cardStyle.badgeTypography)]}>
            {badge.label}
          </Text>
        </View>
      ) : null}
      {/* On the photo's top right, beside the card's link, never inside it. */}
      {favoriteButton.show ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? favoriteButton.removeFavoriteLabel : favoriteButton.addFavoriteLabel}
          accessibilityState={{ selected: favorite }}
          // A 44pt target round the 34pt circle.
          hitSlop={5}
          onPress={() => onToggleFavorite?.(product)}
          style={({ pressed }) => [
            styles.favorite,
            { top: inset.top + 6, right: inset.right + 6, backgroundColor: colors.favoriteBackground },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={favorite ? favoriteButton.favoriteSavedIcon : favoriteButton.favoriteNotSavedIcon}
            size={18}
            color={colors.favorite}
          />
        </Pressable>
      ) : null}

      {/* Beside the card's link, never inside it; at the card's foot, so a row's buttons line up. */}
      {quickAdd.show ? (
        adding ? (
          <View style={[styles.quickAdd, buttonLook]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={quickAdd.addingLabel} color={buttonContentColor} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={quickAdd.addToCartAccessibilityLabel
              .split("{addToCartLabel}")
              .join(buttonLabel)
              .split("{title}")
              .join(product.title)}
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
        )
      ) : null}
    </View>
  );
});

/**
 * A section of products from one collection, for any page: a heading with View All at its right, then
 * the collection's first products (2–12) as a sideways row of cards or a grid of 2 or 3 per row. View
 * All is the way to the rest: the section never loads more. While the products load it shows the
 * heading and a spinner; if they fail, a line and Retry. With no collection, or an empty one, it draws
 * nothing, so it leaves no gap. The card is a copy of ProductRecommendations01's (a tile never imports
 * another), with the same fields.
 */
export default function ProductSection01({
  products = [],
  loading = false,
  error = false,
  onRetry,
  onPressProduct,
  onQuickAdd,
  addingProductIds = [],
  favoriteIds = [],
  onToggleFavorite,
  onPressViewAll,
  productCount,
  layout = "row",
  columns,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  showViewAll = true,
  viewAllLabel = DEFAULTS.viewAllLabel,
  viewAllAccessibilityLabel = DEFAULTS.viewAllAccessibilityLabel,
  viewAllColor,
  viewAllBorderColor,
  viewAllBorderWidth,
  viewAllCornerRadius,
  viewAllTypography,
  showFavorites = false,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  favoriteColor,
  favoriteBackgroundColor,
  showSoldOutBadge = false,
  soldOutBadgeColor,
  soldOutBadgeTextColor,
  showSaleBadge = false,
  saleBadgeLabel = DEFAULTS.saleBadgeLabel,
  saleBadgeColor,
  saleBadgeTextColor,
  badgeTypography,
  showQuickAdd = false,
  quickAddButton = "outlined",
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
  hide = false,
  spacing,
  cardWidthFraction,
  gap,
  imageAspectRatio = "1:1",
  imageBackgroundColor = "colors.surface",
  imageFit = "cover",
  titleLines = "2",
  showCompareAtPrice = true,
  cardRadius,
  showCardBorder = true,
  cardColor,
  cardBorderColor,
  cardSpacing,
  textSpacing,
  textGap,
  textAlign = "left",
  titleColor,
  titleTypography,
  productTitleColor,
  productTitleTypography,
  priceColor,
  priceTypography,
}: ProductSection01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // Anything but "grid" (a bad publish included) is the row.
  const inGrid = layout === "grid";
  const cardsPerRow = columnsOf(columns);
  // One object while nothing it depends on changes: the cards are memoised on it.
  const cardStyle = useMemo<CardStyle>(() => {
    const cardSpacingBox = spacingStyle(cardSpacing, {});
    // Anything but "filled" (a bad publish included) is the outline.
    const filled = quickAddButton === "filled";
    return {
      width: inGrid ? undefined : Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, 0.42)),
      aspect: ASPECT[imageAspectRatio] ?? 1,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius: clamp(cardRadius, 0, 16, 8),
      border: showCardBorder,
      spacing: cardSpacingBox,
      inset: {
        top: (cardSpacingBox.paddingTop ?? 0) + (cardSpacingBox.marginTop ?? 0),
        right: (cardSpacingBox.paddingRight ?? 0) + (cardSpacingBox.marginRight ?? 0),
        bottom: (cardSpacingBox.paddingBottom ?? 0) + (cardSpacingBox.marginBottom ?? 0),
        left: (cardSpacingBox.paddingLeft ?? 0) + (cardSpacingBox.marginLeft ?? 0),
      },
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: clamp(textGap, 0, 12, 3.5),
      // Anything but "center" (a bad publish included) is left.
      textAlign: textAlign === "center" ? "center" : "left",
      lines: Math.round(clamp(titleLines, 1, 3, 2)),
      showCompareAt: showCompareAtPrice,
      quickAddButton: filled ? "filled" : "outlined",
      showSoldOutBadge: showSoldOutBadge === true,
      showSaleBadge: showSaleBadge === true,
      saleBadgeLabel: wordsOr(saleBadgeLabel, DEFAULTS.saleBadgeLabel),
      colors: {
        card: getThemeValue(cardColor ?? "colors.elevated"),
        border: getThemeValue(cardBorderColor ?? "colors.border"),
        lightBackground: getThemeValue(imageBackgroundColor),
        title: getThemeValue(productTitleColor ?? "colors.text"),
        price: getThemeValue(priceColor ?? "colors.text"),
        secondaryText: getThemeValue("colors.muted"),
        quickAdd: getThemeValue(quickAddColor ?? "colors.primary"),
        quickAddText: getThemeValue(quickAddTextColor ?? (filled ? "colors.onPrimary" : "colors.primary")),
        soldOutButton: getThemeValue(soldOutButtonColor ?? "colors.control"),
        soldOutButtonText: getThemeValue(soldOutButtonTextColor ?? "colors.muted"),
        soldOutBadge: getThemeValue(soldOutBadgeColor ?? "colors.border"),
        soldOutBadgeText: getThemeValue(soldOutBadgeTextColor ?? "colors.text"),
        saleBadge: getThemeValue(saleBadgeColor ?? "colors.primary"),
        saleBadgeText: getThemeValue(saleBadgeTextColor ?? "colors.onPrimary"),
        favorite: getThemeValue(favoriteColor ?? "colors.primary"),
        favoriteBackground: getThemeValue(favoriteBackgroundColor ?? "colors.elevated"),
      },
      productTitleTypography,
      priceTypography,
      badgeTypography,
    };
  }, [
    inGrid,
    screenWidth,
    cardWidthFraction,
    imageAspectRatio,
    imageFit,
    cardRadius,
    showCardBorder,
    cardSpacing,
    textSpacing,
    textGap,
    textAlign,
    titleLines,
    showCompareAtPrice,
    quickAddButton,
    showSoldOutBadge,
    showSaleBadge,
    saleBadgeLabel,
    getThemeValue,
    cardColor,
    cardBorderColor,
    imageBackgroundColor,
    productTitleColor,
    priceColor,
    quickAddColor,
    quickAddTextColor,
    soldOutButtonColor,
    soldOutButtonTextColor,
    soldOutBadgeColor,
    soldOutBadgeTextColor,
    saleBadgeColor,
    saleBadgeTextColor,
    favoriteColor,
    favoriteBackgroundColor,
    productTitleTypography,
    priceTypography,
    badgeTypography,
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
  const gapBetweenCards = clamp(gap, 4, 24, 12);
  // What the row redraws its cards for: a card's own props say which of them changed.
  const cardInputs = useMemo(
    () => ({ cardStyle, quickAdd, favoriteButton, productsBeingAdded, favorites, gapBetweenCards }),
    [cardStyle, quickAdd, favoriteButton, productsBeingAdded, favorites, gapBetweenCards],
  );

  // Loading and the error show only while no products are: a failed refresh keeps the cards on screen.
  const waiting = loading === true && shownProducts.length === 0;
  const failed = !waiting && error === true && shownProducts.length === 0;
  const errorWords = wordsOr(errorLabel, DEFAULTS.errorLabel);
  const errorShown = failed && hide !== true;
  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  // After every hook, so hiding never changes the hook order.
  if (hide === true || (shownProducts.length === 0 && !waiting && !failed)) return null;

  const titleWords = typeof title === "string" ? title.trim() : "";
  const headingShown = showTitle !== false && titleWords !== "";
  const viewAllShown = showViewAll !== false && !!onPressViewAll;
  // A label the PM cleared falls back to its default: the button always has a name.
  const viewAllWords = wordsOr(viewAllLabel, DEFAULTS.viewAllLabel);
  const viewAllName = titleWords
    ? wordsOr(viewAllAccessibilityLabel, DEFAULTS.viewAllAccessibilityLabel).split("{viewAllLabel}").join(viewAllWords).split("{title}").join(titleWords)
    : viewAllWords;
  const heading = headingShown ? (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        viewAllShown ? styles.headingBesideViewAll : styles.heading,
        { color: getThemeValue(titleColor ?? "colors.text") },
        text("heading", { size: 17.5, weight: "600" }, titleTypography),
      ]}
    >
      {titleWords}
    </Text>
  ) : null;

  const renderCard = (product: Product) => (
    <Card
      product={product}
      cardStyle={cardStyle}
      quickAdd={quickAdd}
      favoriteButton={favoriteButton}
      adding={productsBeingAdded.has(product.id)}
      favorite={favorites.has(product.id)}
      onPress={onPressProduct}
      onQuickAdd={onQuickAdd}
      onToggleFavorite={onToggleFavorite}
    />
  );

  // Under the heading: the spinner, the error, or the cards.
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
  } else if (failed) {
    body = (
      <View style={styles.state}>
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.centred, { color: getThemeValue("colors.muted") }, text("body", { size: 14 })]}
        >
          {errorWords}
        </Text>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [styles.retry, { backgroundColor: getThemeValue("colors.primary") }, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue("colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
              {wordsOr(retryLabel, DEFAULTS.retryLabel)}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  } else if (inGrid) {
    // At most 12 cards inside the page's own scroll: plain rows (a list here would be a list inside the
    // page's scroller). Each cell carries half the gap on each side, and the grid takes it back at its
    // edges, so the cards are the gap apart and the section's side room from the screen's edges.
    body = (
      <View style={[styles.grid, { paddingHorizontal: SIDE_ROOM - gapBetweenCards / 2, rowGap: gapBetweenCards }]}>
        {shownProducts.map((product) => (
          <View key={product.id} style={{ width: `${100 / cardsPerRow}%`, paddingHorizontal: gapBetweenCards / 2 }}>
            {renderCard(product)}
          </View>
        ))}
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
        contentContainerStyle={styles.list}
        // Each card carries the gap after it.
        renderItem={({ item, index }) => (
          <View style={index < shownProducts.length - 1 && { paddingRight: gapBetweenCards }}>{renderCard(item)}</View>
        )}
      />
    );
  }

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {viewAllShown ? (
        <View style={styles.headingRow}>
          {heading}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={viewAllName}
            hitSlop={8}
            onPress={onPressViewAll}
            style={({ pressed }) => [
              styles.viewAll,
              {
                borderColor: getThemeValue(viewAllBorderColor ?? "colors.text"),
                borderWidth: clamp(viewAllBorderWidth, 0, 2, 1),
                borderRadius: clamp(viewAllCornerRadius, 0, 20, 0),
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: getThemeValue(viewAllColor ?? "colors.text") }, text("body", { size: 12.25, weight: "600" }, viewAllTypography)]}
            >
              {viewAllWords}
            </Text>
          </Pressable>
        </View>
      ) : (
        heading
      )}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  // The heading with View All at its right: the heading's own padding, round both.
  headingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  headingBesideViewAll: { flexShrink: 1 },
  // At the row's right edge, with or without a heading.
  viewAll: { marginLeft: "auto", paddingVertical: 6, paddingHorizontal: 12 },
  list: { paddingHorizontal: SIDE_ROOM },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  // The spinner, or the error line and Retry, where the cards will be.
  state: { alignItems: "center", paddingVertical: 24, paddingHorizontal: SIDE_ROOM },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  card: { overflow: "hidden" },
  // The row (or the grid's line) stretches each card's holder to its tallest card; this card then fills it.
  rowHeight: { flexGrow: 1 },
  image: { width: "100%" },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  priceRowCentred: { justifyContent: "center" },
  centred: { textAlign: "center" },
  strike: { textDecorationLine: "line-through" },
  // At the photo's top left (its `top` and `left` follow the card's spacing): square, its words on one line.
  badge: { position: "absolute", paddingVertical: 2, paddingHorizontal: 6, maxWidth: "70%" },
  // A 34pt circle at the photo's top right (its `top` and `right` follow the card's spacing).
  favorite: { position: "absolute", width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  // The outlined Add to Cart, card-sized, at the card's foot.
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
