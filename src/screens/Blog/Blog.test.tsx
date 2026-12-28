import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import type { Article, BlogArticles } from "@tiledev/sdk-shopify";
import { renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import Blog from "./index";
import { BLOG_IMAGE } from "@tiledev/sdk-shopify";
import { tabPage } from "@/navigation/tabPage";

// One blog's articles on sdk-shopify's `useBlogArticles` (0.18), a page at a time: the route's blog, its
// title in the bar, a card to its article, the next page near the grid's end; its four messages.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: { blogHandle?: string } | undefined;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
let mockArgs: unknown[] = [];
let mockPage: BlogArticles;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useBlogArticles: (...args: unknown[]) => {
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
  "blog.tile1": {"showDivider": false},
  "blog.tile3": {"title": "", "message": "Loading the blog…"},
  "blog.tile4": {"icon": "newspaper-outline", "title": "This blog isn't here", "message": "It may have moved, or been taken down.", "actionLabel": "Go Back", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
  "blog.tile5": {"icon": "newspaper-outline", "title": "No posts yet", "message": "New stories will show up here.", "actionLabel": "Go Back", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
  "blog.tile6": {"icon": "cloud-offline-outline", "title": "Couldn't load this blog", "message": "Check your connection and try again.", "actionLabel": "Retry", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

const JOURNAL = { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" };
const ARTICLE: Article = {
  id: "gid://shopify/Article/1",
  handle: "fall-edit",
  title: "The Fall Edit",
  content: "Layers, soft knits and boots.",
  contentHtml: "<p>Layers, soft knits and boots.</p>",
  excerpt: null,
  excerptHtml: null,
  publishedAt: "2026-10-01T12:00:00Z",
  tags: [],
  image: { url: "https://cdn.shopify.com/s/files/1/fall-edit_1080x.jpg", altText: null, width: 1080, height: 720 },
  author: { name: "Mia Lane", email: null, bio: null },
  blog: JOURNAL,
};

const pageWith = (overrides: Partial<BlogArticles>): BlogArticles => ({
  articles: [],
  loading: false,
  error: false,
  refresh: jest.fn(),
  blog: null,
  notFound: false,
  hasMore: false,
  loadMore: jest.fn(),
  loadingMore: false,
  refreshing: false,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { blogHandle: "journal" };
  mockPage = pageWith({ blog: JOURNAL, articles: [ARTICLE], hasMore: true });
});

describe("one blog's articles, on sdk-shopify's useBlogArticles", () => {
  test("the route's blog, six at a time at the blog pages' image size: its name in the bar, a card per article", async () => {
    await renderTile(<Blog />);
    expect(mockArgs).toEqual(["journal", { limit: 6, imageTransform: BLOG_IMAGE }]);
    expect(screen.getByText("Journal")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "The Fall Edit, October 1, 2026" })).toBeOnTheScreen();
    // The article's first words under its title.
    expect(screen.getByText("Layers, soft knits and boots.")).toBeOnTheScreen();
    expect(screen.queryByText("Loading the blog…")).not.toBeOnTheScreen();
    expect(screen.queryByText("No posts yet")).not.toBeOnTheScreen();
  });

  test("a card opens its article", async () => {
    const user = userEvent.setup();
    await renderTile(<Blog />);
    await user.press(screen.getByRole("button", { name: "The Fall Edit, October 1, 2026" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Article", { blogHandle: "journal", articleHandle: "fall-edit" });
  });

  test("the next page is the hook's: the grid's end calls loadMore, and its spinner shows while it reads", async () => {
    await renderTile(<Blog />);
    const scrollers: HostElement[] = [];
    const visit = (element: HostElement) => {
      if (element.type === "RCTScrollView") scrollers.push(element);
      for (const child of element.children) if (typeof child !== "string") visit(child);
    };
    visit(screen.container);
    await fireEvent.scroll(scrollers[0], {
      nativeEvent: { contentOffset: { x: 0, y: 1700 }, contentSize: { width: 400, height: 3000 }, layoutMeasurement: { width: 400, height: 900 } },
    });
    await waitForFrame();
    expect(mockPage.loadMore).toHaveBeenCalled();
    mockPage = pageWith({ blog: JOURNAL, articles: [ARTICLE], hasMore: true, loadingMore: true });
    await renderTile(<Blog />);
    expect(screen.getByRole("progressbar", { name: "Loading more articles" })).toBeOnTheScreen();
  });

  test("Back returns where the shopper came from, or Home from a link; the cart opens the cart", async () => {
    const user = userEvent.setup();
    await renderTile(<Blog />);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    mockNav.canGoBack.mockReturnValueOnce(false);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
    await user.press(screen.getByRole("button", { name: /Cart/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Cart");
  });

  test("while it reads: a spinner over the message, and no cards", async () => {
    mockPage = pageWith({ loading: true });
    await renderTile(<Blog />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:newspaper-outline")).not.toBeOnTheScreen();
    expect(screen.getByText("Loading the blog…")).toBeOnTheScreen();
    expect(screen.queryByText("This blog isn't here")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /October/ })).not.toBeOnTheScreen();
  });

  test("a blog the store doesn't have, or a link without one, says so, and Go Back leaves", async () => {
    const user = userEvent.setup();
    mockPage = pageWith({ notFound: true });
    await renderTile(<Blog />);
    expect(screen.getByRole("header", { name: "This blog isn't here" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Go Back" }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    mockParams = {};
    mockPage = pageWith({});
    await renderTile(<Blog />);
    expect(screen.getByRole("header", { name: "This blog isn't here" })).toBeOnTheScreen();
  });

  test("a blog without a post: No posts yet", async () => {
    mockPage = pageWith({ blog: JOURNAL, articles: [] });
    await renderTile(<Blog />);
    expect(screen.getByRole("header", { name: "No posts yet" })).toBeOnTheScreen();
    expect(screen.queryByText("This blog isn't here")).not.toBeOnTheScreen();
  });

  test("a failed read says so, and Retry reads again; a failed refresh keeps the articles", async () => {
    const user = userEvent.setup();
    mockPage = pageWith({ error: true });
    await renderTile(<Blog />);
    expect(screen.getByRole("header", { name: "Couldn't load this blog" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(mockPage.refresh).toHaveBeenCalledTimes(1);
    mockPage = pageWith({ blog: JOURNAL, articles: [ARTICLE], error: true });
    await renderTile(<Blog />);
    expect(screen.getByRole("button", { name: "The Fall Edit, October 1, 2026" })).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load this blog")).not.toBeOnTheScreen();
  });
});
