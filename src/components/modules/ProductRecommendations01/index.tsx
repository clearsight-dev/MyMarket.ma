import { Ionicons } from "@expo/vector-icons";
import { formatMoney, isLowStock, type Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TShopifyCollectionHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useMemo } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductRecommendations01Props {
  llPath?: string;
  /**
   * The collection a row of a collection's products shows (search's "Recommended for you"). The
   * screen loads it and passes `products` in; the product page's row is Shopify's recommendations
   * and has no collection.
   */
  collectionHandle?: TShopifyCollectionHandle;
  /** `useProductPage().recommendations.products` (sdk-shopify), card-sized images. */
  products?: TList<Product>;
  onPressProduct?: (product: Product) => void;
  /** The Add to Cart button. The screen decides what it does (a variant page, or adding the one variant). */
  onQuickAdd?: (product: Product) => void;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;
  /** IDs of the shopper's favourites: their icon shows as saved. */
  favoriteIds?: TList<string>;
  /** The favourite icon. The screen decides what it does (sdk-shopify's `useWishlist().toggle`). */
  onToggleFavorite?: (product: Product) => void;
  /** View All, at the heading's right. The screen decides where it goes. */
  onPressViewAll?: () => void;

  /** A View All button at the heading's right. Shown only with `onPressViewAll`. Default: off. */
  showViewAll?: TBoolean;
  /** View All's words. Default: "View All". */
  viewAllLabel?: TText;
  /** For screen readers: View All. `{viewAllLabel}` becomes its words and `{title}` the heading. */
  viewAllAccessibilityLabel?: TText;
  /** The colour of View All's words. Default: the theme's onBackground. */
  viewAllColor?: TColor;
  /** The colour of View All's outline. Default: the theme's onBackground. */
  viewAllBorderColor?: TColor;
  /** View All's outline, 0–2. Default: 1. */
  viewAllBorderWidth?: TNumber;
  /** View All's corner radius, 0–20. Default: 0 (square). */
  viewAllCornerRadius?: TNumber;
  viewAllTypography?: TTypography;

  /**
   * A favourite star on each photo's top right, as ProductGrid01's. Default: on (ENG-944, 2026-10-22: "You May Also
   * Like tile doesn't have favourites icon"; every placement passes the favourites). A PM can turn it off.
   */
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

  /** A badge at the photo's top left on a product that can't be bought, in `soldOutLabel`'s words. Default: off. */
  showSoldOutBadge?: TBoolean;
  /** The sold-out badge. Default: light grey, #E2E2E2. */
  soldOutBadgeColor?: TColor;
  /** The sold-out badge's words. Default: the theme's onBackground. */
  soldOutBadgeTextColor?: TColor;
  /** A badge at the photo's top left on a product on sale, with what it saves. Default: off. */
  showSaleBadge?: TBoolean;
  /** The sale badge's words: `{amount}` becomes the saving and `{percent}` its share of the price. Default: "Save {amount}". */
  saleBadgeLabel?: TText;
  /** The sale badge. Default: the theme's primary. */
  saleBadgeColor?: TColor;
  /** The sale badge's words. Default: the theme's onPrimary. */
  saleBadgeTextColor?: TColor;
  /** Both badges' font and size. */
  badgeTypography?: TTypography;
  /** The badges' corners, 0–20. Default: square. From 1 the badge has more room round its words. */
  badgeCornerRadius?: TNumber;
  /**
   * fleet-lift-2 (2026-12-09): the card strip, as the fork grid tile. A strip at or under this many
   * units across the product (Storefront `totalInventory`), after sold out and before the sale strip. Empty or 0: none.
   */
  lowStockThreshold?: TNumber;
  /** Default: "Low Stock". */
  lowStockBadgeLabel?: TText;
  /** Default: #95785D. */
  lowStockBadgeColor?: TColor;
  /** A product tag that shows the promo strip (after the sale strip). Empty: none. */
  promoTag?: TText;
  /** The promo strip's words. Empty: none. */
  promoBadgeLabel?: TText;
  /** Default: #7F2854. */
  promoBadgeColor?: TColor;
  /** A product tag that shows the Final Sale strip. Empty: none. */
  finalSaleTag?: TText;
  /** Default: "Final Sale". */
  finalSaleBadgeLabel?: TText;
  /** Default: #2A2320. */
  finalSaleBadgeColor?: TColor;
  /** A product tag that shows the New strip, the last of the strips. Empty: none. */
  newTag?: TText;
  /** Default: "New". */
  newBadgeLabel?: TText;
  /** Default: #6F9F3D. */
  newBadgeColor?: TColor;
  /** Every tag strip's words. Default: white. */
  tagBadgeTextColor?: TColor;
  /** `strip`: flush on the photo's top left corner, uppercase. `chip` (the base's): inset. Default: chip. */
  badgeStyle?: TEnum<"chip" | "strip">;

  /** An Add to Cart button under each card's price (on unless the PM turns it off; what a tap does is the app's Quick Add setting). */
  showQuickAdd?: TBoolean;
  /**
   * How Add to Cart is drawn: `outlined` (the default), a rounded outline with the cart icon; `filled`, a
   * square-cornered plate as wide as the card, with no icon.
   */
  quickAddButton?: TEnum<"outlined" | "filled">;
  /** The button's colour: its outline, or its plate when filled. Default: the theme's primary. */
  quickAddColor?: TColor;
  /** The button's words and icon. Default: the theme's primary, or its onPrimary when filled. */
  quickAddTextColor?: TColor;
  /**
   * The disabled button's colour on a product that can't be bought: its outline, or its plate when
   * filled. Default: grey, #D4D4D4.
   */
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
  /** An Ionicons name: the icon before the button's word. */
  cartIcon?: TText;

  title?: TText;
  showTitle?: TBoolean;
  /** Hides the section (it hides itself while there is nothing to show). */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;
  /** Card width as a share of the screen, 0.3–0.6. */
  cardWidthFraction?: TNumber;
  /** Cards drawn at most, 1–10. Default: 10 (both of the app's lists send 10 or fewer). */
  maxProducts?: TNumber;
  /** Gap between cards, 4–24. Default: 12. */
  gap?: TNumber;
  imageAspectRatio?: TAspectRatio;
  /** The ground behind each photo (seen round a whole photo). Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /** Lines of product title, 1–3. */
  titleLines?: TEnum<"1" | "2" | "3">;
  showCompareAtPrice?: TBoolean;
  /** Card corner radius, 0–16. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  /** The card's fill. Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's outline. Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;
  /** Padding inside the card, round the photo and the name and price. Default: none. */
  cardSpacing?: TSpacing;
  /** Padding round the product name and price, inside the card (as ProductGrid01's). Default: 8 on every side. */
  textSpacing?: TSpacing;
  /** Gap between the product name and the price, 0–12 (as ProductGrid01's). Default: 3.5. */
  textGap?: TNumber;
  /** Where the name and price sit across the card: `left` (default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /** The heading's words. Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The price before the sale, struck through beside the price. Default: grey, #707070. */
  compareAtPriceColor?: TColor;
  priceTypography?: TTypography;
  /** Where the price before the sale stands: `beside` the price (the default), or `above` it. */
  compareAtPlacement?: TEnum<"beside" | "above">;
  /** Written after amounts in place of the store's own currency sign: "Dhs". Empty: as Shopify writes it. */
  currencyLabel?: TText;
}

const DEFAULTS = {
  title: "You May Also Like",
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline",
  viewAllLabel: "View All",
  viewAllAccessibilityLabel: "{viewAllLabel}: {title}",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
  favoriteSavedIcon: "heart",
  favoriteNotSavedIcon: "heart-outline",
  saleBadgeLabel: "Save {amount}",
  lowStockBadgeLabel: "Low Stock",
  finalSaleBadgeLabel: "Final Sale",
  newBadgeLabel: "New",
} as const;

/** The tag strips a PM set, in order: each needs its tag and its words (fleet-lift-2, 2026-12-09). */
function tagStripsOf(rows: [unknown, unknown, CardStyle["tagStrips"][number]["colorKey"]][]): CardStyle["tagStrips"] {
  return rows.flatMap(([tag, label, colorKey]) =>
    typeof tag === "string" && tag.trim() && typeof label === "string" && label.trim() ? [{ tag: tag.trim(), label: label.trim(), colorKey }] : [],
  );
}
const SPACING: TSpacing = { marginTop: 24 };
const TEXT_SPACING: TSpacing = { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 };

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

const hasDiscount = (product: Product) =>
  Number(product.compareAtPriceRange?.min.amount ?? 0) > Number(product.priceRange.min.amount);

/** The saving's share of the price before the sale, as a whole percent. */
function percentOf(product: Product): string {
  const before = Number(product.compareAtPriceRange?.min.amount);
  return String(Math.round((1 - Number(product.priceRange.min.amount) / before) * 100));
}

/** An amount with the PM's currency word after it, or as Shopify writes it. */
function moneyWords(money: Product["priceRange"]["min"], currency: string): string {
  const amount = Number(money.amount);
  return currency && Number.isFinite(amount) ? `${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} ${currency}` : formatMoney(money);
}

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
  width: number;
  aspect: number;
  fit: "cover" | "contain";
  radius: number;
  border: boolean;
  /** Inside the card, round the photo and the name and price. */
  spacing: TSpacing;
  /** How far the photo sits from the card's top, left and right (the card's spacing), so the badge and the favourite icon sit on it. */
  photoInset: { top: number; left: number; right: number };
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
  /** fleet-lift-2: the strips, in their order after sold out (empty label or tag: none). */
  lowStockThreshold: number;
  lowStockBadgeLabel: string;
  tagStrips: { tag: string; label: string; colorKey: "promoBadge" | "finalSaleBadge" | "newBadge" }[];
  strip: boolean;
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
    soldOutBadge: string;
    soldOutBadgeText: string;
    saleBadge: string;
    saleBadgeText: string;
    lowStockBadge: string;
    promoBadge: string;
    finalSaleBadge: string;
    newBadge: string;
    tagBadgeText: string;
    favorite: string;
    /** None by default: a plain star. */
    favoriteBackground: string | undefined;
  };
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  compareAtAbove: boolean;
  currency: string;
  badgeTypography?: TTypography;
  badgeShape: { borderRadius: number } | null;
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
  const { colors, photoInset } = cardStyle;
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const price = moneyWords(product.priceRange.min, cardStyle.currency);
  const priceBefore = cardStyle.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
    <Text allowFontScaling={fontScaling} style={[styles.strike, { color: colors.compareAtPrice }, text("body", { size: 12.25, weight: "500" }, cardStyle.priceTypography)]}>
      {moneyWords(product.compareAtPriceRange.min, cardStyle.currency)}
    </Text>
  ) : null;
  const canBuy = product.availableForSale;
  const buttonLabel = canBuy ? quickAdd.addToCartLabel : quickAdd.soldOutLabel;
  const buttonColor = canBuy ? colors.quickAdd : colors.soldOutButton;
  const buttonContentColor = canBuy ? colors.quickAddText : colors.soldOutButtonText;
  const filled = cardStyle.quickAddButton === "filled";
  // Outlined: the card's colour inside an outline in the button's colour. Filled: a plate in the button's colour.
  const buttonLook = filled ? [styles.quickAddFilled, { backgroundColor: buttonColor }] : { backgroundColor: colors.card, borderColor: buttonColor };
  const centred = cardStyle.textAlign === "center";
  // One badge at most, the fork grid tile's order (fleet-lift-2, 2026-12-09): sold out, low stock,
  // the saving, then the tag strips (promo, Final Sale, New).
  const saving = cardStyle.showSaleBadge && canBuy ? savingOf(product) : null;
  const lowStock = cardStyle.lowStockThreshold > 0 && canBuy && isLowStock(product.totalInventory, product.availableForSale, cardStyle.lowStockThreshold);
  const tags = Array.isArray(product.tags) ? product.tags : [];
  const tagStrip = cardStyle.tagStrips.find((strip) => tags.includes(strip.tag)) ?? null;
  const badge: { label: string; fill: string; ink: string } | null =
    cardStyle.showSoldOutBadge && !canBuy
      ? { label: quickAdd.soldOutLabel, fill: colors.soldOutBadge, ink: colors.soldOutBadgeText }
      : lowStock
        ? { label: cardStyle.lowStockBadgeLabel, fill: colors.lowStockBadge, ink: colors.tagBadgeText }
        : saving
          ? { label: cardStyle.saleBadgeLabel.split("{amount}").join(saving).split("{percent}").join(percentOf(product)), fill: colors.saleBadge, ink: colors.saleBadgeText }
          : tagStrip
            ? { label: tagStrip.label, fill: colors[tagStrip.colorKey], ink: colors.tagBadgeText }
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
        // With a button, every card is the row's height, so the buttons line up.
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
          // The grids' card size: the same image the grid drew, and what the page draws first.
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
          <View style={[styles.priceRow, centred && styles.priceRowCentred, cardStyle.compareAtAbove && [styles.priceStacked, centred && styles.stackCentred]]}>
            {cardStyle.compareAtAbove ? priceBefore : null}
            <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, cardStyle.priceTypography)]}>{price}</Text>
            {cardStyle.compareAtAbove ? null : priceBefore}
          </View>
        </View>
      </Pressable>

      {/* On the photo's top left, beside the card's link: square, its words on one line. */}
      {badge ? (
        <View
          pointerEvents="none"
          style={[
            cardStyle.strip ? styles.strip : [styles.badge, cardStyle.badgeShape],
            cardStyle.strip ? { top: photoInset.top, left: photoInset.left } : { top: photoInset.top + 6, left: photoInset.left + 6 },
            { backgroundColor: badge.fill },
          ]}
        >
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[
              { color: badge.ink },
              cardStyle.strip ? [styles.stripText, text("body", { size: 11, weight: "600" }, cardStyle.badgeTypography)] : text("body", { size: 12 }, cardStyle.badgeTypography),
            ]}
          >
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
          // A 44pt target round the 34pt box (a circle when the PM gives it a colour).
          hitSlop={5}
          onPress={() => onToggleFavorite?.(product)}
          style={({ pressed }) => [
            styles.favorite,
            { top: photoInset.top + 6, right: photoInset.right + 6, backgroundColor: colors.favoriteBackground },
            pressed && styles.pressed,
          ]}
        >
          {/* 22, ProductGrid01's star on a two-a-row card, about this card's width (ENG-950, 2026-10-22: 18 was
              "very small", "match it with the home page"). */}
          <Ionicons
            name={favorite ? favoriteButton.favoriteSavedIcon : favoriteButton.favoriteNotSavedIcon}
            size={22}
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
 * "You May Also Like" on the product page: a row of product cards, Shopify's related products for the
 * product shown (sdk-shopify `useProductPage({ recommendations })`), styled like the grids' cards.
 * Nothing renders while there is nothing to show, so a product without recommendations has no gap.
 */
export default function ProductRecommendations01({
  products = [],
  onPressProduct,
  onQuickAdd,
  addingProductIds = [],
  favoriteIds = [],
  onToggleFavorite,
  onPressViewAll,
  showViewAll = false,
  viewAllLabel = DEFAULTS.viewAllLabel,
  viewAllAccessibilityLabel = DEFAULTS.viewAllAccessibilityLabel,
  viewAllColor,
  viewAllBorderColor,
  viewAllBorderWidth,
  viewAllCornerRadius,
  viewAllTypography,
  showFavorites = true,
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
  badgeCornerRadius,
  lowStockThreshold,
  lowStockBadgeLabel = DEFAULTS.lowStockBadgeLabel,
  lowStockBadgeColor,
  promoTag,
  promoBadgeLabel,
  promoBadgeColor,
  finalSaleTag,
  finalSaleBadgeLabel = DEFAULTS.finalSaleBadgeLabel,
  finalSaleBadgeColor,
  newTag,
  newBadgeLabel = DEFAULTS.newBadgeLabel,
  newBadgeColor,
  tagBadgeTextColor,
  badgeStyle,
  // On every card unless the PM turns it off (§6.2 rule 15); what a tap does is the app's "Quick Add".
  showQuickAdd = true,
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
  maxProducts,
  gap,
  imageAspectRatio = "1:1",
  imageBackgroundColor,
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
  compareAtPriceColor,
  priceTypography,
  compareAtPlacement = "beside",
  currencyLabel = "",
}: ProductRecommendations01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // One object while nothing it depends on changes: the cards are memoised on it.
  const cardStyle = useMemo<CardStyle>(() => {
    const cardSpacingBox = spacingStyle(cardSpacing, {});
    // Anything but "filled" (a bad publish included) is the outline.
    const filled = quickAddButton === "filled";
    return {
      width: Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, 0.42)),
      aspect: aspectOf(imageAspectRatio) ?? 1,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius: clamp(cardRadius, 0, 16, 8),
      border: showCardBorder,
      spacing: cardSpacingBox,
      photoInset: {
        top: (cardSpacingBox.paddingTop ?? 0) + (cardSpacingBox.marginTop ?? 0),
        left: (cardSpacingBox.paddingLeft ?? 0) + (cardSpacingBox.marginLeft ?? 0),
        right: (cardSpacingBox.paddingRight ?? 0) + (cardSpacingBox.marginRight ?? 0),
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
      saleBadgeLabel: (typeof saleBadgeLabel === "string" && saleBadgeLabel) || DEFAULTS.saleBadgeLabel,
      lowStockThreshold: typeof lowStockThreshold === "number" && lowStockThreshold > 0 ? Math.floor(lowStockThreshold) : 0,
      lowStockBadgeLabel: (typeof lowStockBadgeLabel === "string" && lowStockBadgeLabel) || DEFAULTS.lowStockBadgeLabel,
      tagStrips: tagStripsOf([
        [promoTag, promoBadgeLabel, "promoBadge"],
        [finalSaleTag, (typeof finalSaleBadgeLabel === "string" && finalSaleBadgeLabel) || DEFAULTS.finalSaleBadgeLabel, "finalSaleBadge"],
        [newTag, (typeof newBadgeLabel === "string" && newBadgeLabel) || DEFAULTS.newBadgeLabel, "newBadge"],
      ]),
      strip: badgeStyle === "strip",
      colors: {
        card: getThemeValue(cardColor, "#FFFFFF"),
        border: getThemeValue(cardBorderColor, "#E2E2E2"),
        lightBackground: getThemeValue(imageBackgroundColor, "#F1F1F1"),
        title: getThemeValue(productTitleColor, "colors.onBackground"),
        price: getThemeValue(priceColor, "colors.onBackground"),
        compareAtPrice: getThemeValue(compareAtPriceColor, "#707070"),
        quickAdd: getThemeValue(quickAddColor, "colors.primary"),
        quickAddText: getThemeValue(quickAddTextColor, filled ? "colors.onPrimary" : "colors.primary"),
        soldOutButton: getThemeValue(soldOutButtonColor, "#D4D4D4"),
        soldOutButtonText: getThemeValue(soldOutButtonTextColor, "#707070"),
        soldOutBadge: getThemeValue(soldOutBadgeColor, "#E2E2E2"),
        soldOutBadgeText: getThemeValue(soldOutBadgeTextColor, "colors.onBackground"),
        saleBadge: getThemeValue(saleBadgeColor, "colors.primary"),
        saleBadgeText: getThemeValue(saleBadgeTextColor, "colors.onPrimary"),
        lowStockBadge: getThemeValue(lowStockBadgeColor, "#95785D"),
        promoBadge: getThemeValue(promoBadgeColor, "#7F2854"),
        finalSaleBadge: getThemeValue(finalSaleBadgeColor, "#2A2320"),
        newBadge: getThemeValue(newBadgeColor, "#6F9F3D"),
        tagBadgeText: getThemeValue(tagBadgeTextColor, "#FFFFFF"),
        favorite: getThemeValue(favoriteColor, "colors.primary"),
        favoriteBackground: getThemeValue(favoriteBackgroundColor),
      },
      productTitleTypography,
      priceTypography,
      compareAtAbove: compareAtPlacement === "above",
      currency: typeof currencyLabel === "string" ? currencyLabel.trim() : "",
      badgeTypography,
      badgeShape: clamp(badgeCornerRadius, 0, 20, 0) > 0 ? { borderRadius: clamp(badgeCornerRadius, 0, 20, 0), paddingHorizontal: 9, paddingVertical: 3 } : null,
    };
  }, [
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
    lowStockThreshold,
    lowStockBadgeLabel,
    lowStockBadgeColor,
    promoTag,
    promoBadgeLabel,
    promoBadgeColor,
    finalSaleTag,
    finalSaleBadgeLabel,
    finalSaleBadgeColor,
    newTag,
    newBadgeLabel,
    newBadgeColor,
    tagBadgeTextColor,
    badgeStyle,
    getThemeValue,
    cardColor,
    cardBorderColor,
    productTitleColor,
    priceColor,
    compareAtPriceColor,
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
    compareAtPlacement,
    currencyLabel,
    badgeTypography,
    badgeCornerRadius,
  ]);
  const quickAdd = useMemo<QuickAddOptions>(
    () => ({
      show: showQuickAdd,
      // A label the PM cleared falls back to its default: the button and spinner always have a name.
      addToCartLabel: addToCartLabel || DEFAULTS.addToCartLabel,
      addToCartAccessibilityLabel: addToCartAccessibilityLabel || DEFAULTS.addToCartAccessibilityLabel,
      soldOutLabel: soldOutLabel || DEFAULTS.soldOutLabel,
      addingLabel: addingLabel || DEFAULTS.addingLabel,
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
      addFavoriteLabel: addFavoriteLabel || DEFAULTS.addFavoriteLabel,
      removeFavoriteLabel: removeFavoriteLabel || DEFAULTS.removeFavoriteLabel,
    }),
    [showFavorites, favoriteSavedIcon, favoriteNotSavedIcon, addFavoriteLabel, removeFavoriteLabel],
  );
  const productsBeingAdded = useMemo(() => new Set(addingProductIds), [addingProductIds]);
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const shownProducts = useMemo(() => products.slice(0, Math.round(clamp(maxProducts, 1, 10, 10))), [products, maxProducts]);
  const gapBetweenCards = clamp(gap, 4, 24, 12);
  // What the list redraws its cards for: a card's own props say which of them changed.
  const cardInputs = useMemo(
    () => ({ cardStyle, quickAdd, favoriteButton, productsBeingAdded, favorites, gapBetweenCards }),
    [cardStyle, quickAdd, favoriteButton, productsBeingAdded, favorites, gapBetweenCards],
  );
  if (hide) return null;
  // Nothing to show: a placeholder a PM can see and fill on the dev Live Layer, nothing on prod (2026-10-19).
  if (shownProducts.length === 0) return <EmptyTilePlaceholder tileName="ProductRecommendations01" height={260} message="Pick a collection in the dashboard" />;

  const viewAllShown = showViewAll === true && !!onPressViewAll;
  // A label the PM cleared falls back to its default: the button always has a name.
  const viewAllWords = (typeof viewAllLabel === "string" && viewAllLabel) || DEFAULTS.viewAllLabel;
  const viewAllName = (typeof viewAllAccessibilityLabel === "string" && viewAllAccessibilityLabel) || DEFAULTS.viewAllAccessibilityLabel;
  const heading = showTitle ? (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        viewAllShown ? styles.headingBesideViewAll : styles.heading,
        { color: getThemeValue(titleColor, "colors.onBackground") },
        text("heading", { size: 17.5, weight: "600" }, titleTypography),
      ]}
    >
      {title}
    </Text>
  ) : null;

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {viewAllShown ? (
        <View style={styles.headingRow}>
          {heading}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={viewAllName
              .split("{viewAllLabel}")
              .join(viewAllWords)
              .split("{title}")
              .join(title)}
            hitSlop={8}
            onPress={onPressViewAll}
            style={({ pressed }) => [
              styles.viewAll,
              {
                borderColor: getThemeValue(viewAllBorderColor, "colors.onBackground"),
                borderWidth: clamp(viewAllBorderWidth, 0, 2, 1),
                borderRadius: clamp(viewAllCornerRadius, 0, 20, 0),
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: getThemeValue(viewAllColor, "colors.onBackground") }, text("body", { size: 12.25, weight: "600" }, viewAllTypography)]}
            >
              {viewAllWords}
            </Text>
          </Pressable>
        </View>
      ) : (
        heading
      )}
      {/* At most 10 cards: FlatList (FlashList is for lists over 15). */}
      <FlatList
        horizontal
        data={shownProducts}
        keyExtractor={(product) => product.id}
        extraData={cardInputs}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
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
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: 16, paddingBottom: 12 },
  // The heading with View All at its right: the heading's own padding, round both.
  headingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  headingBesideViewAll: { flexShrink: 1 },
  // At the row's right edge, with or without a heading.
  viewAll: { marginLeft: "auto", paddingVertical: 6, paddingHorizontal: 12 },
  list: { paddingHorizontal: 16 },
  card: { overflow: "hidden" },
  // The list stretches each item to the row's tallest card; this card then fills its item.
  rowHeight: { flexGrow: 1 },
  image: { width: "100%" },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  priceStacked: { flexDirection: "column", flexWrap: "nowrap", alignItems: "flex-start", gap: 0 },
  stackCentred: { alignItems: "center" },
  priceRowCentred: { justifyContent: "center" },
  centred: { textAlign: "center" },
  strike: { textDecorationLine: "line-through" },
  // At the photo's top left (its `top` and `left` follow the card's spacing): square, its words on one line.
  badge: { position: "absolute", paddingVertical: 2, paddingHorizontal: 6, maxWidth: "70%" },
  strip: { position: "absolute", paddingVertical: 4, paddingHorizontal: 8, maxWidth: "75%" },
  stripText: { textTransform: "uppercase" },
  // A 34pt circle at the photo's top right (its `top` and `right` follow the card's spacing).
  favorite: { position: "absolute", width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  // The product page's outlined Add to Cart, card-sized, at the card's foot.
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
    borderRadius: 8,
  },
  // Filled: a square-cornered plate as wide as the card, at its foot.
  quickAddFilled: { marginHorizontal: 0, marginBottom: 0, borderWidth: 0, borderRadius: 0 },
  quickAddLabel: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
