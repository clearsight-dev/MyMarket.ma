import type { TSpacing } from "@tiledev/types";
import type { EmptyState01Props } from "./index";

const picture = "https://cdn.example.com/art/empty-cart.png";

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
  // A picture in place of the icon and its circle, at the PM's size: an empty cart's art.
  withPicture: {
    image: picture,
    imageWidth: 100,
    imageHeight: 120,
    message: "There are currently no items in your cart !",
    actionLabel: "Continue Shopping",
  },
  pictureAtDefaultSize: { image: picture, title: "Your wishlist is empty!" },

  // While something loads (2026-10-19): a spinner in place of the icon, over a message (the Article
  // page's loading state).
  loadingSpinner: {
    showSpinner: true,
    message: "Loading the article…",
    loadingLabel: "Loading the article",
  },
  // A spinner above the picture, the PM's colour.
  spinnerAbovePicture: {
    showSpinner: true,
    spinnerPlacement: "aboveIcon",
    spinnerColor: "colors.onBackground",
    image: picture,
    title: "Getting your cart ready",
    message: "This only takes a moment.",
  },
  // A spinner above the icon in its circle.
  spinnerAboveIcon: { showSpinner: true, spinnerPlacement: "aboveIcon", icon: "receipt-outline", title: "Loading your orders" },
  // The spinner's fields set while it's off: none of them is drawn.
  spinnerFieldsWhileOff: { spinnerPlacement: "aboveIcon", spinnerColor: "#FF0000", title: "Nothing here yet." },
  // What a bad publish could send to the spinner: words for the switch, a place off the list, a blank label.
  badSpinnerSwitch: { showSpinner: "yes" as unknown as boolean, title: "Nothing here yet." },
  badSpinnerPlacement: { showSpinner: true, spinnerPlacement: "below" as "aboveIcon", loadingLabel: "   ", title: "Loading" },

  // The PM's colours: the six theme colours and colours written out (a dark state, the brand's button).
  ownColours: {
    title: "Nothing here yet.",
    message: "Come back soon.",
    actionLabel: "Explore Products",
    circleColor: "colors.primary",
    iconColor: "colors.onPrimary",
    titleColor: "#FFF8E1",
    messageColor: "rgba(255,255,255,0.7)",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    title: "Nothing here yet.",
    message: "Come back soon.",
    actionLabel: "Explore Products",
    circleColor: "#12",
    iconColor: "grey-ish",
    titleColor: "",
    messageColor: "   ",
    buttonColor: 12 as unknown as string,
    buttonTextColor: "colors.",
  },
  badSpinnerColour: { showSpinner: true, spinnerColor: "spinner-blue", title: "Loading" },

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
  // A picture address that isn't https, and picture sizes in words or out of range.
  pictureNotHttps: { image: "http://cdn.example.com/art/empty-cart.png", title: "Nothing here yet." },
  pictureNotWords: { image: 42 as unknown as string, title: "Nothing here yet." },
  pictureSizeInWords: { image: picture, imageWidth: "wide" as unknown as number, imageHeight: "tall" as unknown as number },
  pictureSizeOutOfRange: { image: picture, imageWidth: 900, imageHeight: 10 },
} satisfies Record<string, EmptyState01Props>;
