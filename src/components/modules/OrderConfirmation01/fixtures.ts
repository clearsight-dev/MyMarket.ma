import type { TSpacing } from "@tiledev/types";
import type { OrderConfirmation01Props } from "./index";

/** What every confirmation needs: the page passes where Continue Shopping goes, and the phone's insets. */
const page = { onContinue: () => undefined, topInset: 47, bottomInset: 34 };

/** A signed-in shopper's order, as the page passes it once the number is found. */
const signedIn = { ...page, orderNumber: "1042", email: "shopper@ambermarie.com" };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  signedIn,
  // A guest: no number to look up, and no email the app knows.
  guest: { ...page },
  // Signed in, but the number isn't found yet (or never is).
  numberNotFound: { ...page, orderNumber: null, email: "shopper@ambermarie.com" },
  withoutEmail: { ...page, orderNumber: "1042", email: null },
  blankWords: { ...page, orderNumber: "  ", email: "" },
  orderNumberHidden: { ...signedIn, showOrderNumber: false },
  relabelled: {
    ...signedIn,
    title: "Order received!",
    orderNumberPrefix: "No. ",
    messageWithEmail: "Your receipt went to {email}. Not there? Check the spam folder of {email}.",
    messageWithoutEmail: "A receipt is on its way.",
    continueLabel: "Back to the Shop",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    ...signedIn,
    title: "",
    orderNumberPrefix: "",
    messageWithEmail: "",
    messageWithoutEmail: "",
    continueLabel: "",
  },
  unknownIcon: { ...signedIn, icon: "not-an-icon" },
  pmLook: {
    ...signedIn,
    icon: "bag-check-outline",
    iconSize: 60,
    backgroundColor: "#101010",
    circleColor: "#202020",
    iconColor: "#303030",
    titleColor: "#404040",
    titleTypography: { fontSize: 20 },
    orderNumberColor: "#505050",
    messageColor: "#606060",
    messageTypography: { fontSize: 16 },
    buttonColor: "#707070",
    buttonTextColor: "#808080",
    spacing: { paddingTop: 16, paddingLeft: 32, marginBottom: 8 },
  },
  // What a bad publish could send: words where numbers and switches belong, numbers where words
  // belong, and words and negatives in the spacing.
  badLiveLayerValues: {
    ...signedIn,
    iconSize: "big" as unknown as number,
    showOrderNumber: "no" as unknown as boolean,
    title: 7 as unknown as string,
    orderNumberPrefix: 0 as unknown as string,
    messageWithEmail: false as unknown as string,
    continueLabel: [] as unknown as string,
    spacing: { paddingLeft: "wide", paddingRight: -1, paddingTop: "12", marginTop: "lots" } as unknown as TSpacing,
  },
  iconTooBig: { ...signedIn, iconSize: 500 },
  iconTooSmall: { ...signedIn, iconSize: 2 },
} satisfies Record<string, OrderConfirmation01Props>;
