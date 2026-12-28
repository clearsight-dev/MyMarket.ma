import type { TSpacing } from "@tiledev/types";
import type { IconList01Props, IconListItem } from "./index";

const PROMISES: IconListItem[] = [
  { number: "1", label: "100% Guarantee", icon: "shield-checkmark-outline" },
  { number: "2", label: "Full Transparency", icon: "contrast-outline" },
  { number: "3", label: "Easy returns & exchange", icon: "swap-horizontal-outline" },
];

const REASONS: IconListItem[] = [
  { label: "Free shipping over $50", icon: "car-outline" },
  { label: "30-day easy returns", icon: "refresh-outline" },
  { label: "Secure checkout", icon: "lock-closed-outline" },
  { label: "Cruelty free, always", icon: "leaf-outline" },
];

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // Three numbered pills side by side under a centred heading, on light grey.
  promisePills: { title: "OUR PROMISE", items: PROMISES, titleTypography: { letterSpacing: 2 } },
  // Four rounded cards, two to a line, no numbers.
  roundedCards: { title: "Why Shop With Us", items: REASONS, layout: "roundedCards", columns: "2", cardShape: "rounded", cardRadius: 12 },
  // A point per line, the heading at the left, no cards (the old USP List).
  list: { title: "Why You'll Love It", titleAlign: "left", items: REASONS, layout: "list", iconColor: "colors.onBackground" },
  // A point per line, each on a pill of its own.
  listOnPills: { title: "Our Promise", items: PROMISES, layout: "list", cardColor: "#F1F1F1" },
  noHeading: { title: "OUR PROMISE", showTitle: false, items: PROMISES },
  // The PM's colours: the six theme colours, and colours written out.
  ownColours: {
    title: "OUR PROMISE",
    items: PROMISES,
    cardColor: "colors.accent",
    iconColor: "colors.onAccent",
    numberColor: "#FFF8E1",
    textColor: "colors.onAccent",
    titleColor: "#6C5444",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "OUR PROMISE",
    items: PROMISES,
    cardColor: "#12",
    iconColor: "grey-ish",
    numberColor: "  ",
    textColor: 7 as unknown as string,
    titleColor: "colors.",
  },
  badListColour: { title: "Why You'll Love It", items: REASONS, layout: "list", cardColor: "grey-ish" },
  // A point whose icon is empty or one Ionicons doesn't have draws the default tick.
  defaultIcons: { items: [{ label: "Handmade" }, { label: "Small batches", icon: "hand-made" }] },

  // Nothing to show: no points, or none with words.
  noItems: { title: "OUR PROMISE", items: [] },
  itemsWithoutWords: { title: "OUR PROMISE", items: [{ icon: "leaf-outline", number: "1" }, { label: "   " }] },

  // What a bad publish could send: points that aren't points, more than the tile draws, words where
  // numbers go, a layout and a shape it doesn't have, bad spacing.
  tooManyItems: { items: Array.from({ length: 9 }, (_, n) => ({ label: `Reason ${n + 1}` })) },
  badLiveLayerValues: {
    title: "OUR PROMISE",
    items: ["not a point" as unknown as IconListItem, ...PROMISES],
    layout: "grid" as unknown as "row",
    columns: "7" as unknown as "3",
    cardShape: "star" as unknown as "pill",
    iconSize: "huge" as unknown as number,
    gap: 99,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, IconList01Props>;
