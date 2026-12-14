import { Ionicons } from "@expo/vector-icons";
import { FlashList } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

/** A clip's product, ready to draw: the screen formats the price. */
export interface ClipsRailProduct {
  id: string;
  handle: string;
  title: string;
  /** Formatted by the screen ("$68.00"). None: no price line. */
  price?: string | null;
  /** The product's photo. None: the name, price and button take its room. */
  imageUrl?: string | null;
  /**
   * A product that is a page on the web, not one in the store: its button says Open, with an outward
   * arrow, and opens this page (`onOpenLink`) instead of adding to the cart.
   */
  linkUrl?: string | null;
  /** Can't be bought: the button is off and says `soldOutLabel`. */
  soldOut?: boolean;
}

/** One clip, ready to draw. */
export interface ClipsRailItem {
  id: string;
  title?: string | null;
  /** A still from the clip. None: a plain card in the placeholder colour. */
  posterUrl?: string | null;
  /** The product the clip sells (its first). None: the poster alone. */
  product?: ClipsRailProduct | null;
}

export interface ClipsRail01Props {
  llPath?: string;
  /**
   * The clips, in order: sdk-apptile-live-selling's `useClips`, each with its first product. One that
   * isn't a clip, or has no id to key its card, is skipped.
   */
  clips?: TList<ClipsRailItem>;
  /** The clips are being read: the heading and placeholder cards while there are none to show. */
  loading?: boolean;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;
  hide?: TBoolean;
  title?: TText;
  showTitle?: TBoolean;
  /** How many clips the rail shows, 3–20. Default: 10. */
  maxClips?: TNumber;
  /** The product card over each poster's foot. Default: on. */
  showProductCard?: TBoolean;
  addToCartLabel?: TText;
  /** A web-link product's button, before its outward arrow. */
  openLinkLabel?: TText;
  /** The button of a product that can't be bought, which is off. */
  soldOutLabel?: TText;
  /** For screen readers: a poster, which opens the reel. `{title}` becomes the clip's title, or its product's name. */
  posterAccessibilityLabel?: TText;
  /** For screen readers: the title of a clip with no title and no product. `{number}` becomes its place in the rail. */
  untitledClipLabel?: TText;
  /** For screen readers: the product's button. `{button}` becomes its words (Add to Cart, Open or Sold out), `{title}` the product. */
  buttonAccessibilityLabel?: TText;
  /** For screen readers: the placeholder cards while the clips load. */
  loadingLabel?: TText;
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** Card width as a share of the screen, 0.4–0.8. Default: 0.64 (250 on a 390-wide phone). */
  cardWidthFraction?: TNumber;
  /** The poster's width to height. Default: "3:5". */
  posterAspectRatio?: TAspectRatio;
  /** Poster corner radius, 0–24. Default: 16. */
  cardRadius?: TNumber;
  /** Gap between the cards, 4–24. Default: 12. */
  gap?: TNumber;
  /** Padding and margin of the heading. Default: 10.5 above and below, 14 at the left and 16 at the right. */
  headingSpacing?: TSpacing;
  /**
   * Padding and margin of the row of cards. The left and right padding are the space before the first
   * card and after the last, and scroll with the cards. Default: 16 at the left and right.
   */
  cardRowSpacing?: TSpacing;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** The product card's background. Default: see-through dark, rgba(17,17,17,0.45). */
  productCardColor?: TColor;
  /** The product's name and price. Default: white, #FFFFFF. */
  productCardTextColor?: TColor;
  /** Default: white at 30%, rgba(255,255,255,0.3). */
  productCardBorderColor?: TColor;
  /** Product card corner radius, 0–16. Default: 8. */
  productCardRadius?: TNumber;
  /** How many lines the product's name may take, 1–3. Default: 2. */
  productTitleLines?: TNumber;
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  /** Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** Button corner radius, 0–20. Default: 8. */
  buttonRadius?: TNumber;
  /** A poster: the reel of every clip, at this one. `index` is the clip's place in `clips` as given. */
  onOpenClip?: (index: number, clip: ClipsRailItem) => void;
  /** A store product's Add to Cart: the product as it was given. */
  onAddToCart?: (product: ClipsRailProduct) => void;
  /** A web-link product's Open: its `linkUrl`. */
  onOpenLink?: (url: string) => void;
}

const DEFAULTS = {
  title: "Shop the Clips",
  addToCartLabel: "Add to Cart",
  openLinkLabel: "Open",
  soldOutLabel: "Sold out",
  posterAccessibilityLabel: "Play clip: {title}",
  untitledClipLabel: "Clip {number}",
  buttonAccessibilityLabel: "{button}, {title}",
  loadingLabel: "Loading clips",
  addingLabel: "Adding to cart",
};

/** The poster's width over its height, for each shape a PM can pick. */
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}
const DEFAULT_ASPECT = 3 / 5;
/** Between two cards, unless the PM sets `gap`. */
const CARD_GAP = 12;
/** The product card's distance from the poster's left, right and bottom edges. */
const PRODUCT_CARD_INSET = 8;
/** The placeholder cards while the clips load. */
const LOADING_CARDS = 3;

const HEADING_SPACING: TSpacing = { paddingTop: 10.5, paddingRight: 16, paddingBottom: 10.5, paddingLeft: 14 };
const CARD_ROW_SPACING: TSpacing = { paddingRight: 16, paddingLeft: 16 };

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
  const asNumber = Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** The PM's words, or the default when they're empty or not words at all (a bad publish). */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words.trim() ? words : fallback);

/** Words the screen sent, trimmed, or nothing for a value that isn't words. */
const wordsOrNothing = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A template with `{name}` filled in. */
const fillIn = (template: string, name: string, value: string | number) => template.split(`{${name}}`).join(String(value));

/** A clip the rail can draw, with its place in the list the screen gave. */
interface DrawableClip {
  clip: ClipsRailItem;
  place: number;
}

/** Each clip that can be drawn: one that isn't a clip, or has no id to key its card, is skipped. */
function drawableClips(clips: TList<ClipsRailItem> | null | undefined): DrawableClip[] {
  if (!Array.isArray(clips)) return [];
  const drawable: DrawableClip[] = [];
  clips.forEach((clip: unknown, place) => {
    if (clip && typeof clip === "object" && typeof (clip as ClipsRailItem).id === "string" && (clip as ClipsRailItem).id !== "") {
      drawable.push({ clip: clip as ClipsRailItem, place });
    }
  });
  return drawable;
}

/** A clip's product, when it is one with a name to show; anything else draws no product card. */
function productOf(product: unknown): ClipsRailProduct | null {
  if (!product || typeof product !== "object") return null;
  return wordsOrNothing((product as ClipsRailProduct).title) ? (product as ClipsRailProduct) : null;
}

/** Every word a shopper sees or hears, with a cleared or bad one back at its default. */
type Words = typeof DEFAULTS;

/** The product card's look, resolved once for every card. */
interface ProductCardLook {
  background: string;
  textColor: string;
  borderColor: string;
  radius: number;
  titleLines: number;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
  buttonColor: string;
  buttonTextColor: string;
  buttonRadius: number;
}

interface ProductCardProps {
  product: ClipsRailProduct;
  adding: boolean;
  look: ProductCardLook;
  words: Words;
  onAddToCart?: (product: ClipsRailProduct) => void;
  onOpenLink?: (url: string) => void;
}

/**
 * The product card over a poster's foot: the product's photo, name and price, and its button: Add to
 * Cart, Sold out (off), or Open with an outward arrow for a product that is a web page. A spinner in
 * the button while the product is being added.
 */
function ProductCard({ product, adding, look, words, onAddToCart, onOpenLink }: ProductCardProps) {
  const { text, fontScaling } = useTheme();
  const name = wordsOrNothing(product.title);
  const price = wordsOrNothing(product.price);
  const photo = wordsOrNothing(product.imageUrl);
  const linkUrl = wordsOrNothing(product.linkUrl);
  const soldOut = !linkUrl && product.soldOut === true;
  const buttonWords = linkUrl ? words.openLinkLabel : soldOut ? words.soldOutLabel : words.addToCartLabel;
  const buttonName = fillIn(fillIn(words.buttonAccessibilityLabel, "button", buttonWords), "title", name);
  const buttonLook = { backgroundColor: look.buttonColor, borderRadius: look.buttonRadius };

  return (
    <View style={[styles.productCard, { backgroundColor: look.background, borderColor: look.borderColor, borderRadius: look.radius }]}>
      {photo ? <Image source={{ uri: photo }} resizeMode="cover" style={styles.productPhoto} /> : null}
      <View style={styles.productDetails}>
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={look.titleLines}
          style={[{ color: look.textColor }, text("body", { size: 14, weight: "600", lineHeight: 20 }, look.titleTypography)]}
        >
          {name}
        </Text>
        {price ? (
          <Text allowFontScaling={fontScaling} style={[styles.price, { color: look.textColor }, text("body", { size: 14, weight: "700" }, look.priceTypography)]}>
            {price}
          </Text>
        ) : null}
        {adding && !linkUrl ? (
          <View style={[styles.button, buttonLook]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.addingLabel} color={look.buttonTextColor} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonName}
            accessibilityState={{ disabled: soldOut }}
            disabled={soldOut}
            onPress={() => (linkUrl ? onOpenLink?.(linkUrl) : onAddToCart?.(product))}
            style={({ pressed }) => [styles.button, buttonLook, soldOut && styles.soldOut, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.buttonWords, { color: look.buttonTextColor }, text("body", { size: 12.25, weight: "700" })]}>
              {buttonWords}
            </Text>
            {linkUrl ? <Ionicons name="open-outline" size={14} color={look.buttonTextColor} /> : null}
          </Pressable>
        )}
      </View>
    </View>
  );
}

/**
 * Shoppable clips: a row of tall clip posters under a heading, each with its product's card over its
 * foot. A poster opens the reel of every clip at that one (`onOpenClip`); the card's button adds the
 * product to the cart (`onAddToCart`), or opens a product that is a web page (`onOpenLink`). While the
 * clips load and none are on screen: the heading and placeholder cards. With no clips: nothing. The
 * screen passes the clips in with their first product, its price formatted.
 */
export default function ClipsRail01({
  clips: givenClips,
  loading = false,
  addingProductIds = [],
  hide = false,
  title = DEFAULTS.title,
  showTitle = true,
  maxClips = 10,
  showProductCard = true,
  addToCartLabel = DEFAULTS.addToCartLabel,
  openLinkLabel = DEFAULTS.openLinkLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  posterAccessibilityLabel = DEFAULTS.posterAccessibilityLabel,
  untitledClipLabel = DEFAULTS.untitledClipLabel,
  buttonAccessibilityLabel = DEFAULTS.buttonAccessibilityLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  addingLabel = DEFAULTS.addingLabel,
  cardWidthFraction = 0.64,
  posterAspectRatio = "3:5",
  cardRadius = 16,
  gap = CARD_GAP,
  headingSpacing,
  cardRowSpacing,
  titleColor,
  titleTypography,
  productCardColor,
  productCardTextColor,
  productCardBorderColor,
  productCardRadius = 8,
  productTitleLines = 2,
  productTitleTypography,
  priceTypography,
  buttonColor,
  buttonTextColor,
  buttonRadius = 8,
  onOpenClip,
  onAddToCart,
  onOpenLink,
}: ClipsRail01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const drawable = useMemo(() => drawableClips(givenClips), [givenClips]);

  // After every hook, so hiding never changes the hook order.
  const visibleClips = drawable.slice(0, Math.round(clamp(maxClips, 3, 20, 10)));
  const showLoading = loading && visibleClips.length === 0;
  if (hide) return null;
  if (!showLoading && visibleClips.length === 0) return <EmptyTilePlaceholder tileName="ClipsRail01" height={280} message="Shows once the store has clips" />;

  const width = Math.round(screenWidth * clamp(cardWidthFraction, 0.4, 0.8, 0.64));
  const height = Math.round(width / (aspectOf(posterAspectRatio) ?? DEFAULT_ASPECT));
  const radius = clamp(cardRadius, 0, 24, 16);
  const gapBetweenCards = clamp(gap, 4, 24, CARD_GAP);
  const placeholder = "#F1F1F1";
  const productsBeingAdded = new Set(Array.isArray(addingProductIds) ? addingProductIds : []);
  const words: Words = {
    title: textOr(title, DEFAULTS.title),
    addToCartLabel: textOr(addToCartLabel, DEFAULTS.addToCartLabel),
    openLinkLabel: textOr(openLinkLabel, DEFAULTS.openLinkLabel),
    soldOutLabel: textOr(soldOutLabel, DEFAULTS.soldOutLabel),
    posterAccessibilityLabel: textOr(posterAccessibilityLabel, DEFAULTS.posterAccessibilityLabel),
    untitledClipLabel: textOr(untitledClipLabel, DEFAULTS.untitledClipLabel),
    buttonAccessibilityLabel: textOr(buttonAccessibilityLabel, DEFAULTS.buttonAccessibilityLabel),
    loadingLabel: textOr(loadingLabel, DEFAULTS.loadingLabel),
    addingLabel: textOr(addingLabel, DEFAULTS.addingLabel),
  };
  const productCardLook: ProductCardLook = {
    background: getThemeValue(productCardColor, "rgba(17,17,17,0.45)"),
    textColor: getThemeValue(productCardTextColor, "#FFFFFF"),
    borderColor: getThemeValue(productCardBorderColor, "rgba(255,255,255,0.3)"),
    radius: clamp(productCardRadius, 0, 16, 8),
    titleLines: Math.round(clamp(productTitleLines, 1, 3, 2)),
    titleTypography: productTitleTypography,
    priceTypography,
    buttonColor: getThemeValue(buttonColor, "colors.primary"),
    buttonTextColor: getThemeValue(buttonTextColor, "colors.onPrimary"),
    buttonRadius: clamp(buttonRadius, 0, 20, 8),
  };

  const renderCard = ({ clip, place }: DrawableClip, placeInRail: number) => {
    const product = showProductCard ? productOf(clip.product) : null;
    const poster = wordsOrNothing(clip.posterUrl);
    // What a screen reader calls the clip: its title, else its product's name, else its place.
    const clipName =
      wordsOrNothing(clip.title) || wordsOrNothing(productOf(clip.product)?.title) || fillIn(words.untitledClipLabel, "number", placeInRail);
    return (
      <View style={[styles.card, { width, height, borderRadius: radius, backgroundColor: placeholder }]}>
        {/* The poster's tap; the product card is its sibling, drawn above it, never inside it. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={fillIn(words.posterAccessibilityLabel, "title", clipName)}
          onPress={() => onOpenClip?.(place, clip)}
          style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}
        >
          {poster ? <Image source={{ uri: poster }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
        </Pressable>
        {product ? (
          <ProductCard
            product={product}
            adding={productsBeingAdded.has(product.id)}
            look={productCardLook}
            words={words}
            onAddToCart={onAddToCart}
            onOpenLink={onOpenLink}
          />
        ) : null}
      </View>
    );
  };

  const heading =
    !showTitle ? null : (
      <View style={spacingStyle(headingSpacing, HEADING_SPACING)}>
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[{ color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
        >
          {words.title}
        </Text>
      </View>
    );

  // The row's left and right padding scroll with the cards; the rest of its spacing goes around the row.
  const { paddingLeft: rowStart, paddingRight: rowEnd, ...aroundRow } = spacingStyle(cardRowSpacing, CARD_ROW_SPACING);

  return (
    <View>
      {heading}
      <View style={aroundRow}>
        {showLoading ? (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={words.loadingLabel}
            style={[styles.loadingRow, { gap: gapBetweenCards, paddingLeft: rowStart, paddingRight: rowEnd }]}
          >
            {Array.from({ length: LOADING_CARDS }, (_, index) => (
              <View key={index} style={{ width, height, borderRadius: radius, backgroundColor: placeholder }} />
            ))}
          </View>
        ) : (
          // The posters' shape is known, so the row's height is too.
          <View style={{ height }}>
            <FlashList
              horizontal
              data={visibleClips}
              keyExtractor={(item) => item.clip.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingLeft: rowStart, paddingRight: rowEnd }}
              // Each card carries the gap after it (FlashList positions items itself, so no `gap`).
              renderItem={({ item, index }) => (
                <View style={index < visibleClips.length - 1 && { paddingRight: gapBetweenCards }}>{renderCard(item, index + 1)}</View>
              )}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  pressed: { opacity: 0.85 },
  // Placeholder cards past the screen's edge are cut off, as the row's would be.
  loadingRow: { flexDirection: "row", overflow: "hidden" },
  productCard: {
    position: "absolute",
    left: PRODUCT_CARD_INSET,
    right: PRODUCT_CARD_INSET,
    bottom: PRODUCT_CARD_INSET,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 8,
    borderWidth: 1,
  },
  productPhoto: { width: 56, height: 72, borderRadius: 4 },
  productDetails: { flex: 1 },
  price: { paddingTop: 2 },
  // As tall as its spinner, so the card doesn't move while a product is being added.
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: 36,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  buttonWords: { flexShrink: 1 },
  soldOut: { opacity: 0.5 },
});
