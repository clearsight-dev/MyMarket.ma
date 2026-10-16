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

  // Words at the foot, over a shade: a collection's banner.
  words: { imageUrl, aspectRatio: 16 / 9, title: "NEW ARRIVALS", collectionHandle: "new-arrivals", shadeStrength: 30 },
  wordsCentred: { imageUrl, title: "Workshop", titleAlign: "center", titleInset: 12 },
  shadeOnly: { imageUrl, shadeStrength: 30 },
  // Spaces only are no words; words in the number fields keep the defaults; a shade over 80 is held to 80.
  badWords: {
    imageUrl,
    title: "   ",
    titleInset: "far" as unknown as number,
    shadeStrength: 200,
  },
  wordsBadInset: { imageUrl, title: "Workshop", titleInset: 400 },
} satisfies Record<string, ImageBanner01Props>;
