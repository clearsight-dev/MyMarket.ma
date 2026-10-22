import type { TSpacing } from "@tiledev/types";
import type { LiveGiveawayButton01Props, LiveGiveawayPrize } from "./index";

/**
 * The prize the host gave away on 2026-10-05 (show `h2rorgm7po`): the giveaway's record names it and
 * its variant, with the variant's price and photo (`variant_price`, `variant_image`, which the SDK reads
 * since "SDK move 5"); once the catalogue answers, the photo and price are the variant's there, and the
 * description the product's.
 */
export const blouse: LiveGiveawayPrize = {
  productName: "LOT #226 - Flutter Sleeve Tie-Front Blouse",
  variantTitle: "Navy / XL",
  retailPrice: "$22.00",
  imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/ae8664fc3f3a404cac8338035ef0defa-Max_1080x1080.jpg?v=1671012000",
  description: "A breezy blouse with flutter sleeves and a tie at the front.\nRelaxed fit; machine wash cold.",
};

/**
 * Before the catalogue answers, on a record without the variant's price and photo (no record seen since
 * 2026-10-06 lacks them, but the sheet still draws one): the product's thumbnail, no price, no description.
 */
const fromTheRecordOnly: LiveGiveawayPrize = {
  productName: blouse.productName,
  variantTitle: "Navy / XL",
  retailPrice: null,
  imageUrl: "https://cdn.shopify.com/s/files/1/0689/7818/0411/products/649fe4436c334b949147b3c4e74519d0-Max_1080x1080.jpg?v=1671011974",
  description: null,
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // A giveaway is open: the pill, with the count.
  open: { prize: blouse, entryCount: 12 },
  noEntriesYet: { prize: blouse, entryCount: 0 },
  // A count that arrives as words still shows.
  countAsWords: { prize: blouse, entryCount: "12" as unknown as number },
  sheetOpen: { prize: blouse, entryCount: 12, sheetVisible: true },
  recordOnly: { prize: fromTheRecordOnly, entryCount: 3, sheetVisible: true },
  // The record hasn't arrived yet: the sheet shows the rest.
  noPrizeYet: { prize: null, entryCount: 0, sheetVisible: true },
  signedOut: { prize: blouse, entryCount: 12, sheetVisible: true, signInToEnter: true },
  waitingForName: { prize: blouse, entryCount: 12, sheetVisible: true, waitingForName: true },
  askForName: { prize: blouse, entryCount: 12, sheetVisible: true, askForName: true, nameMaxLength: 24 },
  // Signed in with no first name on the account (ENG-686): its first and last name, starting from what it has.
  askForAccountName: { prize: blouse, entryCount: 12, sheetVisible: true, askForName: true, accountName: { firstName: "", lastName: "Doe" }, nameMaxLength: 24 },
  accountNameNotSaved: { prize: blouse, entryCount: 12, sheetVisible: true, askForName: true, accountName: { firstName: "", lastName: "" }, nameSaveFailed: true },
  entering: { prize: blouse, entryCount: 12, sheetVisible: true, entering: true },
  entered: { prize: blouse, entryCount: 13, sheetVisible: true, entered: true },
  failed: { prize: blouse, entryCount: 12, sheetVisible: true, entryFailed: true },
  descriptionOff: { prize: blouse, entryCount: 12, sheetVisible: true, showDescription: false },
  // No giveaway open, drawn, or the show isn't on air: nothing.
  hidden: { visible: false, prize: blouse, entryCount: 12, sheetVisible: true },
  relabelled: {
    prize: blouse,
    entryCount: 12,
    sheetVisible: true,
    askForName: true,
    nudgeLabel: "WIN IT",
    entriesLabel: "in",
    sheetTitle: "Win this",
    subtitle: "Free to enter",
    variantLabel: "Size:",
    priceLabel: "Worth:",
    freeLabel: "ON US",
    descriptionTitle: "Details",
    enterLabel: "Count me in",
    nameTitle: "Your name:",
    namePlaceholder: "Name",
    nudgeAccessibilityLabel: "{label} giveaway with {count} in",
    closeLabel: "Done",
  },
  relabelledEntered: { prize: blouse, entryCount: 12, sheetVisible: true, entered: true, enteredMessage: "You're in!" },
  relabelledFailed: { prize: blouse, entryCount: 12, sheetVisible: true, entryFailed: true, entryFailedMessage: "Try that again" },
  relabelledEntering: { prize: blouse, entryCount: 12, sheetVisible: true, entering: true, enteringLabel: "One moment" },
  // Every word cleared in the dashboard: the defaults stand in.
  wordsCleared: {
    prize: blouse,
    entryCount: 12,
    sheetVisible: true,
    askForName: true,
    nudgeLabel: "",
    entriesLabel: "",
    sheetTitle: "",
    subtitle: "",
    variantLabel: "",
    priceLabel: "",
    freeLabel: "",
    descriptionTitle: "",
    enterLabel: "",
    enteredMessage: "",
    nameTitle: "",
    namePlaceholder: "",
    entryFailedMessage: "",
    nudgeAccessibilityLabel: "",
    closeLabel: "",
    enteringLabel: "",
  },
  restyled: {
    prize: blouse,
    entryCount: 12,
    sheetVisible: true,
    nudgeColor: "colors.onBackground",
    nudgeTextColor: "#FFF8E1",
    sheetColor: "#F1F1F1",
    textColor: "colors.primary",
    accentColor: "colors.accent",
    buttonTextColor: "#FFF8E1",
    priceRowColor: "#E2E2E2",
    spacing: { marginTop: 4, marginLeft: 8 } as TSpacing,
  },
  // The words on the sheet in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { placeholderColor: "#101010", errorColor: "#202020" },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    prize: blouse,
    entryCount: 12,
    sheetVisible: true,
    nudgeColor: "#12",
    nudgeTextColor: "white-ish",
    sheetColor: "",
    textColor: "  ",
    placeholderColor: 7 as unknown as string,
    errorColor: "colors.",
    accentColor: "#12",
    buttonTextColor: "white-ish",
    priceRowColor: "",
  },
  // What a bad publish could send: numbers where words and colours go, a broken spacing.
  badLiveLayerValues: {
    prize: blouse,
    entryCount: 12,
    sheetVisible: true,
    nudgeLabel: 5 as unknown as string,
    enterLabel: false as unknown as string,
    nudgeColor: 4 as unknown as string,
    textColor: "",
    showDescription: "no" as unknown as boolean,
    spacing: { marginTop: "far", marginLeft: -1 } as unknown as TSpacing,
  },
} satisfies Record<string, LiveGiveawayButton01Props>;
