import type { Article } from "@tiledev/sdk-shopify";
import type { TNumber, TSpacing } from "@tiledev/types";
import type { ArticleGrid01Props } from "./index";

const JOURNAL = { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" };

/** An article as the store sends it; only what a card reads has a value. */
function article(id: number, handle: string, title: string, publishedAt: string, overrides: Partial<Article> = {}): Article {
  return {
    id: `gid://shopify/Article/${id}`,
    handle,
    title,
    content: `${title}. A few words from the article itself, as the store sends them.`,
    contentHtml: "",
    excerpt: null,
    excerptHtml: null,
    publishedAt,
    tags: [],
    image: { url: `https://cdn.shopify.com/s/files/1/blog-${handle}_1080x.jpg`, altText: title, width: 1080, height: 720 },
    author: { name: "Mia Lane", email: null, bio: null },
    blog: JOURNAL,
    ...overrides,
  };
}

export const articles = {
  fallEdit: article(1, "the-fall-edit", "The Fall Edit: Layers, Soft Knits and Boots", "2026-10-01T09:00:00Z", {
    excerpt: "Three layers for the first cold mornings, and the boots that go with all of them.",
  }),
  linen: article(2, "how-to-care-for-linen", "How to Care for Linen", "2026-09-12T09:00:00Z", {
    excerpt: "Wash it cold,\n  dry it flat, and let the creases be.",
  }),
  summer: article(3, "summer-notes", "Summer Notes", "2026-07-03T09:00:00Z"),
  denim: article(4, "denim-three-ways", "Denim, Three Ways", "2026-06-20T09:00:00Z"),
  // No photo: the card keeps the photo's place, on its ground.
  noPhoto: article(5, "store-hours", "New Store Hours", "2026-01-08T09:00:00Z", { image: null }),
  // A date that can't be read, and no words at all: the card leaves both out.
  noDate: article(6, "behind-the-scenes", "Behind the Scenes", "not a date", { content: "" }),
};

/** A blog's articles, newest first. */
const newest = [articles.fallEdit, articles.linen, articles.summer, articles.denim];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // One wide card a line: a 3:2 photo, the day, the title and its first two lines of words. What a
  // dropped tile draws before the PM sets anything.
  default: { articles: newest },
  // Two a row: tall photos, the words centred, no first words.
  twoPerRow: {
    articles: newest,
    columns: "2",
    imageAspectRatio: "4:5",
    showExcerpt: false,
    textAlign: "center",
    titleLines: "3",
  },
  // Framed cards with their words inside the frame.
  framedCards: {
    articles: newest,
    cardRadius: 16,
    showCardBorder: true,
    photoCornerRadius: 0,
    textSpacing: { paddingTop: 12, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 },
  },
  // The next page on its way: a spinner under the last row.
  loadingMore: { articles: newest, loadingMore: true },
  hidden: { articles: newest, hidden: true },
  // Nothing to list: an empty grid (the screen shows its own message).
  noArticles: { articles: [] },
  missingPhotoAndDate: { articles: [articles.noPhoto, articles.noDate] },
  // The PM's colours: the six theme colours, and colours written out; with a border to colour.
  ownColours: {
    articles: newest,
    showCardBorder: true,
    cardColor: "colors.primary",
    cardBorderColor: "colors.accent",
    imageBackgroundColor: "#FFF8E1",
    dateColor: "rgba(255,255,255,0.7)",
    articleTitleColor: "colors.onPrimary",
    excerptColor: "#EEEEEE",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    articles: newest,
    showCardBorder: true,
    cardColor: "#12",
    cardBorderColor: "grey-ish",
    imageBackgroundColor: "  ",
    dateColor: 7 as unknown as string,
    articleTitleColor: "colors.",
    excerptColor: "#GGGGGG",
  },
  // A publish with words in number fields, unknown choices and emptied labels: the defaults draw.
  badLiveLayerValues: {
    articles: newest,
    loadingMore: true,
    columns: "4" as unknown as ArticleGrid01Props["columns"],
    imageAspectRatio: "9:1" as unknown as ArticleGrid01Props["imageAspectRatio"],
    gap: "wide" as unknown as TNumber,
    photoCornerRadius: "round" as unknown as TNumber,
    excerptLines: "lots" as unknown as ArticleGrid01Props["excerptLines"],
    textGap: -3,
    loadingMoreLabel: "  ",
    bottomInset: 9999,
    spacing: { paddingLeft: "x", marginTop: -4 } as unknown as TSpacing,
  },
} satisfies Record<string, ArticleGrid01Props>;
