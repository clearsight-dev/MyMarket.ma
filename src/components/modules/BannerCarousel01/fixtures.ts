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
  // Portrait cards with the next one peeking in, a name each at the foot, no dots (the Peeking Cards
  // layout; the old Portrait Banner Carousel).
  peekingCards: {
    layout: "peekingCards",
    slides: [
      { imageUrl: picture("bags"), heading: "Bags", collectionHandle: "bags" },
      { imageUrl: picture("dresses"), heading: "Dresses", collectionHandle: "dresses" },
      { imageUrl: picture("shoes"), heading: "Shoes", collectionHandle: "shoes" },
    ],
    aspectRatio: "7:10",
    slideWidthFraction: 0.45,
    cornerRadius: 8,
    showDots: false,
    wordsAlign: "left",
    headingTypography: { fontSize: 14, fontWeight: "400" },
    spacing: { paddingLeft: 16, paddingRight: 16 },
  },
  // The picture, then its words and a button under it, the dots under them: a product's slideshow, each
  // slide opening its product (the old Product Slideshow 01).
  wordsBelow: {
    slides: [
      { imageUrl: picture("essence"), heading: "Blackberry Cream Essence", buttonLabel: "View Now", productHandle: "blackberry-cream-essence" },
      { imageUrl: picture("serum"), heading: "Tea Tree Serum", buttonLabel: "View Now", productHandle: "tea-tree-serum", collectionHandle: "serum" },
      { imageUrl: picture("toner"), heading: "Rose Toner", buttonLabel: "View Now", productHandle: "rose-toner", linkUrl: "https://shop.example.com/pages/toner" },
      { imageUrl: picture("mask"), heading: "Clay Mask", buttonLabel: "View Now", productHandle: "   ", collectionHandle: "masks" },
    ],
    layout: "wordsBelow",
    aspectRatio: "1:1",
    headingTypography: { fontSize: 16, fontWeight: "400" },
  },
  // Pictures only, the dots over their foot.
  dotsOver: {
    slides: [{ imageUrl: picture("look-1") }, { imageUrl: picture("look-2") }, { imageUrl: picture("look-3") }, { imageUrl: picture("look-4") }],
    dotsPosition: "over",
    aspectRatio: "7:5",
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
    aspectRatio: "tall" as never,
    slideWidthFraction: 7,
    gap: "wide" as unknown as number,
    autoplaySeconds: 600,
    spacing: { marginTop: "lots", marginLeft: -14, paddingBottom: "6" } as unknown as TSpacing,
  },

  // A product's pictures one at a time, previous and next arrows on a disc over their sides, the dots under them.
  arrows: {
    slides: [
      { imageUrl: picture("brush-1"), collectionHandle: "brushes" },
      { imageUrl: picture("brush-2"), collectionHandle: "brushes" },
      { imageUrl: picture("brush-3"), collectionHandle: "brushes" },
    ],
    aspectRatio: "3:4",
    showArrows: true,
    arrowBackgroundColor: "colors.background",
    accessibilityLabel: "Brushes",
  },
  // Tall pictures with the dots over their top at the left, each slide's words under it.
  dotsOverTop: {
    slides: [
      { imageUrl: picture("new-in-1"), heading: "NEW IN", subheading: "Discover the latest trends", collectionHandle: "new-in" },
      { imageUrl: picture("new-in-2"), heading: "BESTSELLERS", subheading: "What everyone is wearing", collectionHandle: "bestsellers" },
      { imageUrl: picture("new-in-3"), heading: "THE EDIT", subheading: "Picked by our stylists", collectionHandle: "the-edit" },
    ],
    layout: "wordsBelow",
    aspectRatio: "67:100",
    dotsPosition: "overTop",
    dotsAlign: "left",
    headingTypography: { fontSize: 15, fontWeight: "700", letterSpacing: 2 },
    subheadingTypography: { fontSize: 13 },
  },
  // Two pictures side by side, about half the width each, a name under each: the slides all fit, so
  // nothing slides and there are no dots (the Two Side by Side layout; the old Twin Image Banner).
  twoSideBySide: {
    slides: [
      { imageUrl: picture("heels"), heading: "Heels", collectionHandle: "heels" },
      { imageUrl: picture("slingbacks"), heading: "Slingbacks", collectionHandle: "slingbacks" },
    ],
    layout: "twoSideBySide",
    aspectRatio: "17:20",
    slideWidthFraction: 0.44,
    gap: 8,
    showDots: false,
    headingTypography: { fontSize: 13, fontWeight: "600" },
    wordsSpacing: { paddingTop: 8 },
    spacing: { paddingLeft: 16, paddingRight: 16 },
  },
  // A landscape slide at a time, its words at the left over its foot, the dots over the foot at the right
  // (the old Landscape Image Slider).
  dotsAtRight: {
    slides: SLIDES,
    aspectRatio: "27:20",
    wordsAlign: "left",
    dotsPosition: "over",
    dotsAlign: "right",
    buttonColor: "colors.onBackground",
  },
  // Arrows asked for with one slide: none.
  arrowsOneSlide: { slides: [SLIDES[0]], showArrows: true },
  // What a bad publish could send to the arrows and dots: unknown choices, words for the switch, a cleared colour.
  badArrowsAndDots: {
    slides: SLIDES,
    dotsPosition: "side" as unknown as "below",
    dotsAlign: "middle" as unknown as "center",
    showArrows: "yes" as unknown as boolean,
    arrowColor: "",
  },
  clearedArrowWords: { slides: SLIDES, showArrows: true, arrowColor: "", previousLabel: "  ", nextLabel: "" },
  // What a bad publish could send to every colour: a hex cut short or too long, words, a blank, a number,
  // a name cut short. Words over the pictures, a button border and arrows, so each colour is drawn.
  badColours: {
    slides: SLIDES,
    showArrows: true,
    buttonBorderWidth: 1,
    dotColor: "#12",
    activeDotColor: "grey-ish",
    arrowColor: "  ",
    arrowBackgroundColor: "#1234567",
    headingColor: 7 as unknown as string,
    subheadingColor: "",
    buttonColor: "colors.",
    buttonTextColor: "white-ish",
    buttonBorderColor: "#GGGGGG",
  },
} satisfies Record<string, BannerCarousel01Props>;
