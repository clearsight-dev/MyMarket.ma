import { Ionicons } from "@expo/vector-icons";
import { Image } from "@tiledev/react-native-performant-image";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { formatMoney, type Money, type OrderProgress, type OrderSummary } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, type ComponentProps, useEffect, useMemo, useRef } from "react";
import { I18nManager, AccessibilityInfo, ActivityIndicator, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** An order's payment, as a photo card's badge says it. */
export type OrderPaymentState = "paid" | "pending" | "authorized" | "partiallyPaid" | "partiallyRefunded" | "refunded" | "voided" | "expired";

/** sdk-shopify's order, with what a photo card adds when the screen has it: the items' photos and the payment. */
export type ListedOrder = OrderSummary & { images?: string[]; payment?: OrderPaymentState | null };

/** One past order as its row draws it: built by `rowOf` from sdk-shopify's `OrderSummary`, the date and money formatted. */
interface OrderRow {
  /** The order's id: the row's key, and what a tap hands back. */
  id: string;
  /** As the store numbers it, e.g. "#1001". */
  name: string;
  /** When it was placed: "Jul 27, 2026". Empty for an order not processed yet, or a date that can't be read: the line is left out. */
  date: string;
  progress: OrderProgress;
  /** "$79.90". Empty: left out. */
  total: string;
  /** "27/07/2026", a photo card's date. */
  numericDate: string;
  itemCount: number;
  images: string[];
  payment: OrderPaymentState | null;
}

export interface OrderList01Props {
  llPath?: string;
  /** The screen is showing its sign-in prompt or its empty state instead. Nothing renders. */
  hidden?: boolean;
  /**
   * sdk-shopify's `OrderSummary`s, newest first (`useOrders().orders`). Each row shows the order's
   * `name`, the day it was placed (`processedAt`, "Jul 27, 2026" in the phone's time zone), its
   * `progress` and its `totalPrice`, formatted here; a tap hands back its `id`.
   */
  orders?: TList<ListedOrder>;
  /** The orders' photos are still loading (`photoCards`): grey squares hold their place. */
  photosLoading?: boolean;
  /** The first load: a spinner in the middle until there are rows. */
  loading?: boolean;
  /** The next page is loading: a spinner under the last row. */
  loadingMore?: boolean;
  /** Loading failed: with no rows to show, says so and offers Retry. */
  error?: boolean;
  onRetry?: () => void;
  /** The pull-to-refresh spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the list can't be pulled. */
  onRefresh?: () => void;
  /** The shopper scrolled to half a screen from the end: the screen loads the next page. */
  onEndReached?: () => void;
  /** A row was tapped: the order's id. */
  onPressOrder?: (id: string) => void;
  /** The screen's bottom safe-area inset. The list leaves it, and 24 more, under the last row. */
  bottomInset?: number;

  confirmedLabel?: TText;
  partiallyFulfilledLabel?: TText;
  fulfilledLabel?: TText;
  cancelledLabel?: TText;
  errorLabel?: TText;
  retryLabel?: TText;
  /** For screen readers: the spinner while the first load runs. */
  loadingLabel?: TText;
  /** For screen readers: the spinner under the last row while the next page loads. */
  loadingMoreLabel?: TText;

  /**
   * `rows`: divided rows, the name, date and status stacked, then the total and a chevron.
   * `cards`: a bordered card per order, the status in a pill at the top left and the chevron at the top
   * right, then the name and date on the left and the total on the right.
   * `photoCards` (the default): the number and date at the top left, the payment badge and the status with its icon at the
   * top right, the items' photos in a row, then how many items and the total, with the chevron.
   */
  rowStyle?: TEnum<"rows" | "cards" | "photoCards">;
  /** Photo cards: the small words over the order's number. Empty: none. */
  numberLabel?: TText;
  /** Photo cards: how many items; `{count}` becomes the number. */
  itemsLabel?: TText;
  oneItemLabel?: TText;
  /** Photo cards: the payment badge. */
  showPayment?: TBoolean;
  paidLabel?: TText;
  pendingLabel?: TText;
  authorizedLabel?: TText;
  partiallyPaidLabel?: TText;
  partiallyRefundedLabel?: TText;
  refundedLabel?: TText;
  voidedLabel?: TText;
  expiredLabel?: TText;
  /** Words before the order's number ("Order ID:"). Default: none. */
  orderLabel?: TText;
  /** Words before the total ("Total:"). Default: none. */
  totalLabel?: TText;
  /** The line under each row (`rows`). */
  showDividers?: TBoolean;
  showChevron?: TBoolean;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** Default: the theme's onBackground. */
  nameColor?: TColor;
  nameTypography?: TTypography;
  /** The date and the status. Default: grey, #707070. */
  detailsColor?: TColor;
  /** Default: the theme's onBackground. */
  totalColor?: TColor;
  totalTypography?: TTypography;
  /** Default: the theme's onBackground. */
  chevronColor?: TColor;
  /** The spinners and the Retry button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The Retry button's words, on its fill. Default: the theme's onPrimary. */
  retryTextColor?: TColor;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** The card's 1pt border. Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;
  /** The card's corner radius, 0–24 (default 12). */
  cardRadius?: TNumber;
  /** The pill behind the status on a card. Default: soft grey, #F1F1F1. */
  statusPillColor?: TColor;
  /** The status's words in the pill. Default: the theme's onBackground. */
  statusPillTextColor?: TColor;
  /**
   * Padding and margin of each row. Default: 18 above and below, 16 at the sides. Cards: 12 inside,
   * 8 above and below, 16 from the sides.
   */
  spacing?: TSpacing;
}

const DEFAULTS = {
  confirmedLabel: "Confirmed",
  partiallyFulfilledLabel: "Partially fulfilled",
  fulfilledLabel: "Fulfilled",
  cancelledLabel: "Cancelled",
  errorLabel: "Couldn't load your orders",
  retryLabel: "Retry",
  loadingLabel: "Loading your orders",
  loadingMoreLabel: "Loading more orders",
  numberLabel: "Order number",
  itemsLabel: "{count} items",
  oneItemLabel: "1 item",
  paidLabel: "Paid",
  pendingLabel: "Payment pending",
  authorizedLabel: "Payment authorized",
  partiallyPaidLabel: "Partially paid",
  partiallyRefundedLabel: "Partially refunded",
  refundedLabel: "Refunded",
  voidedLabel: "Voided",
  expiredLabel: "Expired",
};

/** A photo card's status: its icon and colour. */
const PROGRESS_LOOKS: Record<OrderProgress, { icon: ComponentProps<typeof Ionicons>["name"]; color: string }> = {
  confirmed: { icon: "checkmark-circle-outline", color: "#4DA095" },
  partiallyFulfilled: { icon: "time-outline", color: "#B7791F" },
  fulfilled: { icon: "checkmark-done-circle-outline", color: "#2F855A" },
  cancelled: { icon: "close-circle-outline", color: "#C53030" },
};
const DONE = { color: "#1E7B34", background: "#E3F4E7" };
const WAITING = { color: "#8A5A00", background: "#FFF3D6" };
const RETURNED = { color: "#5B3A9E", background: "#EFE8FB" };
const ENDED = { color: "#6B6B6B", background: "#EDEDED" };
const PAYMENT_LOOKS: Record<OrderPaymentState, { color: string; background: string }> = {
  paid: DONE, pending: WAITING, authorized: WAITING, partiallyPaid: WAITING,
  partiallyRefunded: RETURNED, refunded: RETURNED, voided: ENDED, expired: ENDED,
};
/** Photos on a card; past these, the last one says how many more ("+7"). */
const MAX_PHOTOS = 4;
const PHOTO_SIZE = 70;

/** Shopify's copy of a photo at the width it is drawn. */
const sized = (url: string, width: number) => (/cdn\.shopify\.com/.test(url) ? `${url}${url.includes("?") ? "&" : "?"}width=${width}` : url);

/** Space under the last row, above the screen's bottom inset (production's). */
const SPACE_UNDER_LIST = 24;
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
const SPACING: TSpacing = { paddingTop: 18, paddingRight: 16, paddingBottom: 18, paddingLeft: 16 };
const CARD_SPACING: TSpacing = {
  paddingTop: 12, paddingRight: 12, paddingBottom: 12, paddingLeft: 12,
  marginTop: 8, marginRight: 16, marginBottom: 8, marginLeft: 16,
};

const PHOTO_CARD_SPACING: TSpacing = {
  paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16,
  marginTop: 16, marginRight: 16, marginBottom: 0, marginLeft: 16,
};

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

/** A value with the PM's words before it ("Total: $79.90"); the value alone without them. */
const withWordsBefore = (words: string, value: string) => (words && value ? `${words} ${value}` : value);

/** Production's short date, "Jul 27, 2026", in the phone's time zone. */
const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/** A time from the order (ISO 8601) as its day, "Jul 27, 2026"; empty for one that can't be read. */
function shortDate(time: unknown): string {
  if (typeof time !== "string" || !time) return "";
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? "" : SHORT_DATE.format(date);
}

/** The same day in figures, "27/07/2026". */
function numericDate(time: unknown): string {
  if (typeof time !== "string" || !time) return "";
  const date = new Date(time);
  const two = (part: number) => String(part).padStart(2, "0");
  return Number.isNaN(date.getTime()) ? "" : `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Money as the shop writes it ("$79.90"); empty for none, or for a value that isn't money. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

/** An order as its row draws it; null for one that isn't an order at all (a bad value), which is skipped. */
function rowOf(order: ListedOrder): OrderRow | null {
  if (!order || typeof order !== "object" || typeof order.id !== "string") return null;
  return {
    id: order.id,
    name: typeof order.name === "string" ? order.name : "",
    date: shortDate(order.processedAt),
    progress: order.progress,
    total: moneyWords(order.totalPrice),
    numericDate: numericDate(order.processedAt),
    itemCount: Math.max(0, Math.floor(Number(order.itemCount) || 0)),
    images: Array.isArray(order.images) ? order.images.filter((url) => typeof url === "string" && url !== "") : [],
    payment: order.payment && order.payment in PAYMENT_LOOKS ? order.payment : null,
  };
}

type StatusWords = Record<OrderProgress, string>;

interface RowLook {
  /** A card per order, rather than divided rows. */
  cards: boolean;
  /** Those cards with the items' photos, the payment and the status's icon. */
  photoCards: boolean;
  photosLoading: boolean;
  numberWords: string;
  itemsWords: string;
  oneItemWords: string;
  /** Null: no payment badges. */
  paymentWords: Record<OrderPaymentState, string> | null;

  spacing: TSpacing;
  showDividers: boolean;
  showChevron: boolean;
  cardRadius: number;
  /** The PM's words before the number and the total: empty for none. */
  orderWords: string;
  totalWords: string;
  nameTypography?: TTypography;
  totalTypography?: TTypography;
  colors: Record<"number" | "name" | "details" | "total" | "chevron" | "divider" | "card" | "cardBorder" | "pill" | "pillText", string>;
}

interface RowProps {
  item: OrderRow;
  /** "Fulfilled", in the PM's words; empty for a status the tile doesn't know. */
  status: string;
  look: RowLook;
  onPress: (id: string) => void;
}

/** The order as a card with its items' photos. A screen reader reads it as one button. */
const PhotoCard = memo(function PhotoCard({ item, status, look, onPress }: RowProps) {
  const { text, fontScaling } = useTheme();
  const progress = PROGRESS_LOOKS[item.progress];
  const payment = item.payment && look.paymentWords ? { words: look.paymentWords[item.payment], ...PAYMENT_LOOKS[item.payment] } : null;
  const items = item.itemCount === 0 ? "" : item.itemCount === 1 ? look.oneItemWords : look.itemsWords.split("{count}").join(String(item.itemCount));
  const total = withWordsBefore(look.totalWords, item.total);
  const more = item.images.length > MAX_PHOTOS ? item.images.length - (MAX_PHOTOS - 1) : 0;
  const placeholders = !item.images.length && look.photosLoading ? Math.min(MAX_PHOTOS, Math.max(1, item.itemCount)) : 0;
  const grey = { color: look.colors.details };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.name, item.date, payment?.words, status, items, total].filter(Boolean).join(", ")}
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [
        styles.photoCard,
        look.spacing,
        { backgroundColor: look.colors.card, borderColor: look.colors.cardBorder, borderRadius: look.cardRadius },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.photoCardTop}>
        <View style={styles.numberColumn}>
          {look.numberWords ? <Text allowFontScaling={fontScaling} style={[grey, styles.atStart, text("body", { size: 13 })]}>{look.numberWords}</Text> : null}
          <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.colors.number }, styles.number, styles.atStart, text("body", { size: 17, weight: "700" }, look.nameTypography)]}>
            {item.name}
          </Text>
          {item.numericDate ? <Text allowFontScaling={fontScaling} style={[grey, styles.atStart, text("body", { size: 13 })]}>{item.numericDate}</Text> : null}
        </View>
        <View style={styles.stateColumn}>
          {payment ? (
            <View style={[styles.payment, { backgroundColor: payment.background }]}>
              <Text allowFontScaling={fontScaling} style={[{ color: payment.color }, text("body", { size: 12, weight: "600" })]}>{payment.words}</Text>
            </View>
          ) : null}
          {status ? (
            <View style={styles.state}>
              {progress ? <Ionicons name={progress.icon} size={20} color={progress.color} /> : null}
              <Text allowFontScaling={fontScaling} style={[{ color: progress?.color ?? look.colors.name }, styles.stateWords, text("body", { size: 15, weight: "700" })]}>{status}</Text>
            </View>
          ) : null}
        </View>
      </View>
      {item.images.length || placeholders ? (
        <View style={styles.photos}>
          {Array.from({ length: placeholders }, (_, index) => <View key={index} testID="order-photo-loading" style={[styles.photoBox, styles.photoLoading]} />)}
          {item.images.slice(0, MAX_PHOTOS).map((url, index) => (
            <View key={`${url}-${index}`} testID="order-photo" style={styles.photoBox}>
              <Image source={{ uri: sized(url, PHOTO_SIZE * 3) }} style={styles.photo} resizeMode="contain" transition={0} />
              {more > 0 && index === MAX_PHOTOS - 1 ? (
                <View style={styles.more}>
                  <Text allowFontScaling={fontScaling} style={[styles.moreWords, text("body", { size: 16, weight: "700" })]}>{`+${more}`}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.photoCardFoot}>
        <View style={styles.footWords}>
          <Text allowFontScaling={fontScaling} style={[{ color: look.colors.total }, styles.atStart, text("body", { size: 14, weight: "600" }, look.totalTypography)]}>
            {[items, total].filter(Boolean).join(" · ")}
          </Text>
        </View>
        {look.showChevron ? <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={22} color={look.colors.chevron} /> : null}
      </View>
    </Pressable>
  );
});

/**
 * Production's order row: the name, date and status stacked on the left, the total, and a chevron. Or,
 * as a card: the status in a pill and the chevron on top, the name and date beside the total. A screen
 * reader reads either as one button: "#1001, Jul 27, 2026, Fulfilled, $79.90".
 */
const Row = memo(function Row({ item, status, look, onPress }: RowProps) {
  const { text, fontScaling } = useTheme();
  const name = withWordsBefore(look.orderWords, item.name);
  const total = withWordsBefore(look.totalWords, item.total);
  const spoken = [name, item.date, status, total].filter(Boolean).join(", ");
  const nameText = (
    <Text allowFontScaling={fontScaling} style={[{ color: look.colors.name }, text("body", { size: 14, weight: "600" }, look.nameTypography)]}>
      {name}
    </Text>
  );
  const dateText = item.date ? (
    <Text allowFontScaling={fontScaling} style={[{ color: look.colors.details }, text("body", { size: 12.25 })]}>{item.date}</Text>
  ) : null;
  const totalText = item.total ? (
    <Text allowFontScaling={fontScaling} style={[{ color: look.colors.total }, text("body", { size: 14, weight: "600" }, look.totalTypography)]}>
      {total}
    </Text>
  ) : null;

  if (look.cards) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={() => onPress(item.id)}
        style={({ pressed }) => [
          styles.card,
          look.spacing,
          { backgroundColor: look.colors.card, borderColor: look.colors.cardBorder, borderRadius: look.cardRadius },
          pressed && styles.pressed,
        ]}
      >
        {status || look.showChevron ? (
          <View style={styles.cardTop}>
            {status ? (
              <View style={[styles.pill, { backgroundColor: look.colors.pill }]}>
                <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.upperCase, { color: look.colors.pillText }, text("body", { size: 12 })]}>
                  {status}
                </Text>
              </View>
            ) : null}
            {/* At the right even without a status. */}
            {look.showChevron ? <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={20} color={look.colors.chevron} style={styles.atTheEnd} /> : null}
          </View>
        ) : null}
        <View style={styles.cardMiddle}>
          <View style={styles.words}>
            {nameText}
            {dateText}
          </View>
          {totalText}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => onPress(item.id)}
      style={({ pressed }) => [
        styles.row,
        look.spacing,
        { borderBottomWidth: look.showDividers ? 1 : 0, borderBottomColor: look.colors.divider },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.words}>
        {nameText}
        {dateText}
        {status ? <Text allowFontScaling={fontScaling} style={[{ color: look.colors.details }, text("body", { size: 10.5 })]}>{status}</Text> : null}
      </View>
      {totalText}
      {look.showChevron ? <Ionicons name={I18nManager.isRTL ? "chevron-back" : "chevron-forward"} size={20} color={look.colors.chevron} /> : null}
    </Pressable>
  );
});

/**
 * The signed-in customer's orders, newest first: a FlashList, the screen's scroller, with its
 * first-load spinner, its error with Retry, pull-to-refresh, and the next page as the shopper nears
 * the end. When there's nothing to list, the screen hides it (`hidden`) and shows its sign-in prompt
 * or empty state instead. The screen passes sdk-shopify's orders as they are; the tile writes the dates
 * and the money (2026-10-13, "Way 1").
 */
export default function OrderList01({
  hidden = false,
  orders = [],
  loading = false,
  loadingMore = false,
  error = false,
  onRetry,
  refreshing = false,
  onRefresh,
  onEndReached,
  onPressOrder,
  bottomInset = 0,
  confirmedLabel,
  partiallyFulfilledLabel,
  fulfilledLabel,
  cancelledLabel,
  errorLabel,
  retryLabel,
  loadingLabel,
  loadingMoreLabel,
  rowStyle = "photoCards",
  photosLoading = false,
  numberLabel = DEFAULTS.numberLabel,
  itemsLabel,
  oneItemLabel,
  showPayment = true,
  paidLabel,
  pendingLabel,
  authorizedLabel,
  partiallyPaidLabel,
  partiallyRefundedLabel,
  refundedLabel,
  voidedLabel,
  expiredLabel,
  orderLabel,
  totalLabel,
  showDividers = true,
  showChevron = true,
  dividerColor,
  nameColor,
  nameTypography,
  detailsColor,
  totalColor,
  totalTypography,
  chevronColor,
  accentColor,
  retryTextColor,
  cardColor,
  cardBorderColor,
  cardRadius,
  statusPillColor,
  statusPillTextColor,
  spacing,
}: OrderList01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // Worked out once per change of the orders, not on every render: the rows redraw only when these do.
  const rows = useMemo(
    () => (Array.isArray(orders) ? orders.map(rowOf).filter((row): row is OrderRow => row !== null) : []),
    [orders],
  );
  const errorWords = textOr(errorLabel, DEFAULTS.errorLabel);
  const errorShown = !hidden && error && !loading && rows.length === 0;

  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  const statusWords = useMemo<StatusWords>(
    () => ({
      confirmed: textOr(confirmedLabel, DEFAULTS.confirmedLabel),
      partiallyFulfilled: textOr(partiallyFulfilledLabel, DEFAULTS.partiallyFulfilledLabel),
      fulfilled: textOr(fulfilledLabel, DEFAULTS.fulfilledLabel),
      cancelled: textOr(cancelledLabel, DEFAULTS.cancelledLabel),
    }),
    [confirmedLabel, partiallyFulfilledLabel, fulfilledLabel, cancelledLabel],
  );

  // What every row looks like, worked out once: rows draw again only when it changes.
  const look = useMemo<RowLook>(() => {
    // An unknown style is `photoCards`.
    const cards = rowStyle === "cards";
    const photoCards = !cards && (rowStyle as string) !== "rows";
    return {
      cards,
      photoCards,
      photosLoading: photosLoading === true,
      numberWords: typeof numberLabel === "string" ? numberLabel.trim() : "",
      itemsWords: textOr(itemsLabel, DEFAULTS.itemsLabel),
      oneItemWords: textOr(oneItemLabel, DEFAULTS.oneItemLabel),
      paymentWords: showPayment === false ? null : {
        paid: textOr(paidLabel, DEFAULTS.paidLabel),
        pending: textOr(pendingLabel, DEFAULTS.pendingLabel),
        authorized: textOr(authorizedLabel, DEFAULTS.authorizedLabel),
        partiallyPaid: textOr(partiallyPaidLabel, DEFAULTS.partiallyPaidLabel),
        partiallyRefunded: textOr(partiallyRefundedLabel, DEFAULTS.partiallyRefundedLabel),
        refunded: textOr(refundedLabel, DEFAULTS.refundedLabel),
        voided: textOr(voidedLabel, DEFAULTS.voidedLabel),
        expired: textOr(expiredLabel, DEFAULTS.expiredLabel),
      },

      spacing: spacingStyle(spacing, photoCards ? PHOTO_CARD_SPACING : cards ? CARD_SPACING : SPACING),
      showDividers: showDividers !== false,
      showChevron: showChevron !== false,
      cardRadius: clamp(cardRadius, 0, 24, 12),
      orderWords: typeof orderLabel === "string" ? orderLabel.trim() : "",
      totalWords: typeof totalLabel === "string" ? totalLabel.trim() : "",
      nameTypography,
      totalTypography,
      colors: {
        // A photo card's number is in the brand colour until the PM picks one.
        number: getThemeValue(nameColor, "colors.primary"),
        name: getThemeValue(nameColor, "colors.onBackground"),
        details: getThemeValue(detailsColor, "#707070"),
        total: getThemeValue(totalColor, "colors.onBackground"),
        chevron: getThemeValue(chevronColor, "colors.onBackground"),
        divider: getThemeValue(dividerColor, "#E2E2E2"),
        card: getThemeValue(cardColor, "#FFFFFF"),
        cardBorder: getThemeValue(cardBorderColor, "#E2E2E2"),
        pill: getThemeValue(statusPillColor, "#F1F1F1"),
        pillText: getThemeValue(statusPillTextColor, "colors.onBackground"),
      },
    };
  }, [rowStyle, photosLoading, numberLabel, itemsLabel, oneItemLabel, showPayment, paidLabel, pendingLabel, authorizedLabel, partiallyPaidLabel,
    partiallyRefundedLabel, refundedLabel, voidedLabel, expiredLabel, spacing, showDividers, showChevron, cardRadius, orderLabel, totalLabel, nameTypography, totalTypography, getThemeValue, nameColor,
    detailsColor, totalColor, chevronColor, dividerColor, cardColor, cardBorderColor, statusPillColor, statusPillTextColor]);

  // Rows get a tap callback with one identity for the list's life, reading the screen's latest one.
  const latestOnPressOrder = useRef(onPressOrder);
  latestOnPressOrder.current = onPressOrder;
  const pressOrder = useCallback((id: string) => latestOnPressOrder.current?.(id), []);

  const renderItem = useCallback<ListRenderItem<OrderRow>>(
    // A status the tile doesn't know draws no status line.
    ({ item }) => {
      const Order = look.photoCards ? PhotoCard : Row;
      return <Order item={item} status={statusWords[item.progress] ?? ""} look={look} onPress={pressOrder} />;
    },
    [statusWords, look, pressOrder],
  );

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  const accent = getThemeValue(accentColor, "colors.primary");
  if (loading && rows.length === 0) {
    return (
      <View style={styles.centred}>
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)} color={accent} />
      </View>
    );
  }

  if (errorShown) {
    const retryWords = textOr(retryLabel, DEFAULTS.retryLabel);
    return (
      <View style={[styles.centred, styles.errorState]}>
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
          accessibilityLabel={retryWords}
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, { backgroundColor: accent }, pressed && styles.pressedButton]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(retryTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>{retryWords}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlashList
      data={rows}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      extraData={look}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: clamp(bottomInset, 0, MAX_BOTTOM_INSET, 0) + SPACE_UNDER_LIST }}
      ListFooterComponent={
        loadingMore ? (
          <ActivityIndicator
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={textOr(loadingMoreLabel, DEFAULTS.loadingMoreLabel)}
            color={accent}
            style={styles.footer}
          />
        ) : null
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing === true} onRefresh={onRefresh} tintColor={accent} colors={[accent]} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  words: { flex: 1, gap: 2 },
  card: { borderWidth: 1, gap: 8 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  pill: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 4, maxWidth: 200 },
  upperCase: { textTransform: "uppercase" },
  atTheEnd: { marginLeft: "auto" },
  cardMiddle: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  photoCard: {
    borderWidth: StyleSheet.hairlineWidth, gap: 14,
    shadowColor: "#000000", shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  photoCardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  numberColumn: { flexShrink: 1, gap: 2 },
  number: { textDecorationLine: "underline" },
  // Figures and Latin words keep to the side reading starts from, in Arabic too.
  atStart: { alignSelf: "flex-start" },
  stateColumn: { flexShrink: 1, alignItems: "flex-end", gap: 8 },
  payment: { borderRadius: 100, paddingHorizontal: 10, paddingVertical: 3 },
  state: { flexDirection: "row", alignItems: "center", gap: 6 },
  stateWords: { flexShrink: 1 },
  photos: { flexDirection: "row", gap: 10 },
  // Four fit the narrowest phone: each gives up width together. The frame keeps a white photo off the white card.
  photoBox: { flexShrink: 1, width: PHOTO_SIZE, aspectRatio: 1, borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: "#E8E8E8", backgroundColor: "#FFFFFF" },
  photo: { width: "100%", height: "100%" },
  photoLoading: { backgroundColor: "#EEEEEE" },
  more: { ...StyleSheet.absoluteFillObject, backgroundColor: "#00000066", alignItems: "center", justifyContent: "center" },
  moreWords: { color: "#FFFFFF" },
  photoCardFoot: { flexDirection: "row", alignItems: "center", gap: 12 },
  footWords: { flex: 1 },
  pressed: { opacity: 0.6 },
  pressedButton: { opacity: 0.8 },
  centred: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorState: { gap: 12, padding: 24 },
  centreText: { textAlign: "center" },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  footer: { paddingVertical: 16 },
});
