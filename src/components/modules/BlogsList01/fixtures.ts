import type { Article, BlogWithArticles } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { BlogsList01Props } from "./index";

type BlogRecord = { id: string; handle: string; title: string };

const JOURNAL: BlogRecord = { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" };
const LOOKBOOK: BlogRecord = { id: "gid://shopify/Blog/2", handle: "lookbook", title: "Lookbook" };
const CARE: BlogRecord = { id: "gid://shopify/Blog/3", handle: "care-guides", title: "Care Guides" };
const EMPTY: BlogRecord = { id: "gid://shopify/Blog/4", handle: "news-2", title: "News 2" };

/** An article as the store sends it; only what a card reads has a value. */
function article(blog: BlogRecord, id: number, handle: string, title: string, publishedAt: string, overrides: Partial<Article> = {}): Article {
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
    blog,
    ...overrides,
  };
}

/** A blog as sdk-shopify's `useBlogs` hands it over: its newest articles, and whether it has more. */
function blogWith(blog: BlogRecord, articles: Article[], hasMore = false): BlogWithArticles {
  return {
    ...blog,
    articles,
    articlesPageInfo: { hasNextPage: hasMore, hasPreviousPage: false, startCursor: null, endCursor: hasMore ? String(articles.length) : null },
  };
}

export const articles = {
  fallEdit: article(JOURNAL, 1, "the-fall-edit", "The Fall Edit: Layers, Soft Knits and Boots", "2026-10-01T09:00:00Z"),
  linen: article(JOURNAL, 2, "how-to-care-for-linen", "How to Care for Linen", "2026-09-12T09:00:00Z"),
  summer: article(JOURNAL, 3, "summer-notes", "Summer Notes", "2026-07-03T09:00:00Z"),
  denim: article(LOOKBOOK, 4, "denim-three-ways", "Denim, Three Ways", "2026-09-20T09:00:00Z"),
  weekend: article(LOOKBOOK, 5, "the-weekend-bag", "The Weekend Bag", "2026-08-30T09:00:00Z"),
  wool: article(CARE, 6, "washing-wool", "Washing Wool by Hand", "2026-06-02T09:00:00Z"),
  // No photo: the card keeps the photo's place, on its ground.
  noPhoto: article(CARE, 7, "store-hours", "New Store Hours", "2026-01-08T09:00:00Z", { image: null }),
  // A date that can't be read: the card leaves the date out.
  noDate: article(CARE, 8, "behind-the-scenes", "Behind the Scenes", "not a date"),
};

/** The store's blogs in its order, each with its newest articles. */
export const blogs = {
  journal: blogWith(JOURNAL, [articles.fallEdit, articles.linen, articles.summer], true),
  lookbook: blogWith(LOOKBOOK, [articles.denim, articles.weekend]),
  care: blogWith(CARE, [articles.wool]),
  // A blog the store has without a post yet (the test store's "News 2"): left out.
  empty: blogWith(EMPTY, []),
  missingPhotoAndDate: blogWith(CARE, [articles.noPhoto, articles.noDate]),
};

/** More articles than a blog ever shows. */
const fourteen = Array.from({ length: 14 }, (_, index) =>
  article(JOURNAL, 100 + index, `journal-entry-${index + 1}`, `Journal Entry No. ${index + 1}`, `2026-0${(index % 9) + 1}-01T09:00:00Z`),
);

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // Each blog's name at the left, then a sideways row of tall cards, the date and title under a rounded
  // photo: BlogSection01's row. What a dropped tile draws before the PM sets anything.
  default: { blogs: [blogs.journal, blogs.lookbook, blogs.care] },
  // Framed square cards, centred words and names in capitals, an outlined rounded See All.
  framedCards: {
    blogs: [blogs.journal, blogs.lookbook],
    titleTypography: { textTransform: "uppercase", fontWeight: "700", letterSpacing: 1 },
    viewAllBorderWidth: 1,
    viewAllCornerRadius: 8,
    cardWidthFraction: 0.55,
    imageAspectRatio: "1:1",
    photoCornerRadius: 0,
    cardRadius: 12,
    showCardBorder: true,
    textAlign: "center",
    textSpacing: { paddingTop: 10, paddingRight: 12, paddingBottom: 12, paddingLeft: 12 },
  },
  // A blog without a post is left out; only Journal draws.
  withAnEmptyBlog: { blogs: [blogs.empty, blogs.journal] },
  // No blog with a post: nothing (the screen shows its own message).
  noBlogs: { blogs: [blogs.empty] },
  hidden: { blogs: [blogs.journal], hidden: true },
  // At most `articleCount` a blog.
  threeOfFourteen: { blogs: [{ ...blogs.journal, articles: fourteen }], articleCount: 3 },
  missingPhotoAndDate: { blogs: [blogs.missingPhotoAndDate] },
  // The PM's colours: the six theme colours, and colours written out; with a border to colour.
  ownColours: {
    blogs: [blogs.journal],
    showCardBorder: true,
    viewAllBorderWidth: 1,
    titleColor: "colors.primary",
    viewAllColor: "colors.accent",
    viewAllBorderColor: "#6C5444",
    cardColor: "colors.background",
    cardBorderColor: "rgba(0,0,0,0.3)",
    imageBackgroundColor: "#FFF8E1",
    dateColor: "colors.accent",
    articleTitleColor: "#37474F",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    blogs: [blogs.journal],
    showCardBorder: true,
    viewAllBorderWidth: 1,
    titleColor: "#12",
    viewAllColor: "grey-ish",
    viewAllBorderColor: "  ",
    cardColor: 7 as unknown as string,
    cardBorderColor: "colors.",
    imageBackgroundColor: "#GGGGGG",
    dateColor: "",
    articleTitleColor: "ink",
  },
  // A publish with words in number fields, unknown choices and emptied labels: the defaults draw.
  badLiveLayerValues: {
    blogs: [blogs.journal, blogs.lookbook],
    articleCount: "lots" as unknown as TNumber,
    imageAspectRatio: "9:1" as unknown as BlogsList01Props["imageAspectRatio"],
    cardWidthFraction: "wide" as unknown as TNumber,
    gap: -10,
    photoCornerRadius: "round" as unknown as TNumber,
    titleLines: "7" as unknown as BlogsList01Props["titleLines"],
    titleAlign: "middle" as unknown as BlogsList01Props["titleAlign"],
    textGap: "big" as unknown as TNumber,
    viewAllLabel: "  ",
    viewAllAccessibilityLabel: "",
    bottomInset: 9999,
    spacing: { paddingTop: "x", marginTop: -4 } as unknown as TSpacing,
  },
} satisfies Record<string, BlogsList01Props>;
