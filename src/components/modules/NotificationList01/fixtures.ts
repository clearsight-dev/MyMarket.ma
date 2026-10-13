import type { SentNotification } from "@tiledev/sdk-tile-notification";
import type { TSpacing } from "@tiledev/types";
import type { NotificationList01Props } from "./index";

const MINUTE = 60_000;
/** Times are counted back from when the tests run, so "18 hours ago" stays 18 hours ago. */
const sentMinutesAgo = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();
const HOUR = 60;
const DAY = 24 * HOUR;

/** A push's link the app can open: the store's scheme, then where it leads. */
const appLink = (path: string) => `shop.68843864220.app://${path}`;

/**
 * Which notifications open, as the screen decides it: one with a link. The tests' stand-in for the
 * screen's own rule (which links lead somewhere in the app).
 */
export const opensWhenLinked = (notification: SentNotification) => notification.link !== null;

/** What a test says about a notification; no image and no link unless it says so. */
type NotificationSpec = Pick<SentNotification, "id" | "title" | "body" | "sentAt"> & Partial<SentNotification>;

/** A notification as `useNotificationHistory().notifications` hands it over. */
const sentNotification = (spec: NotificationSpec): SentNotification => ({ imageUrl: null, link: null, ...spec });

/** Sent notifications as the SDK hands them over, newest first. */
export const notifications = {
  // Opens a live show.
  liveShow: sentNotification({
    id: "sent-301",
    title: "Thursday Live Show",
    body: "Live Show for Thursday at 6pm CT",
    sentAt: sentMinutesAgo(18 * HOUR),
    imageUrl: "https://cdn.amber.example/notifications/live-show.jpg",
    link: appLink("live-selling/uhlw2vrkxm"),
  }),
  // Opens a product.
  newArrival: sentNotification({
    id: "sent-302",
    title: "New Arrivals",
    body: "The fall sweaters are here. Tap to shop them before they're gone.",
    sentAt: sentMinutesAgo(11 * DAY),
    imageUrl: "https://cdn.amber.example/notifications/sweaters.jpg",
    link: appLink("products/fall-sweater"),
  }),
  // A code with no link and no image: its row can't be tapped.
  discountCode: sentNotification({
    id: "sent-303",
    title: "Don't forget: 20% off",
    body: "Code: FALL",
    sentAt: sentMinutesAgo(14 * DAY),
    imageUrl: null,
    link: null,
  }),
} satisfies Record<string, SentNotification>;

/** Notifications that take each of the time words. */
export const sentAtEveryAge: SentNotification[] = [
  sentNotification({ id: "age-1", title: "Seconds old", body: null, sentAt: sentMinutesAgo(0) }),
  sentNotification({ id: "age-2", title: "One minute old", body: null, sentAt: sentMinutesAgo(1) }),
  sentNotification({ id: "age-3", title: "Minutes old", body: null, sentAt: sentMinutesAgo(5) }),
  sentNotification({ id: "age-4", title: "One hour old", body: null, sentAt: sentMinutesAgo(HOUR) }),
  sentNotification({ id: "age-5", title: "Hours old", body: null, sentAt: sentMinutesAgo(3 * HOUR + 20) }),
  sentNotification({ id: "age-6", title: "One day old", body: null, sentAt: sentMinutesAgo(DAY) }),
  sentNotification({ id: "age-7", title: "Days old", body: null, sentAt: sentMinutesAgo(21 * DAY) }),
];

const sent = [notifications.liveShow, notifications.newArrival, notifications.discountCode];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  sent: { notifications: sent, canOpen: opensWhenLinked },
  // The screen didn't say which notifications open: none does.
  sentWithoutCanOpen: { notifications: sent },
  // A bad value where the rule goes: none opens.
  badCanOpen: { notifications: sent, canOpen: true as unknown as (notification: SentNotification) => boolean },
  // What a bad feed could send: a gap, a notification with no id, an id alone, words that aren't words.
  badNotifications: {
    notifications: [
      null,
      { ...notifications.newArrival, id: undefined },
      "sent-999",
      { ...notifications.discountCode, id: "sent-304", title: 7, body: {} },
      { ...notifications.discountCode, id: "sent-305", imageUrl: 12, sentAt: 0 },
      notifications.liveShow,
    ] as unknown as SentNotification[],
    canOpen: opensWhenLinked,
  },
  everyAge: { notifications: sentAtEveryAge },
  // The time words in a PM's own way of saying them.
  everyAgeRelabelled: {
    notifications: sentAtEveryAge,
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
    notifications: sentAtEveryAge,
    justNowLabel: "",
    oneMinuteAgoLabel: "",
    minutesAgoLabel: "",
    oneHourAgoLabel: "",
    hoursAgoLabel: "",
    oneDayAgoLabel: "",
    daysAgoLabel: "",
  },
  partlyEmpty: {
    notifications: [
      sentNotification({ id: "only-title", title: "Only a title", body: null, sentAt: sentMinutesAgo(2 * HOUR), link: appLink("collections/new") }),
      sentNotification({ id: "only-text", title: null, body: "Only some text", sentAt: sentMinutesAgo(3 * HOUR), link: appLink("products/tee") }),
      // Nothing to read: not drawn.
      sentNotification({ id: "nothing", title: null, body: "", sentAt: sentMinutesAgo(4 * HOUR), link: appLink("products/tee") }),
      sentNotification({ id: "no-date", title: "A date that can't be read", body: "Sent some time", sentAt: "last Tuesday" }),
      // No link: the row can't be tapped.
      sentNotification({ id: "no-link", title: "No link", body: "Nothing to open", sentAt: sentMinutesAgo(5 * HOUR) }),
    ],
    canOpen: opensWhenLinked,
  },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Checking for news" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  // A refetch while rows are showing keeps them.
  reloadingWithRows: { notifications: sent, canOpen: opensWhenLinked, loading: true },
  error: { error: true },
  errorRelabelled: { error: true, errorLabel: "No news right now", retryLabel: "Try Again" },
  errorWordsCleared: { error: true, errorLabel: "", retryLabel: "" },
  // A failed refresh keeps the rows already shown.
  errorWithRows: { notifications: sent, canOpen: opensWhenLinked, error: true },
  empty: { notifications: [] },
  hidden: { notifications: sent, canOpen: opensWhenLinked, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  refreshing: { notifications: sent, canOpen: opensWhenLinked, refreshing: true },
  pmLook: {
    notifications: sent,
    canOpen: opensWhenLinked,
    showSeparators: false,
    showImages: false,
    bodyLines: 1,
    titleColor: "#111111",
    bodyColor: "#222222",
    timeColor: "#333333",
    accentColor: "#444444",
  },
  pmImagesAndSeparators: { notifications: sent, canOpen: opensWhenLinked, imageSize: 72, imageRadius: 36, separatorColor: "#555555" },
  withBottomInset: { notifications: sent, canOpen: opensWhenLinked, bottomInset: 34 },
  // What a bad publish could send: words and out-of-range numbers in the number fields, and words
  // and negatives in the spacing.
  badLiveLayerValues: {
    notifications: sent,
    canOpen: opensWhenLinked,
    imageSize: "big" as unknown as number,
    imageRadius: -3,
    bodyLines: 40,
    bottomInset: "tall" as unknown as number,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, NotificationList01Props>;
