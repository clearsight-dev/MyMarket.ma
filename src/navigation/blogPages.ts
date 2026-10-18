import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import type { Article } from "@tiledev/sdk-shopify";

/**
 * The blog pages, opened from a card or a button (2026-10-19): every blog (`Blogs`), one blog's articles
 * (`Blog`) and one article (`Article`). A blog section's View All opens the blogs; a blog's See All opens
 * that blog; a card opens its article.
 */

/** Every blog with its newest articles (the `Blogs` route): a blog section's View All. */
export function openBlogsPage(nav: NavigationProp<ParamListBase>): void {
  nav.navigate("Blogs");
}

/** One blog's articles (the `Blog` route), by its handle: the blogs page's See All. Nothing without a handle. */
export function openBlogPage(nav: NavigationProp<ParamListBase>, blogHandle: string | null | undefined): void {
  const handle = typeof blogHandle === "string" ? blogHandle.trim() : "";
  if (!handle) return;
  nav.navigate("Blog", { blogHandle: handle });
}

/** Opens an article's page (the `Article` route) from a card: its blog's handle and its own. */
export function openArticlePage(nav: NavigationProp<ParamListBase>, article: Pick<Article, "handle" | "blog">): void {
  nav.navigate("Article", { blogHandle: article.blog.handle, articleHandle: article.handle });
}
