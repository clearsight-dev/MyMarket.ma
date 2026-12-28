import { Ionicons } from "@expo/vector-icons";
import { formatMoney, isLowStock, type Product } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TShopifyCollectionHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { usePrefetchImages } from "@tiledev/react-native-performant-image";
import { memo, useCallback, useMemo, useRef, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { CardPhotos } from "./CardPhotos";
import { CartButton, stepperWidth } from "./CartButton";
import { ColorCircles, colorChoicesOf } from "./ColorCircles";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductGrid01Props {
  listTile?: string;
  llPath?: string;
  /** The collection this grid shows. The screen loads it and passes `products` in. */
  collectionHandle?: TShopifyCollectionHandle;
  /** The screen isn't showing a grid right now (search, before anything is typed). Nothing renders. */
  hidden?: boolean;
  products?: TList<Product>;
  favoriteIds?: TList<string>;
  /**
   * Send each card's photo to the image cache as soon as the list has it, scrolled to or not, so a
   * list kept on the device (Favorites) draws its photos offline too. Default: false.
   */
  prefetchPhotos?: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  error?: boolean;
  emptyLabel?: TText;
  /** A drawing over `emptyLabel`, from the app's code. */
  emptyPicture?: ReactNode;
  /** What the first load draws, edge to edge, in place of the spinner. */
  loadingPicture?: ReactNode;
  errorLabel?: TText;
  retryLabel?: TText;
  /** For screen readers: a product photo that plays a video. `{title}` becomes the product. */
  playVideoLabel?: TText;
  /** For screen readers: the star on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star on a favourite. */
  removeFavoriteLabel?: TText;
  /** For screen readers: the spinner while the first page loads. */
  loadingLabel?: TText;
  /** For screen readers: the spinner under the cards while the next page loads. */
  loadingMoreLabel?: TText;
  /** An Ionicons name: the star on a favourite. */
  favoriteSavedIcon?: TText;
  /** An Ionicons name: the star on a product that isn't a favourite yet. */
  favoriteNotSavedIcon?: TText;
  /** Add to Cart on each card (on unless the PM turns it off; what a tap does is the app's Quick Add setting). */
  showQuickAdd?: TBoolean;
  /**
   * How Add to Cart is drawn: `bar`, a dark bar across the foot of the photo (the default since
   * 2026-10-08), `button`, an outlined button under the price, with the cart icon,
   * or `plus`, a square + at the card's bottom right, level with the price.
   */
  quickAddStyle?: TEnum<"bar" | "button" | "plus">;
  /** The bar's color. Default: the theme's onBackground. */
  quickAddBarColor?: TColor;
  /** The bar's words. Default: the theme's background. */
  quickAddBarTextColor?: TColor;
  /** The disabled button's words and icon. Default: grey, #707070. */
  soldOutButtonTextColor?: TColor;
  addToCartLabel?: TText;
  /**
   * For screen readers: the Add to Cart button. `{addToCartLabel}` becomes the button's word (Add to
   * Cart, or why the product can't be bought) and `{title}` the product.
   */
  addToCartAccessibilityLabel?: TText;
  /** The disabled button's word on a product that can't be bought. */
  soldOutLabel?: TText;
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** For screen readers: the + and − once a product is in the cart, and how many (`{count}`). */
  increaseLabel?: TText;
  decreaseLabel?: TText;
  quantityLabel?: TText;
  /** Behind − 2 +. Default: pale blue, #D4E4FC. */
  quantityBoxColor?: TColor;
  /** The brand over the product's name. */
  showVendor?: TBoolean;
  /** Whether it is in stock, under the name. */
  showStock?: TBoolean;
  inStockLabel?: TText;
  outOfStockLabel?: TText;
  /** Default: the theme's primary. */
  stockColor?: TColor;
  /** `dot` (the default), or `pill`: the words on a tint of their colour. */
  stockStyle?: TEnum<"dot" | "pill">;
  /** At this many or fewer the stock line says how many are left, 0–20. Default: 0, never. */
  lowStockAt?: TNumber;
  /** `{count}` becomes how many. */
  lowStockLabel?: TText;
  /** Default: orange, #C75B00. */
  lowStockColor?: TColor;
  /** Default: grey, #707070. */
  outOfStockColor?: TColor;
  /** Stars and the review count, on products that have reviews. */
  showRating?: TBoolean;
  /** Grey stars and (0) on the others. */
  showEmptyRating?: TBoolean;
  /** Default: amber, #FFC700. */
  ratingColor?: TColor;
  /** For screen readers: the stars. `{rating}` is out of 5 and `{count}` the reviews. */
  ratingAccessibilityLabel?: TText;
  /** Where the price before the sale stands: `beside` the price (the default), or `above` it. */
  compareAtPlacement?: TEnum<"beside" | "above">;
  /** Written after the amount in place of the store's own currency sign: "Dhs". Empty: as Shopify writes it. */
  currencyLabel?: TText;
  /** After the price: "incl. VAT". */
  taxLabel?: TText;
  /** An Ionicons name: the icon before the button's word. */
  cartIcon?: TText;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;
  /** How many of each product the cart holds, by product id: with it the + at the card's corner becomes − 2 +. */
  cartQuantities?: Record<string, number>;
  /** The − and +: one fewer, or one more. */
  onChangeQuantity?: (product: Product, by: 1 | -1) => void;
  /**
   * IDs of the products the screen marks unavailable (gone from the store, drawn from what the device
   * kept): their photo and name open nothing and their Add to Cart is off, in `unavailableBadgeLabel`'s
   * words. The star still works, so a shopper can remove one. Data from the screen, not a Live Layer
   * field. Default: none.
   */
  unavailableProductIds?: string[];
  showFavorites?: TBoolean;
  showVideoBadge?: TBoolean;
  showCompareAtPrice?: TBoolean;
  /** Cards per row. A screen with the layout switch passes the shopper's choice. */
  columns?: TEnum<"1" | "2" | "3">;
  /**
   * Photos a card can be swiped through, 1–10 (1: no swiping). Default: 5. The screens pass the app's Swipe
   * Photos here (ENG-958, 2026-10-22): off, the default, gives 1; on leaves the tile's own.
   */
  photosPerCard?: TNumber;
  /** A dot per photo on a card with more than one. */
  showPhotoDots?: TBoolean;
  /** The colours a product comes in, as circles beside its price. */
  showColors?: TBoolean;
  /** Which option is the colour: its names, comma-separated, any case. Default: "Color, Colour". */
  colorOptionNames?: TText;
  /** Circles before "+N", 1–6. Default: 3. */
  maxColorCircles?: TNumber;
  /** After the circles when there are more colours. `{count}` becomes how many more. */
  moreColorsLabel?: TText;
  /** For screen readers: the circles. `{count}` becomes how many colours and `{names}` their names. */
  colorsAccessibilityLabel?: TText;
  /** Lines of product title, 1–3. */
  titleLines?: TEnum<"1" | "2" | "3">;
  imageAspectRatio?: TAspectRatio;
  /** How a photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /**
   * Padding and margin of the cards. Left and right are the grid's edges, top and bottom the space
   * above and below each row; margins go around all the cards, not the tiles in `children`.
   * Default: 16 at the edges and under each row.
   */
  spacing?: TSpacing;
  /** Gap between cards, 4–16. */
  gap?: TNumber;
  /** Card corner radius, 0–16. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  /** Behind the cards. Default: none. */
  backgroundColor?: TColor;
  /** A product that can't be bought is drawn paler. Default: off. */
  fadeSoldOut?: TBoolean;
  /** The list shares the screen's width with a column beside it: smaller + and − 2 +, which sits under the price. */
  compact?: boolean;
  /** The card's fill. Default: the theme's background. */
  cardColor?: TColor;
  /**
   * The card's outline, while Show Card Border is on. Default: light grey, #E2E2E2. Only the card's frame:
   * the colour circles and other lines keep their own grey (2026-10-22, ENG-940: a faint #E4E3E3).
   */
  cardBorderColor?: TColor;
  /**
   * Padding round the product name and price, inside the card. Default: 8 at the sides and the bottom,
   * 10 on top.
   */
  textSpacing?: TSpacing;
  /** Gap between the product name and the price, 0–12. Default: 6. */
  textGap?: TNumber;
  /** Where the name, the line under it and the price sit across the card: `left` (default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /** The colour behind a photo, seen round one shown whole (`contain`) and while it loads. Default: soft grey, #F1F1F1. */
  photoBackgroundColor?: TColor;
  /**
   * A line between the name and the price: a product metafield, `namespace.key`, which the app fetches
   * with every product (sdk-shopify's `productMetafields`). Empty (the default), or a product without
   * it: no line, and no room kept for one.
   */
  subtitleMetafield?: TText;
  /** Default: grey, #707070. */
  subtitleColor?: TColor;
  subtitleTypography?: TTypography;
  /**
   * A badge at the photo's top left on a product that can't be bought, in `soldOutLabel`'s words. With
   * `showStockBadge` on, that badge draws instead. Default: off.
   */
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
  /** The badges' corners, 0–20. Default: square. From 1 the badge has more room round its words. */
  badgeCornerRadius?: TNumber;
  /**
   * A badge at the photo's top left saying a product can't be had: `outOfStockBadgeLabel` on one that
   * can't be bought, `unavailableBadgeLabel` on one in `unavailableProductIds`. It takes the sold-out
   * badge's place. Default: off.
   */
  showStockBadge?: TBoolean;
  /** Default: "Out of Stock". */
  outOfStockBadgeLabel?: TText;
  /** The stock badge's words, and the Add to Cart button's, on a product the screen marks unavailable. Default: "Unavailable". */
  unavailableBadgeLabel?: TText;
  /** The stock badge. Default: light grey, #E2E2E2. */
  stockBadgeColor?: TColor;
  /** The stock badge's words. Default: the theme's onBackground. */
  stockBadgeTextColor?: TColor;
  /**
   * fleet-lift-2 (2026-12-09): the card strip. A strip at or under this many units across the product
   * (Storefront `totalInventory`), after sold out and before the sale strip. Empty or 0: none.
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
  /** Every strip's words (the stock strip's aside). Default: white. */
  tagBadgeTextColor?: TColor;
  /** `strip`: flush on the photo's top left corner, uppercase. `chip` (the base's): inset. Default: chip. */
  badgeStyle?: TEnum<"chip" | "strip">;
  /**
   * The favourite icon's colour. Default: the theme's primary. Until 2026-10-19 it was `accentColor`'s,
   * which fills Retry and rings Add to Cart: an icon never takes another role's field (§6.2 rule 17).
   */
  favoriteColor?: TColor;
  /**
   * A colour inside the star's outline on a product that isn't a favourite yet, so the photo doesn't
   * show through it: the favourite icon's filled shape, drawn under the outline. Empty (the default):
   * no fill.
   */
  favoriteFillColor?: TColor;
  /** Spinners, Retry's fill, Add to Cart's outline and words. Default: the theme's primary. */
  accentColor?: TColor;
  /** Retry's words, on the accent's fill. Default: the theme's onPrimary. */
  retryTextColor?: TColor;
  /** The product's name, and the dot of the photo on screen. Default: the theme's onBackground. */
  productTitleColor?: TColor;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The price before the sale, struck through beside the price. Default: grey, #707070. */
  compareAtPriceColor?: TColor;
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  /** `playVideo` is true when the image (not the text) was tapped. */
  onPressProduct?: (product: Product, options: { playVideo: boolean }) => void;
  onToggleFavorite?: (product: Product) => void;
  /** The Add to Cart button. The screen decides what it does (a variant page, or adding the one variant). */
  onQuickAdd?: (product: Product) => void;
  onRetry?: () => void;
  /** The end is near: load the next page. */
  onEndReached?: () => void;
  /** Pull to refresh. */
  onRefresh?: () => void;
  /**
   * The screen's bottom safe-area inset, for a page with no tab bar under the grid (Collection, Search): the
   * grid leaves it under the last row, so Android's navigation bar doesn't cover it (edge-to-edge since Expo
   * SDK 54; fixed 2026-10-08). 0 on a tab, whose bar already does.
   */
  bottomInset?: number;
  /** Room over the first row for what the screen floats there (a banner, a sticky bar). Default: 0. */
  headerInset?: number;
  /** How far the list has scrolled, as it scrolls. */
  onScrollTo?: (offset: number) => void;
  refreshing?: boolean;
  /**
   * Tiles that scroll above the grid (Home's live rail, a collection's heading). The grid is the
   * screen's scroller, so what scrolls with it has to be inside it: the one exception to "no tile
   * inside a tile". Passed as JSX children, which the dashboard's Layers tree reads (a prop's JSX it
   * doesn't).
   */
  children?: ReactNode;
}

/** Between the price and the button under it. */
const ROOM_OVER_BUTTON = 6;
/**
 * A price beside the − 2 + of a compact card: up to `25.30 Dhs` at its own size, a longer one smaller, so it is
 * never cut (Android doesn't shrink it to its room by itself).
 */
const longPriceStyle = (price: string) => (price.length <= 9 ? null : { fontSize: price.length === 10 ? 12 : Math.max(8, Math.floor(126 / price.length)), lineHeight: 18 });

const DEFAULTS = {
  emptyLabel: "Nothing here yet.",
  errorLabel: "Couldn't load products",
  retryLabel: "Retry",
  playVideoLabel: "{title}, play video",
  addFavoriteLabel: "Add to wishlist",
  removeFavoriteLabel: "Remove from wishlist",
  loadingLabel: "Loading products",
  loadingMoreLabel: "Loading more products",
  favoriteSavedIcon: "heart",
  favoriteNotSavedIcon: "heart-outline",
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  increaseLabel: "Add one more",
  decreaseLabel: "Remove one",
  quantityLabel: "{count} in your cart",
  inStockLabel: "In stock",
  outOfStockLabel: "Out of stock",
  lowStockLabel: "Only {count} left",
  ratingAccessibilityLabel: "Rated {rating} out of 5, {count} reviews",
  cartIcon: "cart-outline",
  colorOptionNames: "Color, Colour",
  moreColorsLabel: "+{count}",
  colorsAccessibilityLabel: "{count} colors: {names}",
  saleBadgeLabel: "Save {amount}",
  outOfStockBadgeLabel: "Out of Stock",
  unavailableBadgeLabel: "Unavailable",
  lowStockBadgeLabel: "Low Stock",
  finalSaleBadgeLabel: "Final Sale",
  newBadgeLabel: "New",
} as const;

/** The tag strips a PM set, in order: each needs its tag and its words (fleet-lift-2, 2026-12-09). */
function tagStripsOf(rows: [unknown, unknown, CardOptions["tagStrips"][number]["colorKey"]][]): CardOptions["tagStrips"] {
  return rows.flatMap(([tag, label, colorKey]) =>
    typeof tag === "string" && tag.trim() && typeof label === "string" && label.trim() ? [{ tag: tag.trim(), label: label.trim(), colorKey }] : [],
  );
}

/** The PM's Ionicons name, or the default when the icon set has no icon by that name. */
function iconOrDefault(name: string | undefined, fallback: IconName): IconName {
  return typeof name === "string" && name in Ionicons.glyphMap ? (name as IconName) : fallback;
}

/** The most `bottomInset` taken: a gesture bar is ~24, three buttons ~48; a bad value can't push the grid away. */
const MAX_BOTTOM_INSET = 200;
const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

const SPACING: TSpacing = { paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };

/** Round the product name and price, inside the card. */
const TEXT_SPACING: TSpacing = { paddingTop: 10, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 };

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

/** An already-sized Shopify URL (`photo_660x.jpg`, from the SDK's imageTransform) is used as is. */
const SIZE_SUFFIX = /_\d*x\d*(@\dx)?(_crop_[a-z]+)?\.[a-z0-9]+(\?|$)/i;
function sized(url: string, width: number) {
  if (SIZE_SUFFIX.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

/** Photo width per card for each column count: a card a row wide wants a larger photo. */
const PHOTO_WIDTH: Record<number, number> = { 1: 1080, 2: 660, 3: 660 };

/**
 * A photo at `width`: a URL the SDK already sized to a smaller width (`photo_660x.jpg`) is asked for at
 * `width` instead; any other is sized as `sized` does.
 */
function photoAt(url: string, width: number) {
  const sizedTo = /_(\d+)x(\.[a-z0-9]+)(\?|$)/i.exec(url);
  if (sizedTo && Number(sizedTo[1]) < width) return url.replace(sizedTo[0], `_${width}x${sizedTo[2]}${sizedTo[3]}`);
  return sized(url, width);
}

/** The card's photos: its own first, then the rest of the product's, each once, at most `max`. */
function photoUrlsOf(product: Product, max: number, width: number): string[] {
  const urls: string[] = [];
  for (const url of [product.featuredImage?.url, ...product.images.map((image) => image.url)]) {
    if (url && !urls.includes(url)) urls.push(url);
    if (urls.length >= max) break;
  }
  return urls.map((url) => photoAt(url, width));
}

/**
 * The photo a card shows first, exactly the URL it loads (`photoUrlsOf`): what `prefetchPhotos` sends
 * to the image cache. None for a product with no photo, or one that isn't a product's shape.
 */
function firstPhotoOf(product: Product, width: number): string | null {
  return product && Array.isArray(product.images) ? (photoUrlsOf(product, 1, width)[0] ?? null) : null;
}

/** What `usePrefetchImages` gets while the grid isn't prefetching: one empty list, so nothing runs again. */
const NO_PHOTOS: string[] = [];

/** Room per letter of the review count: Android measures "(0)" a hair short in Arabic and cuts it to "(…". */
const COUNT_LETTER = 7;

function hasDiscount(product: Product) {
  const compareAt = Number(product.compareAtPriceRange?.min.amount ?? 0);
  return compareAt > Number(product.priceRange.min.amount);
}

/** What a product on sale saves (its compare-at price less its price), as money; null when it isn't on sale. */
function savingOf(product: Product): string | null {
  if (!hasDiscount(product) || !product.compareAtPriceRange) return null;
  const saving = Number(product.compareAtPriceRange.min.amount) - Number(product.priceRange.min.amount);
  return formatMoney({ amount: saving.toFixed(2), currencyCode: product.priceRange.min.currencyCode });
}

/** What a product on sale saves, as a share of the price before the sale: "20". */
function percentOf(product: Product): string {
  const before = Number(product.compareAtPriceRange?.min.amount);
  return String(Math.round((1 - Number(product.priceRange.min.amount) / before) * 100));
}

/** A price with the PM's currency word after it, or as Shopify writes it. */
function moneyWords(money: Product["priceRange"]["min"], currencyLabel: string): string {
  const amount = Number(money.amount);
  return currencyLabel && Number.isFinite(amount) ? `${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} ${currencyLabel}` : formatMoney(money);
}

const STARS = [0, 1, 2, 3, 4];

/** The product's stars out of five and how many reviews they are the average of (Shopify's `reviews.rating`); null without any. */
function ratingOf(product: Product): { stars: number; count: number } | null {
  const rating = (product as { rating?: { value?: unknown; scaleMax?: unknown; count?: unknown } | null }).rating;
  const stars = (Number(rating?.value) / Number(rating?.scaleMax)) * 5;
  return Number.isFinite(stars) ? { stars: Math.min(5, Math.max(0, stars)), count: Math.max(0, Math.round(Number(rating?.count) || 0)) } : null;
}

/** A product's metafield as one line of words: its value, trimmed; empty when the product has none. */
function metafieldLine(product: Product, key: string): string {
  if (!key) return "";
  const value: unknown = (product as { metafields?: Record<string, unknown> }).metafields?.[key];
  return typeof value === "string" ? value.trim() : "";
}

interface CardOptions {
  columns: number;
  aspect: number;
  photosPerCard: number;
  photoWidth: number;
  showPhotoDots: boolean;
  quickAddStyle: "bar" | "button" | "plus";
  increaseLabel: string;
  decreaseLabel: string;
  quantityLabel: string;
  showVendor: boolean;
  showStock: boolean;
  inStockLabel: string;
  outOfStockLabel: string;
  stockPill: boolean;
  lowStockAt: number;
  lowStockLabel: string;
  compact: boolean;
  fadeSoldOut: boolean;
  showRating: boolean;
  showEmptyRating: boolean;
  ratingAccessibilityLabel: string;
  taxLabel: string;
  compareAtAbove: boolean;
  currencyLabel: string;
  showColors: boolean;
  colorOptionNames: string;
  maxColorCircles: number;
  moreColorsLabel: string;
  colorsAccessibilityLabel: string;
  /** The photo's fit in its shape. */
  fit: "cover" | "contain";
  radius: number;
  border: boolean;
  /** Round the name and price: the PM's over the tile's own, side by side. */
  textSpacing: TSpacing;
  /** Between the name and the price. */
  textGap: number;
  titleLines: number;
  showFavorites: boolean;
  showVideoBadge: boolean;
  showCompareAt: boolean;
  playVideoLabel: string;
  addFavoriteLabel: string;
  removeFavoriteLabel: string;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  showQuickAdd: boolean;
  addToCartLabel: string;
  addToCartAccessibilityLabel: string;
  soldOutLabel: string;
  addingLabel: string;
  cartIcon: IconName;
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  textAlign: "left" | "center";
  /** The metafield shown under the name (`namespace.key`); empty for none. */
  subtitleKey: string;
  subtitleTypography?: TTypography;
  showSoldOutBadge: boolean;
  showSaleBadge: boolean;
  saleBadgeLabel: string;
  badgeRadius: number;
  showStockBadge: boolean;
  outOfStockBadgeLabel: string;
  unavailableBadgeLabel: string;
  /** fleet-lift-2: the strips, in their order after sold out (empty label or tag: none). */
  lowStockThreshold: number;
  lowStockBadgeLabel: string;
  tagStrips: { tag: string; label: string; colorKey: "promoBadge" | "finalSaleBadge" | "newBadge" }[];
  strip: boolean;
}

type CardColors = Record<
  | "card" | "cardBorder" | "border" | "lightBackground" | "title" | "price" | "compareAtPrice" | "secondaryText" | "primary" | "overlay" | "textOnPrimary"
  | "disabledBorder" | "soldOutButtonText" | "bar" | "barText" | "otherDots"
  | "photoBackground" | "subtitle" | "soldOutBadge" | "soldOutBadgeText" | "saleBadge" | "saleBadgeText" | "favorite"
  | "stockBadge" | "stockBadgeText" | "stock" | "lowStock" | "outOfStock" | "rating" | "quantityBox"
  | "lowStockBadge" | "promoBadge" | "finalSaleBadge" | "newBadge" | "tagBadgeText"
  // Inside the star's outline; empty for none.
  | "favoriteFill",
  string
>;

interface CardProps {
  product: Product;
  favorite: boolean;
  /** The screen is adding this product to the cart: its button shows a spinner. */
  adding: boolean;
  /** The screen marks this product unavailable: it opens nothing and can't be added. */
  unavailable: boolean;
  /** How many the cart holds. */
  quantity: number;
  options: CardOptions;
  colors: CardColors;
  onPress: (product: Product, options: { playVideo: boolean }) => void;
  onToggleFavorite: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onChangeQuantity: (product: Product, by: 1 | -1) => void;
}

/**
 * Memoised, with callbacks that take the product: a favourite toggled, or an add that starts or ends,
 * re-renders one card.
 */
const Card = memo(function Card({
  product,
  favorite,
  adding,
  unavailable,
  quantity,
  options: cardOptions,
  colors,
  onPress,
  onToggleFavorite,
  onQuickAdd,
  onChangeQuantity,
}: CardProps) {
  const { text, fontScaling } = useTheme();
  const photoUrls = photoUrlsOf(product, cardOptions.photosPerCard, cardOptions.photoWidth);
  // Why the product can't be added from here, as the button's word; null when it can be.
  const notForSaleLabel = unavailable ? cardOptions.unavailableBadgeLabel : !product.availableForSale ? cardOptions.soldOutLabel : null;
  const buttonLabel = notForSaleLabel ?? cardOptions.addToCartLabel;
  const buttonContentColor = notForSaleLabel ? colors.soldOutButtonText : colors.primary;
  const quickAddName = cardOptions.addToCartAccessibilityLabel.split("{addToCartLabel}").join(buttonLabel).split("{title}").join(product.title);
  const narrow = cardOptions.columns >= 3;
  const bar = cardOptions.showQuickAdd && cardOptions.quickAddStyle === "bar";
  const plus = cardOptions.showQuickAdd && cardOptions.quickAddStyle === "plus";
  const plusSize = narrow || cardOptions.compact ? 30 : 40;
  // Three a row there is no room for the − 2 + beside the price: the button has a line of its own under it, before
  // and after an add. Two a row it sits across from the price, as on the product carousels' cards.
  const boxUnderPrice = narrow;
  // A product with a choice has its + open the variant page, whatever the cart holds.
  const held = product.variants.length === 1 && !unavailable ? quantity : 0;
  const leftInStock = product.variants[0]?.quantityAvailable;
  const fewLeft = !notForSaleLabel && product.variants.length === 1 && typeof leftInStock === "number" && leftInStock > 0 && leftInStock <= cardOptions.lowStockAt;
  const stockWords = notForSaleLabel ? cardOptions.outOfStockLabel : fewLeft ? cardOptions.lowStockLabel.split("{count}").join(String(leftInStock)) : cardOptions.inStockLabel;
  const stockInk = notForSaleLabel ? colors.outOfStock : fewLeft ? colors.lowStock : colors.stock;
  const rating = cardOptions.showRating ? ratingOf(product) : null;
  const barHeight = narrow ? 30 : 36;
  const colorChoices = cardOptions.showColors ? colorChoicesOf(product, cardOptions.colorOptionNames) : [];
  // The circles are two-a-row's size at every column count. Three a row, they sit under the price: beside it
  // they kept about half the card's text width free, and the price broke mid-number ("$50.0" over "0") while
  // the circles shrank to 12 (ENG-956, 2026-10-22).
  const circleSize = 16;
  // Room for the circles, each overlapping the last by a third, and "+N": beside the price (its line's right
  // end), or three a row under it.
  const shownCircles = Math.min(colorChoices.length, cardOptions.maxColorCircles);
  const circlesWidth =
    colorChoices.length > 1
      ? circleSize + (shownCircles - 1) * ((circleSize * 2) / 3) + (colorChoices.length > shownCircles ? 20 : 0)
      : 0;
  const circlesUnderPrice = narrow && circlesWidth > 0;
  const starSize = narrow ? 18 : 22;
  // The star's fill sits under the outline of a product that isn't a favourite yet; a favourite's icon is filled already.
  const starFilled = !!colors.favoriteFill && !favorite;
  const { textSpacing } = cardOptions;
  const centred = cardOptions.textAlign === "center";
  const subtitle = metafieldLine(product, cardOptions.subtitleKey);
  const price = moneyWords(product.priceRange.min, cardOptions.currencyLabel);
  // One badge at most, in this order: the stock badge (unavailable, then out of
  // stock); then sold out; then low stock; then the saving; then the
  // tag strips (promo, Final Sale, New). The stock badge says what the sold-out badge says, so with both on only the
  // stock badge draws.
  const stockLabel = !cardOptions.showStockBadge
    ? null
    : unavailable
      ? cardOptions.unavailableBadgeLabel
      : product.availableForSale === false
        ? cardOptions.outOfStockBadgeLabel
        : null;
  const saving = cardOptions.showSaleBadge && product.availableForSale && !unavailable ? savingOf(product) : null;
  // fleet-lift-2 (2026-12-09), the order: sold out, low stock, sale, then the tag strips (promo, Final
  // Sale, New), one at most.
  const lowStock =
    cardOptions.lowStockThreshold > 0 && !unavailable && isLowStock(product.totalInventory, product.availableForSale, cardOptions.lowStockThreshold);
  const tags = Array.isArray(product.tags) ? product.tags : [];
  const tagStrip = cardOptions.tagStrips.find((strip) => tags.includes(strip.tag)) ?? null;
  const badge: { label: string; fill: string; ink: string } | null = stockLabel
    ? { label: stockLabel, fill: colors.stockBadge, ink: colors.stockBadgeText }
    : cardOptions.showSoldOutBadge && !cardOptions.showStockBadge && !product.availableForSale
      ? { label: cardOptions.soldOutLabel, fill: colors.soldOutBadge, ink: colors.soldOutBadgeText }
      : lowStock
        ? { label: cardOptions.lowStockBadgeLabel, fill: colors.lowStockBadge, ink: colors.tagBadgeText }
        : saving
          ? { label: cardOptions.saleBadgeLabel.split("{amount}").join(saving).split("{percent}").join(percentOf(product)), fill: colors.saleBadge, ink: colors.saleBadgeText }
          : tagStrip
            ? { label: tagStrip.label, fill: colors[tagStrip.colorKey], ink: colors.tagBadgeText }
            : null;
  const before = cardOptions.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
      <Text
        allowFontScaling={fontScaling}
        style={[styles.strike, { color: colors.compareAtPrice }, text("body", { size: narrow ? 12 : 14 }, cardOptions.priceTypography), plus && styles.smallStrike]}
      >
        {moneyWords(product.compareAtPriceRange.min, cardOptions.currencyLabel)}
      </Text>
    ) : null;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
          borderWidth: cardOptions.border ? 1 : 0,
          borderRadius: cardOptions.radius,
        },
        cardOptions.fadeSoldOut && notForSaleLabel !== null && styles.faded,
      ]}
    >
      <CardPhotos
        // A reused cell starts on the next product's first photo.
        key={product.id}
        photoUrls={photoUrls}
        aspect={cardOptions.aspect}
        fit={cardOptions.fit}
        placeholderColor={colors.photoBackground}
        accessibilityLabel={product.hasVideo ? cardOptions.playVideoLabel.split("{title}").join(product.title) : product.title}
        showDots={cardOptions.showPhotoDots}
        dotColor={colors.title}
        otherDotColor={colors.otherDots}
        dotsBottom={(bar ? barHeight : 0) + 8}
        disabled={unavailable}
        onPress={() => onPress(product, { playVideo: true })}
      >
        {badge ? (
          <View
            pointerEvents="none"
            style={[
              cardOptions.strip ? styles.strip : styles.badge,
              !cardOptions.strip && cardOptions.badgeRadius > 0 && [styles.roundBadge, { borderRadius: cardOptions.badgeRadius }],
              { backgroundColor: badge.fill },
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[
                { color: badge.ink },
                cardOptions.strip
                  ? [styles.stripText, text("body", { size: narrow ? 9 : 11, weight: "600" })]
                  : text("body", { size: narrow ? 10 : 12, ...(cardOptions.badgeRadius > 0 ? { weight: "700" as const } : {}) }),
              ]}
            >
              {badge.label}
            </Text>
          </View>
        ) : null}
        {cardOptions.showVideoBadge && product.hasVideo ? (
          <View pointerEvents="none" style={[styles.video, { backgroundColor: colors.overlay, bottom: (bar ? barHeight : 0) + 5.25 }]}>
            <Ionicons name="play" size={16} color={colors.textOnPrimary} />
          </View>
        ) : null}
        {cardOptions.showFavorites ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? cardOptions.removeFavoriteLabel : cardOptions.addFavoriteLabel}
            accessibilityState={{ selected: favorite }}
            hitSlop={8}
            onPress={() => onToggleFavorite(product)}
            style={styles.favorite}
          >
            {starFilled ? <Ionicons name={cardOptions.favoriteSavedIcon} size={starSize} color={colors.favoriteFill} /> : null}
            <Ionicons
              name={favorite ? cardOptions.favoriteSavedIcon : cardOptions.favoriteNotSavedIcon}
              size={starSize}
              color={colors.favorite}
              style={starFilled ? styles.overFill : undefined}
            />
          </Pressable>
        ) : null}
        {/* Across the photo's foot, beside the photo's link, never inside it. */}
        {bar ? (
          adding ? (
            <View style={[styles.bar, { height: barHeight, backgroundColor: colors.bar }]}>
              <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={cardOptions.addingLabel} color={colors.barText} />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={quickAddName}
              accessibilityState={{ disabled: notForSaleLabel !== null }}
              disabled={notForSaleLabel !== null}
              onPress={() => onQuickAdd(product)}
              style={({ pressed }) => [styles.bar, { height: barHeight, backgroundColor: colors.bar }, pressed && styles.pressed]}
            >
              <Text
                allowFontScaling={fontScaling}
                numberOfLines={1}
                style={[styles.barLabel, { color: colors.barText }, notForSaleLabel ? styles.barLabelOff : null, text("body", { size: narrow ? 11.5 : 14 })]}
              >
                {buttonLabel}
              </Text>
            </Pressable>
          )
        ) : null}
      </CardPhotos>

      <View style={plus ? styles.grow : null}>
        <Pressable
          accessibilityRole="button"
          // What it shows, in its order: the title, then the price (as the recommendations' cards read).
          // With only the title, a screen reader never said what a product costs (2026-10-16).
          accessibilityLabel={[
            product.title,
            subtitle,
            cardOptions.showStock && stockWords,
            rating && cardOptions.ratingAccessibilityLabel.split("{rating}").join(String(Math.round(rating.stars * 10) / 10)).split("{count}").join(String(rating.count)),
            price,
          ].filter(Boolean).join(", ")}
          disabled={unavailable}
          onPress={() => onPress(product, { playVideo: false })}
          style={({ pressed }) => [
            plus && styles.grow,
            textSpacing,
            { gap: cardOptions.textGap },
            // Three a row, the circles' line under the price, inside the text's own spacing.
            circlesUnderPrice ? { paddingBottom: (textSpacing.paddingBottom ?? 0) + cardOptions.textGap + circleSize } : null,
            pressed && styles.pressed,
          ]}
        >
          {cardOptions.showVendor && product.vendor ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: "#999999" }, centred ? styles.centred : styles.atStart, text("body", { size: narrow ? 10.5 : 12 })]}>{product.vendor}</Text>
          ) : null}
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={cardOptions.titleLines}
            style={[{ color: colors.title }, centred ? styles.centred : styles.atStart, text("body", { size: narrow ? 12 : 14 }, cardOptions.productTitleTypography)]}
          >
            {product.title}
          </Text>
          {subtitle ? (
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: colors.subtitle }, centred && styles.centred, text("body", { size: narrow ? 11 : 13 }, cardOptions.subtitleTypography)]}
            >
              {subtitle}
            </Text>
          ) : null}
          {cardOptions.showStock ? (
            <View style={[styles.line, cardOptions.stockPill && styles.stockPill, centred && (cardOptions.stockPill ? styles.pillCentred : styles.lineCentred)]}>
              {cardOptions.stockPill ? <View style={[styles.stockTint, { backgroundColor: stockInk }]} /> : null}
              <View style={[styles.stockDot, { backgroundColor: stockInk }]} />
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.stockWords, !cardOptions.stockPill && styles.stockCapitals, { color: stockInk }, text("body", { size: narrow ? 9 : cardOptions.stockPill ? 11 : 10, weight: cardOptions.stockPill ? "700" : "500" })]}>
                {stockWords}
              </Text>
            </View>
          ) : null}
          {rating || (cardOptions.showRating && cardOptions.showEmptyRating) ? (
            <View testID="product-rating" style={[styles.line, centred && styles.lineCentred]}>
              <View style={styles.stars}>
                {STARS.map((index) => {
                  const share = Math.min(1, Math.max(0, (rating?.stars ?? 0) - index));
                  return (
                    <View key={index}>
                      <Ionicons name="star" size={narrow ? 11 : 13} color="#C9C9C9" />
                      {share > 0 ? (
                        <View style={[styles.starFill, { width: `${share * 100}%` }]}>
                          <Ionicons name="star" size={narrow ? 11 : 13} color={colors.rating} />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.secondaryText, minWidth: `(${rating?.count ?? 0})`.length * COUNT_LETTER }, text("body", { size: narrow ? 10.5 : 12 })]}>{`(${rating?.count ?? 0})`}</Text>
            </View>
          ) : null}
          <View
            style={[
              styles.priceRow,
              centred && styles.priceRowCentred,
              cardOptions.compareAtAbove && [styles.priceStacked, centred && styles.stackCentred],
              { paddingRight: circlesWidth && !circlesUnderPrice ? circlesWidth + 4 : 0 },
              // At the card's foot, clear of the +, so a row's prices line up; or above it on a narrow card.
              plus && [styles.priceAtFoot, boxUnderPrice ? { paddingBottom: plusSize + ROOM_OVER_BUTTON } : [{ minHeight: plusSize }, centred ? { paddingRight: held > 0 ? stepperWidth(plusSize) : plusSize } : [styles.atStart, held > 0 ? (cardOptions.compact ? styles.clearOfCompactBox : styles.clearOfBox) : styles.clearOfPlus]]],
            ]}
          >
            {cardOptions.compareAtAbove ? before : null}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: narrow ? 12 : 14 }, cardOptions.priceTypography), plus && (narrow ? styles.narrowPrice : held > 0 && (cardOptions.compact ? longPriceStyle(price) : !cardOptions.compareAtAbove && styles.priceBesideBox))]}>
              {price}
            </Text>
            {cardOptions.compareAtAbove ? null : before}
            {cardOptions.taxLabel ? <Text allowFontScaling={fontScaling} style={[{ color: colors.title }, text("body", { size: 10.5 })]}>{cardOptions.taxLabel}</Text> : null}
          </View>
        </Pressable>
        {/* Over the price line's right end, or three a row under the price: beside the card's link rather than
            inside it, so a screen reader reads the colours on their own. */}
        {circlesWidth ? (
          <View
            style={[
              styles.colors,
              circlesUnderPrice
                ? {
                    left: (textSpacing.paddingLeft ?? 0) + (textSpacing.marginLeft ?? 0),
                    right: (textSpacing.paddingRight ?? 0) + (textSpacing.marginRight ?? 0),
                    bottom: (textSpacing.paddingBottom ?? 0) + (textSpacing.marginBottom ?? 0),
                    alignItems: centred ? "center" : "flex-start",
                  }
                : {
                    right: (textSpacing.paddingRight ?? 0) + (textSpacing.marginRight ?? 0),
                    bottom: (textSpacing.paddingBottom ?? 0) + (textSpacing.marginBottom ?? 0) + 1,
                  },
            ]}
          >
            <ColorCircles
              choices={colorChoices}
              maxCircles={cardOptions.maxColorCircles}
              moreLabel={cardOptions.moreColorsLabel}
              accessibilityLabel={cardOptions.colorsAccessibilityLabel}
              size={circleSize}
              borderColor={colors.border}
              emptyColor={colors.lightBackground}
              textColor={colors.title}
            />
          </View>
        ) : null}
      </View>

      {plus ? (
        // Along the foot: across it, or at its end (the right, or in Arabic the left), across from the price.
        <View pointerEvents="box-none" style={styles.plusFoot}>
          <CartButton
            quantity={held}
            busy={adding}
            disabled={notForSaleLabel !== null}
            canAddMore={!notForSaleLabel && !(typeof leftInStock === "number" && leftInStock > 0 && held >= leftInStock)}
            size={plusSize}
            wide={boxUnderPrice}
            colors={{
              button: notForSaleLabel ? colors.disabledBorder : colors.primary,
              icon: notForSaleLabel ? colors.soldOutButtonText : colors.textOnPrimary,
              box: colors.quantityBox,
              boxInk: colors.primary,
            }}
            words={{
              add: quickAddName, adding: cardOptions.addingLabel, increase: cardOptions.increaseLabel, decrease: cardOptions.decreaseLabel,
              quantity: cardOptions.quantityLabel, product: product.title,
            }}
            onAdd={() => onQuickAdd(product)}
            onChange={(by) => onChangeQuantity(product, by)}
            style={boxUnderPrice ? styles.across : null}
          />
        </View>
      ) : null}

      {/* Beside the card's links, never inside one; at the card's foot, so a row's buttons line up. */}
      {cardOptions.showQuickAdd && cardOptions.quickAddStyle === "button" ? (
        adding ? (
          <View style={[styles.quickAdd, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={cardOptions.addingLabel} color={colors.primary} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={quickAddName}
            accessibilityState={{ disabled: notForSaleLabel !== null }}
            disabled={notForSaleLabel !== null}
            onPress={() => onQuickAdd(product)}
            style={({ pressed }) => [
              styles.quickAdd,
              { backgroundColor: colors.card, borderColor: notForSaleLabel ? colors.disabledBorder : colors.primary },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={cardOptions.cartIcon} size={16} color={buttonContentColor} />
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
 * Cell padding that gives every card the same width: the edges' padding on the outer cells, `between`
 * across each inner seam, and the same total on every cell, so the left and right edges may differ.
 * Depends on the column only, so nothing is measured.
 */
function cellPadding(column: number, columnCount: number, left: number, right: number, gapBetweenCards: number, top: number, bottom: number) {
  const share = (left + right + (columnCount - 1) * gapBetweenCards) / columnCount;
  const paddingLeft = left - column * (share - gapBetweenCards);
  return { paddingLeft, paddingRight: share - paddingLeft, paddingTop: top, paddingBottom: bottom };
}

/**
 * A product grid, and only that: the cards, with their loading, error, empty and next-page states.
 * It is a FlashList, which reuses card views as they scroll instead of mounting a card per product,
 * so a long collection costs about one screen of cards (lists over 15 items are FlashList,
 * docs/ARCHITECTURE.md). A FlashList only does that when it owns the scrolling, so it is the
 * screen's scroller, and whatever scrolls above the cards (a heading, a filter button, a live rail)
 * is its own tile, passed in as `children`. The screen loads products and passes them in;
 * `onEndReached` asks it for the next page.
 */
export default function ProductGrid01({
  hidden = false,
  products = [],
  favoriteIds = [],
  prefetchPhotos = false,
  loading = false,
  loadingMore = false,
  error = false,
  emptyLabel = DEFAULTS.emptyLabel,
  emptyPicture,
  loadingPicture,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  playVideoLabel = DEFAULTS.playVideoLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  loadingMoreLabel = DEFAULTS.loadingMoreLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  // On every card unless the PM turns it off (§6.2 rule 15); what a tap does is the app's "Quick Add".
  showQuickAdd = true,
  quickAddStyle = "bar",
  quickAddBarColor,
  quickAddBarTextColor,
  soldOutButtonTextColor,
  addToCartLabel = DEFAULTS.addToCartLabel,
  addToCartAccessibilityLabel = DEFAULTS.addToCartAccessibilityLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  addingLabel = DEFAULTS.addingLabel,
  cartIcon = DEFAULTS.cartIcon,
  addingProductIds = [],
  cartQuantities,
  onChangeQuantity,
  increaseLabel = DEFAULTS.increaseLabel,
  decreaseLabel = DEFAULTS.decreaseLabel,
  quantityLabel = DEFAULTS.quantityLabel,
  quantityBoxColor,
  showVendor = false,
  showStock = false,
  inStockLabel = DEFAULTS.inStockLabel,
  outOfStockLabel = DEFAULTS.outOfStockLabel,
  stockColor,
  stockStyle = "dot",
  lowStockAt,
  lowStockLabel = DEFAULTS.lowStockLabel,
  lowStockColor,
  outOfStockColor,
  backgroundColor,
  fadeSoldOut = false,
  compact = false,
  showRating = false,
  showEmptyRating = false,
  ratingColor,
  ratingAccessibilityLabel = DEFAULTS.ratingAccessibilityLabel,
  taxLabel = "",
  compareAtPlacement = "beside",
  currencyLabel = "",
  unavailableProductIds = [],
  showFavorites = true,
  showVideoBadge = true,
  showCompareAtPrice = true,
  columns = "2",
  photosPerCard = 5,
  showPhotoDots = true,
  showColors = true,
  colorOptionNames = DEFAULTS.colorOptionNames,
  maxColorCircles = 3,
  moreColorsLabel = DEFAULTS.moreColorsLabel,
  colorsAccessibilityLabel = DEFAULTS.colorsAccessibilityLabel,
  titleLines = "2",
  imageAspectRatio = "1:1",
  imageFit = "cover",
  spacing,
  gap = 8,
  // The 2026-10-08 card: no border or corners, on the page's own color (a fashion store's listing).
  cardRadius = 0,
  showCardBorder = false,
  cardColor,
  cardBorderColor,
  textSpacing,
  textGap = 6,
  favoriteFillColor,
  textAlign = "left",
  photoBackgroundColor,
  subtitleMetafield = "",
  subtitleColor,
  subtitleTypography,
  showSoldOutBadge = false,
  soldOutBadgeColor,
  soldOutBadgeTextColor,
  showSaleBadge = false,
  saleBadgeLabel = DEFAULTS.saleBadgeLabel,
  saleBadgeColor,
  saleBadgeTextColor,
  badgeCornerRadius,
  showStockBadge = false,
  outOfStockBadgeLabel = DEFAULTS.outOfStockBadgeLabel,
  unavailableBadgeLabel = DEFAULTS.unavailableBadgeLabel,
  stockBadgeColor,
  stockBadgeTextColor,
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
  favoriteColor,
  accentColor,
  retryTextColor,
  productTitleColor,
  priceColor,
  compareAtPriceColor,
  productTitleTypography,
  priceTypography,
  onPressProduct,
  onToggleFavorite,
  onQuickAdd,
  onRetry,
  onEndReached,
  onRefresh,
  bottomInset = 0,
  headerInset = 0,
  onScrollTo,
  refreshing = false,
  children,
}: ProductGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = useMemo<CardColors>(
    () => ({
      // Each colour field's default where it is drawn: a bad publish of one draws it too (§6.2 rule 19).
      card: getThemeValue(cardColor, "colors.background"),
      cardBorder: getThemeValue(cardBorderColor, "#E2E2E2"),
      // The colours no field sets, written out.
      border: "#E2E2E2",
      lightBackground: "#F1F1F1",
      title: getThemeValue(productTitleColor, "colors.onBackground"),
      price: getThemeValue(priceColor, "colors.onBackground"),
      compareAtPrice: getThemeValue(compareAtPriceColor, "#707070"),
      secondaryText: "#707070",
      primary: getThemeValue(accentColor, "colors.primary"),
      overlay: "#111111",
      textOnPrimary: getThemeValue("colors.onPrimary"),
      disabledBorder: "#D4D4D4",
      soldOutButtonText: getThemeValue(soldOutButtonTextColor, "#707070"),
      bar: getThemeValue(quickAddBarColor, "colors.onBackground"),
      barText: getThemeValue(quickAddBarTextColor, "colors.background"),
      otherDots: "#D4D4D4",
      // Only a colour the PM set: anything else (empty, a bad publish that is no colour) is no fill.
      favoriteFill: getThemeValue(favoriteFillColor),
      photoBackground: getThemeValue(photoBackgroundColor, "#F1F1F1"),
      subtitle: getThemeValue(subtitleColor, "#707070"),
      soldOutBadge: getThemeValue(soldOutBadgeColor, "#E2E2E2"),
      soldOutBadgeText: getThemeValue(soldOutBadgeTextColor, "colors.onBackground"),
      saleBadge: getThemeValue(saleBadgeColor, "colors.primary"),
      saleBadgeText: getThemeValue(saleBadgeTextColor, "colors.onPrimary"),
      // Its own field, else the theme's brand colour (`accentColor`'s own default), never `accentColor`'s value.
      favorite: getThemeValue(favoriteColor, "colors.primary"),
      stock: getThemeValue(stockColor, "colors.primary"),
      lowStock: getThemeValue(lowStockColor, "#C75B00"),
      outOfStock: getThemeValue(outOfStockColor, "#707070"),
      rating: getThemeValue(ratingColor, "#FFC700"),
      quantityBox: getThemeValue(quantityBoxColor, "#D4E4FC"),
      stockBadge: getThemeValue(stockBadgeColor, "#E2E2E2"),
      stockBadgeText: getThemeValue(stockBadgeTextColor, "colors.onBackground"),
      lowStockBadge: getThemeValue(lowStockBadgeColor, "#95785D"),
      promoBadge: getThemeValue(promoBadgeColor, "#7F2854"),
      finalSaleBadge: getThemeValue(finalSaleBadgeColor, "#2A2320"),
      newBadge: getThemeValue(newBadgeColor, "#6F9F3D"),
      tagBadgeText: getThemeValue(tagBadgeTextColor, "#FFFFFF"),
    }),
    [getThemeValue, cardColor, cardBorderColor, productTitleColor, priceColor, compareAtPriceColor, accentColor, soldOutButtonTextColor, quickAddBarColor, quickAddBarTextColor, favoriteFillColor,
      photoBackgroundColor, subtitleColor, soldOutBadgeColor, soldOutBadgeTextColor, saleBadgeColor, saleBadgeTextColor, favoriteColor,
      stockBadgeColor, stockBadgeTextColor, stockColor, lowStockColor, outOfStockColor, ratingColor, quantityBoxColor,
      lowStockBadgeColor, promoBadgeColor, finalSaleBadgeColor, newBadgeColor, tagBadgeTextColor],
  );
  const columnCount = Math.round(clamp(columns, 1, 3, 2));
  const gridSpacing = spacingStyle(spacing, SPACING);
  const left = (gridSpacing.paddingLeft ?? 0) + (gridSpacing.marginLeft ?? 0);
  const right = (gridSpacing.paddingRight ?? 0) + (gridSpacing.marginRight ?? 0);
  const top = gridSpacing.paddingTop ?? 0;
  const bottom = gridSpacing.paddingBottom ?? 0;
  // The tiles in `children` scroll in the same list and have their own spacing, so the grid's margins
  // go on the cards: the edges' on every cell, the top's on the first row, the bottom's on the last.
  const marginTop = gridSpacing.marginTop ?? 0;
  const marginBottom = gridSpacing.marginBottom ?? 0;
  const lastRow = Math.floor(Math.max(products.length - 1, 0) / columnCount) * columnCount;
  const gapBetweenCards = clamp(gap, 4, 16, 8);
  const aspect = aspectOf(imageAspectRatio) ?? 1;
  const radius = clamp(cardRadius, 0, 16, 8);
  const lines = Math.round(clamp(titleLines, 1, 3, 2));
  const photos = Math.round(clamp(photosPerCard, 1, 10, 5));
  const circles = Math.round(clamp(maxColorCircles, 1, 6, 3));
  const photoWidth = PHOTO_WIDTH[columnCount] ?? 660;
  // Each card's first photo, exactly as the card loads it, to the image cache: a new list only when the
  // products change, or the photo width does (one per row asks for a larger photo).
  usePrefetchImages(
    useMemo(
      () =>
        prefetchPhotos === true && Array.isArray(products)
          ? products.flatMap((product) => {
              const url = firstPhotoOf(product, photoWidth);
              return url ? [url] : [];
            })
          : NO_PHOTOS,
      [prefetchPhotos, products, photoWidth],
    ),
  );
  const options = useMemo<CardOptions>(
    () => ({
      columns: columnCount,
      aspect,
      photosPerCard: photos,
      photoWidth,
      showPhotoDots,
      // Anything but the other two (a bad publish included) is the bar.
      quickAddStyle: quickAddStyle === "button" || quickAddStyle === "plus" ? quickAddStyle : "bar",
      increaseLabel: increaseLabel || DEFAULTS.increaseLabel,
      decreaseLabel: decreaseLabel || DEFAULTS.decreaseLabel,
      quantityLabel: quantityLabel || DEFAULTS.quantityLabel,
      showVendor: showVendor === true,
      showStock: showStock === true,
      inStockLabel: inStockLabel || DEFAULTS.inStockLabel,
      outOfStockLabel: outOfStockLabel || DEFAULTS.outOfStockLabel,
      stockPill: stockStyle === "pill",
      lowStockAt: Math.round(clamp(lowStockAt, 0, 20, 0)),
      lowStockLabel: lowStockLabel || DEFAULTS.lowStockLabel,
      compact,
      fadeSoldOut: fadeSoldOut === true,
      showRating: showRating === true,
      showEmptyRating: showEmptyRating === true,
      ratingAccessibilityLabel: ratingAccessibilityLabel || DEFAULTS.ratingAccessibilityLabel,
      taxLabel: typeof taxLabel === "string" ? taxLabel : "",
      compareAtAbove: compareAtPlacement === "above",
      currencyLabel: typeof currencyLabel === "string" ? currencyLabel.trim() : "",
      showColors,
      colorOptionNames: colorOptionNames || DEFAULTS.colorOptionNames,
      maxColorCircles: circles,
      moreColorsLabel: moreColorsLabel || DEFAULTS.moreColorsLabel,
      colorsAccessibilityLabel: colorsAccessibilityLabel || DEFAULTS.colorsAccessibilityLabel,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius,
      border: showCardBorder,
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: clamp(textGap, 0, 12, 6),
      titleLines: lines,
      showFavorites,
      showVideoBadge,
      showCompareAt: showCompareAtPrice,
      // A label a PM cleared falls back to the default: a control always has a name.
      playVideoLabel: playVideoLabel || DEFAULTS.playVideoLabel,
      addFavoriteLabel: addFavoriteLabel || DEFAULTS.addFavoriteLabel,
      removeFavoriteLabel: removeFavoriteLabel || DEFAULTS.removeFavoriteLabel,
      favoriteSavedIcon: iconOrDefault(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon),
      favoriteNotSavedIcon: iconOrDefault(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon),
      showQuickAdd,
      // A label the PM cleared falls back to its default: the button and spinner always have a name.
      addToCartLabel: addToCartLabel || DEFAULTS.addToCartLabel,
      addToCartAccessibilityLabel: addToCartAccessibilityLabel || DEFAULTS.addToCartAccessibilityLabel,
      soldOutLabel: soldOutLabel || DEFAULTS.soldOutLabel,
      addingLabel: addingLabel || DEFAULTS.addingLabel,
      cartIcon: iconOrDefault(cartIcon, DEFAULTS.cartIcon),
      productTitleTypography,
      priceTypography,
      // Anything but "center" (a bad publish included) is left.
      textAlign: textAlign === "center" ? "center" : "left",
      subtitleKey: typeof subtitleMetafield === "string" ? subtitleMetafield.trim() : "",
      subtitleTypography,
      showSoldOutBadge: showSoldOutBadge === true,
      showSaleBadge: showSaleBadge === true,
      saleBadgeLabel: (typeof saleBadgeLabel === "string" && saleBadgeLabel) || DEFAULTS.saleBadgeLabel,
      badgeRadius: clamp(badgeCornerRadius, 0, 20, 0),
      showStockBadge: showStockBadge === true,
      outOfStockBadgeLabel: (typeof outOfStockBadgeLabel === "string" && outOfStockBadgeLabel) || DEFAULTS.outOfStockBadgeLabel,
      unavailableBadgeLabel: (typeof unavailableBadgeLabel === "string" && unavailableBadgeLabel) || DEFAULTS.unavailableBadgeLabel,
      lowStockThreshold: typeof lowStockThreshold === "number" && lowStockThreshold > 0 ? Math.floor(lowStockThreshold) : 0,
      lowStockBadgeLabel: (typeof lowStockBadgeLabel === "string" && lowStockBadgeLabel) || DEFAULTS.lowStockBadgeLabel,
      tagStrips: tagStripsOf([
        [promoTag, promoBadgeLabel, "promoBadge"],
        [finalSaleTag, (typeof finalSaleBadgeLabel === "string" && finalSaleBadgeLabel) || DEFAULTS.finalSaleBadgeLabel, "finalSaleBadge"],
        [newTag, (typeof newBadgeLabel === "string" && newBadgeLabel) || DEFAULTS.newBadgeLabel, "newBadge"],
      ]),
      strip: badgeStyle === "strip",
    }),
    [columnCount, aspect, photos, photoWidth, showPhotoDots, quickAddStyle, showColors, colorOptionNames, circles, moreColorsLabel, colorsAccessibilityLabel,
      imageFit, radius, showCardBorder, textSpacing, textGap, lines, showFavorites, showVideoBadge, showCompareAtPrice,
      playVideoLabel, addFavoriteLabel, removeFavoriteLabel, favoriteSavedIcon, favoriteNotSavedIcon, showQuickAdd,
      addToCartLabel, addToCartAccessibilityLabel, soldOutLabel, addingLabel, cartIcon, productTitleTypography, priceTypography,
      textAlign, subtitleMetafield, subtitleTypography, showSoldOutBadge, showSaleBadge, saleBadgeLabel,
      badgeCornerRadius, showStockBadge, outOfStockBadgeLabel, unavailableBadgeLabel, increaseLabel, decreaseLabel, quantityLabel, showVendor, showStock,
      inStockLabel, outOfStockLabel, showRating, showEmptyRating, ratingAccessibilityLabel, taxLabel,
      stockStyle, lowStockAt, lowStockLabel, compact, fadeSoldOut, compareAtPlacement, currencyLabel,
      lowStockThreshold, lowStockBadgeLabel, promoTag, promoBadgeLabel, finalSaleTag, finalSaleBadgeLabel, newTag, newBadgeLabel, badgeStyle],
  );
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const productsBeingAdded = useMemo(() => new Set(addingProductIds), [addingProductIds]);
  const unavailableProducts = useMemo(() => new Set(unavailableProductIds), [unavailableProductIds]);
  // What the list redraws its cards for: a card's own props say which of them changed.
  const cardStates = useMemo(
    () => ({ favorites, productsBeingAdded, unavailableProducts, cartQuantities }),
    [favorites, productsBeingAdded, unavailableProducts, cartQuantities],
  );

  // Cards get callbacks with one identity for the grid's life, reading the screen's latest ones.
  const latestCallbacks = useRef({ onPressProduct, onToggleFavorite, onQuickAdd, onChangeQuantity });
  latestCallbacks.current = { onPressProduct, onToggleFavorite, onQuickAdd, onChangeQuantity };
  const pressProduct = useCallback(
    (product: Product, pressOptions: { playVideo: boolean }) => latestCallbacks.current.onPressProduct?.(product, pressOptions),
    [],
  );
  const toggleFavorite = useCallback((product: Product) => latestCallbacks.current.onToggleFavorite?.(product), []);
  const changeQuantity = useCallback((product: Product, by: 1 | -1) => latestCallbacks.current.onChangeQuantity?.(product, by), []);
  const quickAdd = useCallback((product: Product) => latestCallbacks.current.onQuickAdd?.(product), []);

  const renderItem = useCallback<ListRenderItem<Product>>(
    ({ item, index }) => (
      <View
        style={[
          styles.cell,
          cellPadding(
            index % columnCount,
            columnCount,
            left,
            right,
            gapBetweenCards,
            top + (index < columnCount ? marginTop : 0),
            bottom + (index >= lastRow ? marginBottom : 0),
          ),
        ]}
      >
        <Card
          product={item}
          favorite={favorites.has(item.id)}
          adding={productsBeingAdded.has(item.id)}
          unavailable={unavailableProducts.has(item.id)}
          quantity={cartQuantities?.[item.id] ?? 0}
          options={options}
          colors={colors}
          onPress={pressProduct}
          onToggleFavorite={toggleFavorite}
          onQuickAdd={quickAdd}
          onChangeQuantity={changeQuantity}
        />
      </View>
    ),
    [columnCount, left, right, top, bottom, marginTop, marginBottom, lastRow, gapBetweenCards, favorites, productsBeingAdded, unavailableProducts,
      cartQuantities, options, colors, pressProduct, toggleFavorite, quickAdd, changeQuantity],
  );

  const empty = loading ? (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={loadingLabel || DEFAULTS.loadingLabel}
      color={colors.primary}
      style={styles.state}
    />
  ) : error ? (
    <View style={styles.state}>
      <Text allowFontScaling={fontScaling} style={[styles.center, { color: colors.secondaryText }, text("body", { size: 14 })]}>{errorLabel}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, { backgroundColor: colors.primary }, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(retryTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>{retryLabel}</Text>
      </Pressable>
    </View>
  ) : emptyLabel && emptyPicture ? (
    <View style={[styles.state, styles.pictureState]}>
      {emptyPicture}
      <Text allowFontScaling={fontScaling} style={[styles.center, { color: getThemeValue("colors.onBackground") }, text("subheading", { size: 16, lineHeight: 22 })]}>{emptyLabel}</Text>
    </View>
  ) : emptyLabel ? (
    <Text allowFontScaling={fontScaling} style={[styles.center, styles.state, { color: colors.secondaryText }, text("body", { size: 14 })]}>{emptyLabel}</Text>
  ) : null;

  const room = Math.max(0, Number(headerInset) || 0);
  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  return (
    <FlashList
      // A new column count lays the grid out again from scratch.
      key={columnCount}
      style={{ backgroundColor: getThemeValue(backgroundColor) }}
      data={products}
      numColumns={columnCount}
      keyExtractor={(product) => product.id}
      renderItem={renderItem}
      extraData={cardStates}
      ListHeaderComponent={children || room > 0 ? <View style={{ paddingTop: room }}>{children}</View> : null}
      onScroll={onScrollTo ? (event) => onScrollTo(event.nativeEvent.contentOffset.y) : undefined}
      scrollEventThrottle={16}
      ListEmptyComponent={
        loading && loadingPicture ? (
          <>{loadingPicture}</>
        ) : empty ? (
          <View style={{ marginTop, marginBottom, marginLeft: gridSpacing.marginLeft, marginRight: gridSpacing.marginRight }}>{empty}</View>
        ) : null
      }
      ListFooterComponent={
        loadingMore ? (
          <ActivityIndicator
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={loadingMoreLabel || DEFAULTS.loadingMoreLabel}
            color={colors.primary}
            style={styles.footer}
          />
        ) : null
      }
      contentContainerStyle={{ paddingBottom: clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0) }}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      // FlashList 2 keeps the first product on screen where it was when the list changes. A filter, a sort or a
      // chip's ✕ replaces the products, so it scrolled the bar and the chips out of sight to follow a product
      // now further down (found on the iPhone, 2026-10-08). Paging only adds at the end, which needs no anchor.
      maintainVisibleContentPosition={{ disabled: true }}
      // The header's filter sheet is a Modal, but touches follow the React tree, so this list caught the first tap
      // while the price keyboard was up: Apply Filters only closed the keyboard and needed a second tap (found on
      // the iPhone, 2026-10-08). Here a control takes the first tap.
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl progressViewOffset={room} refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  pictureState: { alignItems: "center", gap: 20 },
  pressed: { opacity: 0.7 },
  // Fills the cell, which FlashList stretches to the row's tallest card.
  cell: { flex: 1 },
  card: { flex: 1, overflow: "hidden" },
  image: { width: "100%" },
  video: {
    position: "absolute",
    left: 5.25,
    bottom: 5.25,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  favorite: { position: "absolute", right: 7, top: 7 },
  // The star's outline, over its fill.
  overFill: { position: "absolute", top: 0, left: 0 },
  // Across the foot of the photo, the full width of the card.
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  barLabel: { textAlign: "center" },
  barLabelOff: { opacity: 0.6 },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 7, minHeight: 18 },
  priceStacked: { flexDirection: "column", flexWrap: "nowrap", alignItems: "flex-start", justifyContent: "flex-end" },
  stackCentred: { alignItems: "center" },
  priceRowCentred: { justifyContent: "center" },
  centred: { textAlign: "center" },
  // At the photo's top left: square, its words on one line.
  roundBadge: { paddingHorizontal: 9, paddingVertical: 3 },
  badge: { position: "absolute", left: 6, top: 6, paddingVertical: 2, paddingHorizontal: 6, maxWidth: "70%" },
  strip: { position: "absolute", left: 0, top: 0, paddingVertical: 4, paddingHorizontal: 8, maxWidth: "75%" },
  stripText: { textTransform: "uppercase" },
  // On the price line's right end (its `paddingRight` keeps the room), or three a row on a line of its own
  // under the price (the text's `paddingBottom` keeps it); inside the text's spacing either way.
  colors: { position: "absolute" },
  strike: { textDecorationLine: "line-through" },
  // Beside the + there is less room: the price stands out, the old one is smaller.
  priceBesideBox: { fontSize: 16, lineHeight: 22 },
  narrowPrice: { fontSize: 14, lineHeight: 18 },
  smallStrike: { fontSize: 13, lineHeight: 18 },
  grow: { flexGrow: 1 },
  priceAtFoot: { marginTop: "auto", columnGap: 6, alignContent: "center" },
  plusFoot: { position: "absolute", left: 8, right: 8, bottom: 8, flexDirection: "row", justifyContent: "flex-end" },
  across: { flex: 1 },
  // As wide as its words, from the line's start: a Latin brand sits at the right on an Arabic card.
  atStart: { alignSelf: "flex-start", maxWidth: "100%" },
  // The price's share of the foot beside the +, and beside − 2 +.
  clearOfPlus: { maxWidth: "72%" },
  clearOfBox: { maxWidth: "52%" },
  clearOfCompactBox: { maxWidth: "57%" },
  line: { flexDirection: "row", alignItems: "center", gap: 4 },
  lineCentred: { justifyContent: "center" },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockWords: { flexShrink: 1 },
  stockCapitals: { textTransform: "uppercase" },
  stockPill: { alignSelf: "flex-start", borderRadius: 10, paddingVertical: 2, paddingHorizontal: 7, overflow: "hidden" },
  pillCentred: { alignSelf: "center" },
  // The words' own colour, very pale, behind them.
  stockTint: { ...StyleSheet.absoluteFill, opacity: 0.1 },
  faded: { opacity: 0.6 },
  stars: { flexDirection: "row", gap: 1 },
  starFill: { position: "absolute", top: 0, left: 0, overflow: "hidden" },
  // The product page's outlined Add to Cart, card-sized. `marginTop: "auto"` puts it at the card's
  // foot, which the cell stretches to the row's tallest card.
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
  center: { textAlign: "center" },
  state: { padding: 32, alignItems: "center" },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  footer: { paddingVertical: 16 },
});
