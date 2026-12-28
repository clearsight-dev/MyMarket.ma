import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import type { Article, BlogWithArticles } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { memo, useCallback, useMemo, useRef } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useTheme } from "@/core/providers";
import { ArticleCard, aspectOf, numberInRange, spacingStyle, wordsOr, type CardLook } from "./ArticleCard";

export interface BlogsList01Props {
  llPath?: string;
  /** The screen is showing its loading, empty or error message instead. Nothing renders. */
  hidden?: boolean;
  /**
   * Every blog the store has, each with its newest articles (sdk-shopify `useBlogs`). A blog without
   * articles, or without a handle, is left out.
   */
  blogs?: TList<BlogWithArticles>;
  /** Pull to refresh's spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the list can't be pulled. */
  onRefresh?: () => void;
  /** A tap on an article's card: the screen opens the article. */
  onPressArticle?: (article: Article) => void;
  /** See All, at a blog's heading's right: the screen opens that blog's page. */
  onPressBlog?: (blog: BlogWithArticles) => void;
  /** Room under the last blog for the phone's navigation bar (the safe area's bottom), 0–200. */
  bottomInset?: number;

  /** Articles shown per blog, 1–12. The screen reads the same number and never more. Default: 6. */
  articleCount?: TNumber;
  /** Padding and margin round each blog (its heading and its cards). Default: 24 above. */
  spacing?: TSpacing;
  /** Card width, as a share of the screen, 0.5–0.9. Default: 0.7. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24. Default: 12. */
  gap?: TNumber;

  /** Where each blog's name sits: `left` (the default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;

  /** A See All button at each blog's heading's right. Shown only with `onPressBlog`. Default: on. */
  showViewAll?: TBoolean;
  /** See All's words. Default: "See All". */
  viewAllLabel?: TText;
  /** For screen readers: See All. `{viewAllLabel}` becomes its words and `{title}` the blog's name. */
  viewAllAccessibilityLabel?: TText;
  /** Default: the theme's onBackground. */
  viewAllColor?: TColor;
  /** Default: the theme's onBackground. */
  viewAllBorderColor?: TColor;
  /** See All's outline, 0–2. Default: 0 (none). */
  viewAllBorderWidth?: TNumber;
  /** See All's corner radius, 0–20. Default: 0 (square). */
  viewAllCornerRadius?: TNumber;
  viewAllTypography?: TTypography;

  /** The photo's shape (width:height). Default: "4:5". */
  imageAspectRatio?: TAspectRatio;
  /** The photo's corner radius, 0–24. Default: 12. */
  photoCornerRadius?: TNumber;
  /** The ground behind a photo still loading, or an article without one. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** The card's corner radius, 0–24. Default: 0. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;

  /** The day the article was published, over its title ("June 14, 2026"). Default: on. */
  showDate?: TBoolean;
  /** Default: grey, #707070. */
  dateColor?: TColor;
  dateTypography?: TTypography;
  /** Lines of the article's title, 1–3. Default: 2. */
  titleLines?: TEnum<"1" | "2" | "3">;
  /** Default: the theme's onBackground. */
  articleTitleColor?: TColor;
  articleTitleTypography?: TTypography;
  /** Where the date and title sit across the card: `left` (the default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /** Padding round the date and title. Default: 10 above. */
  textSpacing?: TSpacing;
  /** Gap between the date and the title, 0–12. Default: 6. */
  textGap?: TNumber;
}

const DEFAULTS = {
  articleCount: 6,
  viewAllLabel: "See All",
  viewAllAccessibilityLabel: "{viewAllLabel}: {title}",
} as const;
/** The fewest and the most articles a blog shows (and the screen reads). */
const FEWEST_ARTICLES = 1;
const MOST_ARTICLES = 12;
const SPACING: TSpacing = { paddingTop: 24 };
const TEXT_SPACING: TSpacing = { paddingTop: 10 };
/** The list's own room at the screen's left and right, round the headings and the cards. */
const SIDE_ROOM = 16;
/** The most `bottomInset` taken: a gesture bar is ~24, three buttons ~48; a bad value can't push the list away. */
const MOST_BOTTOM_ROOM = 200;

/**
 * How many articles each blog shows: a whole number, 1–12, and 6 when unset or not a number. The
 * wiring reads the same number with the same sum, so a blog never shows fewer than it read.
 */
function articleCountOf(requested: unknown): number {
  return Math.min(MOST_ARTICLES, Math.max(FEWEST_ARTICLES, Math.round(Number(requested) || DEFAULTS.articleCount)));
}

/** Each blog that can be drawn: one with a handle and at least one article. */
function blogsWithArticles(blogs: TList<BlogWithArticles> | null | undefined): BlogWithArticles[] {
  const given: (BlogWithArticles | null | undefined)[] = Array.isArray(blogs) ? blogs : [];
  return given.filter(
    (blog): blog is BlogWithArticles =>
      !!blog &&
      typeof blog.handle === "string" &&
      blog.handle !== "" &&
      Array.isArray(blog.articles) &&
      blog.articles.some((article: Article | null | undefined) => !!article?.id),
  );
}

/** How each blog's heading draws: one object, so the blogs are memoised on it. Its colours are worked out: drawn as they are. */
interface HeadingLook {
  centred: boolean;
  /** See All's words, or null for none. */
  viewAll: string | null;
  viewAllName: string;
  viewAllBorderWidth: number;
  viewAllCornerRadius: number;
  colors: { title: string; viewAll: string; viewAllBorder: string };
  titleTypography?: TTypography;
  viewAllTypography?: TTypography;
}

interface BlogRowProps {
  blog: BlogWithArticles;
  articleCount: number;
  rowSpacing: TSpacing;
  gapBetweenCards: number;
  heading: HeadingLook;
  look: CardLook;
  onPressArticle: (article: Article) => void;
  onPressBlog: (blog: BlogWithArticles) => void;
}

/** One blog: its name with See All at its right, then its newest articles in a sideways row. */
const BlogRow = memo(function BlogRow({ blog, articleCount, rowSpacing, gapBetweenCards, heading, look, onPressArticle, onPressBlog }: BlogRowProps) {
  const { text, fontScaling } = useTheme();
  const articles = blog.articles.filter((article) => !!article?.id).slice(0, articleCount);
  const name = typeof blog.title === "string" ? blog.title.trim() : "";
  return (
    <View style={rowSpacing}>
      <View style={styles.headingRow}>
        {name ? (
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            style={[styles.heading, heading.centred && styles.centred, { color: heading.colors.title }, text("heading", { size: 17.5, weight: "600" }, heading.titleTypography)]}
          >
            {name}
          </Text>
        ) : null}
        {heading.viewAll ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={name ? heading.viewAllName.split("{title}").join(name) : heading.viewAll}
            hitSlop={8}
            onPress={() => onPressBlog(blog)}
            style={({ pressed }) => [
              styles.viewAll,
              {
                borderColor: heading.colors.viewAllBorder,
                borderWidth: heading.viewAllBorderWidth,
                borderRadius: heading.viewAllCornerRadius,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: heading.colors.viewAll }, text("body", { size: 14, weight: "500" }, heading.viewAllTypography)]}
            >
              {heading.viewAll}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {/* At most 12 cards: FlatList (FlashList is for lists over 15), every card drawn at once. */}
      <FlatList
        horizontal
        data={articles}
        keyExtractor={(article) => article.id}
        extraData={look}
        initialNumToRender={MOST_ARTICLES}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        // Each card carries the gap after it.
        renderItem={({ item, index }) => (
          <View style={index < articles.length - 1 && { paddingRight: gapBetweenCards }}>
            <ArticleCard article={item} look={look} onPress={onPressArticle} />
          </View>
        )}
      />
    </View>
  );
});

/**
 * Every blog the store has, for the blogs page: each blog's name with See All at its right, then its
 * newest articles (1–12) as a sideways row of cards, a card being its photo above the day and the title
 * (`BlogSection01`'s card, with its field names). A tap on a card reports its article, See All its
 * blog. A FlashList, the screen's scroller, with pull to refresh; a blog without articles is left out.
 * While there is nothing to list, the screen hides it (`hidden`) and shows its own message instead.
 */
export default function BlogsList01({
  hidden = false,
  blogs: givenBlogs,
  refreshing = false,
  onRefresh,
  onPressArticle,
  onPressBlog,
  bottomInset = 0,
  articleCount,
  spacing,
  cardWidthFraction,
  gap,
  titleAlign = "left",
  titleColor,
  titleTypography,
  showViewAll = true,
  viewAllLabel = DEFAULTS.viewAllLabel,
  viewAllAccessibilityLabel = DEFAULTS.viewAllAccessibilityLabel,
  viewAllColor,
  viewAllBorderColor,
  viewAllBorderWidth,
  viewAllCornerRadius,
  viewAllTypography,
  imageAspectRatio = "4:5",
  photoCornerRadius,
  imageBackgroundColor,
  cardRadius,
  showCardBorder = false,
  cardColor,
  cardBorderColor,
  showDate = true,
  dateColor,
  dateTypography,
  titleLines = "2",
  articleTitleColor,
  articleTitleTypography,
  textAlign = "left",
  textSpacing,
  textGap,
}: BlogsList01Props) {
  const { getThemeValue } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const blogs = useMemo(() => blogsWithArticles(givenBlogs), [givenBlogs]);
  const shownPerBlog = articleCountOf(articleCount);
  const gapBetweenCards = numberInRange(gap, 4, 24, 12);
  const rowSpacing = useMemo(() => spacingStyle(spacing, SPACING), [spacing]);

  const look = useMemo<CardLook>(
    () => ({
      width: Math.round(screenWidth * numberInRange(cardWidthFraction, 0.5, 0.9, 0.7)),
      aspect: aspectOf(imageAspectRatio) ?? 4 / 5,
      photoRadius: numberInRange(photoCornerRadius, 0, 24, 12),
      radius: numberInRange(cardRadius, 0, 24, 0),
      border: showCardBorder === true,
      // Only a PM's "off" hides the date.
      showDate: showDate !== false,
      titleLines: Math.round(numberInRange(titleLines, 1, 3, 2)),
      // A row's cards show no first words: a heading's worth of card.
      firstWordsLines: 0,
      // Anything but "center" (a bad publish included) is left.
      centred: textAlign === "center",
      textSpacing: spacingStyle(textSpacing, TEXT_SPACING),
      textGap: numberInRange(textGap, 0, 12, 6),
      colors: {
        card: getThemeValue(cardColor, "#FFFFFF"),
        border: getThemeValue(cardBorderColor, "#E2E2E2"),
        photoGround: getThemeValue(imageBackgroundColor, "#F1F1F1"),
        date: getThemeValue(dateColor, "#707070"),
        title: getThemeValue(articleTitleColor, "colors.onBackground"),
        firstWords: "#707070",
      },
      dateTypography,
      articleTitleTypography,
    }),
    [screenWidth, cardWidthFraction, imageAspectRatio, photoCornerRadius, cardRadius, showCardBorder, showDate, titleLines, textAlign,
      textSpacing, textGap, cardColor, cardBorderColor, imageBackgroundColor, dateColor, articleTitleColor, dateTypography, articleTitleTypography,
      getThemeValue],
  );

  const heading = useMemo<HeadingLook>(() => {
    // A label the PM cleared falls back to its default: the button always has a name.
    const viewAllWords = wordsOr(viewAllLabel, DEFAULTS.viewAllLabel);
    return {
      // Anything but "center" (a bad publish included) is left.
      centred: titleAlign === "center",
      viewAll: showViewAll !== false && onPressBlog ? viewAllWords : null,
      viewAllName: wordsOr(viewAllAccessibilityLabel, DEFAULTS.viewAllAccessibilityLabel).split("{viewAllLabel}").join(viewAllWords),
      viewAllBorderWidth: numberInRange(viewAllBorderWidth, 0, 2, 0),
      viewAllCornerRadius: numberInRange(viewAllCornerRadius, 0, 20, 0),
      colors: {
        title: getThemeValue(titleColor, "colors.onBackground"),
        viewAll: getThemeValue(viewAllColor, "colors.onBackground"),
        viewAllBorder: getThemeValue(viewAllBorderColor, "colors.onBackground"),
      },
      titleTypography,
      viewAllTypography,
    };
  }, [titleAlign, showViewAll, onPressBlog, viewAllLabel, viewAllAccessibilityLabel, viewAllBorderWidth, viewAllCornerRadius, titleColor,
    viewAllColor, viewAllBorderColor, titleTypography, viewAllTypography, getThemeValue]);

  // Rows get tap callbacks with one identity for the list's life, reading the screen's latest ones.
  const latest = useRef({ onPressArticle, onPressBlog });
  latest.current = { onPressArticle, onPressBlog };
  const pressArticle = useCallback((article: Article) => latest.current.onPressArticle?.(article), []);
  const pressBlog = useCallback((blog: BlogWithArticles) => latest.current.onPressBlog?.(blog), []);

  const renderItem = useCallback<ListRenderItem<BlogWithArticles>>(
    ({ item }) => (
      <BlogRow
        // A recycled row starts its cards from the first, not where another blog's row was scrolled to.
        key={item.id || item.handle}
        blog={item}
        articleCount={shownPerBlog}
        rowSpacing={rowSpacing}
        gapBetweenCards={gapBetweenCards}
        heading={heading}
        look={look}
        onPressArticle={pressArticle}
        onPressBlog={pressBlog}
      />
    ),
    [shownPerBlog, rowSpacing, gapBetweenCards, heading, look, pressArticle, pressBlog],
  );

  // After every hook, so hiding never changes the hook order.
  if (hidden === true) return null;

  const accent = getThemeValue("colors.primary");
  return (
    <FlashList
      data={blogs}
      keyExtractor={(blog) => blog.id || blog.handle}
      renderItem={renderItem}
      // The rows draw again whenever what they are drawn from changes: the look, the count.
      extraData={renderItem}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: numberInRange(bottomInset, 0, MOST_BOTTOM_ROOM, 0) }}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing === true} onRefresh={onRefresh} tintColor={accent} colors={[accent]} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  // A blog's name with See All at its right, the list's side room round both.
  headingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  heading: { flex: 1 },
  centred: { textAlign: "center" },
  // At the row's right edge, with or without a name.
  viewAll: { marginLeft: "auto", paddingVertical: 6, paddingHorizontal: 12 },
  row: { paddingHorizontal: SIDE_ROOM },
  pressed: { opacity: 0.85 },
});
