import type { SentNotification } from "@tiledev/sdk-tile-notification";
import type { TSpacing } from "@tiledev/types";
import { APP_INFO } from "@/core/providers";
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
  // Opens a collection.
  saleStart: sentNotification({
    id: "sent-301",
    title: "Thursday Sale",
    body: "Our sale starts Thursday at 6pm CT",
    sentAt: sentMinutesAgo(18 * HOUR),
    imageUrl: "https://cdn.example.com/notifications/thursday-sale.jpg",
    link: appLink("collections/thursday-sale"),
  }),
  // Opens a product.
  newArrival: sentNotification({
    id: "sent-302",
    title: "New Arrivals",
    body: "The fall sweaters are here. Tap to shop them before they're gone.",
    sentAt: sentMinutesAgo(11 * DAY),
    imageUrl: "https://cdn.example.com/notifications/sweaters.jpg",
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

const sent = [notifications.saleStart, notifications.newArrival, notifications.discountCode];

const today = new Date();
/** A time on the phone's calendar, `daysBack` days before today: the day headings go by these days. */
const sentOnDay = (daysBack: number, hour: number, minute: number) =>
  new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysBack, hour, minute).toISOString();

/** Notifications sent over several days, newest first, as the SDK hands them over. */
export const sentOverDays = {
  thisMorning: sentNotification({
    id: "day-1",
    title: "New dresses this morning",
    body: "Just landed. Tap to shop them.",
    sentAt: sentOnDay(0, 0, 1),
    imageUrl: "https://cdn.example.com/notifications/dresses.jpg",
    link: appLink("collections/dresses"),
  }),
  // A minute before midnight: yesterday's, however few hours ago that is.
  lastThingYesterday: sentNotification({ id: "day-2", title: "Last night's show", body: "Watch it back.", sentAt: sentOnDay(1, 23, 59) }),
  yesterdayMorning: sentNotification({ id: "day-3", title: "Sizes are back", body: "The best sellers, restocked.", sentAt: sentOnDay(1, 9, 0) }),
  lastWeekend: sentNotification({ id: "day-4", title: "Weekend sale", body: "20% off everything.", sentAt: sentOnDay(3, 12, 0) }),
  // A date that can't be read: under Past.
  undated: sentNotification({ id: "day-5", title: "Sent some time", body: "No date on this one.", sentAt: "last Tuesday" }),
} satisfies Record<string, SentNotification>;

const overDays = [
  sentOverDays.thisMorning,
  sentOverDays.lastThingYesterday,
  sentOverDays.yesterdayMorning,
  sentOverDays.lastWeekend,
  sentOverDays.undated,
];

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
      notifications.saleStart,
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
  // The times hidden, in one list and under day headings; a bad publish of the switch keeps them.
  timesHidden: { notifications: sent, canOpen: opensWhenLinked, showTime: false },
  timesHiddenByDay: { notifications: overDays, groupByDay: true, showTime: false },
  timesSwitchNotABoolean: { notifications: sent, showTime: "no" as unknown as boolean },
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
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { retryTextColor: "#101010" },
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
  // The PM's colours as the theme's: the six names.
  themeColours: {
    notifications: sent,
    canOpen: opensWhenLinked,
    groupByDay: true,
    titleColor: "colors.primary",
    bodyColor: "colors.accent",
    timeColor: "colors.accent",
    separatorColor: "colors.onBackground",
    accentColor: "colors.accent",
    dayHeadingColor: "colors.primary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    notifications: sent,
    canOpen: opensWhenLinked,
    groupByDay: true,
    titleColor: "grey-ish",
    bodyColor: "  ",
    timeColor: 7 as unknown as string,
    separatorColor: "colors.",
    accentColor: "#GGGGGG",
    retryTextColor: "",
    dayHeadingColor: "heading",
  },
  pmImagesAndSeparators: { notifications: sent, canOpen: opensWhenLinked, imageSize: 72, imageRadius: 36, separatorColor: "#555555" },
  withBottomInset: { notifications: sent, canOpen: opensWhenLinked, bottomInset: 34 },
  // Under day headings: Today, Yesterday and Past.
  byDay: { notifications: overDays, canOpen: opensWhenLinked, groupByDay: true },
  // Out of order, with nothing sent yesterday: the headings keep their order, and Yesterday has none.
  byDayOutOfOrderNoYesterday: {
    notifications: [sentOverDays.lastWeekend, sentOverDays.thisMorning, sentOverDays.undated],
    groupByDay: true,
  },
  byDayRelabelled: {
    notifications: overDays,
    groupByDay: true,
    todayLabel: "Aujourd'hui",
    yesterdayLabel: "Hier",
    pastLabel: "Plus tôt",
    dayHeadingColor: "#5D4037",
    dayHeadingTypography: { fontSize: 18, fontWeight: "600" },
    dayHeadingSpacing: { paddingTop: 24, paddingLeft: 20 },
  },
  byDayWordsCleared: {
    notifications: overDays,
    groupByDay: true,
    todayLabel: "",
    yesterdayLabel: 4 as unknown as string,
    pastLabel: "",
    dayHeadingSpacing: { paddingTop: "lots", paddingLeft: -4, marginTop: "6" } as unknown as TSpacing,
  },
  // A bad publish where the switch takes true or false: one list.
  byDayNotABoolean: { notifications: overDays, groupByDay: "yes" as unknown as boolean },

  // As the screen draws it: the app's own icon where a notification has no image (on by default).
  withAppIcon: { notifications: sent, canOpen: opensWhenLinked, appIcon: APP_INFO.icon },
  // The PM's own picture in its place, in a bigger, round image box.
  placeholderPicked: {
    notifications: sent,
    appIcon: APP_INFO.icon,
    placeholderImage: "https://cdn.example.com/notifications/store-mark.png",
    imageSize: 72,
    imageRadius: 36,
  },
  // Pictures that can't be drawn: not https, and not words. The app's icon stays.
  placeholderNotHttps: { notifications: sent, appIcon: APP_INFO.icon, placeholderImage: "http://cdn.example.com/notifications/store-mark.png" },
  placeholderNotWords: { notifications: sent, appIcon: APP_INFO.icon, placeholderImage: 7 as unknown as string },
  placeholderOff: { notifications: sent, appIcon: APP_INFO.icon, showImagePlaceholder: false },
  // A bad publish where the switch takes true or false: it stays on.
  placeholderNotABoolean: { notifications: sent, appIcon: APP_INFO.icon, showImagePlaceholder: "no" as unknown as boolean },
  placeholderWithoutImages: { notifications: sent, appIcon: APP_INFO.icon, showImages: false },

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
