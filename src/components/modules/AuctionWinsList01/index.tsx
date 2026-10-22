import { Ionicons } from "@expo/vector-icons";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { Image } from "@tiledev/react-native-performant-image";
import type { AuctionWinRow } from "@tiledev/sdk-apptile-live-selling";
import { formatMoney } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** One win as its row draws it: built by `viewOf` from sdk-apptile-live-selling's `AuctionWinRow`, the money formatted. */
interface WinView {
  /** The row's key. */
  id: string;
  /** The SDK's row, handed back as it was given when the row is tapped. */
  row: AuctionWinRow;
  title: string;
  /** The variant, e.g. "S / Blush". Left out when empty, or when it is Shopify's placeholder, "Default Title". */
  variantTitle: string;
  imageUrl: string | null;
  /** The winning bid, formatted: "$25.00". Empty for one that isn't a number: no bid line. */
  bid: string;
  /** Won in a giveaway: drawn as the prize card, the same as the cart's (CartLineList01). */
  giveaway: boolean;
  /** A giveaway's usual price, formatted, drawn struck through before the free word. Empty when it isn't known. */
  retailPrice: string;
}

export interface AuctionWinsList01Props {
  llPath?: string;
  /** The screen is showing something else (sign in, or nothing won). Nothing renders. */
  hidden?: boolean;
  /**
   * sdk-apptile-live-selling's `AuctionWinRow`s (`useAuctionWins().rows`): what the shopper won and
   * hasn't paid for. Each row draws `product.title`, the variant (`variant.title`), its photo
   * (`imageUrl`) and the bid (`winningBid`), formatted here with sdk-shopify's `formatMoney` in the
   * product's currency (`product.currencyCode`, else USD); a giveaway (`isGiveaway`) is the prize card,
   * with the variant's usual price (`variant.price`) struck through. One without an id or a product is skipped.
   */
  rows?: TList<AuctionWinRow>;
  /** The first load: a spinner in the middle until there are items. */
  loading?: boolean;
  /** Loading failed: with nothing to show, says so and offers Retry. */
  error?: boolean;
  onRetry?: () => void;
  /** The pull-to-refresh spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the list can't be pulled. */
  onRefresh?: () => void;
  /** A row was tapped: open its product. The SDK's row, as it was given. */
  onPressRow?: (row: AuctionWinRow) => void;
  /** Room the list leaves under its last row, and 16 more: the screen's bottom inset, when nothing is pinned below. */
  bottomInset?: number;

  /** The banner's heading. */
  bannerTitle?: TText;
  /** Under the heading. */
  bannerSubtitle?: TText;
  /** Under an item. `{bid}` becomes the winning bid. */
  bidLabel?: TText;
  /** Before a giveaway's struck-through price. */
  priceLabel?: TText;
  /** A giveaway's price. */
  freeLabel?: TText;
  /** For screen readers: what a giveaway row says before the free word. */
  giveawayLabel?: TText;
  errorLabel?: TText;
  retryLabel?: TText;
  /** For screen readers: the spinner while the first load runs. */
  loadingLabel?: TText;

  showBanner?: TBoolean;
  /** The line under each row. */
  showDividers?: TBoolean;
  /** Default: the theme's onBackground. */
  bannerTitleColor?: TColor;
  bannerTitleTypography?: TTypography;
  /** Default: grey, #707070. */
  bannerSubtitleColor?: TColor;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** Default: grey, #707070. */
  variantColor?: TColor;
  /** The bid, "Price:" and the free word. Default: the theme's onBackground. */
  priceColor?: TColor;
  priceTypography?: TTypography;
  /** A giveaway prize's card fill, as the cart's prize card. Default: a soft blush, #F7F3F1. */
  prizeCardColor?: TColor;
  /** A giveaway prize's card border. Default: rose, #D9BBAF. */
  prizeCardBorderColor?: TColor;
  /** A giveaway prize's gift. Default: a soft rose, #E0BEB0. */
  prizeIconColor?: TColor;
  /** A giveaway prize's struck-through usual price. Default: a warm grey, #B6B3B2. */
  prizeFullPriceColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** The photo's width and height, 64–120. */
  imageSize?: TNumber;
  /** The photo's corner radius, 0–48. */
  imageRadius?: TNumber;
  /** The loading and pull-to-refresh spinners, and the Retry button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The Retry button's words, on its fill. Default: the theme's onPrimary. */
  retryTextColor?: TColor;
  /** Padding and margin of each row. Default: 16 inside, all round; the divider runs along the row's foot. */
  spacing?: TSpacing;
}

/** Production's words (AuctionWins01, and the wins hook's load error). */
const DEFAULTS = {
  bannerTitle: "🏆 ITEMS YOU WON 🏆",
  bannerSubtitle: "Claim it before they're gone",
  bidLabel: "Your Bid: {bid}",
  priceLabel: "Price:",
  freeLabel: "FREE",
  giveawayLabel: "Won in a giveaway",
  errorLabel: "Couldn't load the items you won",
  retryLabel: "Retry",
  loadingLabel: "Loading the items you won",
};

type Words = Record<keyof typeof DEFAULTS, string>;

/** Shopify's title for a product with no real options: never worth showing. */
const DEFAULT_VARIANT_TITLE = "Default Title";
/** Space under the last row, above the screen's bottom inset (production's). */
const SPACE_UNDER_LIST = 16;
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
const SPACING: TSpacing = { paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 };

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

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/** An already-sized Shopify URL (`photo_660x.jpg`, from the SDK's imageTransform) is used as is. */
const SIZE_SUFFIX = /_\d*x\d*(@\dx)?(_crop_[a-z]+)?\.[a-z0-9]+(\?|$)/i;
function sized(url: string, width: number) {
  if (SIZE_SUFFIX.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

/** A bid or price in the win's currency, as the shop writes it ("$25.00"); empty for one that isn't a number. */
function moneyWords(amount: unknown, currencyCode: string): string {
  const asNumber = typeof amount === "string" && amount.trim() !== "" ? Number(amount) : amount;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? formatMoney({ amount: asNumber.toFixed(2), currencyCode }) : "";
}

/** Words the SDK sent, or nothing for a value that isn't words. */
const wordsOrNothing = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * A win as its row draws it, from sdk-apptile-live-selling's `AuctionWinRow`: the bid and a giveaway's
 * usual price formatted with sdk-shopify's `formatMoney` in the product's currency (USD when it has none),
 * as the app's Items You Won page did before (2026-10-13, "Way 1").
 */
function viewOf(row: AuctionWinRow): WinView {
  const variant = row.variant && typeof row.variant === "object" ? row.variant : null;
  const currencyCode = typeof row.product.currencyCode === "string" && row.product.currencyCode ? row.product.currencyCode : "USD";
  return {
    id: row.id,
    row,
    title: wordsOrNothing(row.product.title),
    variantTitle: wordsOrNothing(variant?.title),
    imageUrl: typeof row.imageUrl === "string" && row.imageUrl ? row.imageUrl : null,
    bid: moneyWords(row.winningBid, currencyCode),
    giveaway: row.isGiveaway === true,
    retailPrice: variant?.price ? moneyWords(variant.price, currencyCode) : "",
  };
}

/** Each win that can be drawn: one that isn't a win, or has no id to key its row or no product, is skipped. */
function viewsOf(rows: TList<AuctionWinRow> | null | undefined): WinView[] {
  return (Array.isArray(rows) ? rows : []).flatMap((row: AuctionWinRow | null | undefined) =>
    row && typeof row === "object" && typeof row.id === "string" && row.id !== "" && row.product && typeof row.product === "object"
      ? [viewOf(row)]
      : [],
  );
}

interface RowLook {
  imageSize: number;
  imageRadius: number;
  showDividers: boolean;
  rowSpacing: TSpacing;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
  colors: Record<
    "title" | "variant" | "price" | "prizeCard" | "prizeCardBorder" | "prizeIcon" | "prizeFullPrice" | "divider" | "imageBackground",
    string
  >;
}

interface RowProps {
  item: WinView;
  look: RowLook;
  words: Words;
  onPress: (row: AuctionWinRow) => void;
}

/**
 * Production's win row, shaped like the cart's: the photo, the title, the variant and the bid. The whole
 * row is one button, read as one element. A giveaway prize is a `PrizeRow` instead.
 */
const Row = memo(function Row({ item, look, words, onPress }: RowProps) {
  const { text, fontScaling } = useTheme();
  const variant = variantWords(item);
  // A bid that can't be read leaves its line out, rather than "Your Bid: " with nothing after it.
  const bid = item.bid ? words.bidLabel.split("{bid}").join(item.bid) : "";
  const spoken = [item.title, variant, bid].filter(Boolean).join(", ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => onPress(item.row)}
      style={({ pressed }) => [
        styles.row,
        look.rowSpacing,
        { borderBottomWidth: look.showDividers ? 1 : 0, borderBottomColor: look.colors.divider },
        pressed && styles.pressed,
      ]}
    >
      <Photo item={item} look={look} />
      <View style={styles.words}>
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={2}
          style={[{ color: look.colors.title }, text("body", { size: 12.25, weight: "600", lineHeight: 17.5 }, look.titleTypography)]}
        >
          {item.title}
        </Text>
        {variant ? (
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.colors.variant }, text("body", { size: 10.5 })]}>
            {variant}
          </Text>
        ) : null}
        {bid ? (
          <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" }, look.priceTypography)]}>
            {bid}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

/**
 * A giveaway prize, drawn exactly as the cart's prize card (CartLineList01's `PrizeRow`; decided
 * 2026-10-05, Head of Engineering: "giveaway design should be same for items you won and normal cart"):
 * a card with a soft fill and a rose border; the photo, the title in bold, the variant, then "Price:"
 * with the usual price struck through and the free word; a gift on the right. The whole card is one
 * button, read as one element.
 */
const PrizeRow = memo(function PrizeRow({ item, look, words, onPress }: RowProps) {
  const { text, fontScaling } = useTheme();
  const variant = variantWords(item);
  const spoken = [item.title, variant, words.giveawayLabel, words.freeLabel].filter(Boolean).join(", ");

  return (
    <View style={[styles.row, look.rowSpacing]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={() => onPress(item.row)}
        style={({ pressed }) => [
          styles.prizeCard,
          { backgroundColor: look.colors.prizeCard, borderColor: look.colors.prizeCardBorder },
          pressed && styles.pressed,
        ]}
      >
        <Photo item={item} look={look} />
        <View style={styles.prizeWords}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={2}
            style={[{ color: look.colors.title }, text("body", { size: 12.25, weight: "700", lineHeight: 17.5 }, look.titleTypography)]}
          >
            {item.title}
          </Text>
          {variant ? (
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.colors.variant }, text("body", { size: 10.5 })]}>
              {variant}
            </Text>
          ) : null}
          <View style={styles.prizePrice}>
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" })]}>
              {words.priceLabel}
            </Text>
            {item.retailPrice ? (
              <Text allowFontScaling={fontScaling} style={[styles.struck, { color: look.colors.prizeFullPrice }, text("body", { size: 12.25 })]}>
                {item.retailPrice}
              </Text>
            ) : null}
            <Text allowFontScaling={fontScaling} style={[{ color: look.colors.price }, text("body", { size: 12.25, weight: "700" }, look.priceTypography)]}>
              {words.freeLabel}
            </Text>
          </View>
        </View>
        <Ionicons name="gift-outline" size={28} color={look.colors.prizeIcon} />
      </Pressable>
    </View>
  );
});

/** The variant line's words, or nothing for Shopify's placeholder. */
const variantWords = (item: WinView) =>
  item.variantTitle && item.variantTitle !== DEFAULT_VARIANT_TITLE ? item.variantTitle : "";

/** A row's photo, the same on every row. */
function Photo({ item, look }: { item: WinView; look: RowLook }) {
  return (
    <View
      style={[
        styles.photo,
        { width: look.imageSize, height: look.imageSize, borderRadius: look.imageRadius, backgroundColor: look.colors.imageBackground },
      ]}
    >
      {item.imageUrl ? (
        <Image source={{ uri: sized(item.imageUrl, look.imageSize * 3) }} style={styles.fill} resizeMode="cover" transition={0} />
      ) : null}
    </View>
  );
}

/**
 * Items You Won: what the shopper won in live auctions and giveaways and hasn't paid for, under
 * production's banner, in rows shaped like the cart's. A FlashList, the tab's scroller, with its
 * first-load spinner, its error with Retry, and pull-to-refresh. Paying is the checkout bar below it
 * (CartSummaryBar01, with the sum of the bids); when nothing was won, the screen hides this and shows
 * its empty state. It takes sdk-apptile-live-selling's `AuctionWinRow`s as they are and formats their
 * money itself (2026-10-13, "Way 1").
 */
export default function AuctionWinsList01({
  hidden = false,
  rows,
  loading = false,
  error = false,
  onRetry,
  refreshing = false,
  onRefresh,
  onPressRow,
  bottomInset = 0,
  bannerTitle,
  bannerSubtitle,
  bidLabel,
  priceLabel,
  freeLabel,
  giveawayLabel,
  errorLabel,
  retryLabel,
  loadingLabel,
  showBanner = true,
  showDividers = true,
  bannerTitleColor,
  bannerTitleTypography,
  bannerSubtitleColor,
  titleColor,
  titleTypography,
  variantColor,
  priceColor,
  priceTypography,
  prizeCardColor,
  prizeCardBorderColor,
  prizeIconColor,
  prizeFullPriceColor,
  dividerColor,
  imageSize,
  imageRadius,
  accentColor,
  retryTextColor,
  spacing,
}: AuctionWinsList01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const items = useMemo(() => viewsOf(rows), [rows]);
  const errorWords = textOr(errorLabel, DEFAULTS.errorLabel);
  const errorShown = !hidden && error && !loading && items.length === 0;

  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  // What every row looks like, worked out once: rows draw again only when it changes.
  const look = useMemo<RowLook>(
    () => ({
      imageSize: Math.round(clamp(imageSize, 64, 120, 96)),
      imageRadius: clamp(imageRadius, 0, 48, 8),
      showDividers: showDividers !== false,
      rowSpacing: spacingStyle(spacing, SPACING),
      titleTypography,
      priceTypography,
      colors: {
        title: getThemeValue(titleColor, "colors.onBackground"),
        variant: getThemeValue(variantColor, "#707070"),
        price: getThemeValue(priceColor, "colors.onBackground"),
        // The cart's prize card (CartLineList01): the design the Head of Engineering sent, 2026-10-05.
        prizeCard: getThemeValue(prizeCardColor, "#F7F3F1"),
        prizeCardBorder: getThemeValue(prizeCardBorderColor, "#D9BBAF"),
        prizeIcon: getThemeValue(prizeIconColor, "#E0BEB0"),
        prizeFullPrice: getThemeValue(prizeFullPriceColor, "#B6B3B2"),
        divider: getThemeValue(dividerColor, "#E2E2E2"),
        imageBackground: "#F1F1F1",
      },
    }),
    [imageSize, imageRadius, showDividers, spacing, titleTypography, priceTypography, getThemeValue, titleColor, variantColor, priceColor,
      prizeCardColor, prizeCardBorderColor, prizeIconColor, prizeFullPriceColor, dividerColor],
  );

  // A word the PM cleared falls back to its default: no blank bid, and every row has a name.
  const words = useMemo<Words>(
    () => ({
      bannerTitle: textOr(bannerTitle, DEFAULTS.bannerTitle),
      bannerSubtitle: textOr(bannerSubtitle, DEFAULTS.bannerSubtitle),
      bidLabel: textOr(bidLabel, DEFAULTS.bidLabel),
      priceLabel: textOr(priceLabel, DEFAULTS.priceLabel),
      freeLabel: textOr(freeLabel, DEFAULTS.freeLabel),
      giveawayLabel: textOr(giveawayLabel, DEFAULTS.giveawayLabel),
      errorLabel: errorWords,
      retryLabel: textOr(retryLabel, DEFAULTS.retryLabel),
      loadingLabel: textOr(loadingLabel, DEFAULTS.loadingLabel),
    }),
    [bannerTitle, bannerSubtitle, bidLabel, priceLabel, freeLabel, giveawayLabel, errorWords, retryLabel, loadingLabel],
  );

  // Rows get a tap callback with one identity for the list's life, reading the screen's latest one.
  const latestOnPressRow = useRef(onPressRow);
  latestOnPressRow.current = onPressRow;
  const pressRow = useCallback((row: AuctionWinRow) => latestOnPressRow.current?.(row), []);
  const redrawWhen = useMemo(() => ({ look, words }), [look, words]);

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  const accent = getThemeValue(accentColor, "colors.primary");
  if (loading && items.length === 0) {
    return (
      <View style={styles.centred}>
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.loadingLabel} color={accent} />
      </View>
    );
  }

  const renderItem: ListRenderItem<WinView> = ({ item }) =>
    item.giveaway ? (
      <PrizeRow item={item} look={look} words={words} onPress={pressRow} />
    ) : (
      <Row item={item} look={look} words={words} onPress={pressRow} />
    );

  return (
    <FlashList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      extraData={redrawWhen}
      contentContainerStyle={{ paddingBottom: clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0) + SPACE_UNDER_LIST }}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        showBanner !== false && items.length > 0 ? (
          <View style={styles.banner}>
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="header"
              style={[styles.centreText, { color: getThemeValue(bannerTitleColor, "colors.onBackground") }, text("subheading", { size: 15.75, weight: "700" }, bannerTitleTypography)]}
            >
              {words.bannerTitle}
            </Text>
            <Text
              allowFontScaling={fontScaling}
              style={[styles.centreText, styles.subtitle, { color: getThemeValue(bannerSubtitleColor, "#707070") }, text("body", { size: 14, weight: "500" })]}
            >
              {words.bannerSubtitle}
            </Text>
          </View>
        ) : null
      }
      ListEmptyComponent={
        errorShown ? (
          <View style={styles.state}>
            {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.centreText, { color: "#707070" }, text("body", { size: 14 })]}
            >
              {errorWords}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={words.retryLabel}
              onPress={onRetry}
              style={({ pressed }) => [styles.retry, { backgroundColor: accent }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(retryTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
                {words.retryLabel}
              </Text>
            </Pressable>
          </View>
        ) : null
      }
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing === true} onRefresh={onRefresh} tintColor={accent} colors={[accent]} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  banner: { alignItems: "center", paddingTop: 24, paddingBottom: 16, paddingHorizontal: 16 },
  subtitle: { marginTop: 8 },
  row: { flexDirection: "row", gap: 12 },
  photo: { overflow: "hidden" },
  fill: { width: "100%", height: "100%" },
  words: { flex: 1, gap: 6 },
  // The cart's prize card (CartLineList01's styles of the same names).
  prizeCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 8, borderWidth: 1 },
  prizeWords: { flex: 1, gap: 4 },
  prizePrice: { marginTop: 6, flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 6 },
  struck: { textDecorationLine: "line-through" },
  pressed: { opacity: 0.6 },
  centred: { flex: 1, alignItems: "center", justifyContent: "center" },
  state: { padding: 32, alignItems: "center" },
  centreText: { textAlign: "center" },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
});
