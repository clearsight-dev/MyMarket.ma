import type { TSpacing } from "@tiledev/types";
import type { SearchHeader01Props } from "./index";

/** Somewhere to go back to, as a pushed search page gives (the Search tab gives none, and has no back). */
const goesBack = () => undefined;

/** Props for each state the tile can be in: what its tests render. Each goes back, as a pushed page does. */
const states = {
  nothingTyped: {},
  typed: { value: "linen dress" },
  withCart: { value: "linen dress", cartCount: 2 },
  fullCart: { cartCount: 150 },
  cartHidden: { value: "candles", showCart: false },
  keyboardDown: { autoFocus: false },
  tallerField: { fieldHeight: 48, spacing: { paddingTop: 4, paddingLeft: 20 } },
  // The PM's own cart icon (the app's Cart Icon setting, or this header's own).
  ownCartIcon: { cartCount: 2, cartIcon: "bag-handle-outline" },
  renamed: {
    value: "ornaments",
    cartCount: 1,
    placeholder: "Search Example Store",
    backLabel: "Back to the shop",
    inputLabel: "Search the store",
    clearLabel: "Start over",
    cartLabel: "Shopping bag",
  },

  // What a bad publish could send: words and out-of-range numbers in the numeric fields.
  badLiveLayerValues: {
    value: "lace",
    fieldHeight: 200,
    cartCount: "three" as unknown as number,
    spacing: { paddingLeft: "wide", paddingBottom: -6, marginTop: "4" } as unknown as TSpacing,
  },
  badFieldHeightInWords: { fieldHeight: "tall" as unknown as number },
  badFieldHeightTooShort: { fieldHeight: 10 },
  // A cart icon Ionicons doesn't have, and one cleared: the cart icon stands in.
  badCartIcon: { cartIcon: "shopping-trolley" },
  cartIconCleared: { cartIcon: "" },

  // A Cancel word after the field instead of the arrow, and a field without the magnifier.
  cancelWord: { value: "lace", cartCount: 2, closeButton: "cancelWord", showFieldIcon: false, textColor: "#37474F", inputTypography: { fontSize: 13 } },
  cancelWordOwnWords: { closeButton: "cancelWord", showCart: false, cancelLabel: "Done" },
  // The PM cleared the words, and a bad publish sent a choice that doesn't exist.
  cancelWordCleared: { closeButton: "cancelWord", cancelLabel: "  " },
  badCloseButton: { closeButton: "cross" as unknown as "cancelWord" },
  // The placeholder and the clear ✕ in the PM's own colour (§6.2 rule 17).
  ownPlaceholderColor: { value: "linen dress", placeholderColor: "#101010" },
  // The PM's colours: the six theme colours, and colours written out.
  ownColours: {
    value: "linen dress",
    cartCount: 2,
    backgroundColor: "colors.primary",
    fieldBorderColor: "colors.onPrimary",
    fieldColor: "#FFF8E1",
    textColor: "#37474F",
    iconColor: "colors.onPrimary",
    buttonBorderColor: "rgba(255,255,255,0.5)",
    badgeColor: "colors.accent",
    badgeTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    value: "linen dress",
    cartCount: 2,
    backgroundColor: "#12",
    fieldBorderColor: "grey-ish",
    fieldColor: "  ",
    textColor: "",
    placeholderColor: 7 as unknown as string,
    iconColor: "colors.",
    buttonBorderColor: "#GGGGGG",
    badgeColor: "red-ish",
    badgeTextColor: "white-ish",
  },
} satisfies Record<string, SearchHeader01Props>;

export const fixtures = Object.fromEntries(Object.entries(states).map(([name, props]) => [name, { onBack: goesBack, ...props }])) as {
  [Name in keyof typeof states]: (typeof states)[Name] & { onBack?: () => void };
};
