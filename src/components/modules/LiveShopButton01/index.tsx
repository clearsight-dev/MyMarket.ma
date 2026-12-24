import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { formatMoney, type Product } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { FlashList, type FlashListRef, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ToastHost, useTheme, withAlpha } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * A link the host added to the show (a lot that is a web address, not a product of the store: mostly an
 * affiliate link), ready to draw: the screen formats the price. It is opened, never bought: its card has
 * no Add to Cart and no star.
 */
export interface LiveShopLink {
  /** Says this item is a link, not a product. */
  kind: "link";
  /** The lot's key on the show (its address when the host gave it no id). */
  id: string;
  title: string;
  /** Formatted ("$45.00"); empty: none shown. */
  price: string;
  imageUrl?: string | null;
  /** The page a tap opens; none when the app can't open it (not https), and the card is then words, not a button. */
  url?: string | null;
}

/** An item of the sheet that is a link the host added, not a product. */
const isLink = (item: Product | LiveShopLink | LiveAuctionLot): item is LiveShopLink => (item as LiveShopLink).kind === "link";

/** One lot on an auction show, ready to draw: where bidding opens (formatted) and where it stands. */
export interface LiveAuctionLot {
  product: Product;
  /** The host's opening bid ("$20.00"); none on a lot the host hasn't priced. */
  startingBid: string | null;
  /** Bidding on it is open now, it has been won, or the host hasn't opened it yet. */
  state: "open" | "closed" | "upcoming";
}

export interface LiveShopButton01Props {
  llPath?: string;
  /** The screen shows the button now. Nothing renders otherwise. */
  visible?: boolean;
  /**
   * Everything the host has added to the show, in the order the screen gives (the product on screen
   * first): the store's products and the links the host added among them (`LiveShopLink`).
   */
  products?: TList<Product | LiveShopLink>;
  /** The product the host is featuring now: its card carries the badge. */
  onScreenProductId?: string | null;
  /** Each product's lot number, by product id ("104"): the number the host reads out. */
  lotNumbers?: Readonly<Record<string, string>>;
  favoriteIds?: TList<string>;
  /** Products in a live auction: their Add to Cart is off, with the auction word. */
  auctionProductIds?: TList<string>;
  /**
   * On an auction show: the show's lots in the host's order, each with its state, and the links the host
   * added among them. The sheet lists these instead of the products: a lot is bid on in the show, not
   * bought here (no Add to Cart).
   */
  lots?: (LiveAuctionLot | LiveShopLink)[] | null;
  /** Room under the sheet for the phone's home indicator. */
  bottomInset?: number;
  /**
   * A product, or an auction show's lot, picked in the sheet: the screen opens it (the variant page; for
   * a lot, its details without an add). Called once the sheet has closed.
   */
  onPressProduct?: (product: Product) => void;
  /** A link the host added, picked in the sheet: the screen opens its page. Called once the sheet has closed. */
  onOpenLink?: (link: LiveShopLink) => void;
  onToggleFavorite?: (product: Product) => void;
  /** A card's Add to Cart (Quick Add, §6.2 rule 15). Called once the sheet has closed, as a pick is. */
  onQuickAdd?: (product: Product) => void;
  /**
   * Whether the sheet is open, when the screen decides it: the Live screen opens it again when the
   * shopper comes back from a product with the variant page's ← (ENG-971). Not given: the tile keeps its
   * own, opened by its button.
   */
  sheetOpen?: boolean;
  /** The sheet opened or closed from inside the tile: its button, a pick, its ✕, the backdrop, Android's back. */
  onSheetOpenChange?: (open: boolean) => void;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;

  /**
   * The button: `pill` (the default), its icon and word on a pill; or `thumbnail`, a round photo of a lot
   * other than the one on screen (the lot before it, or else the first other one) with the word under it
   * in white, for the bar over the video.
   */
  buttonStyle?: TEnum<"pill" | "thumbnail">;
  /** The button's word. */
  buttonLabel?: TText;
  /** For screen readers: the button. */
  buttonAccessibilityLabel?: TText;
  sheetTitle?: TText;
  /** The sheet while the host hasn't added anything. */
  emptyMessage?: TText;
  /** The badge on the product the host is featuring. */
  onScreenLabel?: TText;
  /** The lot pill on each photo. `{lotNumber}` becomes the lot's number. */
  lotLabel?: TText;
  /** For screen readers: the lot, read after the title and price. `{lotNumber}` becomes the number. */
  lotAccessibilityLabel?: TText;
  /** For screen readers: the sheet's close button. */
  closeLabel?: TText;
  /** For screen readers: the star on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star on a favourite. */
  removeFavoriteLabel?: TText;
  /** An Ionicons name: the star on a favourite. */
  favoriteSavedIcon?: TText;
  /** An Ionicons name: the star on a product that isn't a favourite yet. */
  favoriteNotSavedIcon?: TText;
  showFavorites?: TBoolean;
  /** Each card's lot pill. */
  showLotNumbers?: TBoolean;
  /** Each card's photo shape, width to height. Default: square. */
  imageAspectRatio?: TAspectRatio;
  /** How a card's photo fills its shape: `contain` (the default) shows it whole; `cover` fills it, cropping the edges. */
  imageFit?: TEnum<"cover" | "contain">;
  /** An Add to Cart button under each card's price (on unless the PM turns it off; what a tap does is the app's Quick Add setting). */
  showQuickAdd?: TBoolean;
  addToCartLabel?: TText;
  /** For screen readers: the Add to Cart button. `{addToCartLabel}` and `{title}` become its words. */
  addToCartAccessibilityLabel?: TText;
  /** The disabled button's word on a product that can't be bought. */
  soldOutLabel?: TText;
  /** The disabled button's word on a product in a live auction. */
  auctionLabel?: TText;
  /** On an auction show: the sheet before the host adds any lot. */
  lotsEmptyMessage?: TText;
  /** On an auction show: under each lot's title. `{price}` becomes the opening bid. */
  lotStartingBidLabel?: TText;
  /** On an auction show: a lot whose bidding is open now. */
  biddingLiveLabel?: TText;
  /** On an auction show: a lot that has been won. */
  biddingClosedLabel?: TText;
  /** On an auction show: a lot the host hasn't opened yet. */
  upcomingLabel?: TText;
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** An Ionicons name: the icon before the Add to Cart button's word. */
  cartIcon?: TText;
  /** An Ionicons name: the button's icon. */
  buttonIcon?: TText;

  /** Default: the theme's background. */
  buttonColor?: TColor;
  /** Default: the theme's onBackground. */
  buttonTextColor?: TColor;
  /** Default: white, #FFFFFF. */
  sheetColor?: TColor;
  /** Default: the theme's onBackground. */
  sheetTitleColor?: TColor;
  /** The sheet's message while the host has added nothing (or no lots). Default: grey, #707070. */
  emptyMessageColor?: TColor;
  /** The LIVE flag on the featured card, and that card's border. Default: red, #F0323C. */
  badgeColor?: TColor;
  /** Default: white. */
  badgeTextColor?: TColor;
  /** Default: the theme's onBackground. */
  lotColor?: TColor;
  /** Default: the theme's background. */
  lotTextColor?: TColor;
  /** Default: the theme's onBackground. */
  productTitleColor?: TColor;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The Add to Cart button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The favourite stars. Default: the theme's primary, the brand's colour, as every product card's. */
  favoriteColor?: TColor;
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  /** The sheet's height, as a share of the screen, 40–90 (%). */
  sheetHeightPercent?: TNumber;
  /** Padding and margin around the button. Default: none (the screen's bar spaces it). */
  spacing?: TSpacing;
}

const DEFAULTS = {
  buttonLabel: "Shop",
  buttonAccessibilityLabel: "Shop products from this stream",
  sheetTitle: "All Products",
  emptyMessage: "The host hasn't added any products yet.",
  onScreenLabel: "LIVE",
  lotLabel: "{lotNumber}",
  lotAccessibilityLabel: "lot {lotNumber}",
  closeLabel: "Close",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  favoriteSavedIcon: "star" as IconName,
  favoriteNotSavedIcon: "star-outline" as IconName,
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  auctionLabel: "Being Auctioned",
  // The lots list's words (the ui-kit's AuctionLotsSheet01).
  lotsEmptyMessage: "No lots added to this auction yet.",
  lotStartingBidLabel: "Starting Bid: {price}",
  biddingLiveLabel: "Bidding Live",
  biddingClosedLabel: "Bidding Closed",
  upcomingLabel: "Upcoming",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline" as IconName,
  buttonIcon: "bag-handle-outline" as IconName,
  sheetHeightPercent: 52,
};

/** None of its own: it sits in the screen's bottom bar, which spaces its row. */
const SPACING: TSpacing = {};
/** The star's reach past its 36-point box in the card's corner: 44 to a finger, inside the card. */
const STAR_REACH = { top: 0, right: 0, bottom: 8, left: 8 };
/**
 * The sheet's close button: the variant page's (`SheetPage`), a 32-point grey disc, reaching 6, so 44 to a
 * finger (ENG-969, 2026-10-22: "make it look like VS modal"; the bare 26-point ✕ sat close to the right
 * card's star).
 */
const CLOSE_REACH = 6;
/**
 * Freckled Poppy's LIVE red (Head of Engineering, 2026-10-22, ENG-969): the featured card's flag and its
 * heavier border, with white on the flag.
 */
const LIVE_LOOK = { red: "#F0323C", onRed: "#FFFFFF" } as const;
/** No lot numbers given: one object, so the grid's cards keep their identity between renders. */
const NO_LOT_NUMBERS: Readonly<Record<string, string>> = {};
/** On iOS a page can only open once the sheet has gone; if it never says so, this long. */
const SHEET_CLOSE_WAIT_MS = 500;
/** Where the shopper was in the sheet's list: the card at the top, and how far they had scrolled past its top. */
type PlaceInList = { cardId: string; cardIndex: number; scrolledPast: number };

/** The id a card is known by: a lot's is its product's. */
const cardIdOf = (card: Product | LiveAuctionLot | LiveShopLink) => ("product" in card ? card.product.id : card.id);
/** The thumbnail button: a 40 circle with a faint ring, over the video. */
const THUMBNAIL_SIZE = 40;
const THUMBNAIL_RING = "#ffffff66";
/** Behind the photo while it loads, and when there is no other lot to picture. */
const THUMBNAIL_FILL = "#ffffff29";
/** The thumbnail's word, white over the video with a soft shadow so it reads on any picture. */
const ON_VIDEO = "#FFFFFF";
const CAPTION_SHADOW = "#00000080";
/** The word's line under the circle, and the gap above it. */
const CAPTION_LINE = 11;
const CAPTION_GAP = 2;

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

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (value: unknown, fallback: IconName) =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? (value as IconName) : fallback;
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/** A card photo's shape, width over height. */
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

interface CardWords {
  onScreenLabel: string;
  lotLabel: string;
  lotAccessibilityLabel: string;
  addFavoriteLabel: string;
  removeFavoriteLabel: string;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  addToCartLabel: string;
  addToCartAccessibilityLabel: string;
  soldOutLabel: string;
  auctionLabel: string;
  addingLabel: string;
  cartIcon: IconName;
  showFavorites: boolean;
  showLotNumbers: boolean;
  showQuickAdd: boolean;
  /** The card photo's width over its height, and how it fills that shape. */
  photoAspect: number;
  photoFit: "cover" | "contain";
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
}
type CardColors = Record<
  "card" | "photo" | "title" | "price" | "accent" | "favorite" | "muted" | "badge" | "badgeText" | "lot" | "lotText" | "border" | "badgedBorder",
  string
>;

interface CardProps {
  product: Product;
  lotNumber: string | null;
  onScreen: boolean;
  favorite: boolean;
  beingAuctioned: boolean;
  adding: boolean;
  words: CardWords;
  colors: CardColors;
  onPick: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

/**
 * The item the thumbnail pictures: the one before the featured one, or, when that is first (or not in
 * the list), the first other one. Never the one on screen, which the show already shows. An auction
 * show's lots come in the host's order; the products come with the featured one lifted to the front,
 * so there it is the first other product. Null when there is no other.
 */
function itemBeforeFeatured<Item extends { id: string }>(list: readonly Item[], featuredId: string | null): Item | null {
  const featuredAt = list.findIndex((item) => item.id === featuredId);
  if (featuredAt > 0) return list[featuredAt - 1];
  return list.find((item) => item.id !== featuredId) ?? null;
}

/** A product's photo or a link's. */
const photoOf = (item: Product | LiveShopLink | null): string | undefined =>
  !item ? undefined : isLink(item) ? (item.imageUrl ?? undefined) : (item.featuredImage?.url ?? item.images[0]?.url);

/** A sale: the compare-at price is above the price (an unset one comes back as "0.0"). */
function hasDiscount(product: Product): boolean {
  return Number(product.compareAtPriceRange?.min.amount ?? 0) > Number(product.priceRange.min.amount);
}

/**
 * A card's photo in its shape, with the LIVE flag on the one the host is featuring (top left) and the
 * lot pill (bottom left): a product's card and a link's alike.
 */
function CardPhoto({ imageUrl, onScreen, lot, words, colors }: { imageUrl: string | undefined; onScreen: boolean; lot: string | null; words: CardWords; colors: CardColors }) {
  const { text, fontScaling } = useTheme();
  return (
    <View style={[styles.photo, { aspectRatio: words.photoAspect, backgroundColor: colors.photo }]}>
      {imageUrl ? <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode={words.photoFit} transition={0} /> : null}
      {onScreen ? (
        <View style={[styles.badge, { backgroundColor: colors.badge }]}>
          <View style={[styles.badgeDot, { backgroundColor: colors.badgeText }]} />
          <Text allowFontScaling={fontScaling} style={[{ color: colors.badgeText }, text("body", { size: 10, weight: "700" })]}>
            {words.onScreenLabel}
          </Text>
        </View>
      ) : null}
      {lot ? (
        <View style={[styles.lot, { backgroundColor: colors.lot }]}>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: colors.lotText }, text("body", { size: 11, weight: "700" })]}>
            {fill(words.lotLabel, { lotNumber: lot })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

interface LinkCardProps {
  link: LiveShopLink;
  lotNumber: string | null;
  onScreen: boolean;
  words: CardWords;
  colors: CardColors;
  onOpen: (link: LiveShopLink) => void;
}

/**
 * A link the host added, in the grid among the products and drawn as their cards are (the photo, the
 * LIVE flag when it is the one on screen, the lot pill, the title and the price), with no star and no
 * Add to Cart: it is opened, not bought. A tap opens its page (the screen, once the sheet has closed). A
 * link the app can't open (not https) is drawn the same, as words, not a button.
 */
const LinkCard = memo(function LinkCard({ link, lotNumber, onScreen, words, colors, onOpen }: LinkCardProps) {
  const { text, fontScaling } = useTheme();
  const lot = words.showLotNumbers && lotNumber ? lotNumber : null;
  const canOpen = !!link.url;
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: onScreen ? colors.badgedBorder : colors.border, borderWidth: onScreen ? 2 : 1 }]}>
      <Pressable
        accessibilityRole={canOpen ? "button" : "text"}
        accessibilityLabel={[link.title, link.price || null, lot ? fill(words.lotAccessibilityLabel, { lotNumber: lot }) : null, onScreen ? words.onScreenLabel : null]
          .filter(Boolean)
          .join(", ")}
        disabled={!canOpen}
        onPress={() => onOpen(link)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <CardPhoto imageUrl={photoOf(link)} onScreen={onScreen} lot={lot} words={words} colors={colors} />
        <View style={styles.cardWords}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 12.25, weight: "500" }, words.productTitleTypography)]}>
            {link.title}
          </Text>
          {link.price ? (
            <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, words.priceTypography)]}>
              {link.price}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
});

/**
 * One product, as the ui-kit's ProductCard01 drew it: a white card with a hairline
 * border, the square photo shown whole, the LIVE flag on the one the host is featuring (with a heavier
 * border), an opaque star top right, then the title and price; and the lot pill, bottom left of the
 * photo. The photo and words pick it; the star and Add to Cart sit beside them, never inside.
 */
const Card = memo(function Card({ product, lotNumber, onScreen, favorite, beingAuctioned, adding, words, colors, onPick, onToggleFavorite, onQuickAdd }: CardProps) {
  const { text, fontScaling } = useTheme();
  const price = formatMoney(product.priceRange.min);
  const lot = words.showLotNumbers && lotNumber ? lotNumber : null;
  const notForSaleLabel = beingAuctioned ? words.auctionLabel : !product.availableForSale ? words.soldOutLabel : null;
  const buttonLabel = notForSaleLabel ?? words.addToCartLabel;
  const buttonInk = notForSaleLabel ? colors.muted : colors.accent;
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: onScreen ? colors.badgedBorder : colors.border, borderWidth: onScreen ? 2 : 1 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[product.title, price, lot ? fill(words.lotAccessibilityLabel, { lotNumber: lot }) : null, onScreen ? words.onScreenLabel : null]
          .filter(Boolean)
          .join(", ")}
        onPress={() => onPick(product)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <CardPhoto imageUrl={photoOf(product)} onScreen={onScreen} lot={lot} words={words} colors={colors} />
        <View style={styles.cardWords}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 12.25, weight: "500" }, words.productTitleTypography)]}>
            {product.title}
          </Text>
          <View style={styles.priceRow}>
            <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, words.priceTypography)]}>
              {price}
            </Text>
            {hasDiscount(product) && product.compareAtPriceRange ? (
              <Text allowFontScaling={fontScaling} style={[styles.strike, { color: colors.price }, text("body", { size: 12.25, weight: "500" }, words.priceTypography)]}>
                {formatMoney(product.compareAtPriceRange.min)}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
      {words.showFavorites ? (
        // The star's box is 36 in the corner (the star 7 from the edges), reaching 8 more
        // into the card: 44 to a finger, all of it inside the card.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? words.removeFavoriteLabel : words.addFavoriteLabel}
          accessibilityState={{ selected: favorite }}
          hitSlop={STAR_REACH}
          onPress={() => onToggleFavorite(product)}
          style={styles.favorite}
        >
          {/* Opaque: the card's colour fills the star, so the photo doesn't show through it. */}
          <Ionicons name="star" size={22} color={colors.card} style={styles.starFill} />
          <Ionicons name={favorite ? words.favoriteSavedIcon : words.favoriteNotSavedIcon} size={22} color={colors.favorite} />
        </Pressable>
      ) : null}
      {words.showQuickAdd ? (
        adding ? (
          <View style={[styles.quickAdd, { borderColor: colors.accent }]}>
            <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.addingLabel} color={colors.accent} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={fill(words.addToCartAccessibilityLabel, { addToCartLabel: buttonLabel, title: product.title })}
            accessibilityState={{ disabled: notForSaleLabel !== null }}
            disabled={notForSaleLabel !== null}
            onPress={() => onQuickAdd(product)}
            style={({ pressed }) => [styles.quickAdd, { borderColor: notForSaleLabel ? colors.border : colors.accent }, pressed && styles.pressed]}
          >
            <Ionicons name={words.cartIcon} size={16} color={buttonInk} />
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.quickAddLabel, { color: buttonInk }, text("body", { size: 12.25, weight: "600" })]}>
              {buttonLabel}
            </Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
});

interface LotWords {
  lotStartingBidLabel: string;
  biddingLiveLabel: string;
  biddingClosedLabel: string;
  upcomingLabel: string;
  addFavoriteLabel: string;
  removeFavoriteLabel: string;
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  showFavorites: boolean;
  productTitleTypography?: TTypography;
}

interface LotRowProps {
  lot: LiveAuctionLot;
  favorite: boolean;
  words: LotWords;
  colors: CardColors;
  onPick: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
}

/**
 * One lot, as the ui-kit's AuctionLotsSheet01 drew it: an outlined row with
 * the photo on the left, the title and where bidding opens, the star in its corner, and under the row
 * the lot's state: "Bidding Live" with a gavel at full strength, "Bidding Closed" and "Upcoming" held
 * back. The row (the photo and words) is a button that picks the lot, so the screen can open its
 * details (decided 2026-10-05, Head of Engineering: "I should be able to open product details by
 * clicking on product card in shop or at top of live and auction"); a lot is still bid on in the show,
 * so there is no Add to Cart. The star sits beside the row, never inside it.
 */
const LotRow = memo(function LotRow({ lot, favorite, words, colors, onPick, onToggleFavorite }: LotRowProps) {
  const { text, fontScaling } = useTheme();
  const { product } = lot;
  const image = product.featuredImage?.url ?? product.images[0]?.url;
  const state =
    lot.state === "open"
      ? { label: words.biddingLiveLabel, color: colors.title }
      : lot.state === "closed"
        ? { label: words.biddingClosedLabel, color: withAlpha(colors.title, 0.62) }
        : { label: words.upcomingLabel, color: withAlpha(colors.title, 0.45) };
  const startingBid = lot.startingBid ? fill(words.lotStartingBidLabel, { price: lot.startingBid }) : null;
  return (
    <View style={styles.lotCell}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[product.title, startingBid, state.label].filter(Boolean).join(", ")}
        onPress={() => onPick(product)}
        style={({ pressed }) => [styles.lotRow, { borderColor: colors.border }, pressed && styles.pressed]}
      >
        <View style={[styles.lotPhoto, { backgroundColor: colors.photo }]}>
          {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} /> : null}
        </View>
        <View style={styles.lotWords}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 15, weight: "600" }, words.productTitleTypography)]}>
            {product.title}
          </Text>
          {startingBid ? (
            <Text allowFontScaling={fontScaling} style={[styles.lotBid, { color: colors.title }, text("body", { size: 15 })]}>
              {startingBid}
            </Text>
          ) : null}
        </View>
      </Pressable>
      {words.showFavorites ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? words.removeFavoriteLabel : words.addFavoriteLabel}
          accessibilityState={{ selected: favorite }}
          hitSlop={8}
          onPress={() => onToggleFavorite(product)}
          style={styles.lotFavorite}
        >
          <Ionicons name={favorite ? words.favoriteSavedIcon : words.favoriteNotSavedIcon} size={20} color={favorite ? colors.favorite : colors.title} />
        </Pressable>
      ) : null}
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.lotState}>
        {lot.state === "open" ? <MaterialCommunityIcons name="gavel" size={16} color={state.color} /> : null}
        <Text allowFontScaling={fontScaling} style={[{ color: state.color }, text("body", { size: 15, weight: "600" })]}>
          {state.label}
        </Text>
      </View>
    </View>
  );
});

interface LinkRowProps {
  link: LiveShopLink;
  words: LotWords;
  colors: CardColors;
  onOpen: (link: LiveShopLink) => void;
}

/**
 * A link the host added, among an auction show's lots: a lot's row (the photo, the title and, where a
 * lot has its opening bid, the link's price), with no star and no state under it, as it is opened, not
 * bid on. A tap opens its page; a link the app can't open (not https) is words, not a button.
 */
const LinkRow = memo(function LinkRow({ link, words, colors, onOpen }: LinkRowProps) {
  const { text, fontScaling } = useTheme();
  const canOpen = !!link.url;
  return (
    <View style={styles.lotCell}>
      <Pressable
        accessibilityRole={canOpen ? "button" : "text"}
        accessibilityLabel={[link.title, link.price || null].filter(Boolean).join(", ")}
        disabled={!canOpen}
        onPress={() => onOpen(link)}
        style={({ pressed }) => [styles.lotRow, { borderColor: colors.border }, pressed && styles.pressed]}
      >
        <View style={[styles.lotPhoto, { backgroundColor: colors.photo }]}>
          {link.imageUrl ? <Image source={{ uri: link.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} /> : null}
        </View>
        <View style={styles.lotWords}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 15, weight: "600" }, words.productTitleTypography)]}>
            {link.title}
          </Text>
          {link.price ? (
            <Text allowFontScaling={fontScaling} style={[styles.lotBid, { color: colors.title }, text("body", { size: 15 })]}>
              {link.price}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
});

/**
 * The Shop button on a live show (a white Shop pill, 44 tall), with its sheet: every product
 * the host has added, two to a row, the one the host is featuring marked LIVE (the
 * screen puts it first). Picking one closes the sheet and hands it to the screen, which opens the
 * variant page over the show. The sheet is part of this tile (§6.2 rule 13). Each card has a favourite
 * star and, when the app turns Quick Add on, an Add to Cart button; its lot number (the show's sell id)
 * is a small ink pill at the photo's bottom left (decided 2026-10-05, Head of Engineering), which the
 * Live Layer can turn off. Before the host adds anything,
 * the sheet says so.
 *
 * **Links the host added** (2026-10-19: a lot that is a web address, mostly an affiliate link) sit among
 * the products in the host's order, each a card like a product's with no star and no Add to Cart; a
 * pick closes the sheet and hands the link to the screen (`onOpenLink`), which opens its page in the
 * app. They count as something the host added: a show of links only lists them, not the empty words.
 *
 * **On an auction show** (phase 4, `lots`): the sheet lists the show's lots instead,
 * each with where bidding opens and its state (Bidding Live, Bidding Closed,
 * Upcoming). A pick closes the sheet and hands the lot to the screen, which opens its details (since
 * 2026-10-05; phase 4 had no row as a button). A lot is bid on in the show, so there is no Add to Cart;
 * the star still saves it.
 *
 * Off by default (`buttonStyle` "thumbnail"): the button as a round photo of another lot with its word
 * under it, which says "there is more behind this" at a glance.
 */
export default function LiveShopButton01({
  visible = true,
  products = [],
  onScreenProductId = null,
  lotNumbers = NO_LOT_NUMBERS,
  favoriteIds = [],
  auctionProductIds = [],
  lots = null,
  bottomInset = 0,
  onPressProduct,
  onOpenLink,
  onToggleFavorite,
  onQuickAdd,
  sheetOpen,
  onSheetOpenChange,
  addingProductIds = [],
  buttonStyle = "pill",
  buttonLabel = DEFAULTS.buttonLabel,
  buttonAccessibilityLabel = DEFAULTS.buttonAccessibilityLabel,
  sheetTitle = DEFAULTS.sheetTitle,
  emptyMessage = DEFAULTS.emptyMessage,
  onScreenLabel = DEFAULTS.onScreenLabel,
  lotLabel = DEFAULTS.lotLabel,
  lotAccessibilityLabel = DEFAULTS.lotAccessibilityLabel,
  closeLabel = DEFAULTS.closeLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  showFavorites = true,
  showLotNumbers = true,
  imageAspectRatio = "1:1",
  imageFit = "contain",
  // On every card unless the PM turns it off (§6.2 rule 15); what a tap does is the app's "Quick Add".
  showQuickAdd = true,
  addToCartLabel = DEFAULTS.addToCartLabel,
  addToCartAccessibilityLabel = DEFAULTS.addToCartAccessibilityLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  auctionLabel = DEFAULTS.auctionLabel,
  lotsEmptyMessage,
  lotStartingBidLabel,
  biddingLiveLabel,
  biddingClosedLabel,
  upcomingLabel,
  addingLabel = DEFAULTS.addingLabel,
  cartIcon = DEFAULTS.cartIcon,
  buttonIcon = DEFAULTS.buttonIcon,
  buttonColor,
  buttonTextColor,
  sheetColor,
  sheetTitleColor,
  emptyMessageColor,
  badgeColor,
  badgeTextColor,
  lotColor,
  lotTextColor,
  productTitleColor,
  priceColor,
  accentColor,
  favoriteColor,
  productTitleTypography,
  priceTypography,
  sheetHeightPercent,
  spacing,
}: LiveShopButton01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  // The screen's word on whether the sheet is open when it gives one, else the tile's own.
  const [ownSheetOpen, setOwnSheetOpen] = useState(false);
  const sheetShown = typeof sheetOpen === "boolean" ? sheetOpen : ownSheetOpen;
  const latestOnSheetOpenChange = useRef(onSheetOpenChange);
  latestOnSheetOpenChange.current = onSheetOpenChange;
  const setSheetOpen = useCallback((open: boolean) => {
    setOwnSheetOpen(open);
    latestOnSheetOpenChange.current?.(open);
  }, []);

  // What to do once the sheet has gone: a page can't open over the show while the sheet still covers it.
  const afterClose = useRef<(() => void) | null>(null);
  const closeWait = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runAfterClose = useCallback(() => {
    if (closeWait.current) clearTimeout(closeWait.current);
    closeWait.current = null;
    const action = afterClose.current;
    afterClose.current = null;
    action?.();
  }, []);
  const closeThen = useCallback(
    (action: () => void) => {
      afterClose.current = action;
      setSheetOpen(false);
      // iOS says when the sheet has gone (`onDismiss`); elsewhere it is gone with the next frame.
      if (Platform.OS === "ios") closeWait.current = setTimeout(runAfterClose, SHEET_CLOSE_WAIT_MS);
      else runAfterClose();
    },
    [runAfterClose, setSheetOpen],
  );
  useEffect(
    () => () => {
      if (closeWait.current) clearTimeout(closeWait.current);
    },
    [],
  );

  // Cards get callbacks with one identity, reading the screen's latest ones.
  const latest = useRef({ onPressProduct, onOpenLink, onToggleFavorite, onQuickAdd });
  latest.current = { onPressProduct, onOpenLink, onToggleFavorite, onQuickAdd };
  const pick = useCallback((product: Product) => closeThen(() => latest.current.onPressProduct?.(product)), [closeThen]);
  const openLink = useCallback((link: LiveShopLink) => closeThen(() => latest.current.onOpenLink?.(link)), [closeThen]);
  const quickAdd = useCallback((product: Product) => closeThen(() => latest.current.onQuickAdd?.(product)), [closeThen]);
  const toggleFavorite = useCallback((product: Product) => latest.current.onToggleFavorite?.(product), []);

  // Where the shopper was in the list (the lots, or the products), to the point. The sheet's list is gone while
  // the sheet is closed, so it opens again there, not at the top (SUP-979, 2026-11-16) nor at the start of a row
  // (2026-12-24: only the top card was kept, so a short scroll went back to the top). Read once per opening, so
  // the list never moves under the shopper while it is open.
  const cards: readonly (Product | LiveAuctionLot | LiveShopLink)[] = Array.isArray(lots) ? lots : products;
  const lotList = useRef<FlashListRef<LiveAuctionLot | LiveShopLink>>(null);
  const productList = useRef<FlashListRef<Product | LiveShopLink>>(null);
  const place = useRef<PlaceInList | null>(null);
  const rememberPlace = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const list = lotList.current ?? productList.current;
      if (!list) return;
      const cardIndex = Math.max(0, list.getFirstVisibleIndex());
      const cardTop = list.getLayout(cardIndex);
      const card = cards[cardIndex];
      if (!cardTop || !card) return;
      const scrolledPast = event.nativeEvent.contentOffset.y - list.getFirstItemOffset() - cardTop.y;
      place.current = { cardId: cardIdOf(card), cardIndex, scrolledPast };
    },
    [cards],
  );
  const reopenAt = useMemo(() => {
    if (!place.current) return null;
    const { cardId, cardIndex, scrolledPast } = place.current;
    // The card may have moved since (the host adds products while the show is on): by its id, else where it was.
    const now = cards.findIndex((card) => cardIdOf(card) === cardId);
    const index = now >= 0 ? now : cardIndex;
    return index < cards.length ? { index, scrolledPast } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only when the sheet opens or closes
  }, [sheetShown]);

  const words = useMemo<CardWords>(
    () => ({
      onScreenLabel: wordsOr(onScreenLabel, DEFAULTS.onScreenLabel),
      lotLabel: wordsOr(lotLabel, DEFAULTS.lotLabel),
      lotAccessibilityLabel: wordsOr(lotAccessibilityLabel, DEFAULTS.lotAccessibilityLabel),
      addFavoriteLabel: wordsOr(addFavoriteLabel, DEFAULTS.addFavoriteLabel),
      removeFavoriteLabel: wordsOr(removeFavoriteLabel, DEFAULTS.removeFavoriteLabel),
      favoriteSavedIcon: iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon),
      favoriteNotSavedIcon: iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon),
      addToCartLabel: wordsOr(addToCartLabel, DEFAULTS.addToCartLabel),
      addToCartAccessibilityLabel: wordsOr(addToCartAccessibilityLabel, DEFAULTS.addToCartAccessibilityLabel),
      soldOutLabel: wordsOr(soldOutLabel, DEFAULTS.soldOutLabel),
      auctionLabel: wordsOr(auctionLabel, DEFAULTS.auctionLabel),
      addingLabel: wordsOr(addingLabel, DEFAULTS.addingLabel),
      cartIcon: iconOr(cartIcon, DEFAULTS.cartIcon),
      showFavorites: showFavorites !== false,
      showLotNumbers: showLotNumbers !== false,
      showQuickAdd: showQuickAdd === true,
      photoAspect: aspectOf(imageAspectRatio) ?? 1,
      // Anything but "cover" (a bad publish included) shows the photo whole, as this sheet always has.
      photoFit: imageFit === "cover" ? "cover" : "contain",
      productTitleTypography,
      priceTypography,
    }),
    [imageAspectRatio, imageFit, onScreenLabel, lotLabel, lotAccessibilityLabel, addFavoriteLabel, removeFavoriteLabel, favoriteSavedIcon, favoriteNotSavedIcon, addToCartLabel,
      addToCartAccessibilityLabel, soldOutLabel, auctionLabel, addingLabel, cartIcon, showFavorites, showLotNumbers, showQuickAdd, productTitleTypography, priceTypography],
  );
  const colors = useMemo<CardColors>(
    () => ({
      card: "#FFFFFF",
      photo: getThemeValue("colors.background"),
      title: getThemeValue(productTitleColor, "colors.onBackground"),
      price: getThemeValue(priceColor, "colors.onBackground"),
      accent: getThemeValue(accentColor, "colors.primary"),
      // The brand's colour, as every product card's star (ENG-974, 2026-10-23: it was the accent).
      favorite: getThemeValue(favoriteColor, "colors.primary"),
      muted: "#707070",
      badge: getThemeValue(badgeColor, LIVE_LOOK.red),
      badgeText: getThemeValue(badgeTextColor, LIVE_LOOK.onRed),
      lot: getThemeValue(lotColor, "colors.onBackground"),
      lotText: getThemeValue(lotTextColor, "colors.background"),
      border: "#E2E2E2",
      // The featured card's heavier border, in the LIVE flag's colour.
      badgedBorder: getThemeValue(badgeColor, LIVE_LOOK.red),
    }),
    [getThemeValue, productTitleColor, priceColor, accentColor, favoriteColor, badgeColor, badgeTextColor, lotColor, lotTextColor],
  );

  const lotWords = useMemo<LotWords>(
    () => ({
      lotStartingBidLabel: wordsOr(lotStartingBidLabel, DEFAULTS.lotStartingBidLabel),
      biddingLiveLabel: wordsOr(biddingLiveLabel, DEFAULTS.biddingLiveLabel),
      biddingClosedLabel: wordsOr(biddingClosedLabel, DEFAULTS.biddingClosedLabel),
      upcomingLabel: wordsOr(upcomingLabel, DEFAULTS.upcomingLabel),
      addFavoriteLabel: words.addFavoriteLabel,
      removeFavoriteLabel: words.removeFavoriteLabel,
      favoriteSavedIcon: words.favoriteSavedIcon,
      favoriteNotSavedIcon: words.favoriteNotSavedIcon,
      showFavorites: words.showFavorites,
      productTitleTypography,
    }),
    [lotStartingBidLabel, biddingLiveLabel, biddingClosedLabel, upcomingLabel, words, productTitleTypography],
  );
  const renderLot = useCallback<ListRenderItem<LiveAuctionLot | LiveShopLink>>(
    ({ item }) =>
      isLink(item) ? (
        <LinkRow link={item} words={lotWords} colors={colors} onOpen={openLink} />
      ) : (
        <LotRow lot={item} favorite={favoriteIds.includes(item.product.id)} words={lotWords} colors={colors} onPick={pick} onToggleFavorite={toggleFavorite} />
      ),
    [favoriteIds, lotWords, colors, pick, openLink, toggleFavorite],
  );

  const renderItem = useCallback<ListRenderItem<Product | LiveShopLink>>(
    ({ item, index }) => (
      // A cell per column, with the gutter split so both cards are the same width.
      <View style={index % 2 === 0 ? styles.leftCell : styles.rightCell}>
        {isLink(item) ? (
          <LinkCard
            link={item}
            lotNumber={lotNumbers[item.id] ?? null}
            onScreen={item.id === onScreenProductId}
            words={words}
            colors={colors}
            onOpen={openLink}
          />
        ) : (
          <Card
            product={item}
            lotNumber={lotNumbers[item.id] ?? null}
            onScreen={item.id === onScreenProductId}
            favorite={favoriteIds.includes(item.id)}
            beingAuctioned={auctionProductIds.includes(item.id)}
            adding={addingProductIds.includes(item.id)}
            words={words}
            colors={colors}
            onPick={pick}
            onToggleFavorite={toggleFavorite}
            onQuickAdd={quickAdd}
          />
        )}
      </View>
    ),
    [lotNumbers, onScreenProductId, favoriteIds, auctionProductIds, addingProductIds, words, colors, pick, openLink, toggleFavorite, quickAdd],
  );

  if (!visible) return null;
  const buttonInk = getThemeValue(buttonTextColor, "colors.onBackground");
  const buttonWords = wordsOr(buttonLabel, DEFAULTS.buttonLabel);
  const close = wordsOr(closeLabel, DEFAULTS.closeLabel);
  const titleInk = getThemeValue(sheetTitleColor, "colors.onBackground");
  const emptyInk = getThemeValue(emptyMessageColor, "#707070");
  const buttonName = wordsOr(buttonAccessibilityLabel, DEFAULTS.buttonAccessibilityLabel);
  // Anything but "thumbnail" (a bad publish included) keeps the pill.
  const thumbnailItem =
    buttonStyle === "thumbnail"
      ? itemBeforeFeatured<Product | LiveShopLink>(
          Array.isArray(lots) ? lots.map((lot) => (isLink(lot) ? lot : lot.product)) : Array.isArray(products) ? products : [],
          onScreenProductId,
        )
      : null;
  const thumbnailPhoto = photoOf(thumbnailItem);

  return (
    <View style={[styles.buttonRow, spacingStyle(spacing, SPACING)]}>
      {buttonStyle === "thumbnail" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={buttonName}
          hitSlop={6}
          onPress={() => setSheetOpen(true)}
          style={({ pressed }) => [styles.thumbnailButton, pressed && styles.pressed]}
        >
          {/* Drawn with or without a photo, so the bar's height never waits on the network. */}
          <View style={styles.thumbnail}>
            {thumbnailPhoto ? <Image source={{ uri: thumbnailPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} /> : null}
          </View>
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.caption, text("body", { size: 9, weight: "600", lineHeight: CAPTION_LINE })]}>
            {buttonWords}
          </Text>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={buttonName}
          hitSlop={6}
          onPress={() => setSheetOpen(true)}
          style={({ pressed }) => [styles.button, { backgroundColor: getThemeValue(buttonColor, "colors.background") }, pressed && styles.pressed]}
        >
          <Ionicons name={iconOr(buttonIcon, DEFAULTS.buttonIcon)} size={20} color={buttonInk} />
          <Text allowFontScaling={fontScaling} style={[{ color: buttonInk }, text("body", { size: 15, weight: "600" })]}>
            {buttonWords}
          </Text>
        </Pressable>
      )}

      <Modal
        visible={sheetShown}
        transparent
        animationType={reduceMotion ? "none" : "slide"}
        onRequestClose={() => setSheetOpen(false)}
        onDismiss={runAfterClose}
        statusBarTranslucent
      >
        <View style={styles.sheetRoot}>
          {/* The backdrop is beside the sheet, never around it, so each button in the sheet stays reachable.
              A tap on it closes the sheet, but it is no button to a screen reader: Android's TalkBack heard it
              as a second "Close" (iOS's VoiceOver skips it, the sheet being modal), and the sheet's own Close
              is the one way out it needs. */}
          <Pressable
            testID="shop-sheet-backdrop"
            accessible={false}
            importantForAccessibility="no"
            onPress={() => setSheetOpen(false)}
            style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.2)" }]}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                backgroundColor: getThemeValue(sheetColor, "#FFFFFF"),
                height: `${clamp(sheetHeightPercent, 40, 90, DEFAULTS.sheetHeightPercent)}%`,
                paddingBottom: Math.max(0, Number(bottomInset) || 0),
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              {/* The lots list's title is a little larger (20, the ui-kit's fs(23)). */}
              <Text
                allowFontScaling={fontScaling}
                accessibilityRole="header"
                style={[{ color: titleInk }, text("heading", { size: Array.isArray(lots) ? 20 : 17.5, weight: "700" })]}
              >
                {wordsOr(sheetTitle, DEFAULTS.sheetTitle)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={close}
                hitSlop={CLOSE_REACH}
                onPress={() => setSheetOpen(false)}
                style={({ pressed }) => [styles.close, { backgroundColor: "#F1F1F1" }, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={19} color={titleInk} />
              </Pressable>
            </View>
            {Array.isArray(lots) ? (
              lots.length === 0 ? (
                <View style={styles.empty}>
                  <Text allowFontScaling={fontScaling} style={[styles.emptyText, { color: emptyInk }, text("body", { size: 16 })]}>
                    {wordsOr(lotsEmptyMessage, DEFAULTS.lotsEmptyMessage)}
                  </Text>
                </View>
              ) : (
                <FlashList
                  data={lots}
                  keyExtractor={(lot) => (isLink(lot) ? lot.id : lot.product.id)}
                  getItemType={(lot) => (isLink(lot) ? "link" : "lot")}
                  renderItem={renderLot}
                  extraData={renderLot}
                  contentContainerStyle={styles.lots}
                  showsVerticalScrollIndicator={false}
                  ref={lotList}
                  initialScrollIndex={reopenAt?.index}
                  initialScrollIndexParams={reopenAt ? { viewOffset: reopenAt.scrolledPast } : undefined}
                  onScroll={rememberPlace}
                />
              )
            ) : products.length === 0 ? (
              <View style={styles.empty}>
                <Text allowFontScaling={fontScaling} style={[styles.emptyText, { color: emptyInk }, text("body", { size: 15 })]}>
                  {wordsOr(emptyMessage, DEFAULTS.emptyMessage)}
                </Text>
              </View>
            ) : (
              <FlashList
                data={products}
                numColumns={2}
                keyExtractor={(item) => item.id}
                getItemType={(item) => (isLink(item) ? "link" : "product")}
                renderItem={renderItem}
                extraData={renderItem}
                contentContainerStyle={styles.grid}
                ref={productList}
                initialScrollIndex={reopenAt?.index}
                initialScrollIndexParams={reopenAt ? { viewOffset: reopenAt.scrolledPast } : undefined}
                onScroll={rememberPlace}
              />
            )}
          </View>
        </View>
        {/* The sheet's own toast surface: a Modal draws above the app's. */}
        <ToastHost />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  buttonRow: { flexDirection: "row", alignItems: "center" },
  // The Shop pill: 44 tall, a finger's height.
  button: { height: 44, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 9999, paddingHorizontal: 14 },
  // The thumbnail, the word under the circle. The bar centres each button by its whole height, so a margin
  // the word's height above it puts the circle's middle, not the word's, on the bar's middle line.
  thumbnailButton: { alignItems: "center", minWidth: THUMBNAIL_SIZE, marginTop: CAPTION_GAP + CAPTION_LINE },
  thumbnail: {
    width: THUMBNAIL_SIZE,
    height: THUMBNAIL_SIZE,
    borderRadius: THUMBNAIL_SIZE / 2,
    borderWidth: 1,
    borderColor: THUMBNAIL_RING,
    backgroundColor: THUMBNAIL_FILL,
    overflow: "hidden",
  },
  caption: {
    marginTop: CAPTION_GAP,
    color: ON_VIDEO,
    textShadowColor: CAPTION_SHADOW,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden" },
  // 16 under the title before the cards (ENG-969, 2026-10-22: "the gap b/w the heading and the products
  // should be increased a little"; it was 8).
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, paddingVertical: 48 },
  emptyText: { textAlign: "center" },
  // The grid: 16 at the sides, 8 between the columns, 16 between the rows.
  grid: { paddingHorizontal: 16, paddingBottom: 21 },
  leftCell: { flex: 1, paddingRight: 4, paddingBottom: 16 },
  rightCell: { flex: 1, paddingLeft: 4, paddingBottom: 16 },
  card: { flex: 1, borderRadius: 8, overflow: "hidden" },
  photo: { width: "100%", aspectRatio: 1 },
  badge: {
    position: "absolute",
    top: 5.25,
    left: 5.25,
    flexDirection: "row",
    alignItems: "center",
    gap: 3.5,
    borderRadius: 9999,
    paddingVertical: 3,
    paddingLeft: 6,
    paddingRight: 7,
  },
  badgeDot: { width: 5, height: 5, borderRadius: 2.5 },
  // The lot pill, bottom left of the photo: the LIVE flag's ink and corner inset, so the two read as a set.
  lot: { position: "absolute", bottom: 5.25, left: 5.25, minWidth: 28, borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 3, alignItems: "center" },
  cardWords: { padding: 8, gap: 3.5 },
  priceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  strike: { textDecorationLine: "line-through" },
  favorite: { position: "absolute", top: 0, right: 0, width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  starFill: { position: "absolute" },
  // ProductGrid01's Quick Add on a card, at the card's foot.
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
  pressed: { opacity: 0.8 },
  // The lots list (AuctionLotsSheet01): 16 at the sides, 16 between lots; each row outlined,
  // 6 rounded, at least 100 tall, the photo 80 wide; the state 10 under the row, centred.
  lots: { paddingHorizontal: 16, paddingBottom: 16 },
  lotCell: { paddingBottom: 16 },
  // Outlined faintly, as the product cards are (ENG-974, 2026-10-23: the ink's dark line was too heavy).
  lotRow: { flexDirection: "row", borderWidth: 1, borderRadius: 6, overflow: "hidden", minHeight: 100 },
  lotPhoto: { width: 80, height: 100 },
  lotWords: { flex: 1, padding: 10, paddingRight: 40 },
  lotBid: { marginTop: 8 },
  lotFavorite: { position: "absolute", top: 8, right: 8, width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  lotState: { marginTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
