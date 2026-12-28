import type { Article } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { BlogSection01Props } from "./index";

const BLOG = { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" };

/** An article as the store sends it; only what a card reads has a value. */
function article(id: number, handle: string, title: string, publishedAt: string, overrides: Partial<Article> = {}): Article {
  return {
    id: `gid://shopify/Article/${id}`,
    handle,
    title,
    content: "",
    contentHtml: "",
    excerpt: null,
    excerptHtml: null,
    publishedAt,
    tags: [],
    image: { url: `https://cdn.shopify.com/s/files/1/blog-${handle}_1080x.jpg`, altText: title, width: 1080, height: 1350 },
    author: { name: "Mia Lane", email: null, bio: null },
    blog: BLOG,
    ...overrides,
  };
}

export const articles = {
  nourishing: article(1, "nourishing-mind-body-soul", "Nourishing Your Mind, Body, and Soul: Embrace the Season", "2026-06-14T09:00:00Z"),
  glow: article(2, "glow-from-within", "Glow from Within: Nurturing Beauty Rituals", "2026-05-02T09:00:00Z"),
  homeDecor: article(3, "home-decor-notes", "Home Decor Notes", "2026-02-15T09:00:00Z"),
  coastal: article(4, "our-coastal-collection", "Our Coastal Collection", "2026-02-14T09:00:00Z"),
  // No photo: the card keeps the photo's place, on its ground.
  noPhoto: article(5, "store-hours", "New Store Hours", "2026-01-08T09:00:00Z", { image: null }),
  // A date that can't be read: the card leaves the date out.
  noDate: article(6, "behind-the-scenes", "Behind the Scenes", "not a date"),
};

/** A blog's newest articles, newest first. */
const newest = [articles.nourishing, articles.glow, articles.homeDecor, articles.coastal];
/** More than the section ever shows. */
export const fourteenArticles = Array.from({ length: 14 }, (_, index) =>
  article(100 + index, `journal-entry-${index + 1}`, `Journal Entry No. ${index + 1}`, `2026-0${(index % 9) + 1}-01T09:00:00Z`),
);

/** Props for each state the tile can be in: what its tests render, and the Store's preview pictures. */
export const fixtures = {
  // The old Blogs Carousel 02: tall cards in a sideways row, the date and title under a rounded photo, a
  // plain View All. What a dropped tile draws before the PM sets anything (only the screen's data).
  default: { articles: newest, blogHandle: "journal" },
  // The old Blog Carousel 01: bordered cards with the photo at their left, the date and title beside it,
  // under an upper-case heading and an outlined, rounded View All.
  rowPhotoBeside: {
    layout: "rowPhotoBeside",
    articles: newest,
    blogHandle: "journal",
    title: "Trending Reads",
    titleTypography: { textTransform: "uppercase", fontWeight: "700", letterSpacing: 1 },
    viewAllBorderWidth: 1,
    viewAllCornerRadius: 8,
    photoPlacement: "beside",
    besidePhotoWidth: 130,
    cardWidthFraction: 0.8,
    imageAspectRatio: "3:4",
    photoCornerRadius: 0,
    cardRadius: 12,
    showCardBorder: true,
  },
  // The old Blog List 01: one wide photo per line, the title and a See More word link on a plate over its
  // foot, under a centred heading and its line.
  listWordsOverPhoto: {
    articles: [articles.nourishing, articles.glow],
    blogHandle: "journal",
    title: "From Our Blogs",
    subtitle: "Read what's happening",
    titleAlign: "center",
    titleTypography: { textTransform: "uppercase", fontWeight: "400", letterSpacing: 2 },
    layout: "listWordsOverPhoto",
    wordsOverlapPhoto: true,
    imageAspectRatio: "4:3",
    photoCornerRadius: 0,
    gap: 24,
    showDate: false,
    titleLines: "1",
    textAlign: "center",
    showButton: true,
    buttonLabel: "See More",
    buttonColor: "transparent",
    buttonTextColor: "colors.onBackground",
  },
  // A compact list: a small photo at the left of each line, the date and title beside it.
  listPhotoBeside: {
    articles: newest,
    blogHandle: "journal",
    title: "Latest Stories",
    layout: "list",
    photoPlacement: "beside",
    besidePhotoWidth: 96,
    imageAspectRatio: "1:1",
    photoCornerRadius: 8,
  },
  // The old Blog Showcase: one article at a time over its square photo, its title and an Explore button
  // centred over the photo's foot, a dot each under it, no heading.
  slideshow: {
    articles: [articles.glow, articles.nourishing, articles.homeDecor],
    blogHandle: "journal",
    showTitle: false,
    layout: "slideshow",
    imageAspectRatio: "1:1",
    photoCornerRadius: 0,
    showDate: false,
    textAlign: "center",
    articleTitleTypography: { textTransform: "uppercase", fontWeight: "400" },
    showButton: true,
    buttonLabel: "Explore",
    buttonColor: "#5b3424",
    buttonTextColor: "#ffffff",
  },
  // The PM's colours: the six theme colours, and colours written out; a subtitle, borders and a button to colour.
  ownColours: {
    articles: newest,
    blogHandle: "journal",
    subtitle: "Read what's happening",
    showCardBorder: true,
    showButton: true,
    viewAllBorderWidth: 1,
    titleColor: "colors.primary",
    subtitleColor: "#6C5444",
    viewAllColor: "colors.accent",
    viewAllBorderColor: "rgba(0,0,0,0.3)",
    imageBackgroundColor: "#FFF8E1",
    cardColor: "colors.background",
    cardBorderColor: "colors.accent",
    dateColor: "colors.primary",
    articleTitleColor: "#37474F",
    buttonColor: "colors.accent",
    buttonTextColor: "colors.onAccent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    articles: newest,
    blogHandle: "journal",
    subtitle: "Read what's happening",
    showCardBorder: true,
    showButton: true,
    viewAllBorderWidth: 1,
    titleColor: "#12",
    subtitleColor: "grey-ish",
    viewAllColor: "  ",
    viewAllBorderColor: 7 as unknown as string,
    imageBackgroundColor: "colors.",
    cardColor: "#GGGGGG",
    cardBorderColor: "",
    dateColor: "ink",
    articleTitleColor: "#1234567",
    buttonColor: "brand",
    buttonTextColor: "white-ish",
  },
  // The same over a photo and on a plate: the words' own colours there, the plate's and the dots'.
  badColoursOverPhoto: {
    articles: [articles.glow, articles.nourishing, articles.homeDecor],
    blogHandle: "journal",
    layout: "slideshow",
    dateColor: "#12",
    articleTitleColor: "grey-ish",
    dotColor: "  ",
    activeDotColor: 7 as unknown as string,
  },
  badPlateColour: {
    articles: [articles.nourishing, articles.glow],
    blogHandle: "journal",
    layout: "listWordsOverPhoto",
    wordsOverlapPhoto: true,
    wordsBackgroundColor: "colors.",
  },
  // The heading and a spinner while the articles are read.
  loading: { articles: [], loading: true, blogHandle: "journal" },
  // The heading, a line and Retry when they couldn't be read.
  error: { articles: [], error: true, blogHandle: "journal" },
  // A failed refresh keeps the cards.
  errorWithArticles: { articles: newest, error: true, blogHandle: "journal" },
  // No blog picked, or one without articles: nothing at all.
  noArticles: { articles: [] },
  hidden: { articles: newest, hide: true },
  // At most `articleCount` of them.
  threeOfFourteen: { articles: fourteenArticles, articleCount: 3 },
  // An article without a photo, one without a readable date.
  missingPhotoAndDate: { articles: [articles.noPhoto, articles.noDate] },
  // A publish with words in number fields, unknown choices and emptied labels: the defaults draw.
  badLiveLayerValues: {
    articles: newest,
    articleCount: "lots" as unknown as TNumber,
    layout: "carousel" as unknown as BlogSection01Props["layout"],
    photoPlacement: "left" as unknown as BlogSection01Props["photoPlacement"],
    imageAspectRatio: "9:1" as unknown as BlogSection01Props["imageAspectRatio"],
    cardWidthFraction: "wide" as unknown as TNumber,
    gap: -10,
    photoCornerRadius: "round" as unknown as TNumber,
    titleLines: "7" as unknown as BlogSection01Props["titleLines"],
    textGap: "big" as unknown as TNumber,
    viewAllLabel: "  ",
    buttonLabel: "",
    showButton: true,
    spacing: { marginTop: "x", paddingTop: -4 } as unknown as TSpacing,
  },
} satisfies Record<string, BlogSection01Props>;
