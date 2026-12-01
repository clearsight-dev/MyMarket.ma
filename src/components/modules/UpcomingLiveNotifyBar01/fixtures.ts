import type { UpcomingLiveNotifyBar01Props } from "./index";

/** A show a week ahead, on Wednesday 3 December 2026 at 18:00 UTC. */
const SHOW = {
  title: "Holiday Gift Drop",
  scheduledAtMs: Date.UTC(2026, 11, 3, 18, 0),
  hostName: "Jess",
  storeName: "Sample Store",
};

const PAGE = { show: SHOW, bottomInset: 34 };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  notReminded: { ...PAGE, notificationsOn: false, pushPermission: "undetermined" },
  reminded: { ...PAGE, notificationsOn: true, pushPermission: "granted" },
  // The phone allows notifications but this device is opted out: Notify me asks, and Turn on opts in.
  granted: { ...PAGE, notificationsOn: false, pushPermission: "granted" },
  // Not asked yet: Notify me asks first.
  undetermined: { ...PAGE, notificationsOn: false, pushPermission: "undetermined" },
  // Refused for good: the question offers Open settings.
  denied: { ...PAGE, notificationsOn: false, pushPermission: "denied" },
  // Unknown (the web, or before the first check): asked like undetermined, never Open settings.
  unknownPermission: { ...PAGE, notificationsOn: false, pushPermission: null },
  // The show isn't upcoming any more: nothing draws.
  hidden: { ...PAGE, notificationsOn: false, pushPermission: "granted", hidden: true },
  // No host named: `{host}` is the store's name.
  noHost: { ...PAGE, show: { ...SHOW, hostName: null }, notificationsOn: false, pushPermission: "undetermined" },
  // A show with no time yet: no tear-off and no time in the summary.
  noTime: { ...PAGE, show: { ...SHOW, scheduledAtMs: null }, notificationsOn: false, pushPermission: "undetermined" },
  pmWords: {
    ...PAGE,
    notificationsOn: false,
    pushPermission: "undetermined",
    buttonLabel: "Remind me",
    askTitle: "Hear from {host}?",
    askBody: "",
    notNowLabel: "Maybe later",
  },
  // A PM who empties every button's words: each keeps its default name.
  wordsCleared: { ...PAGE, notificationsOn: false, pushPermission: "undetermined", buttonLabel: " ", turnOnLabel: "", notNowLabel: "" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    ...PAGE,
    notificationsOn: false,
    pushPermission: "granted",
    backgroundColor: "colors.accent",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
    sheetBackgroundColor: "colors.background",
    sheetTextColor: "colors.primary",
  },
  // What a bad publish could send: colours that aren't, numbers that are words or out of range.
  badValues: {
    ...PAGE,
    notificationsOn: false,
    pushPermission: "granted",
    backgroundColor: "grey-ish",
    buttonColor: "#12",
    buttonTextColor: "",
    buttonRadius: "round" as unknown as number,
    buttonHeight: 200,
    sheetRadius: -4,
  },
} satisfies Record<string, UpcomingLiveNotifyBar01Props>;
