import { describe, expect, jest, test } from "@jest/globals";
import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import { openArticlePage, openBlogPage, openBlogsPage } from "./blogPages";

/** A navigator that only records where it was sent. */
function recordingNav() {
  const navigate = jest.fn();
  return { navigate, nav: { navigate } as unknown as NavigationProp<ParamListBase> };
}

// The blog pages' ways in (2026-10-19): a blog section's View All, a blog's See All, an article's card.
describe("the blog pages, from a card or a button", () => {
  test("a card opens its article's page, by its blog's handle and its own", () => {
    const { nav, navigate } = recordingNav();
    openArticlePage(nav, { handle: "fall-edit", blog: { id: "gid://shopify/Blog/1", handle: "journal", title: "Journal" } });
    expect(navigate).toHaveBeenCalledWith("Article", { blogHandle: "journal", articleHandle: "fall-edit" });
  });

  test("a blog section's View All opens every blog, in the app", () => {
    const { nav, navigate } = recordingNav();
    openBlogsPage(nav);
    expect(navigate).toHaveBeenCalledWith("Blogs");
  });

  test("a blog's See All opens that blog's page, by its handle", () => {
    const { nav, navigate } = recordingNav();
    openBlogPage(nav, " journal ");
    expect(navigate).toHaveBeenCalledWith("Blog", { blogHandle: "journal" });
  });

  test("no blog: nothing opens", () => {
    const { nav, navigate } = recordingNav();
    openBlogPage(nav, undefined);
    openBlogPage(nav, "  ");
    expect(navigate).not.toHaveBeenCalled();
  });
});
