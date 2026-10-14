import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TBoolean, TColor, TEnum, TList, TNumber, TShopifyCollection, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useMemo } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductRecommendations01Props {
  llPath?: string;
  /**
   * The collection a row of a collection's products shows (search's "Recommended for you"). The
   * screen loads it and passes `products` in; the product page's row is Shopify's recommendations
   * and has no collection.
   */
  collectionHandle?: TShopifyCollection;
  /** `useProductPage().recommendations.products` (sdk-shopify), card-sized images. */
  products?: TList<Product>;
  onPressProduct?: (product: Product) => void;
  /** The Add to Cart button. The screen decides what it does (a variant page, or adding the one variant). */
  onQuickAdd?: (product: Product) => void;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;

  /** An Add to Cart button under each card's price (the app's "Allow Quick Add to Cart" setting). */
  showQuickAdd?: TBoolean;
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
  imageAspectRatio?: TEnum<"1:1" | "4:5" | "3:4" | "2:3">;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /** Lines of product title, 1–3. */
  titleLines?: TEnum<"1" | "2" | "3">;
  showCompareAtPrice?: TBoolean;
  /** Card corner radius, 0–16. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  cardColor?: TColor;
  /** Padding round the product name and price, inside the card (as ProductGrid01's). Default: 8 on every side. */
  textSpacing?: TSpacing;
  /** Gap between the product name and the price, 0–12 (as ProductGrid01's). Default: 3.5. */
  textGap?: TNumber;
  titleColor?: TColor;
  titleTypography?: TTypography;
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  priceColor?: TColor;
  priceTypography?: TTypography;
}

const DEFAULTS = {
  title: "You May Also Like",
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline",
} as const;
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
const ASPECT: Record<string, number> = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "2:3": 2 / 3 };

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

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
  radius: number;
  border: boolean;
  /** Round the name and price. */
  textSpacing: TSpacing;
  /** Between the name and the price. */
  textGap: number;
  lines: number;
  showCompareAt: boolean;
  colors: {
    card: string;
    border: string;
    lightBackground: string;
    title: string;
    price: string;
    secondaryText: string;
    primary: string;
    disabledBorder: string;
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

interface CardProps {
  product: Product;
  cardStyle: CardStyle;
  quickAdd: QuickAddOptions;
  /** The screen is adding this product to the cart: its button shows a spinner. */
  adding: boolean;
  onPress?: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
}

const Card = memo(function Card({ product, cardStyle, quickAdd, adding, onPress, onQuickAdd }: CardProps) {
  const { text, fontScaling } = useTheme();
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const price = formatMoney(product.priceRange.min);
  const canBuy = product.availableForSale;
  const buttonLabel = canBuy ? quickAdd.addToCartLabel : quickAdd.soldOutLabel;
  const buttonContentColor = canBuy ? cardStyle.colors.primary : cardStyle.colors.secondaryText;
  return (
    <View
      style={[
        styles.card,
        {
          width: cardStyle.width,
          borderRadius: cardStyle.radius,
          borderWidth: cardStyle.border ? 1 : 0,
          borderColor: cardStyle.colors.border,
          backgroundColor: cardStyle.colors.card,
        },
        // With a button, every card is the row's height, so the buttons line up.
        quickAdd.show && styles.rowHeight,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${product.title}, ${price}`}
        onPress={() => onPress?.(product)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {image ? (
          // The grids' card size: the same image the grid drew, and what the page draws first.
          <Image
            source={{ uri: image }}
            style={[styles.image, { aspectRatio: cardStyle.aspect, backgroundColor: cardStyle.colors.lightBackground }]}
            resizeMode={cardStyle.fit}
            transition={0}
          />
        ) : (
          <View style={[styles.image, { aspectRatio: cardStyle.aspect, backgroundColor: cardStyle.colors.lightBackground }]} />
        )}
        <View style={[cardStyle.textSpacing, { gap: cardStyle.textGap }]}>
          <Text allowFontScaling={fontScaling} numberOfLines={cardStyle.lines} style={[{ color: cardStyle.colors.title }, text("body", { size: 12.25, weight: "500" }, cardStyle.productTitleTypography)]}>
            {product.title}
          </Text>
          <View style={styles.priceRow}>
            <Text allowFontScaling={fontScaling} style={[{ color: cardStyle.colors.price }, text("body", { size: 12.25, weight: "700" }, cardStyle.priceTypography)]}>{price}</Text>
            {cardStyle.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
              <Text allowFontScaling={fontScaling} style={[styles.strike, { color: cardStyle.colors.secondaryText }, text("body", { size: 12.25, weight: "500" }, cardStyle.priceTypography)]}>
                {formatMoney(product.compareAtPriceRange.min)}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>

      {/* Beside the card's link, never inside it; at the card's foot, so a row's buttons line up. */}
      {quickAdd.show ? (
        adding ? (
          <View style={[styles.quickAdd, { backgroundColor: cardStyle.colors.card, borderColor: cardStyle.colors.primary }]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={quickAdd.addingLabel} color={cardStyle.colors.primary} />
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
            style={({ pressed }) => [
              styles.quickAdd,
              { backgroundColor: cardStyle.colors.card, borderColor: canBuy ? cardStyle.colors.primary : cardStyle.colors.disabledBorder },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={quickAdd.cartIcon} size={16} color={buttonContentColor} />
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
  showQuickAdd = false,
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
  imageAspectRatio = "1:1",
  imageFit = "cover",
  titleLines = "2",
  showCompareAtPrice = true,
  cardRadius,
  showCardBorder = true,
  cardColor,
  textSpacing,
  textGap,
  titleColor,
  titleTypography,
  productTitleColor,
  productTitleTypography,
  priceColor,
  priceTypography,
}: ProductRecommendations01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // One object while nothing it depends on changes: the cards are memoised on it.
  const cardStyle = useMemo<CardStyle>(
    () => ({
      width: Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, 0.42)),
      aspect: ASPECT[imageAspectRatio] ?? 1,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius: clamp(cardRadius, 0, 16, 8),
      border: showCardBorder,
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: clamp(textGap, 0, 12, 3.5),
      lines: Math.round(clamp(titleLines, 1, 3, 2)),
      showCompareAt: showCompareAtPrice,
      colors: {
        card: getThemeValue(cardColor ?? "colors.elevated"),
        border: getThemeValue("colors.border"),
        lightBackground: getThemeValue("colors.surface"),
        title: getThemeValue(productTitleColor ?? "colors.text"),
        price: getThemeValue(priceColor ?? "colors.text"),
        secondaryText: getThemeValue("colors.muted"),
        primary: getThemeValue("colors.primary"),
        disabledBorder: getThemeValue("colors.control"),
      },
      productTitleTypography,
      priceTypography,
    }),
    [
      screenWidth,
      cardWidthFraction,
      imageAspectRatio,
      imageFit,
      cardRadius,
      showCardBorder,
      textSpacing,
      textGap,
      titleLines,
      showCompareAtPrice,
      getThemeValue,
      cardColor,
      productTitleColor,
      priceColor,
      productTitleTypography,
      priceTypography,
    ],
  );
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
  const productsBeingAdded = useMemo(() => new Set(addingProductIds), [addingProductIds]);
  // What the list redraws its cards for: a card's own props say which of them changed.
  const cardInputs = useMemo(() => ({ cardStyle, quickAdd, productsBeingAdded }), [cardStyle, quickAdd, productsBeingAdded]);
  if (hide || products.length === 0) return null;

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      {showTitle ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[styles.heading, { color: getThemeValue(titleColor ?? "colors.text") }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
        >
          {title}
        </Text>
      ) : null}
      {/* At most 10 cards: FlatList (FlashList is for lists over 15). */}
      <FlatList
        horizontal
        data={products}
        keyExtractor={(product) => product.id}
        extraData={cardInputs}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        // Each card carries the gap after it.
        renderItem={({ item, index }) => (
          <View style={index < products.length - 1 && styles.after}>
            <Card
              product={item}
              cardStyle={cardStyle}
              quickAdd={quickAdd}
              adding={productsBeingAdded.has(item.id)}
              onPress={onPressProduct}
              onQuickAdd={onQuickAdd}
            />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: 16, paddingBottom: 12 },
  list: { paddingHorizontal: 16 },
  after: { paddingRight: 12 },
  card: { overflow: "hidden" },
  // The list stretches each item to the row's tallest card; this card then fills its item.
  rowHeight: { flexGrow: 1 },
  image: { width: "100%" },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  strike: { textDecorationLine: "line-through" },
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
    borderRadius: 20,
  },
  quickAddLabel: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
