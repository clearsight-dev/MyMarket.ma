import type { TSpacing, TTypography } from "@tiledev/types";
import type { NoticeCard01Props } from "./index";

const pushOff = {
  visible: true,
  title: "Notifications are off for this app",
  message: "You turned them off in your device settings, so we can't switch them back on from here.",
  actionLabel: "Open Settings",
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  pushOff,
  notShowing: { ...pushOff, visible: false },
  noLink: { ...pushOff, actionLabel: "" },
  noArrow: { ...pushOff, showActionArrow: false },
  titleOnly: { visible: true, title: "Notifications are off for this app" },
  messageOnly: { visible: true, message: "Turn them on in your device settings." },
  nothingToSay: { visible: true, title: "  ", message: "" },
  otherIcon: { ...pushOff, icon: "alert-circle-outline" },
  unknownIcon: { ...pushOff, icon: "not-an-icon" },

  // The PM's look.
  restyled: {
    ...pushOff,
    backgroundColor: "#FFF8E1",
    iconColor: "#C2185B",
    titleColor: "#1B5E20",
    titleTypography: { fontSize: 18, fontWeight: "700" },
    messageColor: "#5D4037",
    actionColor: "#A94D62",
    cornerRadius: 4,
    spacing: { marginTop: 0, marginLeft: 24 },
  },

  // The PM's colours as the theme's: the six names.
  themeColours: {
    ...pushOff,
    backgroundColor: "colors.primary",
    iconColor: "colors.onPrimary",
    titleColor: "colors.onPrimary",
    messageColor: "colors.onPrimary",
    actionColor: "colors.accent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...pushOff,
    backgroundColor: "#12",
    iconColor: "grey-ish",
    titleColor: "  ",
    messageColor: 7 as unknown as string,
    actionColor: "colors.",
  },

  // What a bad publish could send.
  badLiveLayerValues: {
    ...pushOff,
    cornerRadius: "round" as unknown as number,
    titleTypography: { fontSize: "huge" } as unknown as TTypography,
    spacing: { marginTop: "lots", marginLeft: -3 } as unknown as TSpacing,
  },
  cornerRadiusTooLarge: { ...pushOff, cornerRadius: 90 },
} satisfies Record<string, NoticeCard01Props>;
