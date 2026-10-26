import type { TSpacing } from "@tiledev/types";
import type { LogoutButton01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  signedIn: { signedIn: true },
  signedOut: { signedIn: false },
  textCleared: { signedIn: true, label: "" },
  iconHidden: { signedIn: true, showIcon: false },
  centred: { signedIn: true, align: "center" },
  pmWordsAndIcon: { signedIn: true, label: "Sign Out", icon: "exit-outline" },
  // The screen is signing out: the confirmation waits with a spinner.
  loggingOut: { signedIn: true, loggingOut: true },
  pmConfirmation: {
    signedIn: true,
    confirmTitle: "Log Out?",
    confirmMessage: "You'll need to sign in again to see your orders and store credit.",
    confirmLabel: "Log Out",
    cancelLabel: "Stay Signed In",
  },
  // A PM who empties every word of the confirmation: the buttons keep their default names.
  confirmationWordsCleared: { signedIn: true, confirmTitle: "", confirmMessage: "", confirmLabel: "", cancelLabel: "" },
  confirmationWarningColors: { signedIn: true, confirmDestructive: true },
  confirmationIconHidden: { signedIn: true, showConfirmIcon: false },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { confirmTitleColor: "#101010", confirmMessageColor: "#202020", confirmButtonTextColor: "#303030" },
  // The PM's colours as the theme's: the six names, on the button and its confirmation.
  themeColours: {
    signedIn: true,
    color: "colors.primary",
    confirmBackgroundColor: "colors.background",
    confirmTitleColor: "colors.primary",
    confirmMessageColor: "colors.accent",
    confirmBackdropColor: "colors.onBackground",
    confirmAccentColor: "colors.accent",
    confirmButtonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    signedIn: true,
    color: "#12",
    confirmBackgroundColor: "grey-ish",
    confirmTitleColor: "  ",
    confirmMessageColor: 7 as unknown as string,
    confirmBackdropColor: "colors.",
    confirmAccentColor: "#GGGGGG",
    confirmButtonTextColor: "",
  },
  badColoursWarning: { signedIn: true, confirmDestructive: true, confirmAccentColor: "red-ish" },
  // What a bad publish could send: an alignment and icons that don't exist, words and negatives in
  // the spacing, and words and out-of-range numbers in the confirmation's corner radii.
  badLiveLayerValues: {
    signedIn: true,
    align: "middle" as "left",
    icon: "door",
    spacing: { paddingTop: "lots", paddingLeft: -4, marginTop: "8" } as unknown as TSpacing,
    confirmIcon: "door",
    confirmRadius: "round" as unknown as number,
    confirmButtonRadius: 99,
  },
} satisfies Record<string, LogoutButton01Props>;
