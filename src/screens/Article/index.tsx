import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { BLOG_IMAGE, longDate, useArticle, useCart } from "@tiledev/sdk-shopify";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ImageBanner01,
  ProductDescription01,
  SettingsHeader01,
  TextBlock01,
  type EmptyState01Props,
  type ImageBanner01Props,
  type ProductDescription01Props,
  type SettingsHeader01Props,
  type TextBlock01Props,
} from "@/components/modules";
import { useAppSettings, useLLGroup } from "@/core/providers";
import { tabPage } from "@/navigation/tabPage";

type ArticleRoute = RouteProp<{ Article: { blogHandle?: string; articleHandle?: string } }, "Article">;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const LOADING: EmptyState01Props = { message: "Loading the article…" };
const NOT_FOUND: EmptyState01Props = {
  title: "This article isn't here",
  message: "It may have moved, or been taken down.",
  actionLabel: "Go Back",
};
const FAILED: EmptyState01Props = {
  title: "Couldn't load this article",
  message: "Check your connection and try again.",
  actionLabel: "Retry",
};

/**
 * One blog article, from a blog section's card (BlogSection01) or a `blogs/:blogHandle/:articleHandle`
 * link (the store's own article links too): its photo, its title with the day it was published and its
 * author, then its words, drawn by the product page's description tile.
 *
 * sdk-shopify's `useArticle` (0.17): the words parsed into paragraphs exactly as a product's
 * description. An article opened from a blog section draws in the first frame, as the section read it
 * at the same image size (`BLOG_IMAGE`); from a link, a spinner and a message while it loads. A link to an article
 * the store doesn't have says so, with Go Back; a failed read says so, with Retry. Back returns to
 * where the shopper came from, or Home from a link.
 */
export default function Article() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { blogHandle, articleHandle } = useRoute<ArticleRoute>().params ?? {};
  const page = useArticle(blogHandle, articleHandle, { imageTransform: BLOG_IMAGE });
  const { itemCount } = useCart();
  const shown = page.article;
  // A link without both handles names no article.
  const missing = page.notFound || !blogHandle || !articleHandle;
  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", tabPage("Home")));
  // The Settings panel's Common Buttons: the header's cart icon.
  const app = useAppSettings();
  const header = useLLGroup<Partial<SettingsHeader01Props>>(["article", "tile1"], undefined, {
    cartIcon: app.buttons.cartIcon,
    favoritesIcon: app.buttons.wishlistNotSavedIcon,
  });
  const photo = useLLGroup<Partial<ImageBanner01Props>>(["article", "tile2"]);
  const title = useLLGroup<Partial<TextBlock01Props>>(["article", "tile3"]);
  const body = useLLGroup<Partial<ProductDescription01Props>>(["article", "tile4"]);
  // While it loads: the tile's spinner in the icon's place (the screen turns it on: `showSpinner` below).
  const loading = useLLGroup(["article", "tile5"], LOADING);
  const notFound = useLLGroup(["article", "tile6"], NOT_FOUND);
  const failed = useLLGroup(["article", "tile7"], FAILED);

  return (
    <View style={[styles.root, { backgroundColor: "#FFFFFF" }]}>
      <SettingsHeader01
        llPath="article.tile1"
        {...header}
        title={shown?.blog.title ?? ""}
        cartCount={itemCount}
        onBack={goBack}
        onPressCart={() => nav.navigate("Cart")}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <EmptyState01 llPath="article.tile5" {...loading} showSpinner visible={page.loading && !missing} />
        <EmptyState01 llPath="article.tile6" {...notFound} visible={missing} onAction={goBack} />
        <EmptyState01 llPath="article.tile7" {...failed} visible={page.error && !shown && !missing} onAction={page.refresh} />
        <ImageBanner01
          llPath="article.tile2"
          {...photo}
          // The article's own photo, not one the PM picks: while it loads, or for an article without one,
          // there is nothing to fill, so no "Add a picture" placeholder on dev either.
          hide={!!photo.hide || !shown?.image?.url}
          imageUrl={shown?.image?.url ?? ""}
          accessibilityLabel={shown?.image?.altText || shown?.title || ""}
        />
        <TextBlock01
          llPath="article.tile3"
          {...title}
          heading={shown?.title ?? ""}
          body={[longDate(shown?.publishedAt), shown?.author?.name].filter(Boolean).join(" · ")}
        />
        <ProductDescription01 llPath="article.tile4" {...body} blocks={page.content.blocks} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  // Grows to the screen, so a message (loading, not found, failed) sits in its middle.
  content: { flexGrow: 1 },
});
