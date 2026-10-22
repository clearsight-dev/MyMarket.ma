import { Ionicons } from "@expo/vector-icons";
import { formatMoney, type Money, type StandaloneVariant, type WaitlistAction, type WaitlistPageItem } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image, usePrefetchImages } from "@tiledev/react-native-performant-image";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { SuccessSheet } from "./SuccessSheet";

/** One waited-on size as its card draws it: built by `cardOf` from sdk-shopify's `WaitlistPageItem`. */
interface WaitlistCard {
  /** The size as the screen passed it: what every callback receives. */
  item: WaitlistPageItem;
  /** The variant's id: the card's key. */
  id: string;
  /** The product's id, for the star (`favoriteIds`). */
  productId: string;
  /** The product's title. */
  title: string;
  /** "Blue / S". Hidden when it is Shopify's placeholder, "Default Title". */
  variantTitle: string;
  /** The price as the shopper reads it, "$58.00"; empty for one that can't be read. */
  price: string;
  /** The photo's URL as the card loads it (`cardPhotoOf`); none for a size and product with no photo. */
  photoUrl: string | null;
  hasVideo: boolean;
  /** "Jul 27, 2026"; empty for an entry an earlier app stored without a date, or one that can't be read. */
  addedOn: string;
  /**
   * What the card offers (sdk-shopify's `waitlistActionFor`): pre-order it, add it now it's back, say the
   * cart already holds every unit, say its product is being auctioned (`blocked`: it can't be bought from
   * here, decided 2026-10-06, Head of Engineering), or wait. The flag on the photo says which; the button
   * is only for the first two.
   */
  action: WaitlistAction;
  /** A cart write for this card is in flight: a spinner on its button, and no second tap. */
  busy: boolean;
}

export interface WaitlistGrid01Props {
  llPath?: string;
  /** The screen is showing its empty state instead. Nothing renders, children included. */
  hidden?: boolean;
  /**
   * The sizes to draw, a card each: sdk-shopify's `WaitlistPageItem`s, ready ones first
   * (`useWaitlistPage().items`, the shopper's filters applied). The tile formats the price and date.
   */
  items?: TList<WaitlistPageItem>;
  /**
   * The products the shopper starred, by id (`useWishlist().ids`): a card is a favourite when its
   * size's product is here.
   */
  favoriteIds?: TList<string>;
  /**
   * Send every card's photo to the image cache as soon as the list has it, scrolled to or not, so a
   * list kept on the device draws its photos offline too. Default: false.
   */
  prefetchPhotos?: boolean;
  loading?: boolean;
  error?: boolean;
  errorLabel?: TText;
  retryLabel?: TText;
  /** The shopper's filters leave nothing to show: the grid says so, under its children. */
  noMatch?: boolean;
  noMatchLabel?: TText;

  /** `{date}` becomes the date the size was added. */
  addedOnLabel?: TText;
  /** The pre-order button. */
  preorderLabel?: TText;
  /** The button on a size back in stock. */
  addToCartLabel?: TText;
  /** The flag on a size still sold out. */
  waitingLabel?: TText;
  /** When the shopper's cart already holds every unit: the flag, and the greyed button. */
  inCartLabel?: TText;
  /** The flag when the product is being auctioned (no button). Cleared, the tile's own words show. */
  auctionedLabel?: TText;
  /** The flag on a size open for pre-order. */
  preorderFlagLabel?: TText;
  /** The flag on a size back in stock. */
  backInStockFlagLabel?: TText;
  /** `{title}` becomes the product. For screen readers. */
  removeLabel?: TText;
  /** For screen readers: a photo that plays a video. `{title}` becomes the product. */
  playVideoLabel?: TText;
  /** For screen readers: the star on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star on a favourite. */
  removeFavoriteLabel?: TText;
  /** For screen readers: the spinner while the waitlist loads. */
  loadingLabel?: TText;
  showFavorites?: TBoolean;
  showVideoBadge?: TBoolean;
  /** The flag on each photo saying where the size stands. Being auctioned shows whatever this says. */
  showStatusFlag?: TBoolean;
  showRemove?: TBoolean;
  showVariant?: TBoolean;
  showAddedOn?: TBoolean;
  /**
   * How each card is laid out. `compact` (the default, the C6 card of 2026-10-08): the title; the price
   * and the size on one line with the bin; a button only when there's something to do. `band`: the bin
   * beside the title; the price, the size and the date each on a line of their own; and a 50-point band
   * across the card's foot that always says what to do or where the size stands: Pre-order Now and
   * Add to Cart to tap, In your cart greyed, Waiting for restock or Being auctioned in words.
   */
  cardLayout?: TEnum<"compact" | "band">;
  columns?: TEnum<"1" | "2">;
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
  /** Card corner radius, 0–24. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  /** Default: the theme's background. */
  cardColor?: TColor;
  /**
   * The card's outline, while Show Card Border is on. Default: light grey, #E2E2E2. Only the card's frame:
   * the sheet's lines keep their own grey (2026-10-22, ENG-940: Amore's faint #E4E3E3).
   */
  cardBorderColor?: TColor;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The size and colour beside or under the price, and the date the size was added. Default: grey, #707070. */
  detailsColor?: TColor;
  /** The pre-order and Add to Cart button. Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** The greyed button on a size the cart already holds. Default: soft grey, #F1F1F1. */
  inCartButtonColor?: TColor;
  /** Default: grey, #707070. */
  inCartButtonTextColor?: TColor;
  /** The flag on a size you can buy now: Pre-order, Back in stock. Default: the theme's primary. */
  readyFlagColor?: TColor;
  /** Default: the theme's onPrimary. */
  readyFlagTextColor?: TColor;
  /** The flag on a size still waiting, or already in the cart. Default: the theme's background. */
  plainFlagColor?: TColor;
  /** Default: grey, #707070. */
  plainFlagTextColor?: TColor;
  /** Default: the theme's primary. */
  starColor?: TColor;
  /**
   * A colour inside the star's outline on a product that isn't a favourite yet, so the photo doesn't
   * show through it: the favourite icon's filled shape, drawn under the outline. Empty (the default):
   * no fill.
   */
  favoriteFillColor?: TColor;
  /** The star on a favourite. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteSavedIcon?: TText;
  /** The star on a product that isn't a favourite yet. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteNotSavedIcon?: TText;
  /** Default: grey, #707070. */
  removeColor?: TColor;
  titleTypography?: TTypography;
  priceTypography?: TTypography;

  /** `playVideo` is true when the photo (not the text) was tapped. Each callback gets the card's `WaitlistPageItem`. */
  onPressItem?: (item: WaitlistPageItem, options: { playVideo: boolean }) => void;
  onToggleFavorite?: (item: WaitlistPageItem) => void;
  onRemove?: (item: WaitlistPageItem) => void;
  onPreorder?: (item: WaitlistPageItem) => void;
  onAddToCart?: (item: WaitlistPageItem) => void;
  onRetry?: () => void;
  /**
   * Tiles that scroll above the cards (the list's heading). The grid is the screen's scroller, so
   * what scrolls with it has to be inside it: the documented exception to "no tile inside a tile".
   * JSX children, which the dashboard's Layers tree reads.
   */
  children?: ReactNode;

  /**
   * The size whose add just landed (`useWaitlistPage().justAdded`): the "Success!" sheet shows it while
   * this isn't null, with its product's title, its price and the card's photo (part of the grid: §6.2
   * rule 13).
   */
  addedVariant?: StandaloneVariant | null;
  /** Checkout is opening: spinner on that button, and both actions wait. */
  checkingOut?: boolean;
  /** Bottom safe-area inset, for the sheet (a Modal has none of its own). */
  bottomInset?: number;
  onCloseSheet?: () => void;
  onCheckout?: () => void;
  sheetHeading?: TText;
  checkoutLabel?: TText;
  continueLabel?: TText;
  closeLabel?: TText;
  /** Default: white, #FFFFFF. */
  sheetBackgroundColor?: TColor;
  /** The "Success!" sheet's heading, and the added line's title and price. Default: the theme's onBackground. */
  sheetTextColor?: TColor;
  /** Default: a light see-through dark, rgba(0,0,0,0.2). */
  sheetBackdropColor?: TColor;
  /** Default: the theme's primary. */
  sheetAccentColor?: TColor;
  /** Proceed to Checkout's words and spinner, on the accent's fill. Default: the theme's onPrimary. */
  sheetButtonTextColor?: TColor;
  sheetHeadingTypography?: TTypography;
  /** Sheet corner radius, 0–24. */
  sheetRadius?: TNumber;
  /** Sheet photo corner radius, 0–16. */
  thumbRadius?: TNumber;
}

const DEFAULTS = {
  addedOnLabel: "Added on {date}",
  preorderLabel: "Pre-order Now",
  addToCartLabel: "Add to Cart",
  waitingLabel: "Waiting for restock",
  inCartLabel: "In your cart",
  auctionedLabel: "Being auctioned",
  preorderFlagLabel: "Pre-order",
  backInStockFlagLabel: "Back in stock",
  removeLabel: "Remove {title} from waitlist",
  playVideoLabel: "{title}, play video",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  errorLabel: "Couldn't load your waitlist",
  retryLabel: "Retry",
  noMatchLabel: "Nothing on your waitlist matches these filters.",
  loadingLabel: "Loading your waitlist",
  sheetHeading: "Success!",
  checkoutLabel: "Proceed to Checkout",
  continueLabel: "Continue Shopping",
  closeLabel: "Close",
  favoriteSavedIcon: "star",
  favoriteNotSavedIcon: "star-outline",
};

type IconName = keyof typeof Ionicons.glyphMap;

/** Shopify's title for a product with no real options: never worth showing. */
const DEFAULT_VARIANT_TITLE = "Default Title";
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

/** An already-sized Shopify URL (`photo_660x.jpg`, from the SDK's imageTransform) is used as is. */
const SIZE_SUFFIX = /_\d*x\d*(@\dx)?(_crop_[a-z]+)?\.[a-z0-9]+(\?|$)/i;
function sized(url: string, width: number) {
  if (SIZE_SUFFIX.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

/** The width a card's photo is asked for. */
const CARD_PHOTO_WIDTH = 660;

/**
 * The photo a card loads for a size, and the "Success!" sheet with it: the size's own, else its
 * product's, at the card's width. None when neither has one.
 */
function cardPhotoOf(variant: StandaloneVariant | null | undefined): string | null {
  const url = variant?.image?.url ?? variant?.product?.featuredImage?.url;
  return typeof url === "string" && url ? sized(url, CARD_PHOTO_WIDTH) : null;
}

/** A price as the shopper reads it ("$58.00"); empty for one that can't be read, never "$NaN". */
function priceText(money: Money | null | undefined): string {
  if (!money || typeof money.amount !== "string" || !Number.isFinite(Number(money.amount))) return "";
  return formatMoney(money);
}

/** "Sep 24, 2026", in the phone's time zone. */
const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** When the shopper joined, as the card says it; empty for 0 (an earlier app's entry) or a date that can't be read. */
function addedOnText(addedAt: unknown): string {
  if (typeof addedAt !== "number" || !Number.isFinite(addedAt) || addedAt <= 0) return "";
  try {
    return SHORT_DATE.format(addedAt);
  } catch {
    // Past the dates a calendar can hold.
    return "";
  }
}

/** A size as its card draws it, from sdk-shopify's waitlist page: the price formatted, the date written out. */
function cardOf(item: WaitlistPageItem): WaitlistCard {
  const { variant } = item;
  return {
    item,
    id: item.id,
    productId: variant.product.id,
    title: typeof variant.product.title === "string" ? variant.product.title : "",
    variantTitle: typeof variant.title === "string" ? variant.title : "",
    price: priceText(variant.price),
    photoUrl: cardPhotoOf(variant),
    hasVideo: variant.product.hasVideo === true,
    addedOn: addedOnText(item.addedAt),
    action: item.action,
    busy: item.busy === true,
  };
}

/** Each size that can be drawn: one without an id or its variant's product is left out, never a crash. */
function cardsOf(items: TList<WaitlistPageItem> | null | undefined): WaitlistCard[] {
  return (Array.isArray(items) ? items : []).flatMap((item) =>
    typeof item?.id === "string" && item.variant?.product && typeof item.variant.product.id === "string" ? [cardOf(item)] : [],
  );
}

/** What `usePrefetchImages` gets while the grid isn't prefetching: one empty list, so nothing runs again. */
const NO_PHOTOS: string[] = [];
/** No favourites: one list, so the cards aren't drawn again for a new empty one each time. */
const NO_FAVORITES: string[] = [];

/**
 * Cell padding that gives every card the same width: the edges' padding on the outer cells, `between`
 * across each inner seam, and the same total on every cell. Depends on the column only.
 */
function cellPadding(column: number, columnCount: number, left: number, right: number, gapBetweenCards: number, top: number, bottom: number) {
  const share = (left + right + (columnCount - 1) * gapBetweenCards) / columnCount;
  const paddingLeft = left - column * (share - gapBetweenCards);
  return { paddingLeft, paddingRight: share - paddingLeft, paddingTop: top, paddingBottom: bottom };
}

interface CardOptions {
  /** `compact`, or `band`: see `cardLayout`. */
  layout: "compact" | "band";
  aspect: number;
  fit: "cover" | "contain";
  radius: number;
  border: boolean;
  showFavorites: boolean;
  showVideoBadge: boolean;
  showStatusFlag: boolean;
  showRemove: boolean;
  showVariant: boolean;
  showAddedOn: boolean;
  /** The star's icons, each one Ionicons has. */
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  /** The cards' words (the sheet has its own). */
  labels: Omit<typeof DEFAULTS, "sheetHeading" | "checkoutLabel" | "continueLabel" | "closeLabel" | "favoriteSavedIcon" | "favoriteNotSavedIcon" | "noMatchLabel">;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
}

type CardColors = Record<
  | "card" | "cardBorder" | "border" | "lightBackground" | "title" | "price" | "details" | "button" | "buttonText" | "inCartButton" | "inCartButtonText"
  | "readyFlag" | "readyFlagText" | "plainFlag" | "plainFlagText" | "auctionFlag" | "auctionFlagText" | "star" | "remove" | "overlay" | "textOnOverlay"
  // Inside the star's outline; empty for none.
  | "favoriteFill",
  string
>;

interface CardProps {
  card: WaitlistCard;
  /** Its product is one the shopper starred. */
  favorite: boolean;
  options: CardOptions;
  colors: CardColors;
  onPress: (item: WaitlistPageItem, options: { playVideo: boolean }) => void;
  onToggleFavorite: (item: WaitlistPageItem) => void;
  onRemove: (item: WaitlistPageItem) => void;
  onAction: (card: WaitlistCard) => void;
}

/**
 * The flag's words and look for a card, or none (the PM hid the flags). Being auctioned always shows on
 * a compact card, which has no button to say why; a banded card's band says it.
 */
function flagOf(card: WaitlistCard, options: CardOptions, colors: CardColors): { words: string; color: string; textColor: string } | null {
  const { labels } = options;
  const auctionFlag = { words: labels.auctionedLabel, color: colors.auctionFlag, textColor: colors.auctionFlagText };
  if (card.action === "blocked" && options.layout === "compact") return auctionFlag;
  if (!options.showStatusFlag) return null;
  if (card.action === "blocked") return auctionFlag;
  if (card.action === "preorder") return { words: labels.preorderFlagLabel, color: colors.readyFlag, textColor: colors.readyFlagText };
  if (card.action === "addToCart") return { words: labels.backInStockFlagLabel, color: colors.readyFlag, textColor: colors.readyFlagText };
  if (card.action === "inCart") return { words: labels.inCartLabel, color: colors.plainFlag, textColor: colors.plainFlagText };
  return { words: labels.waitingLabel, color: colors.plainFlag, textColor: colors.plainFlagText };
}

/**
 * The waitlist card, the Favorites card's shape (decided 2026-10-08, Head of Engineering, "C6"): the
 * photo with a flag saying where the size stands, the star and the video badge; the title; the price
 * and the size on one line, with the bin; then a button only when there's something to do: pre-order
 * it, add it now it's back, or a greyed "In your cart". Every control is a sibling of the photo's
 * link, never inside it, so each stays reachable to screen readers.
 *
 * The `band` layout (2026-10-14) is the earlier waitlist card: the bin beside the title, a line each for
 * the price, the size and the date, and a band across the card's foot that always says something.
 */
const Card = memo(function Card({ card, favorite, options: cardOptions, colors, onPress, onToggleFavorite, onRemove, onAction }: CardProps) {
  const { text, fontScaling } = useTheme();
  const band = cardOptions.layout === "band";
  const showVariant = cardOptions.showVariant && !!card.variantTitle && card.variantTitle !== DEFAULT_VARIANT_TITLE;
  const label = card.action === "preorder" ? cardOptions.labels.preorderLabel : cardOptions.labels.addToCartLabel;
  const flag = flagOf(card, cardOptions, colors);
  // Inside a border the words keep off it; without one they line up with the photo's edges.
  const inset = cardOptions.border ? 10 : 0;
  // The button: a band across the card's foot, or a rounded button inside the card's edges.
  const buttonShape = band ? styles.band : [styles.button, { marginHorizontal: inset, marginBottom: inset }];
  // The star's fill sits under the outline of a product that isn't a favourite yet; a favourite's icon is filled already.
  const starFilled = !!colors.favoriteFill && !favorite;
  const titleLink = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={card.title}
      onPress={() => onPress(card.item, { playVideo: false })}
      style={({ pressed }) => [band && styles.titleBesideBin, pressed && styles.pressed]}
    >
      <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 14, lineHeight: 19 }, cardOptions.titleTypography)]}>
        {card.title}
      </Text>
    </Pressable>
  );
  const bin = cardOptions.showRemove ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={cardOptions.labels.removeLabel.split("{title}").join(card.title)}
      hitSlop={12}
      onPress={() => onRemove(card.item)}
      style={({ pressed }) => pressed && styles.pressedSoft}
    >
      <Ionicons name="trash-outline" size={band ? 20 : 18} color={colors.remove} />
    </Pressable>
  ) : null;
  const addedOn =
    cardOptions.showAddedOn && card.addedOn ? (
      <Text allowFontScaling={fontScaling} style={[{ color: colors.details }, text("body", { size: 12 })]}>
        {cardOptions.labels.addedOnLabel.split("{date}").join(card.addedOn)}
      </Text>
    ) : null;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: cardOptions.border ? 1 : 0, borderRadius: cardOptions.radius },
      ]}
    >
      <View>
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={card.hasVideo ? cardOptions.labels.playVideoLabel.split("{title}").join(card.title) : card.title}
          onPress={() => onPress(card.item, { playVideo: true })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          {card.photoUrl ? (
            <Image
              source={{ uri: card.photoUrl }}
              style={[styles.image, { aspectRatio: cardOptions.aspect, backgroundColor: colors.lightBackground }]}
              resizeMode={cardOptions.fit}
              transition={0}
            />
          ) : (
            <View style={[styles.image, { aspectRatio: cardOptions.aspect, backgroundColor: colors.lightBackground }]} />
          )}
        </Pressable>
        {flag ? (
          <View pointerEvents="none" style={[styles.flag, { backgroundColor: flag.color }]}>
            <View style={[styles.flagDot, { backgroundColor: flag.textColor }]} />
            <Text allowFontScaling={fontScaling} style={[styles.flagLabel, { color: flag.textColor }, text("body", { size: 10, weight: "700" })]}>
              {flag.words}
            </Text>
          </View>
        ) : null}
        {cardOptions.showVideoBadge && card.hasVideo ? (
          <View pointerEvents="none" style={[styles.video, { backgroundColor: colors.overlay }]}>
            <Ionicons name="play" size={16} color={colors.textOnOverlay} />
          </View>
        ) : null}
        {cardOptions.showFavorites ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? cardOptions.labels.removeFavoriteLabel : cardOptions.labels.addFavoriteLabel}
            accessibilityState={{ selected: favorite }}
            hitSlop={8}
            onPress={() => onToggleFavorite(card.item)}
            style={styles.favorite}
          >
            {starFilled ? <Ionicons name={cardOptions.favoriteSavedIcon} size={22} color={colors.favoriteFill} /> : null}
            <Ionicons
              name={favorite ? cardOptions.favoriteSavedIcon : cardOptions.favoriteNotSavedIcon}
              size={22}
              color={colors.star}
              style={starFilled ? styles.overFill : undefined}
            />
          </Pressable>
        ) : null}
      </View>

      {band ? (
        <View style={[styles.body, styles.bandBody]}>
          <View style={styles.titleRow}>
            {titleLink}
            {bin}
          </View>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.price }, text("body", { size: 14, weight: "600" }, cardOptions.priceTypography)]}>
            {card.price}
          </Text>
          {showVariant ? (
            <Text allowFontScaling={fontScaling} style={[{ color: colors.details }, text("body", { size: 12.5 })]}>
              {card.variantTitle}
            </Text>
          ) : null}
          {addedOn}
        </View>
      ) : (
        <View style={[styles.body, { paddingHorizontal: inset }]}>
          {titleLink}
          <View style={styles.priceRow}>
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.price, { color: colors.price }, text("body", { size: 14, weight: "600" }, cardOptions.priceTypography)]}>
              {card.price}
              {showVariant ? (
                <Text allowFontScaling={fontScaling} style={[{ color: colors.details }, text("body", { size: 12.5 })]}>
                  {` · ${card.variantTitle}`}
                </Text>
              ) : null}
            </Text>
            {bin}
          </View>
          {addedOn}
        </View>
      )}

      {card.action === "preorder" || card.action === "addToCart" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: card.busy, busy: card.busy }}
          disabled={card.busy}
          onPress={() => onAction(card)}
          style={({ pressed }) => [buttonShape, { backgroundColor: colors.button }, card.busy && styles.busy, pressed && styles.pressed]}
        >
          {card.busy ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.buttonText }, text("body", { size: 13.5, weight: "600" })]}>{label}</Text>
          )}
        </Pressable>
      ) : card.action === "inCart" ? (
        // Greyed: the cart already holds every unit, so there's nothing more to add (decided 2026-10-08).
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={cardOptions.labels.inCartLabel}
          accessibilityState={{ disabled: true }}
          style={[buttonShape, { backgroundColor: colors.inCartButton }]}
        >
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.inCartButtonText }, text("body", { size: 13.5 })]}>
            {cardOptions.labels.inCartLabel}
          </Text>
        </View>
      ) : band ? (
        // Words, not a button: the band always says where the size stands.
        <View style={[styles.band, { backgroundColor: colors.inCartButton }]}>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.inCartButtonText }, text("body", { size: 13.5 })]}>
            {card.action === "blocked" ? cardOptions.labels.auctionedLabel : cardOptions.labels.waitingLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
});

/**
 * The waitlist's grid, and only that: one card per size waited on, with the loading and error
 * states, and a line when the shopper's filters leave nothing (the filters are WaitlistHeader01's). A FlashList, the screen's scroller, so a long waitlist costs about one screen of cards; the
 * list's heading scrolls above the cards as its child. The screen passes sdk-shopify's waitlist page in
 * (`useWaitlistPage`); the tile formats each size's price and date.
 */
export default function WaitlistGrid01({
  hidden = false,
  items = [],
  favoriteIds = NO_FAVORITES,
  prefetchPhotos = false,
  loading = false,
  error = false,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  noMatch = false,
  noMatchLabel = DEFAULTS.noMatchLabel,
  addedOnLabel = DEFAULTS.addedOnLabel,
  preorderLabel = DEFAULTS.preorderLabel,
  addToCartLabel = DEFAULTS.addToCartLabel,
  waitingLabel = DEFAULTS.waitingLabel,
  inCartLabel = DEFAULTS.inCartLabel,
  auctionedLabel,
  preorderFlagLabel = DEFAULTS.preorderFlagLabel,
  backInStockFlagLabel = DEFAULTS.backInStockFlagLabel,
  removeLabel = DEFAULTS.removeLabel,
  playVideoLabel = DEFAULTS.playVideoLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  showFavorites = true,
  showVideoBadge = true,
  showStatusFlag = true,
  showRemove = true,
  showVariant = true,
  // The C6 card (2026-10-08) is the Favorites card: square photo, no border, no date unless asked.
  showAddedOn = false,
  cardLayout = "compact",
  columns = "2",
  imageAspectRatio = "1:1",
  imageFit = "cover",
  spacing,
  gap = 8,
  cardRadius = 0,
  showCardBorder = false,
  cardColor,
  cardBorderColor,
  titleColor,
  priceColor,
  detailsColor,
  buttonColor,
  buttonTextColor,
  inCartButtonColor,
  inCartButtonTextColor,
  readyFlagColor,
  readyFlagTextColor,
  plainFlagColor,
  plainFlagTextColor,
  starColor,
  favoriteFillColor,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  removeColor,
  titleTypography,
  priceTypography,
  onPressItem,
  onToggleFavorite,
  onRemove,
  onPreorder,
  onAddToCart,
  onRetry,
  children,
  addedVariant = null,
  checkingOut = false,
  bottomInset = 16,
  onCloseSheet,
  onCheckout,
  sheetHeading = DEFAULTS.sheetHeading,
  checkoutLabel = DEFAULTS.checkoutLabel,
  continueLabel = DEFAULTS.continueLabel,
  closeLabel = DEFAULTS.closeLabel,
  sheetBackgroundColor,
  sheetTextColor,
  sheetBackdropColor,
  sheetAccentColor,
  sheetButtonTextColor,
  sheetHeadingTypography,
  sheetRadius,
  thumbRadius,
}: WaitlistGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = useMemo<CardColors>(
    () => ({
      card: getThemeValue(cardColor, "colors.background"),
      cardBorder: getThemeValue(cardBorderColor, "#E2E2E2"),
      border: "#E2E2E2",
      lightBackground: "#F1F1F1",
      title: getThemeValue(titleColor, "colors.onBackground"),
      price: getThemeValue(priceColor, "colors.onBackground"),
      details: getThemeValue(detailsColor, "#707070"),
      button: getThemeValue(buttonColor, "colors.primary"),
      buttonText: getThemeValue(buttonTextColor, "colors.onPrimary"),
      inCartButton: getThemeValue(inCartButtonColor, "#F1F1F1"),
      inCartButtonText: getThemeValue(inCartButtonTextColor, "#707070"),
      readyFlag: getThemeValue(readyFlagColor, "colors.primary"),
      readyFlagText: getThemeValue(readyFlagTextColor, "colors.onPrimary"),
      plainFlag: getThemeValue(plainFlagColor, "colors.background"),
      plainFlagText: getThemeValue(plainFlagTextColor, "#707070"),
      // The product card's "Being auctioned" flag (ProductGrid01): the same look for the same news.
      auctionFlag: "#111111",
      auctionFlagText: getThemeValue("colors.onPrimary"),
      star: getThemeValue(starColor, "colors.primary"),
      remove: getThemeValue(removeColor, "#707070"),
      overlay: "#111111",
      textOnOverlay: getThemeValue("colors.onPrimary"),
      // Only a colour the PM set: anything else (empty, a bad publish that isn't words) is no fill.
      favoriteFill: getThemeValue(favoriteFillColor),
    }),
    [getThemeValue, cardColor, cardBorderColor, titleColor, priceColor, detailsColor, buttonColor, buttonTextColor, inCartButtonColor, inCartButtonTextColor,
      readyFlagColor, readyFlagTextColor, plainFlagColor, plainFlagTextColor, starColor, removeColor, favoriteFillColor],
  );
  const columnCount = columns === "1" ? 1 : 2;
  const gridSpacing = spacingStyle(spacing, SPACING);
  const left = (gridSpacing.paddingLeft ?? 0) + (gridSpacing.marginLeft ?? 0);
  const right = (gridSpacing.paddingRight ?? 0) + (gridSpacing.marginRight ?? 0);
  const top = gridSpacing.paddingTop ?? 0;
  const bottom = gridSpacing.paddingBottom ?? 0;
  // The tiles in `children` scroll in the same list and have their own spacing, so the grid's margins
  // go on the cards: the edges' on every cell, the top's on the first row, the bottom's on the last.
  const marginTop = gridSpacing.marginTop ?? 0;
  const marginBottom = gridSpacing.marginBottom ?? 0;
  const cards = useMemo(() => cardsOf(items), [items]);
  const favorites = useMemo(() => new Set(Array.isArray(favoriteIds) ? favoriteIds : []), [favoriteIds]);
  // Every card's photo, exactly as the card loads it, to the image cache: a new list only when the items change.
  usePrefetchImages(
    useMemo(() => (prefetchPhotos === true ? cards.flatMap((card) => (card.photoUrl ? [card.photoUrl] : [])) : NO_PHOTOS), [prefetchPhotos, cards]),
  );
  const lastRow = Math.floor(Math.max(cards.length - 1, 0) / columnCount) * columnCount;
  const gapBetweenCards = clamp(gap, 4, 16, 8);
  const options = useMemo<CardOptions>(
    () => ({
      // Anything but "band" (a bad publish included) is the compact card.
      layout: cardLayout === "band" ? "band" : "compact",
      aspect: aspectOf(imageAspectRatio) ?? 1 / 1,
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius: clamp(cardRadius, 0, 24, 0),
      border: showCardBorder === true,
      showFavorites,
      showVideoBadge,
      showStatusFlag: showStatusFlag !== false,
      showRemove,
      showVariant,
      showAddedOn,
      favoriteSavedIcon: (typeof favoriteSavedIcon === "string" && favoriteSavedIcon in Ionicons.glyphMap
        ? favoriteSavedIcon
        : DEFAULTS.favoriteSavedIcon) as IconName,
      favoriteNotSavedIcon: (typeof favoriteNotSavedIcon === "string" && favoriteNotSavedIcon in Ionicons.glyphMap
        ? favoriteNotSavedIcon
        : DEFAULTS.favoriteNotSavedIcon) as IconName,
      labels: {
        addedOnLabel,
        preorderLabel,
        addToCartLabel,
        waitingLabel,
        inCartLabel,
        // A cleared field, or a bad publish that isn't words, shows the tile's own: the card always says why.
        auctionedLabel: typeof auctionedLabel === "string" && auctionedLabel.trim() !== "" ? auctionedLabel : DEFAULTS.auctionedLabel,
        preorderFlagLabel,
        backInStockFlagLabel,
        removeLabel,
        playVideoLabel,
        addFavoriteLabel,
        removeFavoriteLabel,
        errorLabel,
        retryLabel,
        loadingLabel,
      },
      titleTypography,
      priceTypography,
    }),
    [cardLayout, imageAspectRatio, imageFit, cardRadius, showCardBorder, showFavorites, showVideoBadge, showStatusFlag, showRemove, showVariant, showAddedOn,
      favoriteSavedIcon, favoriteNotSavedIcon, addedOnLabel, preorderLabel, addToCartLabel, waitingLabel, inCartLabel, auctionedLabel,
      preorderFlagLabel, backInStockFlagLabel, removeLabel, playVideoLabel, addFavoriteLabel, removeFavoriteLabel,
      errorLabel, retryLabel, loadingLabel, titleTypography, priceTypography],
  );

  // Cards get callbacks with one identity for the grid's life, reading the screen's latest ones.
  const latestCallbacks = useRef({ onPressItem, onToggleFavorite, onRemove, onPreorder, onAddToCart });
  latestCallbacks.current = { onPressItem, onToggleFavorite, onRemove, onPreorder, onAddToCart };
  const press = useCallback((item: WaitlistPageItem, pressOptions: { playVideo: boolean }) => latestCallbacks.current.onPressItem?.(item, pressOptions), []);
  const favorite = useCallback((item: WaitlistPageItem) => latestCallbacks.current.onToggleFavorite?.(item), []);
  const remove = useCallback((item: WaitlistPageItem) => latestCallbacks.current.onRemove?.(item), []);
  const pressCardButton = useCallback((card: WaitlistCard) => {
    if (card.action === "preorder") latestCallbacks.current.onPreorder?.(card.item);
    else if (card.action === "addToCart") latestCallbacks.current.onAddToCart?.(card.item);
  }, []);

  const renderItem = useCallback<ListRenderItem<WaitlistCard>>(
    ({ item: card, index }) => (
      <View
        style={[
          styles.cell,
          cellPadding(index % columnCount, columnCount, left, right, gapBetweenCards, top + (index < columnCount ? marginTop : 0), bottom + (index >= lastRow ? marginBottom : 0)),
        ]}
      >
        <Card
          card={card}
          favorite={favorites.has(card.productId)}
          options={options}
          colors={colors}
          onPress={press}
          onToggleFavorite={favorite}
          onRemove={remove}
          onAction={pressCardButton}
        />
      </View>
    ),
    [columnCount, left, right, gapBetweenCards, top, bottom, marginTop, marginBottom, lastRow, favorites, options, colors, press, favorite, remove,
      pressCardButton],
  );

  const empty = loading ? (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={loadingLabel}
      color={getThemeValue("colors.primary")}
      style={styles.state}
    />
  ) : error ? (
    <View style={styles.state}>
      <Text allowFontScaling={fontScaling} style={[styles.center, { color: "#707070" }, text("body", { size: 14 })]}>{errorLabel}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, { backgroundColor: colors.button }, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: colors.buttonText }, text("body", { size: 14, weight: "600" })]}>{retryLabel}</Text>
      </Pressable>
    </View>
  ) : noMatch ? (
    <Text allowFontScaling={fontScaling} style={[styles.center, styles.state, { color: "#707070" }, text("body", { size: 14 })]}>
      {typeof noMatchLabel === "string" && noMatchLabel.trim() !== "" ? noMatchLabel : DEFAULTS.noMatchLabel}
    </Text>
  ) : null;

  // "Success!" shows while there's a size just added. The sheet mounts the first time it opens, so it
  // costs the grid's first frame nothing.
  const sheetVisible = addedVariant != null;
  const [sheetMounted, setSheetMounted] = useState(sheetVisible);
  useEffect(() => {
    if (sheetVisible) setSheetMounted(true);
  }, [sheetVisible]);

  const sheet = sheetMounted ? (
    <SuccessSheet
      visible={sheetVisible}
      title={typeof addedVariant?.product?.title === "string" ? addedVariant.product.title : undefined}
      price={addedVariant ? priceText(addedVariant.price) : undefined}
      // The card's own photo, already in the cache.
      imageUrl={cardPhotoOf(addedVariant)}
      checkingOut={checkingOut}
      bottomInset={bottomInset}
      onClose={onCloseSheet}
      onCheckout={onCheckout}
      heading={sheetHeading}
      checkoutLabel={checkoutLabel}
      continueLabel={continueLabel}
      closeLabel={closeLabel}
      backgroundColor={getThemeValue(sheetBackgroundColor, "#FFFFFF")}
      textColor={getThemeValue(sheetTextColor, "colors.onBackground")}
      backdropColor={getThemeValue(sheetBackdropColor, "rgba(0,0,0,0.2)")}
      accentColor={getThemeValue(sheetAccentColor, "colors.primary")}
      buttonTextColor={getThemeValue(sheetButtonTextColor, "colors.onPrimary")}
      headingTypography={sheetHeadingTypography}
      borderRadius={sheetRadius}
      thumbRadius={thumbRadius}
    />
  ) : null;

  // After every hook, so hiding never changes the hook order. A hidden grid keeps its sheet.
  if (hidden) return sheet;

  return (
    <>
      <FlashList
        // A new column count lays the grid out again from scratch.
        key={columnCount}
        data={cards}
        numColumns={columnCount}
        keyExtractor={(card) => card.id}
        renderItem={renderItem}
        // A star toggled redraws the cards: a card's own props say which of them changed.
        extraData={favorites}
        ListHeaderComponent={children ? <>{children}</> : null}
        ListEmptyComponent={
          empty ? <View style={{ marginTop, marginBottom, marginLeft: gridSpacing.marginLeft, marginRight: gridSpacing.marginRight }}>{empty}</View> : null
        }
      />
      {sheet}
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  pressedSoft: { opacity: 0.6 },
  busy: { opacity: 0.6 },
  // Fills the cell, which FlashList stretches to the row's tallest card.
  cell: { flex: 1 },
  card: { flex: 1, overflow: "hidden" },
  image: { width: "100%" },
  // The product card's flag (ProductGrid01), clear of the star at the top right; its words may wrap.
  flag: {
    position: "absolute",
    left: 5.25,
    top: 5.25,
    maxWidth: "72%",
    flexDirection: "row",
    alignItems: "center",
    gap: 3.5,
    borderRadius: 999,
    paddingVertical: 3,
    paddingLeft: 6,
    paddingRight: 7,
  },
  flagDot: { width: 5, height: 5, borderRadius: 2.5 },
  flagLabel: { flexShrink: 1 },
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
  // Grows so every button in a row sits at the same height.
  body: { flex: 1, gap: 3, paddingTop: 8 },
  // The banded card's words, inside its edges whether it has a border or not.
  bandBody: { gap: 10, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 14 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  titleBesideBin: { flex: 1 },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  price: { flexShrink: 1 },
  button: { height: 36, borderRadius: 18, marginTop: 8, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  // Across the card's foot, edge to edge; the card's corners round it.
  band: { height: 50, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  state: { padding: 32, alignItems: "center" },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
});
