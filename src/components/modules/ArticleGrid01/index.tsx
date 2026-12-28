import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import type { Article } from "@tiledev/sdk-shopify";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { useCallback, useMemo, useRef } from "react";
import { ActivityIndicator, RefreshControl, StyleSheet, View } from "react-native";
import { useTheme } from "@/core/providers";
import { ArticleCard, aspectOf, numberInRange, spacingStyle, wordsOr, type CardLook } from "./ArticleCard";

export interface ArticleGrid01Props {
  llPath?: string;
  /** The screen is showing its loading, empty, missing or error message instead. Nothing renders. */
  hidden?: boolean;
  /** A blog's articles, newest first (sdk-shopify `useBlogArticles`, a page at a time). One without an id is skipped. */
  articles?: TList<Article>;
  /** The next page is loading: a spinner under the last row. */
  loadingMore?: boolean;
  /** Pull to refresh's spinner is showing. */
  refreshing?: boolean;
  /** Pull to refresh. Without it, the grid can't be pulled. */
  onRefresh?: () => void;
  /** The shopper scrolled to half a screen from the end: the screen reads the next page. */
  onEndReached?: () => void;
  /** A tap on an article's card: the screen opens the article. */
  onPressArticle?: (article: Article) => void;
  /** Room under the last row for the phone's navigation bar (the safe area's bottom), 0–200. */
  bottomInset?: number;

  /** Cards a row: `1` (the default), one wide card a line, or `2`. */
  columns?: TEnum<"1" | "2">;
  /**
   * Padding and margin of the cards. Left and right are the grid's edges, top and bottom the space
   * above and below each row; the top margin goes above the first row, the bottom under the last.
   * Default: 16 at the edges, 24 under each row, 16 above the first.
   */
  spacing?: TSpacing;
  /** Gap between the two cards of a row, 4–24. Default: 12. */
  gap?: TNumber;

  /** The photo's shape (width:height). Default: "3:2". */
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
  /** The article's first words under its title: the excerpt the merchant wrote, else its words. Default: on. */
  showExcerpt?: TBoolean;
  /** Lines of the first words, 1–3. Default: 2. */
  excerptLines?: TEnum<"1" | "2" | "3">;
  /** Default: grey, #707070. */
  excerptColor?: TColor;
  excerptTypography?: TTypography;
  /** Where the date, title and first words sit across the card: `left` (the default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /** Padding round the date, title and first words. Default: 10 above. */
  textSpacing?: TSpacing;
  /** Gap between the date, the title and the first words, 0–12. Default: 6. */
  textGap?: TNumber;

  /** For screen readers: the spinner under the last row while the next page loads. Default: "Loading more articles". */
  loadingMoreLabel?: TText;
}

const DEFAULTS = { loadingMoreLabel: "Loading more articles" } as const;
const SPACING: TSpacing = { paddingRight: 16, paddingBottom: 24, paddingLeft: 16, marginTop: 16 };
const TEXT_SPACING: TSpacing = { paddingTop: 10 };
/** The most `bottomInset` taken: a gesture bar is ~24, three buttons ~48; a bad value can't push the grid away. */
const MOST_BOTTOM_ROOM = 200;

/** Each article that can be drawn: one without an id to key its card is skipped. */
function drawableArticles(articles: TList<Article> | null | undefined): Article[] {
  return (Array.isArray(articles) ? articles : []).filter(
    (article): article is Article => !!article && typeof article.id === "string" && article.id !== "",
  );
}

/**
 * Cell padding that gives every card of a row the same width: the edges' padding on the outer cells,
 * the gap across each seam, and the same total on every cell. Depends on the column only, so nothing
 * is measured.
 */
function cellPadding(column: number, columns: number, left: number, right: number, gapBetweenCards: number, top: number, bottom: number) {
  const share = (left + right + (columns - 1) * gapBetweenCards) / columns;
  const paddingLeft = left - column * (share - gapBetweenCards);
  return { paddingLeft, paddingRight: share - paddingLeft, paddingTop: top, paddingBottom: bottom };
}

/**
 * A blog's articles, newest first, for the blog's own page: one wide card a line, or two, each its
 * photo above the day, the title and its first words (`BlogSection01`'s card, with its field names);
 * a tap reports the article. A FlashList, the screen's scroller: the next page as the shopper nears
 * the end (`onEndReached`, a spinner under the last row meanwhile) and pull to refresh. While there is
 * nothing to list, the screen hides it (`hidden`) and shows its own message instead.
 */
export default function ArticleGrid01({
  hidden = false,
  articles: givenArticles,
  loadingMore = false,
  refreshing = false,
  onRefresh,
  onEndReached,
  onPressArticle,
  bottomInset = 0,
  columns = "1",
  spacing,
  gap,
  imageAspectRatio = "3:2",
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
  showExcerpt = true,
  excerptLines = "2",
  excerptColor,
  excerptTypography,
  textAlign = "left",
  textSpacing,
  textGap,
  loadingMoreLabel = DEFAULTS.loadingMoreLabel,
}: ArticleGrid01Props) {
  const { getThemeValue } = useTheme();
  const articles = useMemo(() => drawableArticles(givenArticles), [givenArticles]);
  // Anything but "2" (a bad publish included) is one a line.
  const columnCount = columns === "2" ? 2 : 1;

  const look = useMemo<CardLook>(
    () => ({
      aspect: aspectOf(imageAspectRatio) ?? 3 / 2,
      photoRadius: numberInRange(photoCornerRadius, 0, 24, 12),
      radius: numberInRange(cardRadius, 0, 24, 0),
      border: showCardBorder === true,
      // Only a PM's "off" hides the date and the first words.
      showDate: showDate !== false,
      titleLines: Math.round(numberInRange(titleLines, 1, 3, 2)),
      firstWordsLines: showExcerpt === false ? 0 : Math.round(numberInRange(excerptLines, 1, 3, 2)),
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
        firstWords: getThemeValue(excerptColor, "#707070"),
      },
      dateTypography,
      articleTitleTypography,
      excerptTypography,
    }),
    [imageAspectRatio, photoCornerRadius, cardRadius, showCardBorder, showDate, titleLines, showExcerpt, excerptLines, textAlign, textSpacing,
      textGap, cardColor, cardBorderColor, imageBackgroundColor, dateColor, articleTitleColor, excerptColor, dateTypography,
      articleTitleTypography, excerptTypography, getThemeValue],
  );

  const gridSpacing = spacingStyle(spacing, SPACING);
  const left = (gridSpacing.paddingLeft ?? 0) + (gridSpacing.marginLeft ?? 0);
  const right = (gridSpacing.paddingRight ?? 0) + (gridSpacing.marginRight ?? 0);
  const top = gridSpacing.paddingTop ?? 0;
  const bottom = gridSpacing.paddingBottom ?? 0;
  const marginTop = gridSpacing.marginTop ?? 0;
  const marginBottom = gridSpacing.marginBottom ?? 0;
  const lastRow = Math.floor(Math.max(articles.length - 1, 0) / columnCount) * columnCount;
  const gapBetweenCards = numberInRange(gap, 4, 24, 12);

  // Cards get a tap callback with one identity for the grid's life, reading the screen's latest one.
  const latestOnPressArticle = useRef(onPressArticle);
  latestOnPressArticle.current = onPressArticle;
  const pressArticle = useCallback((article: Article) => latestOnPressArticle.current?.(article), []);

  const renderItem = useCallback<ListRenderItem<Article>>(
    ({ item, index }) => (
      <View
        style={cellPadding(
          index % columnCount,
          columnCount,
          left,
          right,
          gapBetweenCards,
          top + (index < columnCount ? marginTop : 0),
          bottom + (index >= lastRow ? marginBottom : 0),
        )}
      >
        <ArticleCard article={item} look={look} onPress={pressArticle} />
      </View>
    ),
    [columnCount, left, right, gapBetweenCards, top, bottom, marginTop, marginBottom, lastRow, look, pressArticle],
  );

  // After every hook, so hiding never changes the hook order.
  if (hidden === true) return null;

  const accent = getThemeValue("colors.primary");
  return (
    <FlashList
      // Another number of columns lays the grid out again from the top.
      key={columnCount}
      data={articles}
      numColumns={columnCount}
      keyExtractor={(article) => article.id}
      renderItem={renderItem}
      // The cards draw again whenever what they are drawn from changes: the look, the spacing.
      extraData={renderItem}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: numberInRange(bottomInset, 0, MOST_BOTTOM_ROOM, 0) }}
      ListFooterComponent={
        loadingMore === true ? (
          <ActivityIndicator
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={wordsOr(loadingMoreLabel, DEFAULTS.loadingMoreLabel)}
            color={accent}
            style={styles.footer}
          />
        ) : null
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing === true} onRefresh={onRefresh} tintColor={accent} colors={[accent]} /> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  footer: { paddingVertical: 16 },
});
