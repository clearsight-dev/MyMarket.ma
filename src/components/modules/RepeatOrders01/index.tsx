import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useMemo, type ReactElement } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface RepeatOrders01Props {
  llPath?: string;
  /**
   * Products from the signed-in shopper's last orders, newest first (sdk-shopify `usePastOrderProducts`),
   * card-sized images. Signed out, or with no orders, there are none.
   */
  products?: TList<Product>;
  /**
   * The variant (size) bought of each product, in `products`' order: sdk-shopify `usePastOrderProducts`'
   * `items`, each one's `variantId` (null when the product no longer has it). Read by `showVariantTitle`.
   */
  boughtVariantIds?: readonly (string | null)[];
  /** The products are being read and none are known yet: the heading and a spinner. */
  loading?: boolean;
  /**
   * A tap on a card or on its Buy Again: the screen opens that product's page. The card has no Add to
   * Cart (decided 2026-10-18, Head of Engineering: "Always open the product page"), so it opens the
   * product with this, not `onPressProduct` (§6.2 rule 15's exception).
   */
  onOpenProduct?: (product: Product) => void;

  /** Products shown at most, 2–12. The screen reads the same number and never more. Default: 8. */
  productCount?: TNumber;
  /** For screen readers: the spinner while the products load. Default: "Loading products from your orders". */
  loadingLabel?: TText;

  /** The button's words. Default: "Buy Again". */
  buyAgainLabel?: TText;
  /** For screen readers: the button. `{buyAgainLabel}` becomes its words and `{title}` the product. */
  buyAgainAccessibilityLabel?: TText;
  /** How the button is drawn: `filled` (the default), a plate in its colour; `outlined`, an outline in its colour. */
  buyAgainButton?: TEnum<"filled" | "outlined">;
  /** The button's colour: its plate, or its outline. Default: the theme's primary. */
  buyAgainColor?: TColor;
  /**
   * The button's words. Default: the theme's onPrimary when filled; its primary when outlined (the
   * outline's own default). Until 2026-10-19 outlined words took `buyAgainColor`'s value: words never take
   * the outline's field (§6.2 rule 17), so a PM who sets the outline sets the words beside it.
   */
  buyAgainTextColor?: TColor;
  /** The button's corner radius, 0–20 (20 is fully round). Default: 4. */
  buyAgainCornerRadius?: TNumber;
  buyAgainTypography?: TTypography;

  /** The heading. Emptied, the section has none. Default: "Your Trusted Picks". */
  title?: TText;
  showTitle?: TBoolean;
  /** Where the heading sits: `center` (the default) or `left`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Hides the section (it hides itself while there is nothing to show). */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;
  /** Card width as a share of the screen, 0.3–0.6. Default: 0.5. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24. Default: 16. */
  gap?: TNumber;

  /** The photo's shape. Default: "1:1", square. */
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
  /**
   * The variant bought under the name (its size, "140ml"; `boughtVariantIds`). Default: off. None for a
   * product with one variant (Shopify calls it "Default Title") or whose variant is gone.
   */
  showVariantTitle?: TBoolean;
  /** Default: the theme's onBackground. */
  variantTitleColor?: TColor;
  variantTitleTypography?: TTypography;
  /** The price under the name. Default: on. */
  showPrice?: TBoolean;
  /** The compare-at price, struck through, beside the price of a product on sale. Default: on. */
  showCompareAtPrice?: TBoolean;
  /** Card corner radius, 0–16. Default: 6. */
  cardRadius?: TNumber;
  /** Default: on. */
  showCardBorder?: TBoolean;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;
  /** Padding inside the card, round the photo, the name and price, and the button. Default: 10 on every side. */
  cardSpacing?: TSpacing;
  /** Padding round the product name and price. Default: 8 above, none at the sides or below. */
  textSpacing?: TSpacing;
  /** Gap between the product name and the price, 0–12. Default: 4. */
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
  title: "Your Trusted Picks",
  productCount: 8,
  loadingLabel: "Loading products from your orders",
  buyAgainLabel: "Buy Again",
  buyAgainAccessibilityLabel: "{buyAgainLabel}, {title}",
} as const;
/** The fewest and the most products the section shows (and the screen reads). */
const FEWEST_PRODUCTS = 2;
const MOST_PRODUCTS = 12;
/** Two cards across, the second cut by the screen's edge, as the old Repeat Orders tile drew them. */
const CARD_WIDTH_FRACTION = 0.5;
const GAP = 16;
const SPACING: TSpacing = { marginTop: 24 };
const CARD_SPACING: TSpacing = { paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 };
const TEXT_SPACING: TSpacing = { paddingTop: 8, paddingRight: 0, paddingBottom: 0, paddingLeft: 0 };
/** The section's own room at the screen's left and right, round the heading and the cards. */
const SIDE_ROOM = 16;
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

/** What Shopify calls the one variant of a product without options: no size to show. */
const ONLY_VARIANT_TITLE = "Default Title";

/** The title of the variant bought, when the product still has it and it is a size of its own; else empty. */
function variantTitleOf(product: Product, variantId: unknown): string {
  if (typeof variantId !== "string" || !variantId) return "";
  const title = (Array.isArray(product.variants) ? product.variants : []).find((variant) => variant?.id === variantId)?.title;
  return typeof title === "string" && title.trim() && title.trim() !== ONLY_VARIANT_TITLE ? title.trim() : "";
}

const hasDiscount = (product: Product) =>
  Number(product.compareAtPriceRange?.min.amount ?? 0) > Number(product.priceRange.min.amount);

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
  /** How far the card's contents sit from its edges (the card's spacing): the button lines up with the photo. */
  inset: { top: number; right: number; bottom: number; left: number };
  /** Round the name and price. */
  textSpacing: TSpacing;
  /** Between the name and the price. */
  textGap: number;
  textAlign: "left" | "center";
  lines: number;
  showVariantTitle: boolean;
  showCompareAt: boolean;
  /** Buy Again as an outline rather than a plate. */
  buttonOutlined: boolean;
  buttonRadius: number;
  colors: {
    card: string;
    border: string;
    lightBackground: string;
    title: string;
    variantTitle: string;
    price: string;
    compareAtPrice: string;
    button: string;
    buttonText: string;
  };
  productTitleTypography?: TTypography;
  variantTitleTypography?: TTypography;
  priceTypography?: TTypography;
  buyAgainTypography?: TTypography;
}

/** Buy Again's words, for every card. */
interface BuyAgainWords {
  label: string;
  accessibilityLabel: string;
}

interface CardProps {
  product: Product;
  /** The variant bought's title, under the name; empty for none. */
  variantTitle: string;
  cardStyle: CardStyle;
  buyAgain: BuyAgainWords;
  onOpenProduct?: (product: Product) => void;
}

/**
 * A copy of ProductSection01's card, the product tiles' `ProductCard.tsx` since that tile's split (2026-10-20;
 * a tile never imports another), its photo always above the words, with Buy Again at its foot in place of
 * Add to Cart.
 */
const Card = memo(function Card({ product, variantTitle, cardStyle, buyAgain, onOpenProduct }: CardProps) {
  const { text, fontScaling } = useTheme();
  const { colors, inset } = cardStyle;
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const price = formatMoney(product.priceRange.min);
  const buttonName = buyAgain.accessibilityLabel.split("{buyAgainLabel}").join(buyAgain.label).split("{title}").join(product.title);
  // A circle is square, whatever the Image Shape.
  const photoAspect = cardStyle.photoShape === "circle" ? 1 : cardStyle.aspect;
  const photoLook = [
    styles.image,
    { aspectRatio: photoAspect, backgroundColor: colors.lightBackground },
    cardStyle.photoShape !== "rectangle" && styles.roundPhoto,
  ];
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
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${product.title}, ${price}`}
        onPress={() => onOpenProduct?.(product)}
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
            style={[{ color: colors.title }, centred && styles.centred, text("body", { size: 14, weight: "400" }, cardStyle.productTitleTypography)]}
          >
            {product.title}
          </Text>
          {cardStyle.showVariantTitle && variantTitle ? (
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: colors.variantTitle }, centred && styles.centred, text("body", { size: 13, weight: "400" }, cardStyle.variantTitleTypography)]}
            >
              {variantTitle}
            </Text>
          ) : null}
          {cardStyle.showPrice ? (
            <View style={[styles.priceRow, centred && styles.priceRowCentred]}>
              <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 15, weight: "700" }, cardStyle.priceTypography)]}>{price}</Text>
              {cardStyle.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
                <Text allowFontScaling={fontScaling} style={[styles.strike, { color: colors.compareAtPrice }, text("body", { size: 13, weight: "400" }, cardStyle.priceTypography)]}>
                  {formatMoney(product.compareAtPriceRange.min)}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>

      {/* Beside the card's link, never inside it; at the card's foot inside its spacing, so a row's buttons line up. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonName}
        onPress={() => onOpenProduct?.(product)}
        style={({ pressed }) => [
          styles.buyAgain,
          {
            marginLeft: inset.left,
            marginRight: inset.right,
            marginBottom: inset.bottom,
            borderRadius: cardStyle.buttonRadius,
            borderWidth: cardStyle.buttonOutlined ? 1 : 0,
            borderColor: colors.button,
            backgroundColor: cardStyle.buttonOutlined ? colors.card : colors.button,
          },
          pressed && styles.pressed,
        ]}
      >
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={1}
          style={[styles.buyAgainLabel, { color: colors.buttonText }, text("body", { size: 14, weight: "500" }, cardStyle.buyAgainTypography)]}
        >
          {buyAgain.label}
        </Text>
      </Pressable>
    </View>
  );
});

/**
 * Products from the signed-in shopper's past orders, newest first, as a sideways row of cards under a
 * heading (the old catalog's Repeat Orders, "Your Trusted Picks"), each with a Buy Again button. The
 * screen reads them (sdk-shopify `usePastOrderProducts`) and passes them in. A tap on a card or on Buy
 * Again opens the product's page (decided 2026-10-18, Head of Engineering: "Always open the product
 * page"), so the card has no Add to Cart (§6.2 rule 15's exception). While they load and none are known
 * it shows the heading and a spinner; signed out, or with no orders, it draws nothing, so it leaves no
 * gap. The card is a copy of ProductSection01's, now the product tiles' (a tile never imports another),
 * with the same fields.
 */
export default function RepeatOrders01({
  products = [],
  boughtVariantIds,
  loading = false,
  onOpenProduct,
  productCount,
  loadingLabel = DEFAULTS.loadingLabel,
  buyAgainLabel = DEFAULTS.buyAgainLabel,
  buyAgainAccessibilityLabel = DEFAULTS.buyAgainAccessibilityLabel,
  buyAgainButton = "filled",
  buyAgainColor,
  buyAgainTextColor,
  buyAgainCornerRadius,
  buyAgainTypography,
  title = DEFAULTS.title,
  showTitle = true,
  titleAlign = "center",
  titleColor,
  titleTypography,
  hide = false,
  spacing,
  cardWidthFraction,
  gap,
  imageAspectRatio = "1:1",
  imageBackgroundColor,
  imageFit = "cover",
  photoShape = "rectangle",
  titleLines = "2",
  showVariantTitle = false,
  variantTitleColor,
  variantTitleTypography,
  showPrice = true,
  showCompareAtPrice = true,
  cardRadius,
  showCardBorder = true,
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
}: RepeatOrders01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // One object while nothing it depends on changes: the cards are memoised on it.
  const cardStyle = useMemo<CardStyle>(() => {
    const cardSpacingBox = spacingStyle(cardSpacing, CARD_SPACING);
    // Only "outlined" draws an outline; anything else (a bad publish included) is the plate.
    const buttonOutlined = buyAgainButton === "outlined";
    return {
      width: Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, CARD_WIDTH_FRACTION)),
      // Anything off the list (a bad publish included) is square.
      aspect: aspectOf(imageAspectRatio) ?? 1,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      // Anything off the list (a bad publish included) is the plain rectangle.
      photoShape: photoShape === "circle" || photoShape === "oval" ? photoShape : "rectangle",
      // Only a PM's "off" hides the price.
      showPrice: showPrice !== false,
      radius: clamp(cardRadius, 0, 16, 6),
      // Only a PM's "off" takes the border away.
      border: showCardBorder !== false,
      spacing: cardSpacingBox,
      inset: {
        top: (cardSpacingBox.paddingTop ?? 0) + (cardSpacingBox.marginTop ?? 0),
        right: (cardSpacingBox.paddingRight ?? 0) + (cardSpacingBox.marginRight ?? 0),
        bottom: (cardSpacingBox.paddingBottom ?? 0) + (cardSpacingBox.marginBottom ?? 0),
        left: (cardSpacingBox.paddingLeft ?? 0) + (cardSpacingBox.marginLeft ?? 0),
      },
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: clamp(textGap, 0, 12, 4),
      // Anything but "center" (a bad publish included) is left.
      textAlign: textAlign === "center" ? "center" : "left",
      lines: Math.round(clamp(titleLines, 1, 3, 2)),
      // Only a PM's "on" shows it.
      showVariantTitle: showVariantTitle === true,
      // Only a PM's "off" hides the compare-at price.
      showCompareAt: showCompareAtPrice !== false,
      buttonOutlined,
      buttonRadius: clamp(buyAgainCornerRadius, 0, 20, 4),
      colors: {
        card: getThemeValue(cardColor, "#FFFFFF"),
        border: getThemeValue(cardBorderColor, "#E2E2E2"),
        lightBackground: getThemeValue(imageBackgroundColor, "#F1F1F1"),
        title: getThemeValue(productTitleColor, "colors.onBackground"),
        variantTitle: getThemeValue(variantTitleColor, "colors.onBackground"),
        price: getThemeValue(priceColor, "colors.onBackground"),
        compareAtPrice: getThemeValue(compareAtPriceColor, "#707070"),
        button: getThemeValue(buyAgainColor, "colors.primary"),
        // The words' own field, else the brand colour outlined (on the card's colour) or its ink filled.
        buttonText: getThemeValue(buyAgainTextColor, buttonOutlined ? "colors.primary" : "colors.onPrimary"),
      },
      productTitleTypography,
      variantTitleTypography,
      priceTypography,
      buyAgainTypography,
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
    showVariantTitle,
    showCompareAtPrice,
    buyAgainButton,
    buyAgainCornerRadius,
    getThemeValue,
    cardColor,
    cardBorderColor,
    imageBackgroundColor,
    productTitleColor,
    variantTitleColor,
    priceColor,
    compareAtPriceColor,
    buyAgainColor,
    buyAgainTextColor,
    productTitleTypography,
    variantTitleTypography,
    priceTypography,
    buyAgainTypography,
  ]);
  const buyAgain = useMemo<BuyAgainWords>(
    () => ({
      // Words the PM cleared fall back to the defaults: the button always has a name.
      label: wordsOr(buyAgainLabel, DEFAULTS.buyAgainLabel),
      accessibilityLabel: wordsOr(buyAgainAccessibilityLabel, DEFAULTS.buyAgainAccessibilityLabel),
    }),
    [buyAgainLabel, buyAgainAccessibilityLabel],
  );
  const shownProducts = useMemo(
    () => (Array.isArray(products) ? products : []).slice(0, productCountOf(productCount)),
    [products, productCount],
  );
  const gapBetweenCards = clamp(gap, 4, 24, GAP);
  // What the row redraws its cards for: a card's own props say which of them changed.
  const cardInputs = useMemo(() => ({ cardStyle, buyAgain, gapBetweenCards, boughtVariantIds }), [cardStyle, buyAgain, gapBetweenCards, boughtVariantIds]);

  // The spinner shows only while no products are: a refresh keeps the cards on screen.
  const waiting = loading === true && shownProducts.length === 0;
  // After every hook, so hiding never changes the hook order. Signed out or no orders: nothing drawn, no gap.
  if (hide === true) return null;
  if (shownProducts.length === 0 && !waiting) return <EmptyTilePlaceholder tileName="RepeatOrders01" height={300} message="Shows a signed-in shopper's past orders" />;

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
              variantTitle={Array.isArray(boughtVariantIds) ? variantTitleOf(item, boughtVariantIds[index]) : ""}
              cardStyle={cardStyle}
              buyAgain={buyAgain}
              onOpenProduct={onOpenProduct}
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
            // Only "left" moves the heading off the middle; anything else (a bad publish included) is centred.
            titleAlign !== "left" && styles.centred,
            { color: getThemeValue(titleColor, "colors.onBackground") },
            text("heading", { size: 16, weight: "700" }, titleTypography),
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
  heading: { paddingHorizontal: SIDE_ROOM, paddingBottom: 16 },
  row: { paddingHorizontal: SIDE_ROOM },
  // The spinner, where the cards will be.
  state: { alignItems: "center", paddingVertical: 24, paddingHorizontal: SIDE_ROOM },
  // The row stretches each card's holder to its tallest card; the card fills it, so the buttons line up.
  card: { overflow: "hidden", flexGrow: 1 },
  image: { width: "100%" },
  // A circle, or round ends: the photo's corners as round as its shape allows.
  roundPhoto: { borderRadius: FULLY_ROUND, overflow: "hidden" },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  priceRowCentred: { justifyContent: "center" },
  centred: { textAlign: "center" },
  strike: { textDecorationLine: "line-through" },
  // Buy Again at the card's foot, as wide as the photo (its sides and foot follow the card's spacing).
  buyAgain: { height: 40, marginTop: "auto", paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  buyAgainLabel: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
