import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import type { Article } from "@tiledev/sdk-shopify";
import { STORE_WEB_HOSTS } from "@/config";
import { openWebPage } from "@/core/services/storeLinks";

/** Opens an article's page (the `Article` route) from a card: its blog's handle and its own. */
export function openArticlePage(nav: NavigationProp<ParamListBase>, article: Pick<Article, "handle" | "blog">): void {
  nav.navigate("Article", { blogHandle: article.blog.handle, articleHandle: article.handle });
}

/**
 * A whole blog, from a blog section's View All. The app has no screen for a blog, so it opens the
 * blog's page on the store's website in the in-app browser, as a store link to a page without a screen
 * does (docs/ARCHITECTURE.md §9). Nothing without a blog or a store domain.
 */
export function openBlogPage(blogHandle: string | null | undefined): void {
  const host = STORE_WEB_HOSTS[0];
  const handle = typeof blogHandle === "string" ? blogHandle.trim() : "";
  if (!host || !handle) return;
  openWebPage(`https://${host}/blogs/${encodeURIComponent(handle)}`);
}
