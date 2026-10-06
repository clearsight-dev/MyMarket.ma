import type { TSpacing } from "@tiledev/types";
import type { NotificationList01Props, NotificationListItem } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "18 hours ago" stays 18 hours ago. */
const sentMinutesAgo = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();
const HOUR = 60;
const DAY = 24 * HOUR;

/** Sent notifications as the screen passes them, newest first. */
export const notifications = {
  // Opens a live show.
  liveShow: {
    id: "sent-301",
    title: "Thursday Live Show",
    body: "Live Show for Thursday at 6pm CT",
    sentAt: sentMinutesAgo(18 * HOUR),
    imageUrl: "https://cdn.amber.example/notifications/live-show.jpg",
    canOpen: true,
  },
  // Opens a product.
  newArrival: {
    id: "sent-302",
    title: "New Arrivals",
    body: "The fall sweaters are here. Tap to shop them before they're gone.",
    sentAt: sentMinutesAgo(11 * DAY),
    imageUrl: "https://cdn.amber.example/notifications/sweaters.jpg",
    canOpen: true,
  },
  // A code with no link and no image: its row can't be tapped.
  discountCode: {
    id: "sent-303",
    title: "Don't forget: 20% off",
    body: "Code: FALL",
    sentAt: sentMinutesAgo(14 * DAY),
    imageUrl: null,
    canOpen: false,
  },
} satisfies Record<string, NotificationListItem>;

/** Notifications that take each of the time words. */
export const sentAtEveryAge: NotificationListItem[] = [
  { id: "age-1", title: "Seconds old", body: null, sentAt: sentMinutesAgo(0) },
  { id: "age-2", title: "One minute old", body: null, sentAt: sentMinutesAgo(1) },
  { id: "age-3", title: "Minutes old", body: null, sentAt: sentMinutesAgo(5) },
  { id: "age-4", title: "One hour old", body: null, sentAt: sentMinutesAgo(HOUR) },
  { id: "age-5", title: "Hours old", body: null, sentAt: sentMinutesAgo(3 * HOUR + 20) },
  { id: "age-6", title: "One day old", body: null, sentAt: sentMinutesAgo(DAY) },
  { id: "age-7", title: "Days old", body: null, sentAt: sentMinutesAgo(21 * DAY) },
];

const sent = [notifications.liveShow, notifications.newArrival, notifications.discountCode];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  sent: { items: sent },
  everyAge: { items: sentAtEveryAge },
  // The time words in a PM's own way of saying them.
  everyAgeRelabelled: {
    items: sentAtEveryAge,
    justNowLabel: "moments ago",
    oneMinuteAgoLabel: "a minute ago",
    minutesAgoLabel: "{count} min ago",
    oneHourAgoLabel: "an hour ago",
    hoursAgoLabel: "{count} hr ago",
    oneDayAgoLabel: "yesterday",
    daysAgoLabel: "{count}d ago",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    items: sentAtEveryAge,
    justNowLabel: "",
    oneMinuteAgoLabel: "",
    minutesAgoLabel: "",
    oneHourAgoLabel: "",
    hoursAgoLabel: "",
    oneDayAgoLabel: "",
    daysAgoLabel: "",
  },
  partlyEmpty: {
    items: [
      { id: "only-title", title: "Only a title", body: null, sentAt: sentMinutesAgo(2 * HOUR), canOpen: true },
      { id: "only-text", title: null, body: "Only some text", sentAt: sentMinutesAgo(3 * HOUR), canOpen: true },
      // Nothing to read: not drawn.
      { id: "nothing", title: null, body: "", sentAt: sentMinutesAgo(4 * HOUR), canOpen: true },
      { id: "no-date", title: "A date that can't be read", body: "Sent some time", sentAt: "last Tuesday" },
      // `canOpen` left out: the row can't be tapped.
      { id: "no-link", title: "No link", body: "Nothing to open", sentAt: sentMinutesAgo(5 * HOUR) },
    ],
  },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Checking for news" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  // A refetch while rows are showing keeps them.
  reloadingWithRows: { items: sent, loading: true },
  error: { error: true },
  errorRelabelled: { error: true, errorLabel: "No news right now", retryLabel: "Try Again" },
  errorWordsCleared: { error: true, errorLabel: "", retryLabel: "" },
  // A failed refresh keeps the rows already shown.
  errorWithRows: { items: sent, error: true },
  empty: { items: [] },
  hidden: { items: sent, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  refreshing: { items: sent, refreshing: true },
  pmLook: {
    items: sent,
    showSeparators: false,
    showImages: false,
    bodyLines: 1,
    titleColor: "#111111",
    bodyColor: "#222222",
    timeColor: "#333333",
    accentColor: "#444444",
  },
  pmImagesAndSeparators: { items: sent, imageSize: 72, imageRadius: 36, separatorColor: "#555555" },
  withBottomInset: { items: sent, bottomInset: 34 },
  // What a bad publish could send: words and out-of-range numbers in the number fields, and words
  // and negatives in the spacing.
  badLiveLayerValues: {
    items: sent,
    imageSize: "big" as unknown as number,
    imageRadius: -3,
    bodyLines: 40,
    bottomInset: "tall" as unknown as number,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, NotificationList01Props>;
