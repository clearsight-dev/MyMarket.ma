import type { TSpacing } from "@tiledev/types";
import type { AppSettings01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  notificationsOn: { notificationsOn: true },
  notificationsOff: { notificationsOn: false },
  statusNotKnownYet: { notificationsOn: null },
  statusHidden: { notificationsOn: true, showNotificationsStatus: false },
  notificationsOnly: { notificationsOn: true, showAccessibility: false },
  accessibilityOnly: { notificationsOn: true, showNotifications: false },
  bothRowsHidden: { notificationsOn: true, showNotifications: false, showAccessibility: false },
  // Labels a PM cleared in the Live Layer.
  notificationsLabelCleared: { notificationsOn: true, notificationsLabel: "" },
  accessibilityLabelCleared: { notificationsOn: true, accessibilityLabel: "" },
  bothLabelsCleared: { notificationsOn: true, notificationsLabel: "", accessibilityLabel: "" },
  pillWordsCleared: { notificationsOn: false, notificationsOnLabel: "", notificationsOffLabel: "" },
  noDividersOrArrows: { notificationsOn: true, showDividers: false, showChevrons: false },
  pmWordsAndIcons: {
    notificationsOn: true,
    notificationsOnLabel: "On",
    notificationsLabel: "Push Alerts",
    accessibilityLabel: "Display & Text",
    notificationsIcon: "megaphone-outline",
    accessibilityIcon: "eye-outline",
  },
  // The Notification Center row, turned on: drawn first.
  withNotificationHistory: { notificationsOn: true, showNotificationHistory: true },
  notificationHistoryInPmWords: {
    notificationsOn: true,
    showNotificationHistory: true,
    notificationHistoryLabel: "Inbox",
    notificationHistoryIcon: "mail-outline",
  },
  notificationHistoryLabelCleared: { notificationsOn: true, showNotificationHistory: true, notificationHistoryLabel: "" },
  // The other rows hidden: the tile still draws for this one.
  notificationHistoryOnly: { notificationsOn: true, showNotificationHistory: true, showNotifications: false, showAccessibility: false },
  // Its label set while it's off: still off.
  notificationHistoryLabelWithoutSwitch: { notificationsOn: true, notificationHistoryLabel: "Inbox" },
  // An icon name that doesn't exist.
  badNotificationHistoryIcon: { notificationsOn: true, showNotificationHistory: true, notificationHistoryIcon: "bell-ringing" },
  // A box per row: outlined, filled and rounded, without icons.
  outlinedRows: { notificationsOn: true, rowStyle: "outlined", rowColor: "#F1F1F1", rowCornerRadius: 8, showIcons: false },
  outlinedRowsWithoutLines: { notificationsOn: true, rowStyle: "outlined", showDividers: false },
  // An unknown row style, and a word and a number out of 0–16 for the corners.
  badRowLook: { notificationsOn: true, rowStyle: "boxed" as unknown as "outlined", rowCornerRadius: "round" as unknown as number },
  badRowCornersTooLarge: { notificationsOn: true, rowStyle: "outlined", rowCornerRadius: 40 },
  // The PM's colours: one of the six theme colours, and colours written out.
  ownColours: {
    notificationsOn: true,
    textColor: "colors.primary",
    iconColor: "#6C5444",
    dividerColor: "rgba(0,0,0,0.3)",
    rowColor: "colors.background",
    pillColor: "colors.accent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    notificationsOn: true,
    textColor: "#12",
    iconColor: "grey-ish",
    dividerColor: "  ",
    rowColor: 7 as unknown as string,
    pillColor: "colors.",
  },
  // What a bad publish could send: icon names that don't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    notificationsOn: true,
    notificationsIcon: "bell-ringing",
    accessibilityIcon: 42 as unknown as string,
    rowSpacing: { paddingTop: "tall", paddingLeft: -8, marginBottom: "4" } as unknown as TSpacing,
  },
} satisfies Record<string, AppSettings01Props>;
