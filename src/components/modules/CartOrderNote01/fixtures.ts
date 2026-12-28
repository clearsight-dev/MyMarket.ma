import type { TSpacing } from "@tiledev/types";
import type { CartOrderNote01Props } from "./index";

/** A note the cart already carries, longer than the closed card's two lines. */
export const SAVED_NOTE = "Please gift wrap the mug, and leave the parcel with the neighbour at number 12 if nobody is home.";

/** Props for each state the tile can be in: what its tests render. `onSave` is the test's own. */
export const fixtures = {
  noNote: { note: null },
  withNote: { note: SAVED_NOTE },
  // A cart whose note is only spaces has none.
  blankNote: { note: "   " },
  hidden: { note: SAVED_NOTE, hidden: true },
  relabelled: {
    note: null,
    title: "Gift Message",
    addLabel: "Write",
    editLabel: "Change",
    placeholder: "Say something nice",
    doneLabel: "Finished",
    savedLabel: "All set",
    saveErrorText: "That didn't stick. Try once more.",
    savingLabel: "Keeping your message",
    counterLabel: "{count} of {max}",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    note: null,
    title: "",
    addLabel: "",
    editLabel: "",
    placeholder: "",
    doneLabel: "",
    savedLabel: "",
    saveErrorText: "",
    savingLabel: "",
    counterLabel: "",
  },
  editLabelCleared: { note: SAVED_NOTE, editLabel: "" },
  shorterLimit: { note: null, maxLength: 200 },
  counterHidden: { note: null, showCounter: false },
  pmLook: {
    note: SAVED_NOTE,
    icon: "chatbubble-outline",
    backgroundColor: "#111111",
    borderColor: "#222222",
    borderRadius: 4,
    titleColor: "#333333",
    titleTypography: { fontSize: 16 },
    detailsColor: "#444444",
    accentColor: "#555555",
    errorColor: "#666666",
    spacing: { marginTop: 0, marginBottom: 24 },
  },
  // What a bad publish could send: words and out-of-range numbers in the number fields, an icon that
  // doesn't exist, and words and negatives in the spacing.
  badLiveLayerValues: {
    note: SAVED_NOTE,
    maxLength: "long" as unknown as number,
    borderRadius: 300,
    icon: "pencil-scribble",
    title: 7 as unknown as string,
    spacing: { paddingTop: "lots", marginLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  limitTooHigh: { note: null, maxLength: 5000 },
  // The field's placeholder in the PM's own colour (§6.2 rule 17).
  ownPlaceholderColor: { note: null, placeholderColor: "#777777" },
  // The PM's colours as the theme's: the card in the page's colour, the button in accent.
  themeColours: { note: SAVED_NOTE, backgroundColor: "colors.background", titleColor: "colors.primary", accentColor: "colors.accent" },
  // What a bad publish could send to the colours: a hex of no colour, words, blanks, a number, a name cut short.
  badColours: {
    note: SAVED_NOTE,
    backgroundColor: "#GGGGGG",
    borderColor: "grey-ish",
    titleColor: "",
    detailsColor: "  ",
    placeholderColor: "colors.",
    accentColor: 3 as unknown as string,
    errorColor: "red-ish",
  },
} satisfies Record<string, CartOrderNote01Props>;
