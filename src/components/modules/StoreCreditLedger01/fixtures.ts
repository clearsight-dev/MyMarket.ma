import type { Money, StoreCreditEntry, StoreCreditEntryKind } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { StoreCreditLedger01Props } from "./index";

/** sdk-shopify's money, as `useStoreCreditHistory` hands it over. */
export const usd = (amount: string): Money => ({ amount, currencyCode: "USD" });

/**
 * A time on a day in the phone's time zone (`month` 1–12), written as the history sends it (ISO 8601,
 * UTC): the tile shows it as that day, under that month, wherever the test runs.
 */
export const onDay = (year: number, month: number, day: number) => new Date(year, month - 1, day, 15, 4).toISOString();

/** One line of history as sdk-shopify's `useStoreCreditHistory().entries` hands it over. */
export function entry(
  id: string,
  kind: StoreCreditEntryKind,
  isCredit: boolean,
  amount: Money,
  createdAt: string,
  more: Partial<StoreCreditEntry> = {},
): StoreCreditEntry {
  return { id, kind, isCredit, amount, createdAt, expiresAt: null, note: null, orderName: null, ...more };
}

/** Lines as the screen passes them, newest first: two in October, two in September. */
export const lines = {
  bonus: entry("l4", "signupBonus", true, usd("5.00"), onDay(2026, 10, 5)),
  spent: entry("l3", "spent", false, usd("3.00"), onDay(2026, 10, 2), { orderName: "#1043" }),
  liveShow: entry("l2", "liveShowReward", true, usd("2.50"), onDay(2026, 9, 28)),
  expired: entry("l1", "expired", false, usd("1.00"), onDay(2026, 9, 1)),
} satisfies Record<string, StoreCreditEntry>;

const fourLines: StoreCreditEntry[] = [lines.bonus, lines.spent, lines.liveShow, lines.expired];

/** One line of every kind, in one month. */
const KINDS: StoreCreditEntryKind[] = [
  "signupBonus", "liveShowReward", "orderReward", "addedByStore", "removedByStore", "spent", "refunded", "expired", "added", "removed",
];
export const everyKind: StoreCreditEntry[] = KINDS.map((kind, index) =>
  entry(`kind-${kind}`, kind, !["removedByStore", "spent", "expired", "removed"].includes(kind), usd(`${index + 1}.00`), onDay(2026, 10, 1)),
);

/** Enough lines to fill more than a screen: the next page loads near the end. */
export const manyLines: StoreCreditEntry[] = Array.from({ length: 30 }, (_, index) =>
  entry(`many-${index}`, "orderReward", true, usd("1.00"), onDay(2026, 8, 1)),
);

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  lines: { entries: fourLines },
  everyKind: { entries: everyKind },
  // The store's own words replace the kind's words.
  storeWords: { entries: [{ ...lines.bonus, kind: "addedByStore", note: "Sorry for the late delivery" }] },
  // A kind this tile doesn't know reads by which way it went, and a line with no date or amount leaves them out.
  partlyEmpty: {
    entries: [
      entry("new-kind-in", "cashback" as StoreCreditEntryKind, true, usd("4.00"), onDay(2026, 10, 3)),
      // An amount and a time the history didn't send (missing fields).
      entry("new-kind-out", "fee" as StoreCreditEntryKind, false, null as unknown as Money, ""),
    ],
  },
  // Times that can't be read: no day and no month heading, never "Invalid Date"; money that isn't money
  // is left out; an entry that isn't one is skipped.
  unreadable: {
    entries: [
      entry("bad-date", "signupBonus", true, usd("5.00"), "the day before yesterday"),
      entry("bad-amount", "spent", false, { amount: "some", currencyCode: "USD" }, onDay(2026, 10, 2)),
      null as unknown as StoreCreditEntry,
    ],
  },
  // Money written the shop's way, grouped as it groups it.
  bigAmount: { entries: [entry("big", "addedByStore", true, usd("1500"), onDay(2026, 10, 5))] },
  relabelled: {
    entries: fourLines,
    signupBonusLabel: "Thanks for joining",
    spentLabel: "Used at checkout",
    liveShowRewardLabel: "Watched a show",
    expiredLabel: "Ran out",
    orderLabel: "for {name}",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    entries: everyKind,
    signupBonusLabel: "",
    liveShowRewardLabel: "",
    orderRewardLabel: "",
    addedByStoreLabel: "",
    removedByStoreLabel: "",
    spentLabel: "",
    refundedLabel: "",
    expiredLabel: "",
    addedLabel: "",
    removedLabel: "",
    orderLabel: "",
    emptyTitle: "",
    emptyMessage: "",
    emptyActionLabel: "",
    errorText: "",
    retryLabel: "",
    loadingLabel: "",
    loadingMoreLabel: "",
  },
  many: { entries: manyLines },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Checking your credit" },
  // A refresh while lines are showing keeps them.
  reloadingWithLines: { entries: fourLines, loading: true },
  loadingMore: { entries: fourLines, loadingMore: true },
  error: { error: true },
  errorRelabelled: { error: true, errorText: "Your activity didn't load", retryLabel: "Try again" },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { retryTextColor: "#101010" },
  // A failed refresh keeps the lines already shown.
  errorWithLines: { entries: fourLines, error: true },
  empty: { entries: [] },
  emptyRelabelled: {
    entries: [],
    emptyTitle: "Nothing here yet",
    emptyMessage: "Earn credit by watching a live show.",
    emptyActionLabel: "Go shopping",
  },
  hidden: { entries: fourLines, hidden: true },
  hiddenWithError: { hidden: true, error: true },
  refreshing: { entries: fourLines, refreshing: true },
  withBottomInset: { entries: fourLines, bottomInset: 34 },
  pmSwitchesOff: { entries: fourLines, showIcons: false, showMonthHeadings: false, showDividers: false },
  pmLook: {
    entries: fourLines,
    labelColor: "#111111",
    detailsColor: "#222222",
    creditColor: "#008800",
    debitColor: "#880000",
    iconColor: "#333333",
    iconBackgroundColor: "#444444",
    monthColor: "#555555",
    dividerColor: "#666666",
    accentColor: "#777777",
    labelTypography: { fontSize: 16 },
    amountTypography: { fontSize: 18 },
    monthTypography: { fontSize: 13 },
    spacing: { paddingTop: 10, paddingBottom: 10, paddingLeft: 24, paddingRight: 24 },
  },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    entries: fourLines,
    labelColor: "colors.primary",
    detailsColor: "colors.accent",
    creditColor: "colors.accent",
    debitColor: "colors.primary",
    iconColor: "colors.onPrimary",
    iconBackgroundColor: "colors.primary",
    monthColor: "colors.accent",
    dividerColor: "colors.onBackground",
    accentColor: "colors.accent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    entries: fourLines,
    labelColor: "#12",
    detailsColor: "grey-ish",
    creditColor: "  ",
    debitColor: 7 as unknown as string,
    iconColor: "colors.",
    iconBackgroundColor: "#GGGGGG",
    monthColor: "",
    dividerColor: "line",
    accentColor: "brand",
    retryTextColor: "white-ish",
  },
  // What a bad publish could send: words where numbers and switches belong, and words and negatives
  // in the spacing.
  badLiveLayerValues: {
    entries: fourLines,
    bottomInset: "tall" as unknown as number,
    showIcons: "yes" as unknown as boolean,
    signupBonusLabel: 42 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, StoreCreditLedger01Props>;
