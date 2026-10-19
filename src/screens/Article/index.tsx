import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useArticle, useCart } from "@tiledev/sdk-shopify";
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
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup, useTheme } from "@/core/providers";
import { longDate } from "@/core/utils/dates";
import { BLOG_IMAGE } from "@/core/utils/images";

// Live Layer defaults, one per tile instance (`article.tile<N>`). The bar's title is the article's blog,
// the photo the article's, the heading its title and the line under it its day and author (data, not
// fields: INSTANCES leaves them out).
const HEADER: Partial<SettingsHeader01Props> = { showDivider: false };
const PHOTO: Partial<ImageBanner01Props> = { aspectRatio: 3 / 2 };
const TITLE: Partial<TextBlock01Props> = {
  headingTypography: { fontSize: 24, lineHeight: 31 },
  bodyTypography: { fontSize: 13 },
  gap: 8,
  spacing: { paddingTop: 20, paddingRight: 16, paddingBottom: 4, paddingLeft: 16 },
};
const BODY: Partial<ProductDescription01Props> = { blockGap: 14, bodyTypography: { fontSize: 15, lineHeight: 24 } };
// While it loads: the tile's spinner in the icon's place (the screen turns it on: `showSpinner` below), over the message.
const LOADING: EmptyState01Props = {
  title: "",
  message: "Loading the article…",
};
const NOT_FOUND: EmptyState01Props = {
  icon: "newspaper-outline",
  title: "This article isn't here",
  message: "It may have moved, or been taken down.",
  actionLabel: "Go Back",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
};
const FAILED: EmptyState01Props = {
  icon: "cloud-offline-outline",
  title: "Couldn't load this article",
  message: "Check your connection and try again.",
  actionLabel: "Retry",
  circleColor: "transparent",
  iconColor: "colors.control",
  iconSize: 48,
  buttonRadius: 24,
};

type ArticleRoute = RouteProp<{ Article: { blogHandle?: string; articleHandle?: string } }, "Article">;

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
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const { blogHandle, articleHandle } = useRoute<ArticleRoute>().params ?? {};
  const page = useArticle(blogHandle, articleHandle, { imageTransform: BLOG_IMAGE });
  const { itemCount } = useCart();
  const shown = page.article;
  // A link without both handles names no article.
  const missing = page.notFound || !blogHandle || !articleHandle;
  const goBack = () => (nav.canGoBack() ? nav.goBack() : nav.navigate("Tabs", { screen: "Home" }));
  // The Settings panel's Common Buttons: the header's cart icon.
  const commonButtons = useCommonButtons();
  const header = useLLGroup(["article", "tile1"], HEADER, commonButtons.settingsHeader);
  const photo = useLLGroup(["article", "tile2"], PHOTO);
  const title = useLLGroup(["article", "tile3"], TITLE);
  const body = useLLGroup(["article", "tile4"], BODY);
  const loading = useLLGroup(["article", "tile5"], LOADING);
  const notFound = useLLGroup(["article", "tile6"], NOT_FOUND);
  const failed = useLLGroup(["article", "tile7"], FAILED);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.elevated }]}>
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
