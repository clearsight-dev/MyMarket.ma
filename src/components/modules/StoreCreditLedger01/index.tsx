import { Ionicons } from "@expo/vector-icons";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { formatMoney, type Money, type StoreCreditEntry, type StoreCreditEntryKind } from "@tiledev/sdk-shopify";
import type { TBoolean, TColor, TList, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useEffect, useMemo } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** One line of activity as its row draws it: built by `lineOf` from sdk-shopify's `StoreCreditEntry`, the money and dates formatted. */
interface LedgerLine {
  /** The line's key. */
  id: string;
  /** What it was, worded by the tile (`signupBonusLabel`…). */
  kind: StoreCreditEntryKind;
  /** True when it added to the balance (drawn "+" in the credit colour); false when it took from it ("-"). */
  isCredit: boolean;
  /** Unsigned: "$5.00". The tile adds the sign. Empty: left out. */
  amount: string;
  /** "Oct 5". Empty: left out. */
  date: string;
  /** The heading of the month it's in: "October 2026". Lines in a row with the same month share one heading. */
  month: string;
  /** The store's own words for it. When there are some, they replace the kind's words. */
  note: string | null;
  /** The order it came from, as the shopper knows it: "#1043". */
  orderName: string | null;
}

export interface StoreCreditLedger01Props {
  llPath?: string;
  /** The screen is asking the shopper to sign in instead. Nothing renders. */
  hidden?: boolean;
  /**
   * sdk-shopify's `StoreCreditEntry`s, newest first (`useStoreCreditHistory().entries`). Each line shows
   * its `kind` in the tile's words (or the store's own `note`), the day (`createdAt`, "Oct 5" under its
   * month's heading, "October 2026", in the phone's time zone), the `orderName` it names, and its
   * `amount`, formatted here and signed by `isCredit`.
   */
  entries?: TList<StoreCreditEntry>;
  /** The first load: a spinner until there are lines. */
  loading?: boolean;
  /** The next page is loading: a spinner under the last line. */
  loadingMore?: boolean;
  /** Loading failed: with no lines to show, says so and offers Retry. */
  error?: boolean;
  onRetry?: () => void;
  /** The pull-to-refresh spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the list can't be pulled. */
  onRefresh?: () => void;
  /** The shopper scrolled to half a screen from the end: the screen loads the next page. */
  onEndReached?: () => void;
  /** The button under "No activity yet". Without it, no button is drawn. */
  onEmptyAction?: () => void;
  /** The screen's bottom safe-area inset. The list leaves it, and 24 more, under the last line. */
  bottomInset?: number;

  signupBonusLabel?: TText;
  liveShowRewardLabel?: TText;
  orderRewardLabel?: TText;
  /** Credit the store added by hand. */
  addedByStoreLabel?: TText;
  /** Credit the store took off by hand. */
  removedByStoreLabel?: TText;
  /** Credit used at checkout. */
  spentLabel?: TText;
  /** Credit given back: a refund to store credit, or a payment that didn't go through. */
  refundedLabel?: TText;
  expiredLabel?: TText;
  /** Any other credit added. */
  addedLabel?: TText;
  /** Any other credit taken off. */
  removedLabel?: TText;
  /** After the date when the line names its order. `{name}` becomes the order's number, "#1043". */
  orderLabel?: TText;
  emptyTitle?: TText;
  emptyMessage?: TText;
  emptyActionLabel?: TText;
  errorText?: TText;
  retryLabel?: TText;
  /** For screen readers: the spinner while the first load runs. */
  loadingLabel?: TText;
  /** For screen readers: the spinner under the last line while the next page loads. */
  loadingMoreLabel?: TText;

  showIcons?: TBoolean;
  showMonthHeadings?: TBoolean;
  /** The line under each entry. */
  showDividers?: TBoolean;
  /** Default: the theme's onBackground. */
  labelColor?: TColor;
  labelTypography?: TTypography;
  /** The date and the order. Default: grey, #707070. */
  detailsColor?: TColor;
  /** Money in. Default: the theme's primary. */
  creditColor?: TColor;
  /** Money out. Default: the theme's onBackground. */
  debitColor?: TColor;
  amountTypography?: TTypography;
  /** Default: the theme's onBackground. */
  iconColor?: TColor;
  /** The circle behind each icon. Default: soft grey, #F1F1F1. */
  iconBackgroundColor?: TColor;
  /** Default: grey, #707070. */
  monthColor?: TColor;
  monthTypography?: TTypography;
  /** Default: light grey, #E2E2E2. */
  dividerColor?: TColor;
  /** The spinners, Retry and the empty state's button. Default: the theme's primary. */
  accentColor?: TColor;
  /** The Retry button's words, on its fill. Default: the theme's onPrimary. */
  retryTextColor?: TColor;
  /** Padding and margin of each line. Default: 14 above and below, 16 at the sides. */
  spacing?: TSpacing;
}

/** The words of the Store Credit screen and its ledger labels, and of what's new. */
const DEFAULTS = {
  signupBonusLabel: "Welcome bonus",
  liveShowRewardLabel: "Live show reward",
  orderRewardLabel: "Order reward",
  addedByStoreLabel: "Credit from the team",
  removedByStoreLabel: "Adjustment",
  spentLabel: "Applied to an order",
  refundedLabel: "Refunded",
  expiredLabel: "Expired",
  addedLabel: "Store credit",
  removedLabel: "Redeemed",
  orderLabel: "Order {name}",
  emptyTitle: "No activity yet",
  emptyMessage: "Credit you earn from orders and live shows will show up here, ready to spend on your next order.",
  emptyActionLabel: "Start Shopping",
  errorText: "Couldn't load your activity",
  retryLabel: "Retry",
  loadingLabel: "Loading your activity",
  loadingMoreLabel: "Loading more activity",
};

/** What each kind of line shows in its circle: what happened, not which way the money went. */
const ICONS: Record<StoreCreditEntryKind, keyof typeof Ionicons.glyphMap> = {
  signupBonus: "gift-outline",
  liveShowReward: "videocam-outline",
  orderReward: "bag-check-outline",
  addedByStore: "add-circle-outline",
  removedByStore: "remove-circle-outline",
  spent: "pricetag-outline",
  refunded: "return-down-back-outline",
  expired: "time-outline",
  added: "arrow-down-outline",
  removed: "arrow-up-outline",
};

/** Space under the last line, above the screen's bottom inset. */
const SPACE_UNDER_LIST = 24;
/** No phone's safe area is taller: a bigger inset is a mistake, and leaves this much. */
const MAX_BOTTOM_INSET = 200;
const SPACING: TSpacing = { paddingTop: 14, paddingRight: 16, paddingBottom: 14, paddingLeft: 16 };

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

/** "Oct 5": a day under its month's heading, which already says the year. In the phone's time zone. */
const MONTH_AND_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
/** "October 2026": a month's heading over the lines in it. In the phone's time zone. */
const MONTH_AND_YEAR = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

/** A time from the history (ISO 8601) that can be read, or null. */
function readDate(time: unknown): Date | null {
  if (typeof time !== "string" || !time) return null;
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Money as the shop writes it ("$5.00"); empty for none, or for a value that isn't money. */
function moneyWords(money: Money | null | undefined): string {
  if (!money || typeof money !== "object" || typeof money.amount !== "string" || money.amount.trim() === "") return "";
  return Number.isFinite(Number(money.amount)) ? formatMoney(money) : "";
}

/**
 * An entry as its line draws it; null for one that isn't an entry at all (a bad value), which is
 * skipped. A date that can't be read leaves out the day and starts no month.
 */
function lineOf(entry: StoreCreditEntry): LedgerLine | null {
  if (!entry || typeof entry !== "object" || typeof entry.id !== "string") return null;
  const date = readDate(entry.createdAt);
  return {
    id: entry.id,
    kind: entry.kind,
    isCredit: entry.isCredit === true,
    amount: moneyWords(entry.amount),
    date: date ? MONTH_AND_DAY.format(date) : "",
    month: date ? MONTH_AND_YEAR.format(date) : "",
    note: entry.note,
    orderName: entry.orderName,
  };
}

type KindWords = Record<StoreCreditEntryKind, string>;

/** What the list holds: a month's heading, or a line under it. */
type ListItem =
  | { type: "month"; key: string; month: string; first: boolean }
  | { type: "entry"; key: string; entry: LedgerLine };

interface RowLook {
  spacing: TSpacing;
  showIcons: boolean;
  showDividers: boolean;
  labelTypography?: TTypography;
  amountTypography?: TTypography;
  orderWords: string;
  colors: Record<"label" | "details" | "credit" | "debit" | "icon" | "iconBackground" | "divider", string>;
}

/**
 * One line: what happened in a circle, its words over the date (and the order it names), and the
 * signed amount in the credit or debit colour. The sign says which way as well as the colour, so the
 * direction never rests on colour alone. A screen reader reads it as one: "Welcome bonus, Oct 5, +$5.00".
 */
const Row = memo(function Row({ entry, kindWords, look }: { entry: LedgerLine; kindWords: KindWords; look: RowLook }) {
  const { text, fontScaling } = useTheme();
  const note = typeof entry.note === "string" ? entry.note.trim() : "";
  const label = note || kindWords[entry.kind] || (entry.isCredit ? kindWords.added : kindWords.removed);
  const order = typeof entry.orderName === "string" && entry.orderName ? look.orderWords.split("{name}").join(entry.orderName) : "";
  const details = [entry.date, order].filter(Boolean).join(" · ");
  const amount = entry.amount ? `${entry.isCredit ? "+" : "-"}${entry.amount}` : "";
  const icon = ICONS[entry.kind] ?? (entry.isCredit ? ICONS.added : ICONS.removed);
  return (
    <View
      accessible
      accessibilityLabel={[label, entry.date, order, amount].filter(Boolean).join(", ")}
      style={[
        styles.row,
        look.spacing,
        { borderBottomWidth: look.showDividers ? StyleSheet.hairlineWidth : 0, borderBottomColor: look.colors.divider },
      ]}
    >
      {look.showIcons ? (
        <View style={[styles.circle, { backgroundColor: look.colors.iconBackground }]}>
          <Ionicons name={icon} size={18} color={look.colors.icon} />
        </View>
      ) : null}
      <View style={styles.words}>
        <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: look.colors.label }, text("body", { size: 14, weight: "500" }, look.labelTypography)]}>
          {label}
        </Text>
        {details ? (
          <Text allowFontScaling={fontScaling} style={[{ color: look.colors.details }, text("body", { size: 12.25 })]}>{details}</Text>
        ) : null}
      </View>
      {amount ? (
        <Text
          allowFontScaling={fontScaling}
          style={[{ color: entry.isCredit ? look.colors.credit : look.colors.debit }, text("body", { size: 14, weight: "700" }, look.amountTypography)]}
        >
          {amount}
        </Text>
      ) : null}
    </View>
  );
});

/**
 * The shopper's store-credit activity, newest first and grouped by month, as a Store Credit
 * screen: each line's words, date, signed amount and an icon of what happened. A FlashList,
 * the screen's scroller, with its first-load spinner, its error with Retry, "No activity yet", pull
 * to refresh, and the next page as the shopper nears the end. The screen passes sdk-shopify's history as
 * it is; the tile writes the money and the dates (2026-10-13, "Way 1").
 */
export default function StoreCreditLedger01({
  hidden = false,
  entries = [],
  loading = false,
  loadingMore = false,
  error = false,
  onRetry,
  refreshing = false,
  onRefresh,
  onEndReached,
  onEmptyAction,
  bottomInset = 0,
  signupBonusLabel,
  liveShowRewardLabel,
  orderRewardLabel,
  addedByStoreLabel,
  removedByStoreLabel,
  spentLabel,
  refundedLabel,
  expiredLabel,
  addedLabel,
  removedLabel,
  orderLabel,
  emptyTitle,
  emptyMessage,
  emptyActionLabel,
  errorText,
  retryLabel,
  loadingLabel,
  loadingMoreLabel,
  showIcons = true,
  showMonthHeadings = true,
  showDividers = true,
  labelColor,
  labelTypography,
  detailsColor,
  creditColor,
  debitColor,
  amountTypography,
  iconColor,
  iconBackgroundColor,
  monthColor,
  monthTypography,
  dividerColor,
  accentColor,
  retryTextColor,
  spacing,
}: StoreCreditLedger01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // Formatted once per change of the history, not on every render: the list redraws its lines only when these do.
  const lines = useMemo(
    () => (Array.isArray(entries) ? entries.map(lineOf).filter((line): line is LedgerLine => line !== null) : []),
    [entries],
  );
  const errorWords = textOr(errorText, DEFAULTS.errorText);
  const errorShown = !hidden && error && !loading && lines.length === 0;

  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  const kindWords = useMemo<KindWords>(
    () => ({
      signupBonus: textOr(signupBonusLabel, DEFAULTS.signupBonusLabel),
      liveShowReward: textOr(liveShowRewardLabel, DEFAULTS.liveShowRewardLabel),
      orderReward: textOr(orderRewardLabel, DEFAULTS.orderRewardLabel),
      addedByStore: textOr(addedByStoreLabel, DEFAULTS.addedByStoreLabel),
      removedByStore: textOr(removedByStoreLabel, DEFAULTS.removedByStoreLabel),
      spent: textOr(spentLabel, DEFAULTS.spentLabel),
      refunded: textOr(refundedLabel, DEFAULTS.refundedLabel),
      expired: textOr(expiredLabel, DEFAULTS.expiredLabel),
      added: textOr(addedLabel, DEFAULTS.addedLabel),
      removed: textOr(removedLabel, DEFAULTS.removedLabel),
    }),
    [signupBonusLabel, liveShowRewardLabel, orderRewardLabel, addedByStoreLabel, removedByStoreLabel, spentLabel, refundedLabel, expiredLabel, addedLabel, removedLabel],
  );

  // What every line looks like, worked out once: lines draw again only when it changes.
  const look = useMemo<RowLook>(
    () => ({
      spacing: spacingStyle(spacing, SPACING),
      showIcons: showIcons !== false,
      showDividers: showDividers !== false,
      labelTypography,
      amountTypography,
      orderWords: textOr(orderLabel, DEFAULTS.orderLabel),
      colors: {
        label: getThemeValue(labelColor, "colors.onBackground"),
        details: getThemeValue(detailsColor, "#707070"),
        credit: getThemeValue(creditColor, "colors.primary"),
        debit: getThemeValue(debitColor, "colors.onBackground"),
        icon: getThemeValue(iconColor, "colors.onBackground"),
        iconBackground: getThemeValue(iconBackgroundColor, "#F1F1F1"),
        divider: getThemeValue(dividerColor, "#E2E2E2"),
      },
    }),
    [spacing, showIcons, showDividers, labelTypography, amountTypography, orderLabel, getThemeValue, labelColor, detailsColor, creditColor, debitColor, iconColor, iconBackgroundColor, dividerColor],
  );

  // The month headings go in as items of their own, before the first line of each month.
  const headingsShown = showMonthHeadings !== false;
  const items = useMemo<ListItem[]>(() => {
    const list: ListItem[] = [];
    let month: string | null = null;
    for (const line of lines) {
      if (headingsShown && line.month && line.month !== month) {
        list.push({ type: "month", key: `month:${line.month}:${list.length}`, month: line.month, first: list.length === 0 });
      }
      month = line.month;
      list.push({ type: "entry", key: line.id, entry: line });
    }
    return list;
  }, [lines, headingsShown]);

  const monthStyle = useMemo(
    () => [styles.month, { color: getThemeValue(monthColor, "#707070") }, text("body", { size: 12, weight: "700" }, monthTypography)],
    [getThemeValue, monthColor, text, monthTypography],
  );

  const renderItem = useCallback<ListRenderItem<ListItem>>(
    ({ item }) =>
      item.type === "month" ? (
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[monthStyle, item.first && styles.firstMonth]}>
          {item.month}
        </Text>
      ) : (
        <Row entry={item.entry} kindWords={kindWords} look={look} />
      ),
    [fontScaling, monthStyle, kindWords, look],
  );

  // After every hook, so hiding never changes the hook order.
  if (hidden) return null;

  const accent = getThemeValue(accentColor, "colors.primary");
  if (loading && lines.length === 0) {
    return (
      <View style={styles.state}>
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)} color={accent} />
      </View>
    );
  }

  if (errorShown) {
    const retryWords = textOr(retryLabel, DEFAULTS.retryLabel);
    return (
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
          accessibilityLabel={retryWords}
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, { backgroundColor: accent }, pressed && styles.pressedButton]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(retryTextColor, "colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>{retryWords}</Text>
        </Pressable>
      </View>
    );
  }

  if (lines.length === 0) {
    const actionWords = textOr(emptyActionLabel, DEFAULTS.emptyActionLabel);
    return (
      <View style={styles.state}>
        <View style={[styles.emptyCircle, { backgroundColor: "#F1F1F1" }]}>
          <Ionicons name="wallet-outline" size={26} color="#707070" />
        </View>
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.centreText, { color: getThemeValue("colors.onBackground") }, text("body", { size: 16, weight: "600" })]}>
          {textOr(emptyTitle, DEFAULTS.emptyTitle)}
        </Text>
        <Text allowFontScaling={fontScaling} style={[styles.centreText, { color: "#707070" }, text("body", { size: 14, lineHeight: 20 })]}>
          {textOr(emptyMessage, DEFAULTS.emptyMessage)}
        </Text>
        {onEmptyAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionWords}
            onPress={onEmptyAction}
            style={({ pressed }) => [styles.emptyAction, { borderColor: accent }, pressed && styles.pressedButton]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: accent }, text("body", { size: 14, weight: "600" })]}>{actionWords}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <FlashList
      data={items}
      keyExtractor={(item) => item.key}
      getItemType={(item) => item.type}
      renderItem={renderItem}
      extraData={look}
      showsVerticalScrollIndicator={false}
      // FlashList 2 keeps the visible lines in place when its data changes, by default. When the page's
      // on-focus refresh replaced the entries, that left a blank band above the first month on an iPhone
      // until the shopper scrolled (2026-10-05). A newest-first statement has nothing to hold in place.
      maintainVisibleContentPosition={{ disabled: true }}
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
  // A heading is a label over its lines, small and spaced: it groups them without competing with them.
  month: { paddingTop: 20, paddingRight: 16, paddingBottom: 6, paddingLeft: 16, letterSpacing: 0.6, textTransform: "uppercase" },
  firstMonth: { paddingTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  circle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  words: { flex: 1, gap: 2 },
  // The states sit under the screen's heading, not in the middle of the space below it.
  state: { flex: 1, alignItems: "center", gap: 12, paddingTop: 24, paddingHorizontal: 32 },
  centreText: { textAlign: "center" },
  emptyCircle: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  emptyAction: { marginTop: 4, borderWidth: 1, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 9 },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressedButton: { opacity: 0.8 },
  footer: { paddingVertical: 16 },
});
