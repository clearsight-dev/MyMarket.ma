import type { TSpacing } from "@tiledev/types";
import type { StoreCreditLedger01Props, StoreCreditLedgerEntry, StoreCreditLedgerKind } from "./index";

/** Lines as the screen passes them, newest first: two in October, two in September. */
export const lines = {
  bonus: { id: "l4", kind: "signupBonus", isCredit: true, amount: "$5.00", date: "Oct 5", month: "October 2026" },
  spent: { id: "l3", kind: "spent", isCredit: false, amount: "$3.00", date: "Oct 2", month: "October 2026", orderName: "#1043" },
  liveShow: { id: "l2", kind: "liveShowReward", isCredit: true, amount: "$2.50", date: "Sep 28", month: "September 2026" },
  expired: { id: "l1", kind: "expired", isCredit: false, amount: "$1.00", date: "Sep 1", month: "September 2026" },
} satisfies Record<string, StoreCreditLedgerEntry>;

const fourLines: StoreCreditLedgerEntry[] = [lines.bonus, lines.spent, lines.liveShow, lines.expired];

/** One line of every kind, in one month. */
const KINDS: StoreCreditLedgerKind[] = [
  "signupBonus", "liveShowReward", "orderReward", "addedByStore", "removedByStore", "spent", "refunded", "expired", "added", "removed",
];
export const everyKind: StoreCreditLedgerEntry[] = KINDS.map((kind, index) => ({
  id: `kind-${kind}`,
  kind,
  isCredit: !["removedByStore", "spent", "expired", "removed"].includes(kind),
  amount: `$${index + 1}.00`,
  date: "Oct 1",
  month: "October 2026",
}));

/** Enough lines to fill more than a screen: the next page loads near the end. */
export const manyLines: StoreCreditLedgerEntry[] = Array.from({ length: 30 }, (_, index): StoreCreditLedgerEntry => ({
  id: `many-${index}`,
  kind: "orderReward",
  isCredit: true,
  amount: "$1.00",
  date: "Aug 1",
  month: "August 2026",
}));

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  lines: { entries: fourLines },
  everyKind: { entries: everyKind },
  // The store's own words replace the kind's words.
  storeWords: { entries: [{ ...lines.bonus, kind: "addedByStore", note: "Sorry for the late delivery" }] },
  // A kind this tile doesn't know reads by which way it went, and a line with no date or amount leaves them out.
  partlyEmpty: {
    entries: [
      { id: "new-kind-in", kind: "cashback" as StoreCreditLedgerKind, isCredit: true, amount: "$4.00", date: "Oct 3", month: "October 2026" },
      { id: "new-kind-out", kind: "fee" as StoreCreditLedgerKind, isCredit: false, amount: "", date: "", month: "October 2026" },
    ],
  },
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
