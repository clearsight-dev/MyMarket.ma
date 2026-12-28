import type { TSpacing } from "@tiledev/types";
import type { SettingToggle01Props } from "./index";

/** The Notifications screen's setting, in production's words. */
const general = {
  label: "General",
  description: "Push notifications about your orders,\ndeliveries, and account on your device.",
};

/** The Accessibility screen's setting, in production's words. */
const dynamicFontSize = {
  label: "Dynamic Font Size",
  description: "Uses your device settings to show bigger,\neasier-to-read text.",
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  fontSizeOff: { ...dynamicFontSize, value: false },
  fontSizeOn: { ...dynamicFontSize, value: true },
  // Before the first permission check, the switch waits.
  notificationsNotKnownYet: { ...general, value: false, disabled: true },
  notificationsOn: { ...general, value: true, confirmTurnOff: true },
  notificationsOff: { ...general, value: false, confirmTurnOff: true },
  // The shopper confirmed and the screen is turning notifications off.
  notificationsTurningOff: { ...general, value: true, confirmTurnOff: true, turningOff: true },
  noDescription: { ...dynamicFontSize, description: "", value: false },
  // A PM who cleared the label: the setting goes.
  labelCleared: { ...general, label: "", value: true, confirmTurnOff: true },
  pmWords: {
    label: "Offers & Drops",
    description: "Hear about sales first.",
    value: true,
    confirmTurnOff: true,
    accessibilityLabel: "{label} alerts",
    confirmMessage: "Stop hearing about offers?",
    confirmLabel: "Turn Off Offers",
    cancelLabel: "Keep Them On",
    turningOffLabel: "Saving",
  },
  // A PM who empties every screen-reader word and button: each keeps its default name.
  wordsCleared: {
    ...general,
    value: true,
    confirmTurnOff: true,
    accessibilityLabel: "",
    confirmMessage: "",
    confirmLabel: "",
    cancelLabel: "",
    turningOffLabel: "",
  },
  pmColors: { ...general, value: true, switchOnColor: "#123456", switchOffColor: "#E2E2E2", labelColor: "colors.primary" },
  // Turning off asks, with the words on the dialog in the PM's own colours (§6.2 rule 17).
  ownTextColors: { ...general, value: true, confirmTurnOff: true, confirmMessageColor: "#101010", confirmButtonTextColor: "#202020" },
  // The PM's colours as the theme's: the six names, on the setting and its dialog.
  themeColours: {
    ...general,
    value: true,
    confirmTurnOff: true,
    labelColor: "colors.primary",
    descriptionColor: "colors.accent",
    switchOnColor: "colors.accent",
    switchOffColor: "colors.onBackground",
    confirmBackgroundColor: "colors.background",
    confirmMessageColor: "colors.primary",
    confirmBackdropColor: "colors.onBackground",
    confirmAccentColor: "colors.accent",
    confirmButtonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...general,
    value: true,
    confirmTurnOff: true,
    labelColor: "#12",
    descriptionColor: "grey-ish",
    switchOnColor: "  ",
    switchOffColor: 7 as unknown as string,
    confirmBackgroundColor: "colors.",
    confirmMessageColor: "#GGGGGG",
    confirmBackdropColor: "dim",
    confirmAccentColor: "",
    confirmButtonTextColor: "white-ish",
  },
  // What a bad publish could send: words and negatives in the spacing, and words and out-of-range
  // numbers in the dialog's corner radii.
  badLiveLayerValues: {
    ...general,
    value: true,
    confirmTurnOff: true,
    accessibilityLabel: 42 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
    confirmRadius: "round" as unknown as number,
    confirmButtonRadius: 99,
  },
} satisfies Record<string, SettingToggle01Props>;
