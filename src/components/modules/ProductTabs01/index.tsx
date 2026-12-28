import type { Product } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TShopifyCollectionList, TSpacing, TText, TTypography } from "@tiledev/types";
import { useMemo, type ReactElement } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";
import { clamp, ProductCard, spacingStyle, useProductCards, type ProductWithRating } from "./ProductCard";
import { SectionEmpty, SectionError, SectionHeading, SectionLoading, SIDE_ROOM, ViewAllUnderCards } from "./SectionParts";

export interface ProductTabs01Props {
  llPath?: string;
  /**
   * The tabs, in order: collections the PM picked (the dashboard's collection list), at most 10. A tab
   * shows its `title` (the collection's name, or the PM's words) and reports its `handle`; one without
   * words or a handle is left out. Tabs have no picture. A drop fills it with the store's collections.
   */
  tabCollections?: TShopifyCollectionList;
  /** The tab on show, by its collection's handle: the screen keeps it. None, or one not in the list: the first tab. */
  selectedTabHandle?: string;
  /** A tap on a tab, with its collection's handle: the screen shows that collection's products. */
  onSelectTab?: (collectionHandle: string) => void;
  /** The chosen tab's collection's first products (sdk-shopify `useCollectionProducts`), card-sized images. */
  products?: TList<Product>;
  /** The chosen collection's products are being read and none are known yet: the tabs and a spinner. */
  loading?: boolean;
  /** The products couldn't be read: the tabs, a line and Retry (while no products are shown). */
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
  /** View All: the way to the rest of the chosen tab's collection. The screen decides where it goes. */
  onPressViewAll?: () => void;

  /**
   * The design (§6.2 rule 16; each a set of the tabs' and the card's fields, in meta.json's `layouts`) and
   * how the cards are laid out: `row` (the default) and `squareTabs`, a sideways row of cards; `grid`, rows
   * of `columns` cards.
   */
  layout?: TEnum<"row" | "grid" | "squareTabs">;
  /** Cards per row in the grid: 2 (the default) or 3. */
  columns?: TEnum<"2" | "3">;
  /** Products shown at most, 2–12. The screen loads the same number and never more. Default: 8. */
  productCount?: TNumber;
  /** Card width in the row, as a share of the screen, 0.3–0.6. Default: 0.42. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24: across the row, and across and down the grid. Default: 12. */
  gap?: TNumber;
  /** Hides the section, tabs and all. */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;

  /** Under the tabs, when the chosen collection has no products. Default: "No products here yet". */
  emptyLabel?: TText;
  /** A tab's fill. Default: soft grey, #F1F1F1. */
  tabColor?: TColor;
  /** A tab's words. Default: the theme's onBackground. */
  tabTextColor?: TColor;
  /** The chosen tab's fill (and outline). Default: the theme's primary. */
  selectedTabColor?: TColor;
  /** The chosen tab's words. Default: the theme's onPrimary. */
  selectedTabTextColor?: TColor;
  /** A 1pt outline round each tab that isn't chosen. Default: none. */
  tabBorderColor?: TColor;
  /** A tab's corner radius, 0–24. Default: 16 (round ends). */
  tabCornerRadius?: TNumber;
  /** Over the default: body, size 13, medium. */
  tabTypography?: TTypography;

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
   * `plusOnPhoto`, a small round + at the photo's bottom right, with no words.
   */
  quickAddButton?: TEnum<"outlined" | "filled" | "plusOnPhoto">;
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
  /** An Ionicons name: the icon before the button's word. */
  cartIcon?: TText;
}

const DEFAULTS = {
  title: "Featured Products",
  productCount: 8,
  columns: 2,
} as const;
/** The fewest and the most products the section shows (and the screen loads). */
const FEWEST_PRODUCTS = 2;
const MOST_PRODUCTS = 12;
/** The most tabs drawn (the Live Layer field's `max`): a row a shopper scrolls sideways. */
const MOST_TABS = 10;
const SPACING: TSpacing = { marginTop: 24 };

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

/**
 * Collection tabs over their products, for any page: a row of pills under a heading, one per collection
 * the PM picked, and the chosen one's first products (2–12) as a sideways row of cards or a grid of 2 or 3
 * per row, with View All to the rest of that collection. The screen keeps the choice (a tap is reported)
 * and reads that collection's products. While they load the tabs stay over a spinner; if they fail, over
 * a line and Retry; a collection with no products shows a line, the tabs leading to the others. With no
 * tabs it draws a placeholder on the dev Live Layer and nothing on prod. One of the three tiles
 * `ProductSection01` was split into on 2026-10-20 (with `ProductCarousel01` and `ProductGridSection01`):
 * its collection tabs, now always on; the card is the same file in each (`ProductCard.tsx`).
 */
export default function ProductTabs01({
  tabCollections,
  selectedTabHandle,
  onSelectTab,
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
  layout = "row",
  columns,
  productCount,
  cardWidthFraction,
  gap,
  hide = false,
  spacing,
  emptyLabel,
  tabColor,
  tabTextColor,
  selectedTabColor,
  selectedTabTextColor,
  tabBorderColor,
  tabCornerRadius,
  tabTypography,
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
}: ProductTabs01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  // Anything but "grid" (a bad publish included) is the row.
  const inGrid = layout === "grid";
  // In the row a card is a share of the screen wide; in the grid it fills its cell.
  const cards = useProductCards(
    { ...cardFields, photoPlacement, showPrice, showArrow, showCardBorder, textAlign, showRating, showEmptyRating, showVendor, showStock, showFavorites, showSoldOutBadge, showSaleBadge, showLowStockBadge, showQuickAdd },
    inGrid ? undefined : Math.round(screenWidth * clamp(cardWidthFraction, 0.3, 0.6, 0.42)),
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

  // The tabs: only those with words and a collection. The handle is kept as written: it is what the
  // screen gets back on a tap, and compares.
  const tabs = (Array.isArray(tabCollections) ? tabCollections : [])
    .flatMap((tab) => {
      const handle = typeof tab?.handle === "string" && tab.handle.trim() ? tab.handle : "";
      const words = typeof tab?.title === "string" ? tab.title.trim() : "";
      return handle && words ? [{ handle, words }] : [];
    })
    .slice(0, MOST_TABS);
  // The tab on show: the screen's, else the first (the screen starts there too).
  const chosenTab = tabs.find((tab) => tab.handle === selectedTabHandle) ?? tabs[0];

  // After every hook, so hiding never changes the hook order.
  if (hide === true) return null;
  // No tabs: the PM hasn't picked any collections yet.
  if (!chosenTab) return <EmptyTilePlaceholder tileName="ProductTabs01" height={360} />;

  // Loading and the error show only while no products are: a failed refresh keeps the cards on screen.
  const waiting = loading === true && shownProducts.length === 0;
  const failed = !waiting && error === true && shownProducts.length === 0;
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
  const renderCard = (product: ProductWithRating) => (
    <ProductCard
      key={product.id}
      product={product}
      cards={cards}
      adding={productsBeingAdded.has(product.id)}
      favorite={favorites.has(product.id)}
      onPress={onPressProduct}
      onQuickAdd={onQuickAdd}
      onToggleFavorite={onToggleFavorite}
    />
  );

  // Under the tabs: the spinner, the error, a line for an empty collection, or the cards.
  let body: ReactElement;
  if (waiting) body = <SectionLoading loadingLabel={loadingLabel} />;
  else if (failed) body = <SectionError errorLabel={errorLabel} retryLabel={retryLabel} onRetry={onRetry} />;
  else if (shownProducts.length === 0) body = <SectionEmpty emptyLabel={emptyLabel} />;
  else if (inGrid) {
    // At most 12 cards inside the page's own scroll: plain rows. Each cell carries half the gap on each
    // side, and the grid takes it back at its edges, as ProductGridSection01's.
    const cardsPerRow = columnsOf(columns);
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
        contentContainerStyle={styles.row}
        // Each card carries the gap after it.
        renderItem={({ item, index }) => <View style={index < shownProducts.length - 1 && { paddingRight: gapBetweenCards }}>{renderCard(item)}</View>}
      />
    );
  }

  // The tabs under the heading: the chosen one filled, each a tab a tap reports.
  const tabRow = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={styles.tabs}>
      {tabs.map((tab) => {
        const chosen = tab.handle === chosenTab.handle;
        const outline = chosen ? undefined : getThemeValue(tabBorderColor);
        return (
          <Pressable
            key={tab.handle}
            accessibilityRole="tab"
            accessibilityLabel={tab.words}
            accessibilityState={{ selected: chosen }}
            onPress={() => onSelectTab?.(tab.handle)}
            style={({ pressed }) => [
              styles.tab,
              {
                borderRadius: clamp(tabCornerRadius, 0, 24, 16),
                backgroundColor: chosen ? getThemeValue(selectedTabColor, "colors.primary") : getThemeValue(tabColor, "#F1F1F1"),
              },
              outline ? { borderWidth: 1, borderColor: outline } : null,
              pressed && styles.pressed,
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[
                { color: chosen ? getThemeValue(selectedTabTextColor, "colors.onPrimary") : getThemeValue(tabTextColor, "colors.onBackground") },
                text("body", { size: 13, weight: "500" }, tabTypography),
              ]}
            >
              {tab.words}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={spacingStyle(spacing, SPACING)}>
      <SectionHeading heading={heading} viewAll={viewAll} onPressViewAll={onPressViewAll} />
      {tabRow}
      {body}
      <ViewAllUnderCards heading={heading} viewAll={viewAll} onPressViewAll={onPressViewAll} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SIDE_ROOM },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  // The tabs: a sideways row under the heading, 8 apart.
  tabs: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  tab: { paddingVertical: 6, paddingHorizontal: 14 },
  pressed: { opacity: 0.85 },
});
