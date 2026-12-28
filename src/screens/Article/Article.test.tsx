import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { Article as ArticleRecord, ArticleState } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Article from "./index";
import { BLOG_IMAGE } from "@tiledev/sdk-shopify";
import { tabPage } from "@/navigation/tabPage";

// One blog article on sdk-shopify's `useArticle` (0.17): the route's handles, the article's photo, title,
// day and author, and its words as the product page's description draws them; its three messages.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: { blogHandle?: string; articleHandle?: string } | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
let mockArgs: unknown[] = [];
let mockPage: ArticleState;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useArticle: (...args: unknown[]) => {
    mockArgs = args;
    return mockPage;
  },
  useCart: () => ({ itemCount: 2 }),
}));
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: () => undefined };
});
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words and choices these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "article.tile1": {"showDivider": false},
  "article.tile5": {"title": "", "message": "Loading the article…"},
  "article.tile6": {"icon": "newspaper-outline", "title": "This article isn't here", "message": "It may have moved, or been taken down.", "actionLabel": "Go Back", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
  "article.tile7": {"icon": "cloud-offline-outline", "title": "Couldn't load this article", "message": "Check your connection and try again.", "actionLabel": "Retry", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
  "article.tile2": {"aspectRatio": 1.5},
  "article.tile3": {"headingTypography": {"fontSize": 24, "lineHeight": 31}, "bodyTypography": {"fontSize": 13}, "gap": 8, "spacing": {"paddingTop": 20, "paddingRight": 16, "paddingBottom": 4, "paddingLeft": 16}},
  "article.tile4": {"blockGap": 14, "bodyTypography": {"fontSize": 15, "lineHeight": 24}},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const ARTICLE: ArticleRecord = {
  id: "gid://shopify/Article/1",
  handle: "fall-edit",
  title: "The Fall Edit",
  content: "Layers, soft knits and boots.",
  contentHtml: "<p>Layers, <strong>soft knits</strong> and boots.</p>",
  excerpt: null,
  excerptHtml: null,
  publishedAt: "2026-10-01T12:00:00Z",
  tags: [],
  image: { url: "https://cdn.shopify.com/s/files/1/fall-edit_1080x.jpg", altText: "Knitwear on a chair", width: 1080, height: 720 },
  author: { name: "Mia Lane", email: null, bio: null },
  blog: { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" },
};
const BLOCKS = [{ spans: [{ text: "Layers, ", bold: false }, { text: "soft knits", bold: true }, { text: " and boots.", bold: false }], bullet: false }];

const pageWith = (overrides: Partial<ArticleState>): ArticleState => ({
  article: null,
  content: { html: "", blocks: [] },
  loading: false,
  error: false,
  notFound: false,
  refresh: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { blogHandle: "journal", articleHandle: "fall-edit" };
  mockPage = pageWith({ article: ARTICLE, content: { html: ARTICLE.contentHtml, blocks: BLOCKS } });
});

describe("one blog article, on sdk-shopify's useArticle", () => {
  test("the route's article at the blog section's image size: its photo, title, day and author, and its words", async () => {
    await renderTile(<Article />);
    expect(mockArgs).toEqual(["journal", "fall-edit", { imageTransform: BLOG_IMAGE }]);
    // The bar names the blog.
    expect(screen.getByText("Journal")).toBeOnTheScreen();
    expect(screen.getByLabelText("Knitwear on a chair")).toBeOnTheScreen();
    expect(screen.getByText("The Fall Edit")).toBeOnTheScreen();
    expect(screen.getByText("October 1, 2026 · Mia Lane")).toBeOnTheScreen();
    expect(screen.getByText("soft knits")).toBeOnTheScreen();
    expect(screen.queryByText("Loading the article…")).not.toBeOnTheScreen();
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    expect(screen.queryByText("This article isn't here")).not.toBeOnTheScreen();
  });

  test("Back returns where the shopper came from, or Home from a link; the cart opens the cart", async () => {
    const user = userEvent.setup();
    await renderTile(<Article />);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    mockNav.canGoBack.mockReturnValueOnce(false);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
    await user.press(screen.getByRole("button", { name: /Cart/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Cart");
  });

  test("while it loads: a spinner over the message, and none of the article's tiles", async () => {
    mockPage = pageWith({ loading: true });
    await renderTile(<Article />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:newspaper-outline")).not.toBeOnTheScreen();
    expect(screen.getByText("Loading the article…")).toBeOnTheScreen();
    expect(screen.queryByText("This article isn't here")).not.toBeOnTheScreen();
    expect(screen.queryByText(/ · /)).not.toBeOnTheScreen();
  });

  test("an article the store doesn't have says so, and Go Back leaves", async () => {
    const user = userEvent.setup();
    mockPage = pageWith({ notFound: true });
    await renderTile(<Article />);
    expect(screen.getByRole("header", { name: "This article isn't here" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Go Back" }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("a link without both handles names no article: not here", async () => {
    mockParams = { blogHandle: "journal" };
    mockPage = pageWith({});
    await renderTile(<Article />);
    expect(screen.getByRole("header", { name: "This article isn't here" })).toBeOnTheScreen();
  });

  test("a failed read says so, and Retry reads again", async () => {
    const user = userEvent.setup();
    mockPage = pageWith({ error: true });
    await renderTile(<Article />);
    expect(screen.getByRole("header", { name: "Couldn't load this article" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(mockPage.refresh).toHaveBeenCalledTimes(1);
  });

  test("a failed refresh keeps the article on screen, without the error", async () => {
    mockPage = pageWith({ article: ARTICLE, content: { html: ARTICLE.contentHtml, blocks: BLOCKS }, error: true });
    await renderTile(<Article />);
    expect(screen.getByText("The Fall Edit")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load this article")).not.toBeOnTheScreen();
  });

  test("an article without a photo or an author: no photo, the day alone", async () => {
    mockPage = pageWith({ article: { ...ARTICLE, image: null, author: null }, content: { html: ARTICLE.contentHtml, blocks: BLOCKS } });
    await renderTile(<Article />);
    expect(screen.queryByLabelText("Knitwear on a chair")).not.toBeOnTheScreen();
    expect(screen.getByText("October 1, 2026")).toBeOnTheScreen();
  });
});

describe("the article's photo on the dev Live Layer", () => {
  test("while it loads, or for an article without one, no 'Add a picture' placeholder: the photo is the article's", async () => {
    mockPage = pageWith({ loading: true });
    await renderTile(<Article />, { liveLayerEnvironment: "dev" });
    expect(screen.queryByLabelText(/^ImageBanner01: /)).not.toBeOnTheScreen();
    mockPage = pageWith({ article: { ...ARTICLE, image: null }, content: { html: ARTICLE.contentHtml, blocks: BLOCKS } });
    await renderTile(<Article />, { liveLayerEnvironment: "dev" });
    expect(screen.queryByLabelText(/^ImageBanner01: /)).not.toBeOnTheScreen();
    expect(screen.getByText("The Fall Edit")).toBeOnTheScreen();
  });
});
