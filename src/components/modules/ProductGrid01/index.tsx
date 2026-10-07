import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TList, TNumber, TShopifyCollection, TSpacing, TText, TTypography } from "@tiledev/types";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import { memo, useCallback, useMemo, useRef, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface ProductGrid01Props {
  llPath?: string;
  /** The collection this grid shows. The screen loads it and passes `products` in. */
  collectionHandle?: TShopifyCollection;
  /** The screen isn't showing a grid right now (search, before anything is typed). Nothing renders. */
  hidden?: boolean;
  products?: TList<Product>;
  favoriteIds?: TList<string>;
  loading?: boolean;
  loadingMore?: boolean;
  error?: boolean;
  emptyLabel?: TText;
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
  /** An Add to Cart button under each card's price (the app's "Allow Quick Add to Cart" setting). */
  showQuickAdd?: TBoolean;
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
  /** An Ionicons name: the icon before the button's word. */
  cartIcon?: TText;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;
  /** Product tag that shows the flag badge. */
  flagTag?: TText;
  flagLabel?: TText;
  showFlag?: TBoolean;
  showFavorites?: TBoolean;
  showVideoBadge?: TBoolean;
  showCompareAtPrice?: TBoolean;
  columns?: TEnum<"1" | "2" | "3">;
  /** Lines of product title, 1–3. */
  titleLines?: TEnum<"1" | "2" | "3">;
  imageAspectRatio?: TEnum<"1:1" | "4:5" | "3:4">;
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
  cardColor?: TColor;
  accentColor?: TColor;
  productTitleColor?: TColor;
  priceColor?: TColor;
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
  refreshing?: boolean;
  /**
   * Tiles that scroll above the grid (Home's live rail, a collection's heading). The grid is the
   * screen's scroller, so what scrolls with it has to be inside it: the one exception to "no tile
   * inside a tile". Passed as JSX children, which the dashboard's Layers tree reads (a prop's JSX it
   * doesn't).
   */
  children?: ReactNode;
}

const DEFAULTS = {
  emptyLabel: "Nothing here yet.",
  errorLabel: "Couldn't load products",
  retryLabel: "Retry",
  flagLabel: "Being Auctioned",
  playVideoLabel: "{title}, play video",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  loadingLabel: "Loading products",
  loadingMoreLabel: "Loading more products",
  favoriteSavedIcon: "star",
  favoriteNotSavedIcon: "star-outline",
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline",
} as const;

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

const ASPECT: Record<string, number> = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4 };

const SPACING: TSpacing = { paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };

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

function hasDiscount(product: Product) {
  const compareAt = Number(product.compareAtPriceRange?.min.amount ?? 0);
  return compareAt > Number(product.priceRange.min.amount);
}

interface CardOptions {
  aspect: number;
  /** The photo's fit in its shape. */
  fit: "cover" | "contain";
  radius: number;
  border: boolean;
  titleLines: number;
  showFlag: boolean;
  showFavorites: boolean;
  showVideoBadge: boolean;
  showCompareAt: boolean;
  flagLabel: string;
  playVideoLabel: string;
  addFavoriteLabel: string;
  removeFavoriteLabel: string;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  showQuickAdd: boolean;
  addToCartLabel: string;
  addToCartAccessibilityLabel: string;
  soldOutLabel: string;
  /** The auction badge's word, on the disabled button of a product in an auction. */
  auctionLabel: string;
  addingLabel: string;
  cartIcon: IconName;
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
}

type CardColors = Record<
  "card" | "border" | "lightBackground" | "title" | "price" | "secondaryText" | "primary" | "warning" | "overlay" | "textOnPrimary" | "disabledBorder",
  string
>;

interface CardProps {
  product: Product;
  favorite: boolean;
  beingAuctioned: boolean;
  /** The screen is adding this product to the cart: its button shows a spinner. */
  adding: boolean;
  options: CardOptions;
  colors: CardColors;
  onPress: (product: Product, options: { playVideo: boolean }) => void;
  onToggleFavorite: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

/**
 * Memoised, with callbacks that take the product: a favourite toggled, or an add that starts or ends,
 * re-renders one card.
 */
const Card = memo(function Card({
  product,
  favorite,
  beingAuctioned,
  adding,
  options: cardOptions,
  colors,
  onPress,
  onToggleFavorite,
  onQuickAdd,
}: CardProps) {
  const { text, fontScaling } = useTheme();
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  // Why the product can't be added from here, as the button's word; null when it can be.
  const notForSaleLabel = beingAuctioned ? cardOptions.auctionLabel : !product.availableForSale ? cardOptions.soldOutLabel : null;
  const buttonLabel = notForSaleLabel ?? cardOptions.addToCartLabel;
  const buttonContentColor = notForSaleLabel ? colors.secondaryText : colors.primary;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderWidth: cardOptions.border ? 1 : 0,
          borderRadius: cardOptions.radius,
        },
      ]}
    >
      <View>
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={product.hasVideo ? cardOptions.playVideoLabel.split("{title}").join(product.title) : product.title}
          onPress={() => onPress(product, { playVideo: true })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          {image ? (
            <Image
              source={{ uri: sized(image, 660) }}
              style={[styles.image, { aspectRatio: cardOptions.aspect, backgroundColor: colors.lightBackground }]}
              resizeMode={cardOptions.fit}
              // Stays in memory under this URL: the product page draws it as its first frame
              // (`placeholder={{ memoryCacheKey }}`) while its own larger image loads.
              transition={0}
            />
          ) : (
            <View style={[styles.image, { aspectRatio: cardOptions.aspect, backgroundColor: colors.lightBackground }]} />
          )}
        </Pressable>
        {cardOptions.showFlag && beingAuctioned ? (
          <View pointerEvents="none" style={[styles.flag, { backgroundColor: colors.warning }]}>
            <View style={[styles.flagDot, { backgroundColor: colors.textOnPrimary }]} />
            <Text allowFontScaling={fontScaling} style={[{ color: colors.textOnPrimary }, text("body", { size: 10, weight: "700" })]}>{cardOptions.flagLabel}</Text>
          </View>
        ) : null}
        {cardOptions.showVideoBadge && product.hasVideo ? (
          <View pointerEvents="none" style={[styles.video, { backgroundColor: colors.overlay }]}>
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
            <Ionicons name={favorite ? cardOptions.favoriteSavedIcon : cardOptions.favoriteNotSavedIcon} size={22} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={product.title}
        onPress={() => onPress(product, { playVideo: false })}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={cardOptions.titleLines}
          style={[{ color: colors.title }, text("body", { size: 12.25, weight: "500" }, cardOptions.productTitleTypography)]}
        >
          {product.title}
        </Text>
        <View style={styles.priceRow}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, cardOptions.priceTypography)]}>
            {formatMoney(product.priceRange.min)}
          </Text>
          {cardOptions.showCompareAt && hasDiscount(product) && product.compareAtPriceRange ? (
            <Text
              allowFontScaling={fontScaling}
              style={[styles.strike, { color: colors.secondaryText }, text("body", { size: 12.25, weight: "500" }, cardOptions.priceTypography)]}
            >
              {formatMoney(product.compareAtPriceRange.min)}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {/* Beside the card's links, never inside one; at the card's foot, so a row's buttons line up. */}
      {cardOptions.showQuickAdd ? (
        adding ? (
          <View style={[styles.quickAdd, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={cardOptions.addingLabel} color={colors.primary} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cardOptions.addToCartAccessibilityLabel
              .split("{addToCartLabel}")
              .join(buttonLabel)
              .split("{title}")
              .join(product.title)}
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
  loading = false,
  loadingMore = false,
  error = false,
  emptyLabel = DEFAULTS.emptyLabel,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  playVideoLabel = DEFAULTS.playVideoLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  loadingMoreLabel = DEFAULTS.loadingMoreLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  showQuickAdd = false,
  addToCartLabel = DEFAULTS.addToCartLabel,
  addToCartAccessibilityLabel = DEFAULTS.addToCartAccessibilityLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  addingLabel = DEFAULTS.addingLabel,
  cartIcon = DEFAULTS.cartIcon,
  addingProductIds = [],
  flagTag = "SEARCH-BLOCKED",
  flagLabel = DEFAULTS.flagLabel,
  showFlag = true,
  showFavorites = true,
  showVideoBadge = true,
  showCompareAtPrice = true,
  columns = "2",
  titleLines = "2",
  imageAspectRatio = "1:1",
  imageFit = "cover",
  spacing,
  gap = 8,
  cardRadius = 8,
  showCardBorder = true,
  cardColor = "colors.elevated",
  accentColor = "colors.primary",
  productTitleColor = "colors.text",
  priceColor = "colors.text",
  productTitleTypography,
  priceTypography,
  onPressProduct,
  onToggleFavorite,
  onQuickAdd,
  onRetry,
  onEndReached,
  onRefresh,
  bottomInset = 0,
  refreshing = false,
  children,
}: ProductGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = useMemo<CardColors>(
    () => ({
      card: getThemeValue(cardColor),
      border: getThemeValue("colors.border"),
      lightBackground: getThemeValue("colors.surface"),
      title: getThemeValue(productTitleColor),
      price: getThemeValue(priceColor),
      secondaryText: getThemeValue("colors.muted"),
      primary: getThemeValue(accentColor),
      warning: getThemeValue("colors.warning"),
      overlay: getThemeValue("colors.overlay"),
      textOnPrimary: getThemeValue("colors.onPrimary"),
      disabledBorder: getThemeValue("colors.control"),
    }),
    [getThemeValue, cardColor, productTitleColor, priceColor, accentColor],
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
  const aspect = ASPECT[imageAspectRatio] ?? 1;
  const radius = clamp(cardRadius, 0, 16, 8);
  const lines = Math.round(clamp(titleLines, 1, 3, 2));
  const options = useMemo<CardOptions>(
    () => ({
      aspect,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius,
      border: showCardBorder,
      titleLines: lines,
      showFlag,
      showFavorites,
      showVideoBadge,
      showCompareAt: showCompareAtPrice,
      flagLabel,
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
      auctionLabel: flagLabel || DEFAULTS.flagLabel,
      addingLabel: addingLabel || DEFAULTS.addingLabel,
      cartIcon: iconOrDefault(cartIcon, DEFAULTS.cartIcon),
      productTitleTypography,
      priceTypography,
    }),
    [aspect, imageFit, radius, showCardBorder, lines, showFlag, showFavorites, showVideoBadge, showCompareAtPrice, flagLabel,
      playVideoLabel, addFavoriteLabel, removeFavoriteLabel, favoriteSavedIcon, favoriteNotSavedIcon, showQuickAdd,
      addToCartLabel, addToCartAccessibilityLabel, soldOutLabel, addingLabel, cartIcon, productTitleTypography, priceTypography],
  );
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const productsBeingAdded = useMemo(() => new Set(addingProductIds), [addingProductIds]);
  // What the list redraws its cards for: a card's own props say which of them changed.
  const favoritesAndAdding = useMemo(() => ({ favorites, productsBeingAdded }), [favorites, productsBeingAdded]);

  // Cards get callbacks with one identity for the grid's life, reading the screen's latest ones.
  const latestCallbacks = useRef({ onPressProduct, onToggleFavorite, onQuickAdd });
  latestCallbacks.current = { onPressProduct, onToggleFavorite, onQuickAdd };
  const pressProduct = useCallback(
    (product: Product, pressOptions: { playVideo: boolean }) => latestCallbacks.current.onPressProduct?.(product, pressOptions),
    [],
  );
  const toggleFavorite = useCallback((product: Product) => latestCallbacks.current.onToggleFavorite?.(product), []);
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
          beingAuctioned={item.tags.includes(flagTag)}
          adding={productsBeingAdded.has(item.id)}
          options={options}
          colors={colors}
          onPress={pressProduct}
          onToggleFavorite={toggleFavorite}
          onQuickAdd={quickAdd}
        />
      </View>
    ),
    [columnCount, left, right, top, bottom, marginTop, marginBottom, lastRow, gapBetweenCards, favorites, productsBeingAdded, flagTag,
      options, colors, pressProduct, toggleFavorite, quickAdd],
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
        <Text allowFontScaling={fontScaling} style={[{ color: colors.textOnPrimary }, text("body", { size: 14, weight: "600" })]}>{retryLabel}</Text>
      </Pressable>
    </View>
  ) : emptyLabel ? (
    <Text allowFontScaling={fontScaling} style={[styles.center, styles.state, { color: colors.secondaryText }, text("body", { size: 14 })]}>{emptyLabel}</Text>
  ) : null;

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  return (
    <FlashList
      // A new column count lays the grid out again from scratch.
      key={columnCount}
      data={products}
      numColumns={columnCount}
      keyExtractor={(product) => product.id}
      renderItem={renderItem}
      extraData={favoritesAndAdding}
      ListHeaderComponent={children ? <>{children}</> : null}
      ListEmptyComponent={
        empty ? (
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
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  // Fills the cell, which FlashList stretches to the row's tallest card.
  cell: { flex: 1 },
  card: { flex: 1, overflow: "hidden" },
  image: { width: "100%" },
  flag: {
    position: "absolute",
    left: 5.25,
    top: 5.25,
    flexDirection: "row",
    alignItems: "center",
    gap: 3.5,
    borderRadius: 999,
    paddingVertical: 3,
    paddingLeft: 6,
    paddingRight: 7,
  },
  flagDot: { width: 5, height: 5, borderRadius: 2.5 },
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
  body: { padding: 8, gap: 3.5 },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  strike: { textDecorationLine: "line-through" },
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
