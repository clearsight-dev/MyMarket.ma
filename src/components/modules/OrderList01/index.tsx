import { Ionicons } from "@expo/vector-icons";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { formatMoney, type Money, type OrderProgress, type OrderSummary } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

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
  orders?: TList<OrderSummary>;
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
   * `rows` (the default): divided rows, the name, date and status stacked, then the total and a chevron.
   * `cards`: a bordered card per order, the status in a pill at the top left and the chevron at the top
   * right, then the name and date on the left and the total on the right.
   */
  rowStyle?: TEnum<"rows" | "cards">;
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
};

/** Space under the last row, above the screen's bottom inset (production's). */
const SPACE_UNDER_LIST = 24;
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
const SPACING: TSpacing = { paddingTop: 18, paddingRight: 16, paddingBottom: 18, paddingLeft: 16 };
const CARD_SPACING: TSpacing = {
  paddingTop: 12, paddingRight: 12, paddingBottom: 12, paddingLeft: 12,
  marginTop: 8, marginRight: 16, marginBottom: 8, marginLeft: 16,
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

/** Money as the shop writes it ("$79.90"); empty for none, or for a value that isn't money. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

/** An order as its row draws it; null for one that isn't an order at all (a bad value), which is skipped. */
function rowOf(order: OrderSummary): OrderRow | null {
  if (!order || typeof order !== "object" || typeof order.id !== "string") return null;
  return {
    id: order.id,
    name: typeof order.name === "string" ? order.name : "",
    date: shortDate(order.processedAt),
    progress: order.progress,
    total: moneyWords(order.totalPrice),
  };
}

type StatusWords = Record<OrderProgress, string>;

interface RowLook {
  /** A card per order, rather than divided rows. */
  cards: boolean;
  spacing: TSpacing;
  showDividers: boolean;
  showChevron: boolean;
  cardRadius: number;
  /** The PM's words before the number and the total: empty for none. */
  orderWords: string;
  totalWords: string;
  nameTypography?: TTypography;
  totalTypography?: TTypography;
  colors: Record<"name" | "details" | "total" | "chevron" | "divider" | "card" | "cardBorder" | "pill" | "pillText", string>;
}

interface RowProps {
  item: OrderRow;
  /** "Fulfilled", in the PM's words; empty for a status the tile doesn't know. */
  status: string;
  look: RowLook;
  onPress: (id: string) => void;
}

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
            {look.showChevron ? <Ionicons name="chevron-forward" size={20} color={look.colors.chevron} style={styles.atTheEnd} /> : null}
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
      {look.showChevron ? <Ionicons name="chevron-forward" size={20} color={look.colors.chevron} /> : null}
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
  rowStyle = "rows",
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
    // An unknown style is `rows`.
    const cards = rowStyle === "cards";
    return {
      cards,
      spacing: spacingStyle(spacing, cards ? CARD_SPACING : SPACING),
      showDividers: showDividers !== false,
      showChevron: showChevron !== false,
      cardRadius: clamp(cardRadius, 0, 24, 12),
      orderWords: typeof orderLabel === "string" ? orderLabel.trim() : "",
      totalWords: typeof totalLabel === "string" ? totalLabel.trim() : "",
      nameTypography,
      totalTypography,
      colors: {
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
  }, [rowStyle, spacing, showDividers, showChevron, cardRadius, orderLabel, totalLabel, nameTypography, totalTypography, getThemeValue, nameColor,
    detailsColor, totalColor, chevronColor, dividerColor, cardColor, cardBorderColor, statusPillColor, statusPillTextColor]);

  // Rows get a tap callback with one identity for the list's life, reading the screen's latest one.
  const latestOnPressOrder = useRef(onPressOrder);
  latestOnPressOrder.current = onPressOrder;
  const pressOrder = useCallback((id: string) => latestOnPressOrder.current?.(id), []);

  const renderItem = useCallback<ListRenderItem<OrderRow>>(
    // A status the tile doesn't know draws no status line.
    ({ item }) => <Row item={item} status={statusWords[item.progress] ?? ""} look={look} onPress={pressOrder} />,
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
  pressed: { opacity: 0.6 },
  pressedButton: { opacity: 0.8 },
  centred: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorState: { gap: 12, padding: 24 },
  centreText: { textAlign: "center" },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  footer: { paddingVertical: 16 },
});
