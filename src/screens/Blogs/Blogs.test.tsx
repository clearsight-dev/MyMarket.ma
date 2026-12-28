import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { Article, BlogsState, BlogWithArticles } from "@tiledev/sdk-shopify";
import { renderTile } from "@/test/renderTile";
import Blogs from "./index";
import { BLOG_IMAGE } from "@tiledev/sdk-shopify";
import { tabPage } from "@/navigation/tabPage";

// Every blog on sdk-shopify's `useBlogs` (0.18): each blog's name and newest articles, See All to the
// blog's page, a card to its article; its three messages.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
let mockOptions: unknown;
let mockPage: BlogsState;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useBlogs: (options: unknown) => {
    mockOptions = options;
    return mockPage;
  },
  useCart: () => ({ itemCount: 2 }),
}));
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: () => undefined };
});
// What the store published for this screen's tiles: a screen sets no values of its own (2026-10-19), so
// the words these tests read come from here, as from a store's Live Layer.
const mockPublished: Record<string, object> = {
  "blogs.tile1": {"title": "Blogs", "showDivider": false},
  "blogs.tile3": {"title": "", "message": "Loading the blogs…"},
  "blogs.tile4": {"icon": "newspaper-outline", "title": "No posts yet", "message": "New stories will show up here.", "actionLabel": "Go Back", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
  "blogs.tile5": {"icon": "cloud-offline-outline", "title": "Couldn't load the blogs", "message": "Check your connection and try again.", "actionLabel": "Retry", "circleColor": "transparent", "iconColor": "#D6D5D5", "iconSize": 48, "buttonRadius": 24},
};
let mockListValues: Record<string, unknown> = {};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  // What's published, laid over the screen's defaults, as useLLGroup does; the list's own per test.
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({
    ...appDefaults,
    ...defaults,
    ...mockPublished[path.join(".")],
    ...(path.join(".") === "blogs.tile2" ? mockListValues : {}),
  }),
}));

const JOURNAL = { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" };
const NEWS = { id: "gid://shopify/Blog/2", handle: "news-2", title: "News 2" };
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
const NO_MORE = { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null };
const blogWith = (blog: typeof JOURNAL, articles: Article[]): BlogWithArticles => ({ ...blog, articles, articlesPageInfo: NO_MORE });

const pageWith = (overrides: Partial<BlogsState>): BlogsState => ({
  blogs: [],
  loading: false,
  error: false,
  refreshing: false,
  refresh: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockListValues = {};
  mockPage = pageWith({ blogs: [blogWith(JOURNAL, [ARTICLE]), blogWith(NEWS, [])] });
});

describe("every blog, on sdk-shopify's useBlogs", () => {
  test("each blog with a post, its name and newest articles, read at the blog pages' image size, six a blog", async () => {
    await renderTile(<Blogs />);
    expect(mockOptions).toEqual({ articlesPerBlog: 6, imageTransform: BLOG_IMAGE });
    expect(screen.getByText("Blogs")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Journal" })).toBeOnTheScreen();
    // News 2 has no post: left out.
    expect(screen.queryByRole("header", { name: "News 2" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "The Fall Edit, October 1, 2026" })).toBeOnTheScreen();
    expect(screen.queryByText("Loading the blogs…")).not.toBeOnTheScreen();
    expect(screen.queryByText("No posts yet")).not.toBeOnTheScreen();
  });

  test("the list's article count is what each blog reads", async () => {
    mockListValues = { articleCount: 3 };
    await renderTile(<Blogs />);
    expect(mockOptions).toEqual({ articlesPerBlog: 3, imageTransform: BLOG_IMAGE });
  });

  test("See All opens the blog's page, a card its article", async () => {
    const user = userEvent.setup();
    await renderTile(<Blogs />);
    await user.press(screen.getByRole("button", { name: "See All: Journal" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Blog", { blogHandle: "journal" });
    await user.press(screen.getByRole("button", { name: "The Fall Edit, October 1, 2026" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Article", { blogHandle: "journal", articleHandle: "fall-edit" });
  });

  test("Back returns where the shopper came from, or Home from a link; the cart opens the cart", async () => {
    const user = userEvent.setup();
    await renderTile(<Blogs />);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    mockNav.canGoBack.mockReturnValueOnce(false);
    await user.press(screen.getByRole("button", { name: /Back|Go back/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
    await user.press(screen.getByRole("button", { name: /Cart/ }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Cart");
  });

  test("while it reads: the message, and no list", async () => {
    mockPage = pageWith({ loading: true });
    await renderTile(<Blogs />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:newspaper-outline")).not.toBeOnTheScreen();
    expect(screen.getByText("Loading the blogs…")).toBeOnTheScreen();
    expect(screen.queryByText("No posts yet")).not.toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Journal" })).not.toBeOnTheScreen();
  });

  test("no blog with a post: No posts yet, and Go Back leaves", async () => {
    const user = userEvent.setup();
    mockPage = pageWith({ blogs: [blogWith(NEWS, [])] });
    await renderTile(<Blogs />);
    expect(screen.getByRole("header", { name: "No posts yet" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Go Back" }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  test("a failed read says so, and Retry reads again; a failed refresh keeps the blogs", async () => {
    const user = userEvent.setup();
    mockPage = pageWith({ error: true });
    await renderTile(<Blogs />);
    expect(screen.getByRole("header", { name: "Couldn't load the blogs" })).toBeOnTheScreen();
    expect(screen.queryByText("No posts yet")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(mockPage.refresh).toHaveBeenCalledTimes(1);
    mockPage = pageWith({ blogs: [blogWith(JOURNAL, [ARTICLE])], error: true });
    await renderTile(<Blogs />);
    expect(screen.getByRole("header", { name: "Journal" })).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load the blogs")).not.toBeOnTheScreen();
  });
});
