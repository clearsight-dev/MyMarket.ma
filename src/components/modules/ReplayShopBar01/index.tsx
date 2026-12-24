import { Ionicons } from "@expo/vector-icons";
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
import { ToastHost, useTheme } from "@/core/providers";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * A link the host added to the show (a lot that is a web address, not a product of the store: mostly an
 * affiliate link), ready to draw: the screen formats the price. It is opened, never bought: its card has
 * no Add to Cart and no star.
 */
export interface ReplayShopLink {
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
const isLink = (item: Product | ReplayShopLink): item is ReplayShopLink => (item as ReplayShopLink).kind === "link";

export interface ReplayShopBar01Props {
  llPath?: string;
  /** The screen shows the bar now. Nothing renders otherwise, or when the show has no products. */
  visible?: boolean;
  /** Everything tagged on the show, in the host's order: the store's products and the links the host added among them (`ReplayShopLink`). */
  products?: TList<Product | ReplayShopLink>;
  /** The product (or link) on screen at this point of the recording: its card carries the badge. */
  onScreenProductId?: string | null;
  favoriteIds?: TList<string>;
  /** Products in a live auction: their Add to Cart is off, with the auction word. */
  auctionProductIds?: TList<string>;
  /** Room under the sheet for the phone's home indicator. */
  bottomInset?: number;
  /**
   * Whether the sheet is open, when the screen decides it: the Replay screen opens it again when the
   * shopper comes back from a product with the variant page's ← (ENG-1000, as Live's ENG-971). Not
   * given: the tile keeps its own, opened by its bar.
   */
  sheetOpen?: boolean;
  /** The sheet opened or closed from inside the tile: its bar, a pick, its ✕, the backdrop, Android's back. */
  onSheetOpenChange?: (open: boolean) => void;
  /**
   * A product picked in the sheet: the screen goes to where the host showed it and opens the variant
   * page. Called once the sheet has closed, so the page opens over the show, not under the sheet.
   */
  onPressProduct?: (product: Product) => void;
  /** A link the host added, picked in the sheet: the screen opens its page. Called once the sheet has closed. */
  onOpenLink?: (link: ReplayShopLink) => void;
  onToggleFavorite?: (product: Product) => void;
  /** A card's Add to Cart (Quick Add, §6.2 rule 15). Called once the sheet has closed, as a pick is. */
  onQuickAdd?: (product: Product) => void;
  /** IDs of the products being added to the cart right now: their buttons show a spinner. */
  addingProductIds?: TList<string>;

  barLabel?: TText;
  sheetTitle?: TText;
  /** The badge on the product on screen. */
  onScreenLabel?: TText;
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
  /** Each card's photo shape, width to height. Default: portrait 4:5. */
  imageAspectRatio?: TAspectRatio;
  /** How a card's photo fills its shape: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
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
  /** For screen readers: the spinner in the button while its product is being added. */
  addingLabel?: TText;
  /** An Ionicons name: the icon before the Add to Cart button's word. */
  cartIcon?: TText;
  /** An Ionicons name: the bar's icon. */
  barIcon?: TText;

  /** Default: see-through dark, rgba(17,17,17,0.45). */
  barColor?: TColor;
  /** Default: white, #FFFFFF. */
  barTextColor?: TColor;
  /** Default: white, #FFFFFF. */
  sheetColor?: TColor;
  /** Default: the theme's onBackground. */
  sheetTitleColor?: TColor;
  /** Default: the theme's primary. */
  badgeColor?: TColor;
  /** Default: the theme's onPrimary. */
  badgeTextColor?: TColor;
  /** Default: the theme's onBackground. */
  productTitleColor?: TColor;
  /** Default: the theme's onBackground. */
  priceColor?: TColor;
  /** The stars and the Add to Cart button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The disabled button's words and icon. Default: grey, #707070. */
  soldOutButtonTextColor?: TColor;
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
  /** The sheet's height, as a share of the screen, 40–90 (%). */
  sheetHeightPercent?: TNumber;
  /** Padding and margin around the bar. Default: 12 at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  barLabel: "Shop this show",
  sheetTitle: "All Products",
  onScreenLabel: "ON SCREEN",
  closeLabel: "Close",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  favoriteSavedIcon: "star" as IconName,
  favoriteNotSavedIcon: "star-outline" as IconName,
  addToCartLabel: "Add to Cart",
  addToCartAccessibilityLabel: "{addToCartLabel}, {title}",
  soldOutLabel: "Sold out",
  auctionLabel: "Being Auctioned",
  addingLabel: "Adding to cart",
  cartIcon: "cart-outline" as IconName,
  barIcon: "bag-handle-outline" as IconName,
  sheetHeightPercent: 52,
};

const SPACING: TSpacing = { paddingRight: 12, paddingLeft: 12 };
/** On iOS a page can only open once the sheet has gone; if it never says so, this long. */
const SHEET_CLOSE_WAIT_MS = 500;
/** Where the shopper was in the sheet's list: the card at the top, and how far they had scrolled past its top. */
type PlaceInList = { cardId: string; cardIndex: number; scrolledPast: number };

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

const iconOr = (value: unknown, fallback: IconName) => (typeof value === "string" && value in Ionicons.glyphMap ? (value as IconName) : fallback);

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

interface CardWords {
  onScreenLabel: string;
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
  showQuickAdd: boolean;
  /** The card photo's width over its height, and how it fills that shape. */
  photoAspect: number;
  photoFit: "cover" | "contain";
  productTitleTypography?: TTypography;
  priceTypography?: TTypography;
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

type CardColors = Record<"surface" | "title" | "price" | "accent" | "soldOutButtonText" | "badge" | "badgeText" | "border", string>;

interface CardProps {
  product: Product;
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

/** A card's photo in its shape, with the badge on the one on screen: a product's card and a link's alike. */
function CardPhoto({ imageUrl, onScreen, words, colors }: { imageUrl: string | null | undefined; onScreen: boolean; words: CardWords; colors: CardColors }) {
  const { text, fontScaling } = useTheme();
  return (
    <View style={[styles.photo, { aspectRatio: words.photoAspect, backgroundColor: colors.surface }]}>
      {imageUrl ? <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} resizeMode={words.photoFit} transition={0} /> : null}
      {onScreen ? (
        <View style={[styles.badge, { backgroundColor: colors.badge }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.badgeText }, text("body", { size: 10, weight: "700" })]}>
            {words.onScreenLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A link the host added, in the grid among the products and drawn as their cards are (the photo, the
 * badge when it is on screen, the title and the price), with no star and no Add to Cart: it is opened,
 * not bought. A tap opens its page (the screen, once the sheet has closed); a link the app can't open
 * (not https) is words, not a button.
 */
const LinkCard = memo(function LinkCard({ link, onScreen, words, colors, onOpen }: { link: ReplayShopLink; onScreen: boolean; words: CardWords; colors: CardColors; onOpen: (link: ReplayShopLink) => void }) {
  const { text, fontScaling } = useTheme();
  const canOpen = !!link.url;
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole={canOpen ? "button" : "text"}
        accessibilityLabel={[link.title, link.price || null, onScreen ? words.onScreenLabel : null].filter(Boolean).join(", ")}
        disabled={!canOpen}
        onPress={() => onOpen(link)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <CardPhoto imageUrl={link.imageUrl} onScreen={onScreen} words={words} colors={colors} />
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
 * One product: the photo and words pick it; the star and Add to Cart sit beside them, never inside. The
 * card is its row's height, with Add to Cart at its foot, so a row's buttons line up.
 */
const Card = memo(function Card({ product, onScreen, favorite, beingAuctioned, adding, words, colors, onPick, onToggleFavorite, onQuickAdd }: CardProps) {
  const { text, fontScaling } = useTheme();
  const price = formatMoney(product.priceRange.min);
  const notForSaleLabel = beingAuctioned ? words.auctionLabel : !product.availableForSale ? words.soldOutLabel : null;
  const buttonLabel = notForSaleLabel ?? words.addToCartLabel;
  const buttonInk = notForSaleLabel ? colors.soldOutButtonText : colors.accent;
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[product.title, price, onScreen ? words.onScreenLabel : null].filter(Boolean).join(", ")}
        onPress={() => onPick(product)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <CardPhoto imageUrl={product.featuredImage?.url ?? product.images[0]?.url} onScreen={onScreen} words={words} colors={colors} />
        <View style={styles.cardWords}>
          <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 12.25, weight: "500" }, words.productTitleTypography)]}>
            {product.title}
          </Text>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 12.25, weight: "700" }, words.priceTypography)]}>
            {price}
          </Text>
        </View>
      </Pressable>
      {words.showFavorites ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? words.removeFavoriteLabel : words.addFavoriteLabel}
          accessibilityState={{ selected: favorite }}
          hitSlop={8}
          onPress={() => onToggleFavorite(product)}
          style={styles.favorite}
        >
          <Ionicons name={favorite ? words.favoriteSavedIcon : words.favoriteNotSavedIcon} size={22} color={colors.accent} />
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
            accessibilityLabel={words.addToCartAccessibilityLabel.split("{addToCartLabel}").join(buttonLabel).split("{title}").join(product.title)}
            accessibilityState={{ disabled: notForSaleLabel !== null }}
            disabled={notForSaleLabel !== null}
            onPress={() => onQuickAdd(product)}
            style={({ pressed }) => [styles.quickAdd, { borderColor: notForSaleLabel ? colors.border : colors.accent }, pressed && styles.pressed]}
          >
            <Ionicons name={words.cartIcon} size={16} color={buttonInk} />
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: buttonInk }, text("body", { size: 12.25, weight: "600" })]}>
              {buttonLabel}
            </Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
});

/**
 * "Shop this show": a bar on the recording that opens a sheet of everything the host tagged, two to a
 * row, the product on screen at this moment marked ON SCREEN. Picking one closes the sheet and hands
 * it to the screen, which goes to where the host showed it and opens the variant page over the show.
 * The sheet is part of this tile (§6.2 rule 13). Each card has a favourite star and, when the app turns
 * Quick Add on, an Add to Cart button. No bar when nothing was tagged, so the sheet is never empty.
 * **Links the host added** (2026-10-19: a lot that is a web address, mostly an affiliate link) sit among
 * the products in the host's order, each a card like a product's with no star and no Add to Cart; a pick
 * closes the sheet and hands it to the screen (`onOpenLink`), which opens its page in the app.
 */
export default function ReplayShopBar01({
  visible = true,
  products = [],
  onScreenProductId = null,
  favoriteIds = [],
  auctionProductIds = [],
  bottomInset = 0,
  onPressProduct,
  onOpenLink,
  onToggleFavorite,
  onQuickAdd,
  addingProductIds = [],
  barLabel = DEFAULTS.barLabel,
  sheetTitle = DEFAULTS.sheetTitle,
  onScreenLabel = DEFAULTS.onScreenLabel,
  closeLabel = DEFAULTS.closeLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  showFavorites = true,
  imageAspectRatio = "4:5",
  imageFit = "cover",
  // On every card unless the PM turns it off (§6.2 rule 15); what a tap does is the app's "Quick Add".
  showQuickAdd = true,
  addToCartLabel = DEFAULTS.addToCartLabel,
  addToCartAccessibilityLabel = DEFAULTS.addToCartAccessibilityLabel,
  soldOutLabel = DEFAULTS.soldOutLabel,
  auctionLabel = DEFAULTS.auctionLabel,
  addingLabel = DEFAULTS.addingLabel,
  cartIcon = DEFAULTS.cartIcon,
  barIcon = DEFAULTS.barIcon,
  barColor,
  barTextColor,
  sheetColor,
  sheetTitleColor,
  badgeColor,
  badgeTextColor,
  productTitleColor,
  priceColor,
  accentColor,
  soldOutButtonTextColor,
  productTitleTypography,
  priceTypography,
  sheetHeightPercent,
  spacing,
  sheetOpen: sheetOpenByScreen,
  onSheetOpenChange,
}: ReplayShopBar01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const reduceMotion = useReduceMotion();
  // The screen's word on whether the sheet is open when it gives one, else the tile's own.
  const [ownSheetOpen, setOwnSheetOpen] = useState(false);
  const sheetOpen = typeof sheetOpenByScreen === "boolean" ? sheetOpenByScreen : ownSheetOpen;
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
    [runAfterClose],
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
  const openLink = useCallback((link: ReplayShopLink) => closeThen(() => latest.current.onOpenLink?.(link)), [closeThen]);
  const quickAdd = useCallback((product: Product) => closeThen(() => latest.current.onQuickAdd?.(product)), [closeThen]);
  const toggleFavorite = useCallback((product: Product) => latest.current.onToggleFavorite?.(product), []);

  // Where the shopper was in the list, to the point. The sheet's list is gone while the sheet is closed, so it
  // opens again there, not at the top (SUP-979, 2026-11-16) nor at the start of a row (2026-12-24: only the
  // top card was kept, so a short scroll went back to the top). Read once per opening, so the list never
  // moves under the shopper while it is open.
  const list = useRef<FlashListRef<Product | ReplayShopLink>>(null);
  const place = useRef<PlaceInList | null>(null);
  const rememberPlace = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!list.current) return;
      const cardIndex = Math.max(0, list.current.getFirstVisibleIndex());
      const cardTop = list.current.getLayout(cardIndex);
      const card = products[cardIndex];
      if (!cardTop || !card) return;
      const scrolledPast = event.nativeEvent.contentOffset.y - list.current.getFirstItemOffset() - cardTop.y;
      place.current = { cardId: card.id, cardIndex, scrolledPast };
    },
    [products],
  );
  const reopenAt = useMemo(() => {
    if (!place.current) return null;
    const { cardId, cardIndex, scrolledPast } = place.current;
    // The card may have moved since (a product added or gone): by its id, else where it was.
    const now = products.findIndex((item) => item.id === cardId);
    const index = now >= 0 ? now : cardIndex;
    return index < products.length ? { index, scrolledPast } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only when the sheet opens or closes
  }, [sheetOpen]);

  const words = useMemo<CardWords>(
    () => ({
      onScreenLabel: onScreenLabel || DEFAULTS.onScreenLabel,
      addFavoriteLabel: addFavoriteLabel || DEFAULTS.addFavoriteLabel,
      removeFavoriteLabel: removeFavoriteLabel || DEFAULTS.removeFavoriteLabel,
      favoriteSavedIcon: iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon),
      favoriteNotSavedIcon: iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon),
      addToCartLabel: addToCartLabel || DEFAULTS.addToCartLabel,
      addToCartAccessibilityLabel: addToCartAccessibilityLabel || DEFAULTS.addToCartAccessibilityLabel,
      soldOutLabel: soldOutLabel || DEFAULTS.soldOutLabel,
      auctionLabel: auctionLabel || DEFAULTS.auctionLabel,
      addingLabel: addingLabel || DEFAULTS.addingLabel,
      cartIcon: iconOr(cartIcon, DEFAULTS.cartIcon),
      showFavorites: showFavorites !== false,
      showQuickAdd: showQuickAdd === true,
      photoAspect: aspectOf(imageAspectRatio) ?? 4 / 5,
      // Anything but "contain" (a bad publish included) fills the shape.
      photoFit: imageFit === "contain" ? "contain" : "cover",
      productTitleTypography,
      priceTypography,
    }),
    [imageAspectRatio, imageFit, onScreenLabel, addFavoriteLabel, removeFavoriteLabel, favoriteSavedIcon, favoriteNotSavedIcon, addToCartLabel, addToCartAccessibilityLabel,
      soldOutLabel, auctionLabel, addingLabel, cartIcon, showFavorites, showQuickAdd, productTitleTypography, priceTypography],
  );
  const colors = useMemo<CardColors>(
    () => ({
      surface: "#F1F1F1",
      title: getThemeValue(productTitleColor, "colors.onBackground"),
      price: getThemeValue(priceColor, "colors.onBackground"),
      accent: getThemeValue(accentColor, "colors.primary"),
      soldOutButtonText: getThemeValue(soldOutButtonTextColor, "#707070"),
      badge: getThemeValue(badgeColor, "colors.primary"),
      badgeText: getThemeValue(badgeTextColor, "colors.onPrimary"),
      border: "#E2E2E2",
    }),
    [getThemeValue, productTitleColor, priceColor, accentColor, soldOutButtonTextColor, badgeColor, badgeTextColor],
  );

  const renderItem = useCallback<ListRenderItem<Product | ReplayShopLink>>(
    ({ item, index }) => (
      // A cell per column, with the gutter split so both cards are the same width.
      <View style={index % 2 === 0 ? styles.leftCell : styles.rightCell}>
        {isLink(item) ? (
          <LinkCard link={item} onScreen={item.id === onScreenProductId} words={words} colors={colors} onOpen={openLink} />
        ) : (
          <Card
            product={item}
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
    [onScreenProductId, favoriteIds, auctionProductIds, addingProductIds, words, colors, pick, openLink, toggleFavorite, quickAdd],
  );

  if (!visible || products.length === 0) return null;
  const barInk = getThemeValue(barTextColor, "#FFFFFF");
  const barWords = barLabel || DEFAULTS.barLabel;
  const close = closeLabel || DEFAULTS.closeLabel;
  const titleInk = getThemeValue(sheetTitleColor, "colors.onBackground");

  return (
    <View style={[styles.barRow, spacingStyle(spacing, SPACING)]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={barWords}
        onPress={() => setSheetOpen(true)}
        style={({ pressed }) => [styles.bar, { backgroundColor: getThemeValue(barColor, "rgba(17,17,17,0.45)") }, pressed && styles.pressed]}
      >
        <Ionicons name={iconOr(barIcon, DEFAULTS.barIcon)} size={18} color={barInk} />
        <Text allowFontScaling={fontScaling} style={[{ color: barInk }, text("body", { size: 14, weight: "600" })]}>
          {barWords}
        </Text>
      </Pressable>

      <Modal
        visible={sheetOpen}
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
              <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: titleInk }, text("heading", { size: 17.5, weight: "700" })]}>
                {sheetTitle || DEFAULTS.sheetTitle}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={close} hitSlop={10} onPress={() => setSheetOpen(false)} style={({ pressed }) => pressed && styles.pressed}>
                <Ionicons name="close" size={26} color={titleInk} />
              </Pressable>
            </View>
            <FlashList
              data={products}
              numColumns={2}
              keyExtractor={(item) => item.id}
              getItemType={(item) => (isLink(item) ? "link" : "product")}
              renderItem={renderItem}
              extraData={renderItem}
              contentContainerStyle={styles.grid}
              ref={list}
              initialScrollIndex={reopenAt?.index}
              initialScrollIndexParams={reopenAt ? { viewOffset: reopenAt.scrolledPast } : undefined}
              onScroll={rememberPlace}
            />
          </View>
        </View>
        {/* The sheet's own toast surface: a Modal draws above the app's. */}
        <ToastHost />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  barRow: { flexDirection: "row", alignItems: "center" },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 10 },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden" },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  grid: { paddingHorizontal: 12, paddingBottom: 16 },
  // The list stretches each cell to its row's tallest card; the cell and its card fill it, and Add to Cart
  // sits at the card's foot, so a row's buttons line up (ENG-1004: a one-line title lifted its button).
  leftCell: { flex: 1, paddingRight: 6, paddingBottom: 16 },
  rightCell: { flex: 1, paddingLeft: 6, paddingBottom: 16 },
  card: { flex: 1, gap: 6 },
  photo: { aspectRatio: 4 / 5, borderRadius: 8, overflow: "hidden" },
  badge: { position: "absolute", top: 8, left: 8, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  cardWords: { paddingTop: 6, gap: 2 },
  favorite: { position: "absolute", top: 8, right: 8 },
  quickAdd: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 34,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
  },
  pressed: { opacity: 0.8 },
});
