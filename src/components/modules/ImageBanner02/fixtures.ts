import type { TSpacing } from "@tiledev/types";
import type { ImageBanner02Props } from "./index";

const imageUrl = "https://cdn.example.com/banners/happy-dog.jpg";
const secondImageUrl = "https://cdn.example.com/banners/dog-food.jpg";

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // The old Circular Double Image Banner: a big round picture at the right, a smaller one at the lower
  // left over it, the words in a pale circle at the upper left and a round arrow button between them.
  circles: {
    imageUrl,
    secondImageUrl,
    heading: "Pet Food",
    subheading: "upto 60% off",
    collectionHandle: "pet-food",
  },
  // The same pictures side by side, the words and the button under them.
  sideBySide: {
    layout: "sideBySide",
    imageUrl,
    secondImageUrl,
    heading: "Pet Food",
    subheading: "upto 60% off",
    collectionHandle: "pet-food",
  },
  // The PM's colours, icon and type, and no line.
  restyled: {
    imageUrl,
    secondImageUrl,
    heading: "New In",
    wordsCircleColor: "#FFF4C2",
    headingColor: "#3E2723",
    headingTypography: { fontSize: 24 },
    arrowCircleColor: "#F5C242",
    arrowColor: "#FFFFFF",
    arrowIcon: "arrow-up-right-box-outline",
    collectionHandle: "new-in",
  },
  // No arrow, no words: the pictures alone, still one link.
  picturesOnly: { imageUrl, secondImageUrl, showArrow: false, collectionHandle: "pet-food", accessibilityLabel: "Pet food" },
  // One picture: the other is a plain circle.
  onePicture: { imageUrl, heading: "Pet Food" },
  // A product, and a page with a product: the page wins.
  productLink: { imageUrl, secondImageUrl, heading: "The Treat Box", productHandle: "treat-box", collectionHandle: "treats" },
  pageAndProduct: { imageUrl, secondImageUrl, heading: "Treats", productHandle: "treat-box", linkUrl: "https://example.com/pages/treats" },
  // Nowhere to go: pictures, not a link.
  noLink: { imageUrl, secondImageUrl, heading: "Pet Food" },
  hidden: { imageUrl, secondImageUrl, hide: true },
  noPictures: { heading: "Pet Food" },

  // What a bad publish could send: addresses that aren't https, an unknown layout and icon, words for the
  // switch, cleared colours, an insecure page, bad spacing.
  insecurePictures: { imageUrl: "http://cdn.example.com/banners/happy-dog.jpg", secondImageUrl: "dog-food.jpg", heading: "Pet Food" },
  badLiveLayerValues: {
    imageUrl,
    secondImageUrl,
    heading: "Pet Food",
    layout: "collage" as unknown as "circles",
    arrowIcon: "arrow-sideways",
    showArrow: "no" as unknown as boolean,
    wordsCircleColor: "  ",
    arrowCircleColor: "",
    linkUrl: "http://example.com/pages/insecure",
    collectionHandle: "pet-food",
    spacing: { marginTop: "lots", paddingLeft: -4, paddingBottom: "6" } as unknown as TSpacing,
  },
  // The PM's colours as the theme's.
  themeColours: {
    imageUrl,
    secondImageUrl,
    heading: "Pet Food",
    subheading: "upto 60% off",
    wordsCircleColor: "colors.accent",
    headingColor: "colors.onAccent",
    subheadingColor: "colors.onAccent",
    arrowCircleColor: "colors.background",
    arrowColor: "colors.onBackground",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    imageUrl,
    secondImageUrl,
    heading: "Pet Food",
    subheading: "upto 60% off",
    wordsCircleColor: "#12",
    headingColor: "grey-ish",
    subheadingColor: "  ",
    arrowCircleColor: 7 as unknown as string,
    arrowColor: "colors.",
  },
} satisfies Record<string, ImageBanner02Props>;
