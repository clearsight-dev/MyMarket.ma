import type { TSpacing } from "@tiledev/types";
import type { BannerCarousel01Props, BannerSlide } from "./index";

const picture = (name: string) => `https://cdn.example.com/banners/${name}.jpg`;

const SLIDES: BannerSlide[] = [
  { imageUrl: picture("new-season"), heading: "NEW SEASON", subheading: "Fresh styles, just landed", buttonLabel: "SHOP NOW", collectionHandle: "new-arrivals" },
  { imageUrl: picture("summer-edit"), heading: "THE SUMMER EDIT", buttonLabel: "EXPLORE", collectionHandle: "summer" },
  { imageUrl: picture("gift-guide"), heading: "GIFT GUIDE", linkUrl: "https://shop.example.com/pages/gift-guide" },
];

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // A wide slide at a time, its words over its foot, the dots under the slides.
  wordsOver: { slides: SLIDES, scrim: "bottom" },
  // Portrait cards with the next one peeking in, a name each at the foot, no dots.
  peekingCards: {
    slides: [
      { imageUrl: picture("bags"), heading: "Bags", collectionHandle: "bags" },
      { imageUrl: picture("dresses"), heading: "Dresses", collectionHandle: "dresses" },
      { imageUrl: picture("shoes"), heading: "Shoes", collectionHandle: "shoes" },
    ],
    aspectRatio: 0.7,
    slideWidthFraction: 0.45,
    cornerRadius: 8,
    showDots: false,
    wordsAlign: "left",
    headingTypography: { fontSize: 14, fontWeight: "400" },
    spacing: { paddingLeft: 16, paddingRight: 16 },
  },
  // The picture, then its words and a button under it (a product's slideshow), the dots under them.
  wordsBelow: {
    slides: [
      { imageUrl: picture("essence"), heading: "Blackberry Cream Essence", buttonLabel: "View Now", collectionHandle: "essence" },
      { imageUrl: picture("serum"), heading: "Tea Tree Serum", buttonLabel: "View Now", collectionHandle: "serum" },
    ],
    layout: "wordsBelow",
    aspectRatio: 1,
    headingTypography: { fontSize: 16, fontWeight: "400" },
  },
  // Pictures only, the dots over their foot.
  dotsOver: {
    slides: [{ imageUrl: picture("look-1") }, { imageUrl: picture("look-2") }, { imageUrl: picture("look-3") }, { imageUrl: picture("look-4") }],
    dotsPosition: "over",
    aspectRatio: 1.4,
  },
  autoplay: { slides: SLIDES, autoplay: true, autoplaySeconds: 3 },
  oneSlide: { slides: [SLIDES[0]] },
  hidden: { slides: SLIDES, hide: true },
  noSlides: { slides: [] },

  // What a bad publish could send: slides without a picture or not slides at all, an insecure page,
  // more slides than the carousel draws, words in the number fields, bad spacing.
  slidesWithoutPictures: {
    slides: [
      { heading: "No picture" },
      { imageUrl: "http://cdn.example.com/banners/insecure.jpg", heading: "Insecure" },
      "not a slide" as unknown as BannerSlide,
      { imageUrl: picture("kept"), heading: "Kept", linkUrl: "http://shop.example.com/insecure", collectionHandle: "kept" },
    ],
  },
  tooManySlides: { slides: Array.from({ length: 14 }, (_, n) => ({ imageUrl: picture(`slide-${n + 1}`) })) },
  badLiveLayerValues: {
    slides: SLIDES,
    aspectRatio: "tall" as unknown as number,
    slideWidthFraction: 7,
    gap: "wide" as unknown as number,
    autoplaySeconds: 600,
    spacing: { marginTop: "lots", marginLeft: -14, paddingBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, BannerCarousel01Props>;
