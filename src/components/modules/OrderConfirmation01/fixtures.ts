import type { TSpacing } from "@tiledev/types";
import type { OrderConfirmation01Props } from "./index";

/** What every confirmation needs: the page passes where Continue Shopping goes, and the phone's insets. */
const page = { onContinue: () => undefined, topInset: 47, bottomInset: 34 };

/** A signed-in shopper's order, as the page passes it once the number is found. */
const signedIn = { ...page, orderNumber: "1042", email: "shopper@example.com" };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  signedIn,
  // A guest: no number to look up, and no email the app knows.
  guest: { ...page },
  // Signed in, but the number isn't found yet (or never is).
  numberNotFound: { ...page, orderNumber: null, email: "shopper@example.com" },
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
  // A celebration: a picture in place of the icon, confetti, a square-cornered button at 80%, and a link
  // to the shopper's orders.
  celebration: {
    ...signedIn,
    illustration: "https://cdn.example.com/order-placed.gif",
    showConfetti: true,
    buttonRadius: 2,
    buttonWidth: "80%",
    showViewOrders: true,
    onViewOrders: () => undefined,
  },
  celebrationRelabelled: {
    ...signedIn,
    showViewOrders: true,
    onViewOrders: () => undefined,
    viewOrdersLabel: "My orders",
    viewOrdersColor: "colors.accent",
  },
  // The link on, but a guest: the page passes no way to the orders, so there is no link.
  viewOrdersForGuest: { ...page, showViewOrders: true },
  // What a bad publish could send to the new fields: a picture that isn't https, choices and numbers out of range.
  badCelebrationValues: {
    ...signedIn,
    illustration: "http://example.com/plain.gif",
    showConfetti: "yes" as unknown as boolean,
    buttonRadius: 99,
    buttonWidth: "half" as unknown as "full",
    showViewOrders: "yes" as unknown as boolean,
    onViewOrders: () => undefined,
    viewOrdersLabel: "",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    ...signedIn,
    showViewOrders: true,
    onViewOrders: () => undefined,
    backgroundColor: "#12",
    circleColor: "grey-ish",
    iconColor: "  ",
    titleColor: 7 as unknown as string,
    orderNumberColor: "colors.",
    messageColor: "#GGGGGG",
    buttonColor: "",
    buttonTextColor: "white-ish",
    viewOrdersColor: "#1",
  },
  iconTooBig: { ...signedIn, iconSize: 500 },
  iconTooSmall: { ...signedIn, iconSize: 2 },
} satisfies Record<string, OrderConfirmation01Props>;
