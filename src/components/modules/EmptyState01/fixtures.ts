import type { TSpacing } from "@tiledev/types";
import type { EmptyState01Props } from "./index";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // A whole-screen state with a way out (Favorites).
  favoritesEmpty: {
    title: "There's nothing in your favorites.",
    message: "If there's a product you like, tap the star, and it will show up in the list here!",
    actionLabel: "Explore Products",
  },
  withoutButton: {
    icon: "time-outline",
    title: "Your waitlist is empty.",
    message: "Join the waitlist on a sold-out size and we'll let you know when it's back.",
  },
  // Search before anything is typed: the large title style.
  searchPrompt: {
    icon: "search-outline",
    title: "Looking for something? Start searching!",
    titleStyle: "display",
    circleSize: 160,
    iconSize: 72,
  },
  // Search with no match: at the top, over the fallback products.
  searchNoMatch: {
    icon: "close-circle-outline",
    title: "We couldn’t find any results for \"velvet\"",
    message: "But don’t worry! Check out our products to discover something new!",
    titleStyle: "display",
    circleSize: 160,
    iconSize: 72,
    fill: false,
  },
  notShowing: { visible: false, title: "There's nothing in your favorites.", actionLabel: "Explore Products" },
  iconOnly: {},
  unknownIcon: { icon: "not-an-icon", title: "Nothing here yet." },

  // What a bad publish could send: words and out-of-range numbers in the numeric and list fields.
  badLiveLayerValues: {
    title: "There's nothing in your favorites.",
    actionLabel: "Explore Products",
    titleStyle: "huge" as "bold",
    circleSize: "big" as unknown as number,
    iconSize: 500,
    buttonRadius: -4,
    spacing: { paddingLeft: "wide", paddingRight: -1, marginTop: "16" } as unknown as TSpacing,
  },
  badSizesOutOfRange: {
    title: "Nothing here yet.",
    actionLabel: "Explore Products",
    circleSize: 20,
    iconSize: "small" as unknown as number,
    buttonRadius: 99,
  },
} satisfies Record<string, EmptyState01Props>;
