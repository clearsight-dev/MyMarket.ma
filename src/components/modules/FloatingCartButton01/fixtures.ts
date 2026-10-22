import type { FloatingCartButton01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  emptyCart: { cartCount: 0 },
  oneItem: { cartCount: 1 },
  someItems: { cartCount: 3 },
  overNinetyNine: { cartCount: 120 },
  hidden: { visible: false, cartCount: 3 },
  relabelled: { cartCount: 2, cartLabel: "Bag, {count} pieces", emptyCartLabel: "Bag", icon: "bag-handle-outline" },
  relabelledEmpty: { cartCount: 0, cartLabel: "Bag, {count} pieces", emptyCartLabel: "Bag", icon: "bag-handle-outline" },
  relabelledOneItem: { cartCount: 1, cartLabel: "Bag, {count} pieces", cartLabelOne: "Bag, one piece", icon: "bag-handle-outline" },
  // What a bad publish could send: an icon Ionicons doesn't have.
  labelsCleared: { cartCount: 2, cartLabel: "", cartLabelOne: "", emptyCartLabel: "" },
  labelsClearedOneItem: { cartCount: 1, cartLabel: "", cartLabelOne: "", emptyCartLabel: "" },
  labelsClearedEmpty: { cartCount: 0, cartLabel: "", cartLabelOne: "", emptyCartLabel: "" },
  badIcon: { cartCount: 3, icon: "shopping-trolley" },
  // What a screen could get wrong: words, negatives and fractions for the count.
  badCountWords: { cartCount: "seven" as unknown as number },
  badCountNegative: { cartCount: -2 },
  badCountFraction: { cartCount: 2.6 },
  // The PM's colours: the theme's six, and colours written out.
  ownColours: { cartCount: 3, buttonColor: "colors.primary", iconColor: "colors.onPrimary", badgeColor: "colors.background", badgeTextColor: "#6C5444" },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number.
  badColours: { cartCount: 3, buttonColor: "#12", iconColor: "grey-ish", badgeColor: "  ", badgeTextColor: 7 as unknown as string },
} satisfies Record<string, FloatingCartButton01Props>;
