import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { NavigationProp, ParamListBase } from "@react-navigation/native";

// Jest lets a mock factory read only names that start with "mock".
const mockOpenBrowser = jest.fn(async (_url: string) => ({ type: "opened" }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: (url: string) => mockOpenBrowser(url) }));

import { STORE_WEB_HOSTS } from "@/config";
import { openArticlePage, openBlogPage } from "./articlePage";

beforeEach(() => {
  mockOpenBrowser.mockClear();
});

// A blog section's two ways out (BlogSection01's wiring, 2026-10-18).
describe("a blog section's card and View All", () => {
  test("a card opens its article's page, by its blog's handle and its own", () => {
    const navigate = jest.fn();
    const nav = { navigate } as unknown as NavigationProp<ParamListBase>;
    openArticlePage(nav, { handle: "fall-edit", blog: { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" } });
    expect(navigate).toHaveBeenCalledWith("Article", { blogHandle: "journal", articleHandle: "fall-edit" });
  });

  test("View All opens the blog's page on the store's website, in the in-app browser", () => {
    openBlogPage(" journal ");
    expect(mockOpenBrowser).toHaveBeenCalledWith(`https://${STORE_WEB_HOSTS[0]}/blogs/journal`);
  });

  test("no blog: nothing opens", () => {
    openBlogPage(undefined);
    openBlogPage("  ");
    expect(mockOpenBrowser).not.toHaveBeenCalled();
  });
});
