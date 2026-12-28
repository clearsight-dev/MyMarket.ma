import type { Product } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TImage, TList, TNumber, TShopifyCollectionHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { useMemo, type ReactElement } from "react";
import { FlatList, StyleSheet, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder } from "@/core/providers";
import { clamp, ProductCard, spacingStyle, useProductCards, type ProductWithRating } from "./ProductCard";
import { SectionError, SectionHeading, SectionLoading, SIDE_ROOM, ViewAllUnderCards } from "./SectionParts";

export interface ProductCarousel01Props {
  llPath?: string;
  /** The collection whose products the row shows. The screen loads them and passes `products` in. */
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
  /** How many of each product the cart holds, by product id: with it the + at the card's corner becomes − 2 +. */
  cartQuantities?: Record<string, number>;
  /** The − and +: one fewer, or one more. */
  onChangeQuantity?: (product: Product, by: 1 | -1) => void;
  /** IDs of the shopper's favourites: their icon shows as saved. */
  favoriteIds?: TList<string>;
  /** The favourite icon. The screen decides what it does (sdk-shopify's `useWishlist().toggle`). */
  onToggleFavorite?: (product: Product) => void;
  /** View All: the way to the rest of the collection. The screen decides where it goes. */
  onPressViewAll?: () => void;

  /**
   * The design (§6.2 rule 16; each a set of the card's fields, in meta.json's `layouts`): `cards` (the
   * default), `bordered`, `photoBeside`, `roundPhotos`, or `overPicture`, the only one the row itself
   * draws differently: the cards over the lower part of `backgroundImageUrl`.
   */
  layout?: TEnum<"cards" | "bordered" | "photoBeside" | "roundPhotos" | "overPicture">;
  /** Products shown at most, 2–12. The screen loads the same number and never more. Default: 8. */
  productCount?: TNumber;
  /** Card width, as a share of the screen, 0.3–0.6. Default: 0.42. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24. Default: 12. */
  gap?: TNumber;
  /** Hides the section (it hides itself while there is nothing to show). */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;

  /** Over a Picture's picture, under the heading, the cards over its lower part. Default: none. */
  backgroundImageUrl?: TImage;
  /** The picture's height, 120–480. Default: 280. */
  backgroundImageHeight?: TNumber;
  /** How far the cards reach up over the picture, 0–240, never more than its height. Default: 120. */
  cardsOverlap?: TNumber;

  /** The heading. Emptied, the section has none. Default: "Featured Products". */
  title?: TText;
  showTitle?: TBoolean;
  /** Where the heading sits: `left` (the default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** The heading's words on a rounded patch of colour (a "SALE" tag). Default: off. */
  titleOnPill?: TBoolean;
  /** The patch behind the heading. Default: the theme's primary (the heading's words then default to its onPrimary). */
  titlePillColor?: TColor;
  /** The heading's words. Default: the theme's onBackground, or its onPrimary on the patch. */
  titleColor?: TColor;
  titleTypography?: TTypography;

  /** View All. Shown only with `onPressViewAll`. Default: on. */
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
  /** Where View All sits: `besideHeading` (the default), at the heading's right; `underCards`, centred under the cards. */
  viewAllPlacement?: TEnum<"besideHeading" | "underCards">;

  /** Words over the error line's Retry. Default: "Couldn't load products". */
  errorLabel?: TText;
  /** Retry's words. Default: "Retry". */
  retryLabel?: TText;
  /** For screen readers: the spinner while the products load. Default: "Loading products". */
  loadingLabel?: TText;

  imageAspectRatio?: TAspectRatio;
  /** The ground behind each photo (seen round a whole photo). Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /**
   * The photo's outline: `rectangle` (the default), the Image Shape; `circle`, a square photo drawn round;
   * `oval`, the Image Shape with fully round ends (a portrait shape makes an upright oval).
   */
  photoShape?: TEnum<"rectangle" | "circle" | "oval">;
  /** Where the photo sits: `above` (the default) the name and price, or `beside` them, at the card's left. */
  photoPlacement?: TEnum<"above" | "beside">;
  /** The photo's width when it sits beside the name and price, 48–160. Default: 80. */
  besidePhotoWidth?: TNumber;
  /** Lines of product title, 1–3. Default: 2. */
  titleLines?: TEnum<"1" | "2" | "3">;
  /** The price under the name. Default: on. */
  showPrice?: TBoolean;
  /** The price before the sale, struck through beside the price. Default: on. */
  showCompareAtPrice?: TBoolean;
  /** An arrow at the right of the name and price, saying the card opens the product. Default: off. */
  showArrow?: TBoolean;
  /** An Ionicons name: the arrow. Default: "arrow-forward". */
  arrowIcon?: TText;
  /** Card corner radius, 0–16. Default: 8. */
  cardRadius?: TNumber;
  /** A 1pt outline round each card. Default: on. */
  showCardBorder?: TBoolean;
  /** The card's fill. Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's outline. Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;
  /** Padding inside the card, round the photo, the name and price, and a filled Add to Cart. Default: none. */
  cardSpacing?: TSpacing;
  /** Padding round the product name and price, inside the card. Default: 8 on every side. */
  textSpacing?: TSpacing;
  /** Gap between the name, the price and the stars, 0–12. Default: 3.5. */
  textGap?: TNumber;
  /** Where the name and price sit across the card: `left` (the default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /** The product's name, and the arrow. Default: the theme's onBackground. */
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The price before the sale, struck through beside the price. Default: grey, #707070. */
  compareAtPriceColor?: TColor;
  priceTypography?: TTypography;

  /** The brand over the product's name. Default: off. */
  showVendor?: TBoolean;
  /** "In stock" or "Out of stock", with a dot, on a line over the price; the stars join it. Default: off. */
  showStock?: TBoolean;
  inStockLabel?: TText;
  outOfStockLabel?: TText;
  /** In stock's words and dot. Default: the theme's primary. */
  stockColor?: TColor;
  /** Grey stars and "(0)" on a product without reviews, while Show Ratings is on. Default: off. */
  showEmptyRating?: TBoolean;
  /** Small words after the price, as "incl. VAT". Default: none. */
  taxLabel?: TText;
  /** Where the price before the sale stands: `beside` the price (the default), or `above` it. */
  compareAtPlacement?: TEnum<"beside" | "above">;
  /** Written after amounts in place of the store's own currency sign: "Dhs". Empty: as Shopify writes it. */
  currencyLabel?: TText;
  /**
   * Star ratings under the price: five stars filled to the product's rating out of five, then
   * `ratingLabel`. Only for a product with a rating (sdk-shopify 0.20.0's `product.rating`, from the
   * store's review metafields), so nothing changes on a store without reviews. Default: off.
   */
  showRating?: TBoolean;
  /** Beside the stars: `{count}` becomes the number of reviews, `{rating}` the stars out of 5. Emptied: the stars alone. Default: "({count})". */
  ratingLabel?: TText;
  /** For screen readers, after the card's name and price: `{rating}` and `{count}` as in `ratingLabel`. Default: "Rated {rating} out of 5". */
  ratingAccessibilityLabel?: TText;
  /** The stars. Default: the theme's onBackground. */
  ratingColor?: TColor;
  /** The words beside the stars. Default: grey, #707070. */
  ratingTextColor?: TColor;
  ratingTypography?: TTypography;

  /** A favourite icon on each card. Default: off. */
  showFavorites?: TBoolean;
  /**
   * Where the favourite icon sits: `onPhoto` (the default), in a 34pt circle on the photo's top right;
   * `besideName`, in that circle at the right of the name; `besideButton`, in a square beside Add to Cart
   * (on the photo when no Add to Cart is drawn at the card's foot).
   */
  favoritePlacement?: TEnum<"onPhoto" | "besideName" | "besideButton">;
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
   * The circle (or the square) behind the favourite icon. Default: none on the photo and beside the name,
   * a plain star (decided 2026-10-22, Head of Engineering: "Plain star"); beside Add to Cart, soft grey, #F1F1F1.
   */
  favoriteBackgroundColor?: TColor;

  /** A badge on a product that can't be bought, in `soldOutLabel`'s words. Default: off. */
  showSoldOutBadge?: TBoolean;
  /** The sold-out badge. Default: light grey, #E2E2E2. */
  soldOutBadgeColor?: TColor;
  /** The sold-out badge's words. Default: the theme's onBackground. */
  soldOutBadgeTextColor?: TColor;
  /** A badge on a product on sale, with what it saves. Default: off. */
  showSaleBadge?: TBoolean;
  /** The sale badge's words: `{amount}` becomes the saving as money, `{percent}` as a percent ("27%"). Default: "Save {amount}". */
  saleBadgeLabel?: TText;
  /** The sale badge. Default: the theme's primary. */
  saleBadgeColor?: TColor;
  /** The sale badge's words. Default: the theme's onPrimary. */
  saleBadgeTextColor?: TColor;
  /**
   * A badge on a product with few left: `lowStockThreshold` units or fewer across its variants, and
   * some (sdk-shopify's `isLowStock` on the product's `totalInventory`, which the store's Storefront token
   * must be allowed to read, as for the product page's low-stock line). Default: off.
   */
  showLowStockBadge?: TBoolean;
  /** The low-stock badge's words. Default: "Low stock". */
  lowStockLabel?: TText;
  /** At or below this many units a product is low in stock, 1–50. Default: 10, as the product page. */
  lowStockThreshold?: TNumber;
  /** The low-stock badge. Default: white, #FFFFFF. */
  lowStockBadgeColor?: TColor;
  /** The low-stock badge's words. Default: red, #B3261E, as the product page's low-stock line. */
  lowStockBadgeTextColor?: TColor;
  /**
   * Where the badge sits (one badge at most: sold out, then low stock, then the saving): `photoTopLeft`
   * (the default), `photoBottomRight` (over a + on the photo), or `besidePrice`, on the price's line.
   */
  badgePlacement?: TEnum<"photoTopLeft" | "photoBottomRight" | "besidePrice">;
  /** Every badge's font and size. */
  badgeTypography?: TTypography;
  /** The badges' corners, 0–20. Default: square. From 1 the badge has more room round its words. */
  badgeCornerRadius?: TNumber;

  /** An Add to Cart button on each card (on unless the PM turns it off; what a tap does is the app's Quick Add setting). */
  showQuickAdd?: TBoolean;
  /**
   * How Add to Cart is drawn: `outlined` (the default), a rounded outline with the cart icon; `filled`, a
   * square-cornered plate across the card (inside the card's spacing, in line with the photo), with no icon;
   * `plusOnPhoto`, a small round + at the photo's bottom right, with no words; `plusAtFoot`,
   * a square + at the card's bottom right, level with the price.
   */
  quickAddButton?: TEnum<"outlined" | "filled" | "plusOnPhoto" | "plusAtFoot">;
  /** The button's colour: its outline, or its plate when filled or a +. Default: the theme's primary. */
  quickAddColor?: TColor;
  /** The button's words and icon. Default: the theme's primary, or its onPrimary when filled or a +. */
  quickAddTextColor?: TColor;
  /** The disabled button's colour on a product that can't be bought: its outline, or its plate when filled. Default: grey, #D4D4D4. */
  soldOutButtonColor?: TColor;
  /** The disabled button's words and icon. Default: grey, #707070. */
  soldOutButtonTextColor?: TColor;
  addToCartLabel?: TText;
  /** For screen readers: the Add to Cart button. `{addToCartLabel}` becomes the button's word and `{title}` the product. */
  addToCartAccessibilityLabel?: TText;
  /** The disabled button's word on a product that can't be bought (and the sold-out badge's). */
  soldOutLabel?: TText;
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** For screen readers: the + and − once a product is in the cart, and how many (`{count}`). */
  increaseLabel?: TText;
  decreaseLabel?: TText;
  quantityLabel?: TText;
  /** Behind − 2 +. Default: pale blue, #D4E4FC. */
  quantityBoxColor?: TColor;
  /** An Ionicons name: the icon before the button's word. */
  cartIcon?: TText;
}

const DEFAULTS = {
  title: "Featured Products",
  productCount: 8,
} as const;
/** The fewest and the most products the row shows (and the screen loads). */
const FEWEST_PRODUCTS = 2;
const MOST_PRODUCTS = 12;
const SPACING: TSpacing = { marginTop: 24 };

/**
 * How many products the row shows: a whole number, 2–12, and 8 when unset or not a number. The wiring
 * loads the same number with the same sum, so the row never shows fewer than it loaded.
 */
function productCountOf(requested: unknown): number {
  return Math.min(MOST_PRODUCTS, Math.max(FEWEST_PRODUCTS, Math.round(Number(requested) || DEFAULTS.productCount)));
}

/** A picture's address the PM set, or null when it isn't one (emptied, or not words). */
function pictureAddress(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Products from one collection in a sideways row under a heading, for any page: the collection's first
 * products (2–12) with View All, the way to the rest (the row never loads more). While the products load
 * it shows the heading and a spinner; if they fail, a line and Retry. With no collection, or an empty one,
 * it draws nothing, so it leaves no gap. Its layouts are designs of the card (§6.2 rule 16), and Over a
 * Picture puts the cards over the lower part of a picture. One of the three tiles `ProductSection01` was
 * split into on 2026-10-20 (with `ProductGridSection01` and `ProductTabs01`); the card is the same file in
 * each (`ProductCard.tsx`).
 */
export default function ProductCarousel01({
  products = [],
  loading = false,
  error = false,
  onRetry,
  onPressProduct,
  onQuickAdd,
  addingProductIds = [],
  cartQuantities,
  onChangeQuantity,
  favoriteIds = [],
  onToggleFavorite,
  onPressViewAll,
  layout = "cards",
  productCount,
  cardWidthFraction,
  gap,
  hide = false,
  spacing,
  backgroundImageUrl,
  backgroundImageHeight,
  cardsOverlap,
  title = DEFAULTS.title,
  showTitle = true,
  titleAlign = "left",
  titleOnPill = false,
  titlePillColor,
  titleColor,
  titleTypography,
  showViewAll = true,
  viewAllLabel,
  viewAllAccessibilityLabel,
  viewAllColor,
  viewAllBorderColor,
  viewAllBorderWidth,
  viewAllCornerRadius,
  viewAllTypography,
  viewAllPlacement = "besideHeading",
  errorLabel,
  retryLabel,
  loadingLabel,
  photoPlacement = "above",
  showPrice = true,
  showArrow = false,
  showCardBorder = true,
  textAlign = "left",
  showRating = false,
  showEmptyRating = false,
  showVendor = false,
  showStock = false,
  showFavorites = false,
  showSoldOutBadge = false,
  showSaleBadge = false,
  showLowStockBadge = false,
  // On when unset (rule 15, since 2026-10-22): the panel shows the Add to Cart fields while it is on.
  showQuickAdd = true,
  // The rest are the card's own fields, passed on as the PM set them.
  ...cardFields
}: ProductCarousel01Props) {
  const { width: screenWidth } = useWindowDimensions();
  const cards = useProductCards(
    { ...cardFields, photoPlacement, showPrice, showArrow, showCardBorder, textAlign, showRating, showEmptyRating, showVendor, showStock, showFavorites, showSoldOutBadge, showSaleBadge, showLowStockBadge, showQuickAdd },
    Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, 0.42)),
  );
  const productsBeingAdded = useMemo(() => new Set(addingProductIds), [addingProductIds]);
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const shownProducts = useMemo<ProductWithRating[]>(
    () => (Array.isArray(products) ? products : []).slice(0, productCountOf(productCount)),
    [products, productCount],
  );
  const gapBetweenCards = clamp(gap, 4, 24, 12);
  // What the row redraws its cards for: a card's own props say which of them changed.
  const cardInputs = useMemo(() => ({ cards, productsBeingAdded, favorites, gapBetweenCards }), [cards, productsBeingAdded, favorites, gapBetweenCards]);

  // Loading and the error show only while no products are: a failed refresh keeps the cards on screen.
  const waiting = loading === true && shownProducts.length === 0;
  const failed = !waiting && error === true && shownProducts.length === 0;
  // After every hook, so hiding never changes the hook order. With nothing to show it draws nothing, so it leaves no gap.
  if (hide === true) return null;
  if (shownProducts.length === 0 && !waiting && !failed) return <EmptyTilePlaceholder tileName="ProductCarousel01" height={360} message="Pick a collection with products in the dashboard" />;

  const heading = { title, showTitle, titleAlign, titleOnPill, titlePillColor, titleColor, titleTypography };
  const viewAll = {
    showViewAll,
    viewAllLabel,
    viewAllAccessibilityLabel,
    viewAllColor,
    viewAllBorderColor,
    viewAllBorderWidth,
    viewAllCornerRadius,
    viewAllTypography,
    viewAllPlacement,
  };

  // Under the heading: the spinner, the error, or the cards.
  let body: ReactElement;
  if (waiting) body = <SectionLoading loadingLabel={loadingLabel} />;
  else if (failed) body = <SectionError errorLabel={errorLabel} retryLabel={retryLabel} onRetry={onRetry} />;
  else {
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
            <ProductCard
              product={item}
              cards={cards}
              adding={productsBeingAdded.has(item.id)}
              favorite={favorites.has(item.id)}
              onPress={onPressProduct}
              onQuickAdd={onQuickAdd}
              quantity={cartQuantities?.[item.id]}
              onChangeQuantity={onChangeQuantity}
              onToggleFavorite={onToggleFavorite}
            />
          </View>
        )}
      />
    );
  }

  // Over a Picture: the picture under the heading, the cards drawn after it and pulled up over its lower
  // part (never past its top). Only behind cards: the spinner and the error sit under it. Any other
  // layout draws no picture, so a picture left from it never shows.
  const picture = layout === "overPicture" ? pictureAddress(backgroundImageUrl) : null;
  const pictureHeight = clamp(backgroundImageHeight, 120, 480, 280);
  const cardsOverPicture = picture && !waiting && !failed ? Math.min(pictureHeight, clamp(cardsOverlap, 0, 240, 120)) : 0;

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <SectionHeading heading={heading} viewAll={viewAll} onPressViewAll={onPressViewAll} />
      {picture ? (
        <Image source={{ uri: picture }} style={[styles.picture, { height: pictureHeight, backgroundColor: "#F1F1F1" }]} resizeMode="cover" transition={0} />
      ) : null}
      {cardsOverPicture > 0 ? <View style={{ marginTop: -cardsOverPicture }}>{body}</View> : body}
      <ViewAllUnderCards heading={heading} viewAll={viewAll} onPressViewAll={onPressViewAll} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The picture behind the cards: the section's full width.
  picture: { width: "100%" },
  row: { paddingHorizontal: SIDE_ROOM },
});
