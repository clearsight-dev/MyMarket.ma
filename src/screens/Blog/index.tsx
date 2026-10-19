import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { BLOG_ARTICLES_SHOWN, useBlogArticles, useCart } from "@tiledev/sdk-shopify";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArticleGrid01,
  EmptyState01,
  SettingsHeader01,
  type ArticleGrid01Props,
  type EmptyState01Props,
  type SettingsHeader01Props,
} from "@/components/modules";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";
import { BLOG_IMAGE } from "@/core/utils/images";
import { openArticlePage } from "@/navigation/blogPages";

// Live Layer defaults, one per tile instance (`blog.tile<N>`). The bar's title is the blog's own (data,
// not a field: INSTANCES leaves it out).
const HEADER: Partial<SettingsHeader01Props> = { showDivider: false };
const GRID: Partial<ArticleGrid01Props> = {};
// While it loads: the tile's spinner in the icon's place (the screen turns it on: `showSpinner` below), over the message.
const LOADING: EmptyState01Props = {
  title: "",
  message: "Loading the blog…",
};
const NOT_FOUND: EmptyState01Props = {
  icon: "newspaper-outline",
  title: "This blog isn't here",
  message: "It may have moved, or been taken down.",
  actionLabel: "Go Back",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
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
  title: "Couldn't load this blog",
  message: "Check your connection and try again.",
  actionLabel: "Retry",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
};

type BlogRoute = RouteProp<{ Blog: { blogHandle?: string } }, "Blog">;

/**
 * One blog's articles, newest first, more as the shopper scrolls (decided 2026-10-19): the blogs page's
 * See All opens it, and so does a `blogs/:blogHandle` link (the store's own blog links too). A card
 * opens its article.
 *
 * sdk-shopify's `useBlogArticles` (0.18), six at a time (`BLOG_ARTICLES_SHOWN`): the first six read once
 * a session, the next six as the grid nears its end (`loadMore`), pull to refresh reads the first again.
 * Opened from the blogs page, which read each blog's newest six at the same image size, it draws in the
 * first frame. A link to a blog the store doesn't have says so, with Go Back; a blog without a post says
 * "No posts yet"; while reading, and when the read fails, a message. Back returns to where the shopper
 * came from, or Home from a link.
 */
export default function Blog() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { blogHandle } = useRoute<BlogRoute>().params ?? {};
  const page = useBlogArticles(blogHandle, { limit: BLOG_ARTICLES_SHOWN, imageTransform: BLOG_IMAGE });
  const { itemCount } = useCart();
  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }));
  // A link without a handle names no blog.
  const missing = page.notFound || !blogHandle;
  const loadingShown = page.loading && !missing;
  const failedShown = page.error && page.articles.length === 0 && !page.loading && !missing;
  const noPostsShown = !!page.blog && page.articles.length === 0 && !page.loading && !page.error;
  // The Settings panel's Common Buttons: the header's cart icon.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["blog", "tile1"], HEADER, commonButtons.settingsHeader);
  const grid = useLLGroup(["blog", "tile2"], GRID);
  const loading = useLLGroup(["blog", "tile3"], LOADING);
  const notFound = useLLGroup(["blog", "tile4"], NOT_FOUND);
  const noPosts = useLLGroup(["blog", "tile5"], NO_POSTS);
  const failed = useLLGroup(["blog", "tile6"], FAILED);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.elevated }]}>
      <SettingsHeader01
        llPath="blog.tile1"
        {...header}
        title={page.blog?.title ?? ""}
        cartCount={itemCount}
        onBack={goBack}
        onPressCart={() => nav.navigate("Cart")}
      />
      <EmptyState01 llPath="blog.tile3" {...loading} showSpinner visible={loadingShown} />
      <EmptyState01 llPath="blog.tile4" {...notFound} visible={missing} onAction={goBack} />
      <EmptyState01 llPath="blog.tile5" {...noPosts} visible={noPostsShown} onAction={goBack} />
      <EmptyState01 llPath="blog.tile6" {...failed} visible={failedShown} onAction={page.refresh} />
      {/* The grid is the scroller (FlashList): the next page near its end, pull to refresh. */}
      <ArticleGrid01
        llPath="blog.tile2"
        {...grid}
        hidden={missing || loadingShown || failedShown || noPostsShown}
        articles={page.articles}
        loadingMore={page.loadingMore}
        refreshing={page.refreshing}
        onRefresh={page.refresh}
        onEndReached={page.loadMore}
        onPressArticle={(article) => openArticlePage(nav, article)}
        bottomInset={insets.bottom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
