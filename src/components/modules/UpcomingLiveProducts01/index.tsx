import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

export interface UpcomingLiveProducts01Props {
  llPath?: string;
  /** The show's products, in its order (sdk-shopify's `useProductsById(upcoming.productIds).products`). */
  products?: Product[] | null;
  /** The products are being read: placeholder cards while there are none yet. */
  loading?: boolean;
  /**
   * The show keeps its prices for the live (`useUpcomingShow(id).hidePrices`): a "Prices revealed live" chip
   * by the heading, and "Revealed live" in place of each price.
   */
  hidePrices?: boolean;
  /** The shopper's favourite products' ids (the wishlist's): their stars are filled. */
  favoriteIds?: string[] | null;
  /** A card was tapped: open its product. */
  onOpenProduct?: (product: Product) => void;
  /** A star was tapped. Without it there are no stars. */
  onToggleFavorite?: (product: Product) => void;

  hide?: TBoolean;
  /** The heading. */
  title?: TText;
  showTitle?: TBoolean;
  /** The chip by the heading while prices are kept for the live. */
  hiddenPricesChipLabel?: TText;
  /** In place of a card's price while prices are kept for the live. */
  hiddenPriceLabel?: TText;
  /** The last card when the show has more products than the grid shows: `{count}` is how many more. */
  moreProductsLabel?: TText;
  /** A star on each card's photo (only when the screen handles it). Default: on. */
  showFavorites?: TBoolean;
  /** An Ionicons name: a favourite's star. Default: `star`. */
  favoriteSavedIcon?: TText;
  /** Any other's. Default: `star-outline`. */
  favoriteNotSavedIcon?: TText;
  /** For screen readers: the star of a product that isn't a favourite. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star of a favourite. */
  removeFavoriteLabel?: TText;
  /** For screen readers: the placeholder cards while the products are read. */
  loadingLabel?: TText;

  /** The photo's height, 140–280 (default 200). */
  imageHeight?: TNumber;
  /** The photo's corners, 0–20 (default 12). */
  imageRadius?: TNumber;
  /** Between the cards, 8–24 (default 14). */
  gap?: TNumber;
  /** Padding and margin. Default: 24 above, 16 at the sides, 8 below. */
  spacing?: TSpacing;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: light pink, #FDE8EF. */
  chipColor?: TColor;
  /** Default: deep pink, #B0285A. */
  chipTextColor?: TColor;
  /** A card's product name. Default: the theme's onBackground. */
  productTitleColor?: TColor;
  productTitleTypography?: TTypography;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** "Revealed live" in place of a price. Default: the chip's words' colour. */
  hiddenPriceColor?: TColor;
  /** The star. Default: the theme's primary. */
  favoriteColor?: TColor;
  /** The circle behind the star. Default: white, #FFFFFF. */
  favoriteBackgroundColor?: TColor;
  /** The "+ 5 more on the show" card. Default: light grey, #F1F1F1. */
  moreProductsColor?: TColor;
  /** Its words. Default: the theme's onBackground. */
  moreProductsTextColor?: TColor;
}

const DEFAULTS = {
  title: "Sneak peek",
  hiddenPricesChipLabel: "Prices revealed live",
  hiddenPriceLabel: "Revealed live",
  moreProductsLabel: "+ {count} more on the show",
  favoriteSavedIcon: "star" as IconName,
  favoriteNotSavedIcon: "star-outline" as IconName,
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  loadingLabel: "Loading the show's products",
};

/** Up to this many products the grid shows them all; past it, one card fewer and a "+ n more" card. */
const MOST_CARDS = 4;
/** Placeholder cards while the products are read: one row's worth. */
const LOADING_CARDS = 2;

const SPACING: TSpacing = { paddingTop: 24, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 };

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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (name: unknown, fallback: IconName): IconName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, name) ? (name as IconName) : fallback;

/** Each product that can be drawn, once: one that isn't a product, or has no id to key it, is skipped. */
function drawableProducts(products: unknown): Product[] {
  if (!Array.isArray(products)) return [];
  const seen = new Set<string>();
  return products.filter((product): product is Product => {
    if (!product || typeof product !== "object" || typeof product.id !== "string" || !product.id || seen.has(product.id)) return false;
    seen.add(product.id);
    return true;
  });
}

/** The product's price as the store writes it, or none for a product without one. */
function priceOf(product: Product): string | null {
  const price = product.priceRange?.min;
  return price ? formatMoney(price) || null : null;
}

/** What every card shares: its size, colours and words, worked out once by the grid. */
interface CardLook {
  imageHeight: number;
  imageRadius: number;
  productTitle: string;
  price: string;
  hiddenPrice: string;
  favorite: string;
  favoriteBackground: string;
  productTitleTypography?: TTypography;
  hidePrices: boolean;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  words: {
    hiddenPriceLabel: string;
    addFavoriteLabel: string;
    removeFavoriteLabel: string;
  };
}

interface ProductCardProps {
  product: Product;
  look: CardLook;
  favorite: boolean;
  showFavorite: boolean;
  onOpenProduct?: (product: Product) => void;
  onToggleFavorite?: (product: Product) => void;
}

/**
 * One product: its photo, name and price (or "Revealed live"). The whole card opens the product; the star
 * sits on the photo beside the card's button, never inside it. No Add to Cart: §6.2 rule 15's exception
 * for an upcoming show's sneak peek, as its prices may be kept for the live.
 */
function ProductCard({ product, look, favorite, showFavorite, onOpenProduct, onToggleFavorite }: ProductCardProps) {
  const { text, fontScaling } = useTheme();
  const title = typeof product.title === "string" ? product.title : "";
  const photoUrl = product.featuredImage?.url ?? product.images?.[0]?.url ?? null;
  const price = look.hidePrices ? look.words.hiddenPriceLabel : priceOf(product);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, price].filter(Boolean).join(", ")}
        onPress={() => onOpenProduct?.(product)}
        style={({ pressed }) => [styles.cardButton, pressed && styles.pressed]}
      >
        <View style={[styles.photo, { height: look.imageHeight, borderRadius: look.imageRadius }]}>
          {photoUrl ? <Image source={{ uri: photoUrl }} resizeMode="cover" style={StyleSheet.absoluteFill} transition={0} /> : null}
        </View>
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={2}
          style={[{ color: look.productTitle }, text("body", { size: 13, lineHeight: 18 }, look.productTitleTypography)]}
        >
          {title}
        </Text>
        {price ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[{ color: look.hidePrices ? look.hiddenPrice : look.price }, text("body", { size: 12, weight: look.hidePrices ? "600" : "700", lineHeight: 16 })]}
          >
            {price}
          </Text>
        ) : null}
      </Pressable>
      {/* On the photo's top right, beside the card's button, never inside it. */}
      {showFavorite ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${favorite ? look.words.removeFavoriteLabel : look.words.addFavoriteLabel}: ${title}`}
          accessibilityState={{ selected: favorite }}
          // A 44pt target round the 36pt circle.
          hitSlop={4}
          onPress={() => onToggleFavorite?.(product)}
          style={({ pressed }) => [styles.favorite, { backgroundColor: look.favoriteBackground }, pressed && styles.pressed]}
        >
          <Ionicons name={favorite ? look.favoriteSavedIcon : look.favoriteNotSavedIcon} size={20} color={look.favorite} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * "Sneak peek": a scheduled show's products in a grid of two columns, under a heading with a "Prices
 * revealed live" chip when the show keeps its prices for the live. Each card shows the product's photo,
 * name and price (or "Revealed live") and opens the product; a star on the photo adds it to the shopper's
 * favourites. Up to 4 products show; with more, 3 and a "+ n more on the show" card. Placeholder cards
 * while the products are read; nothing at all when the show has none.
 */
export default function UpcomingLiveProducts01({
  products,
  loading = false,
  hidePrices = false,
  favoriteIds,
  onOpenProduct,
  onToggleFavorite,
  hide = false,
  title,
  showTitle = true,
  hiddenPricesChipLabel,
  hiddenPriceLabel,
  moreProductsLabel,
  showFavorites = true,
  favoriteSavedIcon,
  favoriteNotSavedIcon,
  addFavoriteLabel,
  removeFavoriteLabel,
  loadingLabel,
  imageHeight = 200,
  imageRadius = 12,
  gap = 14,
  spacing,
  titleColor,
  titleTypography,
  chipColor,
  chipTextColor,
  productTitleColor,
  productTitleTypography,
  priceColor,
  hiddenPriceColor,
  favoriteColor,
  favoriteBackgroundColor,
  moreProductsColor,
  moreProductsTextColor,
}: UpcomingLiveProducts01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hide === true) return null;

  const all = drawableProducts(products);
  const showLoading = loading === true && all.length === 0;
  if (all.length === 0 && !showLoading) return null;

  // With more than the grid holds, the last place says how many more the show has.
  const shown = all.length > MOST_CARDS ? all.slice(0, MOST_CARDS - 1) : all;
  const moreCount = all.length - shown.length;
  const pricesHidden = hidePrices === true;
  const chipInk = getThemeValue(chipTextColor, "#B0285A");
  const gapBetweenCards = clamp(gap, 8, 24, 14);
  const look: CardLook = {
    imageHeight: clamp(imageHeight, 140, 280, 200),
    imageRadius: clamp(imageRadius, 0, 20, 12),
    productTitle: getThemeValue(productTitleColor, "colors.onBackground"),
    price: getThemeValue(priceColor, "colors.onBackground"),
    hiddenPrice: getThemeValue(hiddenPriceColor, chipInk),
    favorite: getThemeValue(favoriteColor, "colors.primary"),
    favoriteBackground: getThemeValue(favoriteBackgroundColor, "#FFFFFF"),
    productTitleTypography,
    hidePrices: pricesHidden,
    favoriteSavedIcon: iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon),
    favoriteNotSavedIcon: iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon),
    words: {
      hiddenPriceLabel: textOr(hiddenPriceLabel, DEFAULTS.hiddenPriceLabel),
      addFavoriteLabel: textOr(addFavoriteLabel, DEFAULTS.addFavoriteLabel),
      removeFavoriteLabel: textOr(removeFavoriteLabel, DEFAULTS.removeFavoriteLabel),
    },
  };
  const favorites = new Set(Array.isArray(favoriteIds) ? favoriteIds : []);
  const starsShown = showFavorites !== false && !!onToggleFavorite;
  const titleShown = showTitle !== false;
  // Two to a row: each place is half the row, padded by half the gap, and the row reaches out by as much,
  // so the outer cards line up with the heading and the gap between them is whole.
  const grid = { marginHorizontal: -gapBetweenCards / 2, rowGap: gapBetweenCards };
  const place = { paddingHorizontal: gapBetweenCards / 2 };

  return (
    <View style={[styles.section, spacingStyle(spacing, SPACING)]}>
      {titleShown || pricesHidden ? (
        <View style={styles.heading}>
          {titleShown ? (
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              style={[styles.title, { color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 18, weight: "700", lineHeight: 24 }, titleTypography)]}
            >
              {textOr(title, DEFAULTS.title)}
            </Text>
          ) : null}
          {pricesHidden ? (
            <View style={[styles.chip, { backgroundColor: getThemeValue(chipColor, "#FDE8EF") }]}>
              <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: chipInk }, text("caption", { size: 12, weight: "600", lineHeight: 16 })]}>
                {textOr(hiddenPricesChipLabel, DEFAULTS.hiddenPricesChipLabel)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {showLoading ? (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)} style={[styles.grid, grid]}>
          {Array.from({ length: LOADING_CARDS }, (_, index) => (
            <View key={index} style={[styles.place, place]}>
              <View style={[styles.photo, { height: look.imageHeight, borderRadius: look.imageRadius }]} />
              <View style={styles.placeholderLine} />
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.grid, grid]}>
          {shown.map((product) => (
            <View key={product.id} style={[styles.place, place]}>
              <ProductCard
                product={product}
                look={look}
                favorite={favorites.has(product.id)}
                showFavorite={starsShown}
                onOpenProduct={onOpenProduct}
                onToggleFavorite={onToggleFavorite}
              />
            </View>
          ))}
          {moreCount > 0 ? (
            <View style={[styles.place, place]}>
              <View
                style={[styles.more, { height: look.imageHeight, borderRadius: look.imageRadius, backgroundColor: getThemeValue(moreProductsColor, "#F1F1F1") }]}
              >
                <Text
                  allowFontScaling={fontScaling}
                  style={[styles.moreWords, { color: getThemeValue(moreProductsTextColor, "colors.onBackground") }, text("body", { size: 14, weight: "600", lineHeight: 20 })]}
                >
                  {textOr(moreProductsLabel, DEFAULTS.moreProductsLabel).split("{count}").join(String(moreCount))}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 14 },
  heading: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 },
  title: { flexShrink: 1 },
  chip: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  place: { width: "50%" },
  cardButton: { gap: 4 },
  photo: { width: "100%", overflow: "hidden", backgroundColor: "#F1F1F1", marginBottom: 4 },
  pressed: { opacity: 0.85 },
  // 8 in from the photo's top right.
  favorite: { position: "absolute", top: 8, right: 8, width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  more: { alignItems: "center", justifyContent: "center", padding: 12 },
  moreWords: { textAlign: "center" },
  placeholderLine: { width: "70%", height: 14, borderRadius: 4, backgroundColor: "#F1F1F1", marginTop: 4 },
});
