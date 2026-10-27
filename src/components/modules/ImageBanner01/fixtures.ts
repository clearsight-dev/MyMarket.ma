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
  wide: { imageUrl, aspectRatio: "2:1", cornerRadius: 12, spacing: { marginTop: 8, marginRight: 14, marginLeft: 14 } },
  hidden: { imageUrl, hide: true },
  noPicture: { imageUrl: "" },
  // A collection with spaces only is no collection: a picture, not a link.
  blankCollection: { imageUrl, collectionHandle: "   " },

  // What a bad publish could send: an address that isn't https, words in the number fields, bad spacing.
  insecureAddress: { imageUrl: "http://cdn.example.com/banners/workshop.jpg" },
  notAnAddress: { imageUrl: "workshop.jpg" },
  badLiveLayerValues: {
    imageUrl,
    aspectRatio: "tall" as never,
    cornerRadius: 400,
    spacing: { marginTop: "lots", marginLeft: -14, paddingBottom: "6" } as unknown as TSpacing,
  },
  shapeOutOfRange: { imageUrl, aspectRatio: "40:1" },
  shapeInWords: { imageUrl, aspectRatio: "2" as never },

  // Words over the picture: a heading at the foot over a lower fade, the whole banner one link.
  wordsOver: {
    imageUrl,
    aspectRatio: "16:9",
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
    buttonBorderColor: "#E2E2E2",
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
    backgroundColor: "#F1F1F1",
  },
  // A thin strip across the screen (8:1, the old Thin Image Banner): its heading centred in the middle of
  // the picture, top to bottom, with no fade; the whole strip one link.
  thinStrip: {
    imageUrl,
    aspectRatio: "8:1",
    layout: "wordsOver",
    heading: "SALE 30% OFF!",
    collectionHandle: "sale",
    wordsPosition: "middle",
    wordsAlign: "center",
    headingColor: "colors.onBackground",
  },
  // In the middle the offset from an edge doesn't apply.
  middleWithOffset: { imageUrl, aspectRatio: "7:1", layout: "wordsOver", heading: "Text", wordsPosition: "middle", wordsOffset: 60 },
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
    aspectRatio: "16:9",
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
  // A card round the picture alone, in light grey; the spacing's padding inside it.
  cardAroundPicture: { imageUrl, cardBorderWidth: 2, spacing: { paddingTop: 8, paddingBottom: 8, marginLeft: 12 } },
  // A card round the picture with the words beside it.
  cardAroundWordsBeside: { imageUrl, layout: "wordsBeside", heading: "ADD A CHARM", cardBorderWidth: 1, cardBorderColor: "colors.onBackground" },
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

  // Words under the picture: a product's card, the name letter-spaced and its line centred under the
  // photo, an outlined button, in a 1pt bordered card with room inside; the whole card one link.
  wordsBelow: {
    imageUrl,
    aspectRatio: "1:1",
    layout: "wordsBelow",
    heading: "VITAMIN C SERUM",
    subheading: "Daily exfoliating serum for combination skin",
    buttonLabel: "Buy Now",
    productHandle: "vitamin-c-serum",
    headingTypography: { fontSize: 18, fontWeight: "400", letterSpacing: 2 },
    subheadingTypography: { fontSize: 14 },
    buttonColor: "colors.background",
    buttonTextColor: "colors.onBackground",
    buttonBorderColor: "colors.onBackground",
    buttonBorderWidth: 1,
    cardBorderWidth: 1,
    spacing: {
      marginTop: 16, marginRight: 16, marginBottom: 16, marginLeft: 16,
      paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16,
    },
  },
  // Under the picture on a colour of their own: a caption box joined to the photo's foot, left.
  wordsBelowOnColour: {
    imageUrl,
    aspectRatio: "9:5",
    layout: "wordsBelow",
    heading: "The Linen Edit",
    subheading: "Breathable pieces for long summer days, in six new colours.",
    collectionHandle: "linen",
    wordsAlign: "left",
    headingTypography: { fontSize: 16 },
    subheadingTypography: { fontSize: 14 },
    wordsBackgroundColor: "#F1F1F1",
    spacing: { marginRight: 16, marginLeft: 16 },
  },
  // The words in a card risen over the picture's foot, in from its sides, on a soft colour.
  wordsCardOverPicture: {
    imageUrl,
    aspectRatio: "19:20",
    layout: "wordsBelow",
    heading: "Resort Wear",
    subheading: "Sun-ready pieces for every getaway",
    collectionHandle: "resort",
    headingTypography: { fontSize: 18 },
    subheadingTypography: { fontSize: 14 },
    wordsOverlap: 44,
    wordsBackgroundColor: "#E2E2E2",
    spacing: { marginRight: 16, marginLeft: 16 },
  },
  // A brand's feature: its logo on a tag in the photo's top-left corner, the words on a soft colour
  // under the photo with the button beside them; corners rounded with the photo.
  brandFeature: {
    imageUrl,
    aspectRatio: "3:2",
    layout: "wordsBelow",
    logoUrl: "https://cdn.example.com/brands/genesis-logo.png",
    heading: "Genesis",
    subheading: "A detox you can do in the summer",
    buttonLabel: "Shop now",
    collectionHandle: "genesis",
    buttonPosition: "beside",
    buttonColor: "colors.background",
    buttonTextColor: "colors.onBackground",
    buttonBorderColor: "#E2E2E2",
    buttonBorderWidth: 1,
    buttonCornerRadius: 6,
    headingTypography: { fontSize: 16, fontWeight: "600", letterSpacing: 1 },
    subheadingTypography: { fontSize: 13 },
    wordsBackgroundColor: "#EEF6FA",
    cornerRadius: 12,
    spacing: { marginRight: 16, marginLeft: 16 },
  },
  // A logo on the picture alone, top right, on a dark tag.
  logoOnPicture: {
    imageUrl,
    accessibilityLabel: "The Genesis range",
    logoUrl: "https://cdn.example.com/brands/genesis-logo.png",
    logoPosition: "topRight",
    logoWidth: 60,
    logoBackgroundColor: "colors.onBackground",
  },
  // Words over the picture with the button beside them, at its foot.
  buttonBesideOver: {
    imageUrl,
    aspectRatio: "16:9",
    layout: "wordsOver",
    heading: "NEW ARRIVALS",
    buttonLabel: "SHOP",
    collectionHandle: "new-arrivals",
    buttonPosition: "beside",
    scrim: "bottom",
  },
  // Beside the picture, the button stays under the words; with no words, a button beside nothing is under.
  buttonBesideInWordsBeside: { imageUrl, layout: "wordsBeside", heading: "ADD A CHARM", buttonLabel: "Explore", buttonPosition: "beside", collectionHandle: "charms" },
  buttonBesideWithoutWords: { imageUrl, layout: "wordsBelow", buttonLabel: "Explore", buttonPosition: "beside", collectionHandle: "charms" },
  // What a bad publish could send to the new options: words for the overlap, a cleared colour, a logo
  // that isn't https, an unknown corner and position, a logo too wide.
  badBelow: {
    imageUrl,
    layout: "wordsBelow",
    heading: "Workshop",
    buttonLabel: "Visit",
    collectionHandle: "workshop",
    wordsOverlap: "lots" as unknown as number,
    wordsBackgroundColor: "",
    buttonPosition: "left" as unknown as "below",
    logoUrl: "http://cdn.example.com/brands/logo.png",
  },
  badLogo: {
    imageUrl,
    logoUrl: "https://cdn.example.com/brands/genesis-logo.png",
    logoPosition: "middle" as unknown as "topLeft",
    logoWidth: 900,
    logoBackgroundColor: "",
  },
  overlapTooFar: { imageUrl, layout: "wordsBelow", heading: "Workshop", wordsOverlap: 400 },
  // What a bad publish could send to every colour: a hex cut short or too long, words, a blank, a number,
  // a name cut short. A card, a button border and a logo, so each colour is drawn.
  badColours: {
    imageUrl,
    layout: "wordsBelow",
    heading: "Workshop",
    subheading: "Hands-on, every Saturday",
    buttonLabel: "Visit",
    collectionHandle: "workshop",
    logoUrl: "https://cdn.example.com/brands/genesis-logo.png",
    cardBorderWidth: 1,
    buttonBorderWidth: 1,
    cardBorderColor: "#12",
    headingColor: "grey-ish",
    subheadingColor: "  ",
    buttonColor: 7 as unknown as string,
    buttonTextColor: "colors.",
    buttonBorderColor: "#GGGGGG",
    backgroundColor: "beige-ish",
    wordsBackgroundColor: "#1234567",
    logoBackgroundColor: "dark",
  },
} satisfies Record<string, ImageBanner01Props>;
