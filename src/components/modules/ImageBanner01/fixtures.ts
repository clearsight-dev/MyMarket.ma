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
} satisfies Record<string, ImageBanner01Props>;
