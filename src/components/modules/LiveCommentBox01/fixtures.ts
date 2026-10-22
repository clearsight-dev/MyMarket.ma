import type { TSpacing } from "@tiledev/types";
import type { LiveCommentBox01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Signed in with a name, or named on this phone before: Send sends.
  named: {},
  // Signed out and never asked: the first Send asks "Commenting As:".
  needsAName: { askForName: true },
  // Signed in with no name on the account (ENG-686): the first Send asks for a first and a last name.
  accountWithoutAName: { askForName: true, accountName: { firstName: "", lastName: "" } },
  // Signed in with only a last name on the account: the sheet starts from it.
  accountWithALastName: { askForName: true, accountName: { firstName: null, lastName: "Doe" } },
  // Signed in, the account's name still loading: Send waits.
  nameLoading: { waitingForName: true },
  // "Sign in to comment" on for live shows, and a signed-out shopper: a tap on the box signs them in.
  signInToComment: { signedOut: true, askForName: true, signInToComment: true },
  // On for auction shows only, on an auction show.
  signInToCommentOnAuctions: { signedOut: true, askForName: true, auction: true, signInToCommentOnAuctions: true },
  sending: { sending: true },
  // The show isn't on air: nothing.
  hidden: { visible: false },
  relabelled: {
    askForName: true,
    placeholder: "Say hi",
    nameTitle: "Your name in the chat",
    namePlaceholder: "First name",
    firstNamePlaceholder: "Given name",
    lastNamePlaceholder: "Family name",
    nameSaveFailedText: "Not saved, try once more",
    nameNotAllowedText: "Pick a name that isn't the host's",
    saveNameLabel: "Done",
    fieldLabel: "Write a comment",
    sendLabel: "Post",
    closeLabel: "Not now",
    charactersLeftLabel: "{count} left",
    signInToCommentLabel: "Log in to chat",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    askForName: true,
    placeholder: "",
    nameTitle: "",
    namePlaceholder: "",
    firstNamePlaceholder: "",
    lastNamePlaceholder: "",
    nameSaveFailedText: "",
    nameNotAllowedText: "",
    saveNameLabel: "",
    fieldLabel: "",
    sendLabel: "",
    closeLabel: "",
    savingLabel: "",
    charactersLeftLabel: "",
    signInToCommentLabel: "",
  },
  restyled: {
    fieldColor: "colors.primary",
    textColor: "#FFF8E1",
    placeholderColor: "#CCCCCC",
    sheetColor: "#F1F1F1",
    saveButtonColor: "colors.primary",
    saveButtonTextColor: "#FFFFFF",
    spacing: { marginRight: 8 } as TSpacing,
  },
  // The words on the name sheet in the PM's own colours (§6.2 rule 17), with the sheet asking for a name.
  ownTextColors: { askForName: true, sheetTextColor: "#101010", sheetPlaceholderColor: "#202020" },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    askForName: true,
    fieldColor: "#12",
    textColor: "cream-ish",
    placeholderColor: "",
    sheetColor: "  ",
    sheetTextColor: 7 as unknown as string,
    sheetPlaceholderColor: "colors.",
    saveButtonColor: "#12",
    saveButtonTextColor: "white-ish",
  },
  // What a bad publish could send: numbers where colours and words go, a broken spacing.
  badLiveLayerValues: {
    fieldColor: 3 as unknown as string,
    textColor: "",
    placeholder: 12 as unknown as string,
    spacing: { marginRight: "wide", marginLeft: -2 } as unknown as TSpacing,
  },
} satisfies Record<string, LiveCommentBox01Props>;
