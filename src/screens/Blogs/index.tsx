import { useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { useBlogs, useCart } from "@tiledev/sdk-shopify";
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
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";
import { BLOG_IMAGE } from "@/core/utils/images";
import { openArticlePage, openBlogPage } from "@/navigation/blogPages";

// Live Layer defaults, one per tile instance (`blogs.tile<N>`).
const HEADER: Partial<SettingsHeader01Props> = { title: "Blogs", showDivider: false };
const LIST: Partial<BlogsList01Props> = {};
// While it loads: the tile's spinner in the icon's place (the screen turns it on: `showSpinner` below), over the message.
const LOADING: EmptyState01Props = {
  title: "",
  message: "Loading the blogs…",
};
const NO_POSTS: EmptyState01Props = {
  icon: "newspaper-outline",
  title: "No posts yet",
  message: "New stories will show up here.",
  actionLabel: "Go Back",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
};
const FAILED: EmptyState01Props = {
  icon: "cloud-offline-outline",
  title: "Couldn't load the blogs",
  message: "Check your connection and try again.",
  actionLabel: "Retry",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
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
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["blogs", "tile1"], HEADER, commonButtons.settingsHeader);
  const list = useLLGroup(["blogs", "tile2"], LIST);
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
        onPressArticle={(article) => openArticlePage(nav, article)}
        onPressBlog={(blog) => openBlogPage(nav, blog.handle)}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
