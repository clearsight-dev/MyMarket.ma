import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { SuccessSheet } from "./SuccessSheet";

/** One waited-on size, ready to draw: the screen formats the price and date. */
export interface WaitlistGridItem {
  /** The variant's id: the card's key. */
  id: string;
  title: string;
  /** "Blue / S". Hidden when it is Shopify's placeholder, "Default Title". */
  variantTitle?: string | null;
  /** Already formatted, e.g. "$58.00". */
  price: string;
  imageUrl?: string | null;
  hasVideo?: boolean;
  /** Already formatted, e.g. "Jul 27, 2026". None for an entry an earlier app stored without a date. */
  addedOn?: string | null;
  /**
   * The footer: pre-order it, add it now it's back, say the cart already holds every unit, say its
   * product is being auctioned (it can't be bought from here: decided 2026-10-06, Head of Engineering),
   * or wait.
   */
  action: "preorder" | "addToCart" | "inCart" | "auctioned" | "waiting";
  favorite?: boolean;
  /** A cart write for this card is in flight: a spinner on its button, and no second tap. */
  busy?: boolean;
}

export interface WaitlistGrid01Props {
  llPath?: string;
  /** The screen is showing its empty state instead. Nothing renders, children included. */
  hidden?: boolean;
  items?: TList<WaitlistGridItem>;
  loading?: boolean;
  error?: boolean;
  errorLabel?: TText;
  retryLabel?: TText;

  /** `{date}` becomes the date the size was added. */
  addedOnLabel?: TText;
  preorderLabel?: TText;
  addToCartLabel?: TText;
  waitingLabel?: TText;
  /** When the shopper's cart already holds every unit. */
  inCartLabel?: TText;
  /** When the product is being auctioned: no button. Cleared, the tile's own words show. */
  auctionedLabel?: TText;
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
  showRemove?: TBoolean;
  showVariant?: TBoolean;
  showAddedOn?: TBoolean;
  columns?: TEnum<"1" | "2">;
  imageAspectRatio?: TEnum<"4:5" | "1:1" | "3:4" | "2:3">;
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
  cardColor?: TColor;
  titleColor?: TColor;
  priceColor?: TColor;
  /** The pre-order and Add to Cart button. */
  buttonColor?: TColor;
  buttonTextColor?: TColor;
  waitingColor?: TColor;
  waitingTextColor?: TColor;
  starColor?: TColor;
  /** The star on a favourite. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteSavedIcon?: TText;
  /** The star on a product that isn't a favourite yet. An Ionicons name; a name Ionicons doesn't have draws the default. */
  favoriteNotSavedIcon?: TText;
  removeColor?: TColor;
  titleTypography?: TTypography;
  priceTypography?: TTypography;

  /** `playVideo` is true when the photo (not the text) was tapped. */
  onPressItem?: (item: WaitlistGridItem, options: { playVideo: boolean }) => void;
  onToggleFavorite?: (item: WaitlistGridItem) => void;
  onRemove?: (item: WaitlistGridItem) => void;
  onPreorder?: (item: WaitlistGridItem) => void;
  onAddToCart?: (item: WaitlistGridItem) => void;
  onRetry?: () => void;
  /**
   * Tiles that scroll above the cards (the list's heading). The grid is the screen's scroller, so
   * what scrolls with it has to be inside it: the documented exception to "no tile inside a tile".
   * JSX children, which the dashboard's Layers tree reads.
   */
  children?: ReactNode;

  /** The "Success!" sheet after a card's add landed (part of the grid: §6.2 rule 13). */
  sheetVisible?: boolean;
  /** The line just added: its product's title, formatted price and photo. */
  sheetTitle?: string;
  sheetPrice?: string;
  sheetImageUrl?: string | null;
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
  sheetBackgroundColor?: TColor;
  sheetBackdropColor?: TColor;
  sheetAccentColor?: TColor;
  sheetHeadingTypography?: TTypography;
  /** Sheet corner radius, 0–24. */
  sheetRadius?: TNumber;
  /** Sheet photo corner radius, 0–16. */
  thumbRadius?: TNumber;
}

const DEFAULTS = {
  addedOnLabel: "Added on {date}",
  preorderLabel: "Preauthorize Now",
  addToCartLabel: "Add to Cart",
  waitingLabel: "Waiting for restock",
  inCartLabel: "In your cart",
  auctionedLabel: "Being auctioned",
  removeLabel: "Remove {title} from waitlist",
  playVideoLabel: "{title}, play video",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  errorLabel: "Couldn't load your waitlist",
  retryLabel: "Retry",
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
const ASPECT: Record<string, number> = { "4:5": 4 / 5, "1:1": 1, "3:4": 3 / 4, "2:3": 2 / 3 };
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
  aspect: number;
  fit: "cover" | "contain";
  radius: number;
  border: boolean;
  showFavorites: boolean;
  showVideoBadge: boolean;
  showRemove: boolean;
  showVariant: boolean;
  showAddedOn: boolean;
  /** The star's icons, each one Ionicons has. */
  favoriteSavedIcon: IconName;
  favoriteNotSavedIcon: IconName;
  /** The cards' words (the sheet has its own). */
  labels: Omit<typeof DEFAULTS, "sheetHeading" | "checkoutLabel" | "continueLabel" | "closeLabel" | "favoriteSavedIcon" | "favoriteNotSavedIcon">;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
}

type CardColors = Record<
  "card" | "border" | "lightBackground" | "title" | "price" | "button" | "buttonText" | "waiting" | "waitingText" | "star" | "remove" | "overlay" | "textOnOverlay",
  string
>;

interface CardProps {
  item: WaitlistGridItem;
  options: CardOptions;
  colors: CardColors;
  onPress: (item: WaitlistGridItem, options: { playVideo: boolean }) => void;
  onToggleFavorite: (item: WaitlistGridItem) => void;
  onRemove: (item: WaitlistGridItem) => void;
  onAction: (item: WaitlistGridItem) => void;
}

/**
 * Production's waitlist card: the photo, the star and the video badge; the title with the bin; the
 * price, the size waited on and when; and a full-width footer to pre-order, add or wait. Every control
 * is a sibling of the photo's link, never inside it, so each stays reachable to screen readers.
 */
const Card = memo(function Card({ item, options: cardOptions, colors, onPress, onToggleFavorite, onRemove, onAction }: CardProps) {
  const { text, fontScaling } = useTheme();
  const footerRadius = { borderBottomLeftRadius: Math.max(0, cardOptions.radius - 1), borderBottomRightRadius: Math.max(0, cardOptions.radius - 1) };
  const showVariant = cardOptions.showVariant && !!item.variantTitle && item.variantTitle !== DEFAULT_VARIANT_TITLE;
  const label = item.action === "preorder" ? cardOptions.labels.preorderLabel : cardOptions.labels.addToCartLabel;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, borderWidth: cardOptions.border ? 1 : 0, borderRadius: cardOptions.radius },
      ]}
    >
      <View>
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={item.hasVideo ? cardOptions.labels.playVideoLabel.split("{title}").join(item.title) : item.title}
          onPress={() => onPress(item, { playVideo: true })}
          style={({ pressed }) => pressed && styles.pressed}
        >
          {item.imageUrl ? (
            <Image
              source={{ uri: sized(item.imageUrl, 660) }}
              style={[styles.image, { aspectRatio: cardOptions.aspect, backgroundColor: colors.lightBackground }]}
              resizeMode={cardOptions.fit}
              transition={0}
            />
          ) : (
            <View style={[styles.image, { aspectRatio: cardOptions.aspect, backgroundColor: colors.lightBackground }]} />
          )}
        </Pressable>
        {cardOptions.showVideoBadge && item.hasVideo ? (
          <View pointerEvents="none" style={[styles.video, { backgroundColor: colors.overlay }]}>
            <Ionicons name="play" size={16} color={colors.textOnOverlay} />
          </View>
        ) : null}
        {cardOptions.showFavorites ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.favorite ? cardOptions.labels.removeFavoriteLabel : cardOptions.labels.addFavoriteLabel}
            accessibilityState={{ selected: !!item.favorite }}
            hitSlop={8}
            onPress={() => onToggleFavorite(item)}
            style={styles.favorite}
          >
            <Ionicons name={item.favorite ? cardOptions.favoriteSavedIcon : cardOptions.favoriteNotSavedIcon} size={22} color={colors.star} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={() => onPress(item, { playVideo: false })}
            style={({ pressed }) => [styles.titleLink, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 17, lineHeight: 23 }, cardOptions.titleTypography)]}>
              {item.title}
            </Text>
          </Pressable>
          {cardOptions.showRemove ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cardOptions.labels.removeLabel.split("{title}").join(item.title)}
              hitSlop={8}
              onPress={() => onRemove(item)}
              style={({ pressed }) => pressed && styles.pressedSoft}
            >
              <Ionicons name="trash-outline" size={20} color={colors.remove} />
            </Pressable>
          ) : null}
        </View>
        <Text allowFontScaling={fontScaling} style={[{ color: colors.price }, text("body", { size: 17.5, weight: "700" }, cardOptions.priceTypography)]}>{item.price}</Text>
        {showVariant ? <Text allowFontScaling={fontScaling} style={[{ color: colors.title }, text("body", { size: 17 })]}>{item.variantTitle}</Text> : null}
        {cardOptions.showAddedOn && item.addedOn ? (
          <Text allowFontScaling={fontScaling} style={[{ color: colors.title }, text("body", { size: 15 })]}>
            {cardOptions.labels.addedOnLabel.split("{date}").join(item.addedOn)}
          </Text>
        ) : null}
      </View>

      {item.action === "waiting" || item.action === "inCart" || item.action === "auctioned" ? (
        <View style={[styles.footer, footerRadius, { backgroundColor: colors.waiting }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: colors.waitingText }, text("body", { size: 14 })]}>
            {item.action === "inCart"
              ? cardOptions.labels.inCartLabel
              : item.action === "auctioned"
                ? cardOptions.labels.auctionedLabel
                : cardOptions.labels.waitingLabel}
          </Text>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: !!item.busy, busy: !!item.busy }}
          disabled={!!item.busy}
          onPress={() => onAction(item)}
          style={({ pressed }) => [
            styles.footer,
            footerRadius,
            { backgroundColor: colors.button },
            item.busy && styles.busy,
            pressed && styles.pressed,
          ]}
        >
          {item.busy ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text allowFontScaling={fontScaling} style={[{ color: colors.buttonText }, text("body", { size: 14, weight: "600" })]}>{label}</Text>
          )}
        </Pressable>
      )}
    </View>
  );
});

/**
 * The waitlist's grid, and only that: one card per size waited on, with the loading and error
 * states. A FlashList, the screen's scroller, so a long waitlist costs about one screen of cards; the
 * list's heading scrolls above the cards as its child. The screen passes the items in, formatted.
 */
export default function WaitlistGrid01({
  hidden = false,
  items = [],
  loading = false,
  error = false,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  addedOnLabel = DEFAULTS.addedOnLabel,
  preorderLabel = DEFAULTS.preorderLabel,
  addToCartLabel = DEFAULTS.addToCartLabel,
  waitingLabel = DEFAULTS.waitingLabel,
  inCartLabel = DEFAULTS.inCartLabel,
  auctionedLabel,
  removeLabel = DEFAULTS.removeLabel,
  playVideoLabel = DEFAULTS.playVideoLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  loadingLabel = DEFAULTS.loadingLabel,
  showFavorites = true,
  showVideoBadge = true,
  showRemove = true,
  showVariant = true,
  showAddedOn = true,
  columns = "2",
  imageAspectRatio = "4:5",
  imageFit = "cover",
  spacing,
  gap = 8,
  cardRadius = 16,
  showCardBorder = true,
  cardColor = "colors.elevated",
  titleColor = "colors.text",
  priceColor = "colors.text",
  buttonColor = "colors.primary",
  buttonTextColor = "colors.onPrimary",
  waitingColor = "colors.surface",
  waitingTextColor = "colors.muted",
  starColor = "colors.primary",
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  removeColor = "colors.logout",
  titleTypography,
  priceTypography,
  onPressItem,
  onToggleFavorite,
  onRemove,
  onPreorder,
  onAddToCart,
  onRetry,
  children,
  sheetVisible = false,
  sheetTitle,
  sheetPrice,
  sheetImageUrl,
  checkingOut = false,
  bottomInset = 16,
  onCloseSheet,
  onCheckout,
  sheetHeading = DEFAULTS.sheetHeading,
  checkoutLabel = DEFAULTS.checkoutLabel,
  continueLabel = DEFAULTS.continueLabel,
  closeLabel = DEFAULTS.closeLabel,
  sheetBackgroundColor,
  sheetBackdropColor,
  sheetAccentColor,
  sheetHeadingTypography,
  sheetRadius,
  thumbRadius,
}: WaitlistGrid01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const colors = useMemo<CardColors>(
    () => ({
      card: getThemeValue(cardColor),
      border: getThemeValue("colors.border"),
      lightBackground: getThemeValue("colors.surface"),
      title: getThemeValue(titleColor),
      price: getThemeValue(priceColor),
      button: getThemeValue(buttonColor),
      buttonText: getThemeValue(buttonTextColor),
      waiting: getThemeValue(waitingColor),
      waitingText: getThemeValue(waitingTextColor),
      star: getThemeValue(starColor),
      remove: getThemeValue(removeColor),
      overlay: getThemeValue("colors.overlay"),
      textOnOverlay: getThemeValue("colors.onPrimary"),
    }),
    [getThemeValue, cardColor, titleColor, priceColor, buttonColor, buttonTextColor, waitingColor, waitingTextColor, starColor, removeColor],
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
  const lastRow = Math.floor(Math.max(items.length - 1, 0) / columnCount) * columnCount;
  const gapBetweenCards = clamp(gap, 4, 16, 8);
  const options = useMemo<CardOptions>(
    () => ({
      aspect: ASPECT[imageAspectRatio] ?? ASPECT["4:5"],
      // Anything but "contain" (a bad publish included) fills the shape.
      fit: imageFit === "contain" ? "contain" : "cover",
      radius: clamp(cardRadius, 0, 24, 16),
      border: showCardBorder,
      showFavorites,
      showVideoBadge,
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
    [imageAspectRatio, imageFit, cardRadius, showCardBorder, showFavorites, showVideoBadge, showRemove, showVariant, showAddedOn,
      favoriteSavedIcon, favoriteNotSavedIcon, addedOnLabel, preorderLabel, addToCartLabel, waitingLabel, inCartLabel, auctionedLabel, removeLabel, playVideoLabel, addFavoriteLabel, removeFavoriteLabel,
      errorLabel, retryLabel, loadingLabel, titleTypography, priceTypography],
  );

  // Cards get callbacks with one identity for the grid's life, reading the screen's latest ones.
  const latestCallbacks = useRef({ onPressItem, onToggleFavorite, onRemove, onPreorder, onAddToCart });
  latestCallbacks.current = { onPressItem, onToggleFavorite, onRemove, onPreorder, onAddToCart };
  const press = useCallback((item: WaitlistGridItem, pressOptions: { playVideo: boolean }) => latestCallbacks.current.onPressItem?.(item, pressOptions), []);
  const favorite = useCallback((item: WaitlistGridItem) => latestCallbacks.current.onToggleFavorite?.(item), []);
  const remove = useCallback((item: WaitlistGridItem) => latestCallbacks.current.onRemove?.(item), []);
  const pressCardButton = useCallback((item: WaitlistGridItem) => {
    if (item.action === "preorder") latestCallbacks.current.onPreorder?.(item);
    else if (item.action === "addToCart") latestCallbacks.current.onAddToCart?.(item);
  }, []);

  const renderItem = useCallback<ListRenderItem<WaitlistGridItem>>(
    ({ item, index }) => (
      <View
        style={[
          styles.cell,
          cellPadding(index % columnCount, columnCount, left, right, gapBetweenCards, top + (index < columnCount ? marginTop : 0), bottom + (index >= lastRow ? marginBottom : 0)),
        ]}
      >
        <Card item={item} options={options} colors={colors} onPress={press} onToggleFavorite={favorite} onRemove={remove} onAction={pressCardButton} />
      </View>
    ),
    [columnCount, left, right, gapBetweenCards, top, bottom, marginTop, marginBottom, lastRow, options, colors, press, favorite, remove, pressCardButton],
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
      <Text allowFontScaling={fontScaling} style={[styles.center, { color: getThemeValue("colors.muted") }, text("body", { size: 14 })]}>{errorLabel}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.retry, { backgroundColor: colors.button }, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: colors.buttonText }, text("body", { size: 14, weight: "600" })]}>{retryLabel}</Text>
      </Pressable>
    </View>
  ) : null;

  // The sheet mounts the first time it opens, so it costs the grid's first frame nothing.
  const [sheetMounted, setSheetMounted] = useState(sheetVisible);
  useEffect(() => {
    if (sheetVisible) setSheetMounted(true);
  }, [sheetVisible]);

  const sheet = sheetMounted ? (
    <SuccessSheet
      visible={sheetVisible}
      title={sheetTitle}
      price={sheetPrice}
      imageUrl={sheetImageUrl}
      checkingOut={checkingOut}
      bottomInset={bottomInset}
      onClose={onCloseSheet}
      onCheckout={onCheckout}
      heading={sheetHeading}
      checkoutLabel={checkoutLabel}
      continueLabel={continueLabel}
      closeLabel={closeLabel}
      backgroundColor={sheetBackgroundColor}
      backdropColor={sheetBackdropColor}
      accentColor={sheetAccentColor}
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
        data={items}
        numColumns={columnCount}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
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
  // Grows so every footer in a row sits at the same height.
  body: { flex: 1, gap: 10, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 14 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  titleLink: { flex: 1 },
  footer: { height: 50, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  state: { padding: 32, alignItems: "center" },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
});
