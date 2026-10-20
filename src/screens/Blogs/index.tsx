import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { BLOG_IMAGE, useBlogs, useCart } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BlogsList01,
  EmptyState01,
  SettingsHeader01,
  type BlogsList01Props,
  type EmptyState01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const HEADER: Partial<SettingsHeader01Props> = { title: "Blogs" };
const LOADING: EmptyState01Props = { message: "Loading the blogs…" };
const NO_POSTS: EmptyState01Props = {
  title: "No posts yet",
  message: "New stories will show up here.",
  actionLabel: "Go Back",
};
const FAILED: EmptyState01Props = {
  title: "Couldn't load the blogs",
  message: "Check your connection and try again.",
  actionLabel: "Retry",
};

/**
 * Every blog the store has, each with its newest articles (decided 2026-10-19): a blog section's View All
 * opens it, and so does the `blogs` link. Each blog's See All opens its page (`Blog`), a card its article.
 *
 * sdk-shopify's `useBlogs` (0.18): every blog with its newest articles in one request, read once a
 * session; pull to refresh reads again. Read at the blog pages' image size (`BLOG_IMAGE`), so a blog
 * opened from here, at the same count, and an article draw in the first frame. A blog without a post is
 * left out; with none at all, "No posts yet"; while reading, and when the read fails, a message.
 */
export default function Blogs() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { itemCount } = useCart();
  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }));
  // The Settings panel's Common Buttons: the header's cart icon.
  const app = useAppSettings();
  const header = useLLGroup(["blogs", "tile1"], HEADER, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const list = useLLGroup<Partial<BlogsList01Props>>(["blogs", "tile2"]);
  // While it loads: the tile's spinner in the icon's place (the screen turns it on: `showSpinner` below).
  const loading = useLLGroup(["blogs", "tile3"], LOADING);
  const noPosts = useLLGroup(["blogs", "tile4"], NO_POSTS);
  const failed = useLLGroup(["blogs", "tile5"], FAILED);
  // As many of each blog's articles as the list shows (its `articleCount`, the same sum as the tile's).
  const page = useBlogs({
    articlesPerBlog: Math.min(12, Math.max(1, Math.round(Number(list.articleCount) || 6))),
    imageTransform: BLOG_IMAGE,
  });
  const nothingToList = page.blogs.every((blog) => blog.articles.length === 0);
  const failedShown = page.error && nothingToList && !page.loading;
  const noPostsShown = nothingToList && !page.loading && !page.error;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.elevated }]}>
      <SettingsHeader01 llPath="blogs.tile1" {...header} cartCount={itemCount} onBack={goBack} onPressCart={() => nav.navigate("Cart")} />
      <EmptyState01 llPath="blogs.tile3" {...loading} showSpinner visible={page.loading} />
      <EmptyState01 llPath="blogs.tile4" {...noPosts} visible={noPostsShown} onAction={goBack} />
      <EmptyState01 llPath="blogs.tile5" {...failed} visible={failedShown} onAction={page.refresh} />
      {/* The list is the scroller (FlashList), with pull to refresh. */}
      <BlogsList01
        llPath="blogs.tile2"
        {...list}
        hidden={page.loading || failedShown || noPostsShown}
        blogs={page.blogs}
        refreshing={page.refreshing}
        onRefresh={page.refresh}
        onPressArticle={(article) => nav.navigate("Article", { blogHandle: article.blog.handle, articleHandle: article.handle })}
        onPressBlog={(blog) => blog.handle?.trim() && nav.navigate("Blog", { blogHandle: blog.handle.trim() })}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
