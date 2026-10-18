import type { TSpacing } from "@tiledev/types";
import type { ImageBanner01Props } from "./index";

const imageUrl = "https://cdn.example.com/banners/workshop.jpg";
// A 1×1 picture inside the code, as an app bundles one that must show with no network.
const pictureInCode =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  picture: { imageUrl, accessibilityLabel: "Inside the workshop" },
  pictureInCode: { imageUrl: pictureInCode, accessibilityLabel: "Inside the workshop" },
  link: { imageUrl, accessibilityLabel: "Shop the workshop", collectionHandle: "workshop" },
  noLabel: { imageUrl, accessibilityLabel: "" },
  wide: { imageUrl, aspectRatio: 2, cornerRadius: 12, spacing: { marginTop: 8, marginRight: 14, marginLeft: 14 } },
  hidden: { imageUrl, hide: true },
  noPicture: { imageUrl: "" },
  // A collection with spaces only is no collection: a picture, not a link.
  blankCollection: { imageUrl, collectionHandle: "   " },

  // What a bad publish could send: an address that isn't https, words in the number fields, bad spacing.
  insecureAddress: { imageUrl: "http://cdn.example.com/banners/workshop.jpg" },
  notAnAddress: { imageUrl: "workshop.jpg" },
  badLiveLayerValues: {
    imageUrl,
    aspectRatio: "tall" as unknown as number,
    cornerRadius: 400,
    spacing: { marginTop: "lots", marginLeft: -14, paddingBottom: "6" } as unknown as TSpacing,
  },
  shapeOutOfRange: { imageUrl, aspectRatio: 40 },
  shapeInWords: { imageUrl, aspectRatio: "2" as unknown as number },

  // Words over the picture: a heading at the foot over a lower fade, the whole banner one link.
  wordsOver: {
    imageUrl,
    aspectRatio: 16 / 9,
    layout: "wordsOver",
    heading: "NEW ARRIVALS",
    collectionHandle: "new-arrivals",
    wordsAlign: "left",
    wordsOffset: 20,
    wordsSpacing: { paddingLeft: 20, paddingRight: 20 },
    scrim: "bottom",
    scrimStart: 0.7,
    scrimOpacity: 0.3,
  },
  // At the top: a heading, a line and a button plate, centred, over the whole-height fade; opens a page.
  wordsOverTop: {
    imageUrl,
    layout: "wordsOver",
    heading: "Made to order",
    subheading: "Tell us what you have in mind",
    buttonLabel: "SUBMIT A REQUEST",
    linkUrl: "https://example.com/pages/request",
    wordsPosition: "top",
    wordsOffset: 42,
    headingLines: "2",
    scrim: "full",
    scrimOpacity: 1,
    buttonBorderColor: "colors.border",
    buttonBorderWidth: 1,
  },
  // Beside the picture, on the right: words left-aligned, a full-width button that is the only link.
  wordsBeside: {
    imageUrl,
    layout: "wordsBeside",
    picturePosition: "right",
    heading: "ADD A CHARM",
    subheading: "Make it yours",
    buttonLabel: "Explore",
    collectionHandle: "charms",
    buttonWidth: "full",
    buttonColor: "colors.accent",
    buttonCornerRadius: 4,
    backgroundColor: "colors.surface",
  },
  // Words set, but the layout is the picture: none drawn.
  wordsWithoutLayout: { imageUrl, heading: "Hidden", buttonLabel: "Nope" },
  // What a bad publish could send to the words: an unknown layout, spaces, numbers out of range, a page that isn't https.
  badWords: {
    imageUrl,
    layout: "collage" as unknown as "picture",
    heading: "   ",
  },
  badWordsOver: {
    imageUrl,
    layout: "wordsOver",
    heading: "Workshop",
    wordsOffset: 900,
    headingLines: "9" as unknown as "1",
    scrim: "bottom",
    scrimOpacity: 7,
    linkUrl: "http://example.com/insecure",
    collectionHandle: "workshop",
  },

  // A sale's card: the heading and line centred above the picture, in a 1pt bordered card on its own
  // colour, 16 inside the border and 16 outside it; the whole card one link.
  wordsAbove: {
    imageUrl,
    aspectRatio: 16 / 9,
    layout: "wordsAbove",
    heading: "30% OFF + CODES!",
    subheading: "Weekend pop-up sale, Friday to Sunday",
    collectionHandle: "sale",
    wordsGap: 10,
    cardBorderWidth: 1,
    cardBorderColor: "#E3E3E3",
    backgroundColor: "#F9F9F9",
    spacing: {
      marginTop: 16, marginRight: 16, marginBottom: 16, marginLeft: 16,
      paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16,
    },
  },
  // Above the picture, left: the PM's room under the words, and a button plate inside the one link.
  wordsAboveLeft: {
    imageUrl,
    layout: "wordsAbove",
    heading: "Last chance",
    buttonLabel: "SHOP THE SALE",
    collectionHandle: "sale",
    wordsAlign: "left",
    wordsSpacing: { paddingBottom: 8 },
  },
  // A card round the picture alone, in the theme's border colour; the spacing's padding inside it.
  cardAroundPicture: { imageUrl, cardBorderWidth: 2, spacing: { paddingTop: 8, paddingBottom: 8, marginLeft: 12 } },
  // A card round the picture with the words beside it.
  cardAroundWordsBeside: { imageUrl, layout: "wordsBeside", heading: "ADD A CHARM", cardBorderWidth: 1, cardBorderColor: "colors.text" },
  // What a bad publish could send to the card: words for the width, too wide a border, a cleared colour.
  cardWidthInWords: { imageUrl, cardBorderWidth: "thick" as unknown as number, cardBorderColor: "#000000" },
  cardTooWide: { imageUrl, cardBorderWidth: 12, cardBorderColor: "" },

  // A link to a product: a tap opens it instead of the collection.
  productLink: { imageUrl, layout: "wordsOver", heading: "The Charm Set", productHandle: "charm-set", collectionHandle: "charms" },
  // Beside the picture, the button opens the product.
  productLinkBeside: { imageUrl, layout: "wordsBeside", heading: "The Charm Set", buttonLabel: "View Product", productHandle: "charm-set" },
  // A page and a product both set: the page wins.
  productAndPage: { imageUrl, productHandle: "charm-set", linkUrl: "https://example.com/pages/charms", accessibilityLabel: "Charms" },
  // A product handle of spaces only is no product: the collection opens.
  blankProduct: { imageUrl, productHandle: "   ", collectionHandle: "charms", accessibilityLabel: "Charms" },
} satisfies Record<string, ImageBanner01Props>;
