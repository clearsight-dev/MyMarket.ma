import type { Article } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TAspectRatio, TBoolean, TColor, TEnum, TList, TNumber, TShopifyBlogHandle, TSpacing, TText, TTypography } from "@tiledev/types";
import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect, useMemo, useState, type ReactElement } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { EmptyTilePlaceholder, useTheme } from "@/core/providers";

export interface BlogSection01Props {
  llPath?: string;
  /** The blog whose newest articles the section shows, by its handle (the dashboard's blog picker). The screen reads them and passes `articles` in. */
  blogHandle?: TShopifyBlogHandle;
  /** The blog's newest articles, newest first (sdk-shopify `useBlogArticles`). */
  articles?: TList<Article>;
  /** The articles are being read and none are known yet: the heading and a spinner. */
  loading?: boolean;
  /** The articles couldn't be read: the heading, a line and Retry (while no articles are shown). */
  error?: boolean;
  /** Retry, under the error line. The screen reads the articles again. */
  onRetry?: () => void;
  /** A tap on an article's card or slide: the screen opens the article. */
  onPressArticle?: (article: Article) => void;
  /** View All, at the heading's right: the way to the whole blog. The screen decides where it goes. */
  onPressViewAll?: () => void;

  /** Articles shown at most, 1–12. The screen reads the same number and never more. Default: 6. */
  articleCount?: TNumber;
  /**
   * `row` (the default): a sideways row of cards; `list`: one card per line, the section's full width;
   * `slideshow`: one article at a time, its words over its photo, sliding sideways with a dot each. Two
   * more designs draw as one of those, their look the layout's values: `rowPhotoBeside` (the row, each
   * card's photo beside its words: the old Blog Carousel 01) and `listWordsOverPhoto` (the list, the words
   * and a See More link on a plate over each photo's foot: the old Blog List 01).
   */
  layout?: TEnum<"row" | "list" | "slideshow" | "rowPhotoBeside" | "listWordsOverPhoto">;
  /** Where a card's photo sits (row and list): `above` (the default) the date and title, or `beside` them, at the card's left. */
  photoPlacement?: TEnum<"above" | "beside">;
  /** The photo's width when it sits beside the words, 60–200. Default: 120. */
  besidePhotoWidth?: TNumber;
  /** With the photo above: the words on a plate over the photo's foot, not under it. Default: off. */
  wordsOverlapPhoto?: TBoolean;
  /** The plate under the words over the photo's foot. Default: white, #FFFFFF. */
  wordsBackgroundColor?: TColor;

  /** The heading. Emptied, the section has none. Default: "From Our Blog". */
  title?: TText;
  showTitle?: TBoolean;
  /** Where the heading (and its line) sit: `left` (the default) or `center`. */
  titleAlign?: TEnum<"left" | "center">;
  /** Default: the theme's onBackground. */
  titleColor?: TColor;
  titleTypography?: TTypography;
  /** A line under the heading. Default: none. */
  subtitle?: TText;
  /** Default: grey, #707070. */
  subtitleColor?: TColor;
  subtitleTypography?: TTypography;

  /** A View All button at the heading's right. Shown only with `onPressViewAll`. Default: on. */
  showViewAll?: TBoolean;
  /** View All's words. Default: "View All". */
  viewAllLabel?: TText;
  /** For screen readers: View All. `{viewAllLabel}` becomes its words and `{title}` the heading. */
  viewAllAccessibilityLabel?: TText;
  /** The colour of View All's words. Default: the theme's onBackground. */
  viewAllColor?: TColor;
  /** The colour of View All's outline. Default: the theme's onBackground. */
  viewAllBorderColor?: TColor;
  /** View All's outline, 0–2. Default: 0 (none). */
  viewAllBorderWidth?: TNumber;
  /** View All's corner radius, 0–20. Default: 0 (square). */
  viewAllCornerRadius?: TNumber;
  viewAllTypography?: TTypography;

  /** Hides the section (it hides itself while there is nothing to show). */
  hide?: TBoolean;
  /** Padding and margin around the section. Default: 24 above. */
  spacing?: TSpacing;
  /** Card width in the row, as a share of the screen, 0.5–0.9. Default: 0.7. */
  cardWidthFraction?: TNumber;
  /** Gap between cards, 4–24: across the row and down the list. Default: 12. */
  gap?: TNumber;

  /** The photo's shape (width:height). Default: "4:5". */
  imageAspectRatio?: TAspectRatio;
  /** The photo's corner radius, 0–24. Default: 12. */
  photoCornerRadius?: TNumber;
  /** The ground behind a photo still loading, or an article without one. Default: soft grey, #F1F1F1. */
  imageBackgroundColor?: TColor;
  /** The card's corner radius, 0–24 (row and list). Default: 0. */
  cardRadius?: TNumber;
  showCardBorder?: TBoolean;
  /** Default: white, #FFFFFF. */
  cardColor?: TColor;
  /** Default: light grey, #E2E2E2. */
  cardBorderColor?: TColor;

  /** The date the article was published, over its title ("June 14, 2023"). Default: on. */
  showDate?: TBoolean;
  /** Default: grey, #707070, on a card; the theme's onPrimary over a photo. */
  dateColor?: TColor;
  dateTypography?: TTypography;
  /** Lines of the article's title, 1–3. Default: 2. */
  titleLines?: TEnum<"1" | "2" | "3">;
  /** Default: the theme's onBackground on a card, its onPrimary over a photo. */
  articleTitleColor?: TColor;
  articleTitleTypography?: TTypography;
  /** Where the date, title and button sit across the card: `left` (the default) or `center`. */
  textAlign?: TEnum<"left" | "center">;
  /**
   * Padding round the date, title and button. Default: 10 above under a photo; 12 round them (16 at
   * the left) beside it; 12 above and below and 16 at the sides on a plate or over a photo.
   */
  textSpacing?: TSpacing;
  /** Gap between the date, the title and the button, 0–12. Default: 6. */
  textGap?: TNumber;

  /** A button under the title ("Read More"), part of the card's link. Default: off. */
  showButton?: TBoolean;
  /** The button's words. Default: "Read More". */
  buttonLabel?: TText;
  /** The button's plate: "transparent" makes it a word link. Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** 0–24. Default: 0 (square). */
  buttonCornerRadius?: TNumber;
  buttonTypography?: TTypography;

  /** The slideshow's dark fade over the photo's lower half, its darkness at the foot, 0–1. Default: 0.5. */
  scrimOpacity?: TNumber;
  /** The slideshow's dot per article, the current one marked; at most 10, round the current one. Default: on. */
  showDots?: TBoolean;
  /** Default: light grey, #E2E2E2. */
  dotColor?: TColor;
  /** The current article's dot. Default: the theme's onBackground. */
  activeDotColor?: TColor;

  /** Words over the error line's Retry. Default: "Couldn't load articles". */
  errorLabel?: TText;
  /** Retry's words. Default: "Retry". */
  retryLabel?: TText;
  /** For screen readers: the spinner while the articles load. Default: "Loading articles". */
  loadingLabel?: TText;
}

const DEFAULTS = {
  title: "From Our Blog",
  articleCount: 6,
  buttonLabel: "Read More",
  viewAllLabel: "View All",
  viewAllAccessibilityLabel: "{viewAllLabel}: {title}",
  errorLabel: "Couldn't load articles",
  retryLabel: "Retry",
  loadingLabel: "Loading articles",
} as const;
/** The fewest and the most articles the section shows (and the screen reads). */
const FEWEST_ARTICLES = 1;
const MOST_ARTICLES = 12;
/**
 * The slideshow's most dots (ENG-948, decided 2026-10-22, Head of Engineering: "up to 10 dots, sliding"):
 * with more articles (up to 12), ten round the current one.
 */
const MOST_DOTS = 10;

/**
 * Which dots are drawn, first to last: every one up to ten; past that, the ten round the current article,
 * so its dot is always in view, the window stopping at either end. The end dot of a window with more
 * articles past it is drawn smaller, a sign there are more.
 */
function dotsInView(count: number, current: number): { first: number; last: number } {
  if (count <= MOST_DOTS) return { first: 0, last: count - 1 };
  const first = Math.min(count - MOST_DOTS, Math.max(0, current - Math.floor(MOST_DOTS / 2)));
  return { first, last: first + MOST_DOTS - 1 };
}
const SPACING: TSpacing = { marginTop: 24 };
/** Round the words: under a photo, beside it, and on a plate or over a photo. */
const TEXT_SPACING_UNDER: TSpacing = { paddingTop: 10 };
const TEXT_SPACING_BESIDE: TSpacing = { paddingTop: 12, paddingRight: 12, paddingBottom: 12, paddingLeft: 16 };
const TEXT_SPACING_OVER: TSpacing = { paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 };
/** The section's own room at the screen's left and right, round the heading and the cards. */
const SIDE_ROOM = 16;
/** How far the plate over the photo sits in from its sides and up from its foot; the slideshow's words from the foot. */
const PLATE_ROOM = 16;
const WORDS_FROM_FOOT = 24;

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/**
 * How many articles the section shows: a whole number, 1–12, and 6 when unset or not a number. The
 * wiring reads the same number with the same sum, so the section never shows fewer than it read.
 */
function articleCountOf(requested: unknown): number {
  return Math.min(MOST_ARTICLES, Math.max(FEWEST_ARTICLES, Math.round(Number(requested) || DEFAULTS.articleCount)));
}

/** Words the PM set, or the default when emptied or not words: every button and message has a name. */
function wordsOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** The day an article was published, "June 14, 2023", in the phone's time zone. */
const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

/** An article's day; empty for a date that can't be read. */
function publishedDay(time: unknown): string {
  if (typeof time !== "string" || !time) return "";
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? "" : LONG_DATE.format(date);
}

/**
 * How every card and slide draws its words and photo: one object, so the cards are memoised on it. Its
 * colours are worked out by the tile (`getThemeValue`, with the tile's defaults): drawn as they are.
 */
interface ArticleLook {
  aspect: number;
  photoRadius: number;
  photoGround: string;
  showDate: boolean;
  titleLines: number;
  centred: boolean;
  textSpacing: TSpacing;
  textGap: number;
  /** The button's words, or null for none. */
  button: string | null;
  buttonRadius: number;
  colors: {
    date: string;
    title: string;
    button: string;
    buttonText: string;
  };
  dateTypography?: TTypography;
  articleTitleTypography?: TTypography;
  buttonTypography?: TTypography;
}

/** The card's own look (row and list). */
interface CardLook {
  /** The card's width in the row; in the list it fills the line. */
  width?: number;
  photoBeside: boolean;
  besidePhotoWidth: number;
  wordsOverlapPhoto: boolean;
  radius: number;
  border: boolean;
  colors: { card: string; border: string; plate: string };
}

/** The date, the title and the button, stacked. */
function ArticleWords({ article, look }: { article: Article; look: ArticleLook }) {
  const { text, fontScaling } = useTheme();
  const day = look.showDate ? publishedDay(article.publishedAt) : "";
  return (
    <View style={[look.textSpacing, { gap: look.textGap }, look.centred && styles.wordsCentred]}>
      {day ? (
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={1}
          style={[look.centred && styles.centred, { color: look.colors.date }, text("body", { size: 13 }, look.dateTypography)]}
        >
          {day}
        </Text>
      ) : null}
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={look.titleLines}
        style={[look.centred && styles.centred, { color: look.colors.title }, text("heading", { size: 16, weight: "500", lineHeight: 22 }, look.articleTitleTypography)]}
      >
        {article.title}
      </Text>
      {look.button ? (
        // Part of the card's link (never a button inside it), so it draws only.
        <View style={[styles.button, look.centred && styles.buttonCentred, { backgroundColor: look.colors.button, borderRadius: look.buttonRadius }]}>
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[{ color: look.colors.buttonText }, text("body", { size: 14, weight: "500" }, look.buttonTypography)]}
          >
            {look.button}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** What a screen reader calls an article: its title, then its day. */
const articleName = (article: Article) => [article.title, publishedDay(article.publishedAt)].filter(Boolean).join(", ");

interface CardProps {
  article: Article;
  look: ArticleLook;
  cardLook: CardLook;
  onPress?: (article: Article) => void;
}

const Card = memo(function Card({ article, look, cardLook, onPress }: CardProps) {
  const photoUrl = article.image?.url;
  const beside = cardLook.photoBeside;
  const overlap = !beside && cardLook.wordsOverlapPhoto;
  const photoLook = [
    beside ? { width: cardLook.besidePhotoWidth } : styles.fullWidth,
    { aspectRatio: look.aspect, borderRadius: look.photoRadius, backgroundColor: look.photoGround },
    styles.clip,
  ];
  const photo = photoUrl ? (
    <Image source={{ uri: photoUrl }} style={photoLook} resizeMode="cover" transition={0} />
  ) : (
    <View style={photoLook} />
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={articleName(article)}
      onPress={() => onPress?.(article)}
      style={({ pressed }) => [
        styles.clip,
        {
          width: cardLook.width,
          borderRadius: cardLook.radius,
          borderWidth: cardLook.border ? 1 : 0,
          borderColor: cardLook.colors.border,
          backgroundColor: cardLook.colors.card,
        },
        beside && styles.photoBesideWords,
        pressed && styles.pressed,
      ]}
    >
      {photo}
      {overlap ? (
        // A plate over the photo's foot, in from its sides: the old Blog List's look.
        <View style={[styles.plate, { backgroundColor: cardLook.colors.plate }]}>
          <ArticleWords article={article} look={look} />
        </View>
      ) : (
        <View style={beside ? styles.besideWords : undefined}>
          <ArticleWords article={article} look={look} />
        </View>
      )}
    </Pressable>
  );
});

/**
 * A section of a blog's newest articles, for any page: a heading (and a line) with View All at its
 * right, then the articles (1–12) as a sideways row of cards, a list (one per line) or a slideshow (one
 * at a time over its photo, a dot each). A card is its photo, above or beside the published day and the
 * title, or with them on a plate over the photo's foot, and can carry a Read More button; the whole card
 * is one link, reported with `onPressArticle`. View All is the way to the rest: the section never reads
 * more. While the articles load it shows the heading and a spinner; if they fail, a line and Retry.
 * With no blog, or none of its articles, it draws nothing, so it leaves no gap.
 */
export default function BlogSection01({
  articles = [],
  loading = false,
  error = false,
  onRetry,
  onPressArticle,
  onPressViewAll,
  articleCount,
  layout = "row",
  photoPlacement = "above",
  besidePhotoWidth,
  wordsOverlapPhoto = false,
  wordsBackgroundColor,
  title = DEFAULTS.title,
  showTitle = true,
  titleAlign = "left",
  titleColor,
  titleTypography,
  subtitle,
  subtitleColor,
  subtitleTypography,
  showViewAll = true,
  viewAllLabel = DEFAULTS.viewAllLabel,
  viewAllAccessibilityLabel = DEFAULTS.viewAllAccessibilityLabel,
  viewAllColor,
  viewAllBorderColor,
  viewAllBorderWidth,
  viewAllCornerRadius,
  viewAllTypography,
  hide = false,
  spacing,
  cardWidthFraction,
  gap,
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
  showButton = false,
  buttonLabel = DEFAULTS.buttonLabel,
  buttonColor,
  buttonTextColor,
  buttonCornerRadius,
  buttonTypography,
  scrimOpacity,
  showDots = true,
  dotColor,
  activeDotColor,
  errorLabel = DEFAULTS.errorLabel,
  retryLabel = DEFAULTS.retryLabel,
  loadingLabel = DEFAULTS.loadingLabel,
}: BlogSection01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const [sectionWidth, setSectionWidth] = useState(0);
  const [currentSlide, setCurrentSlide] = useState(0);
  // The list's layouts are the list; anything else but the slideshow (a bad publish included) is the row.
  const inList = layout === "list" || layout === "listWordsOverPhoto";
  const inSlideshow = layout === "slideshow";
  const inRow = !inList && !inSlideshow;
  // Only "beside" puts the photo beside the words; only with the photo above can the words sit on it.
  const photoBeside = photoPlacement === "beside";
  const wordsOnPlate = !photoBeside && wordsOverlapPhoto === true;

  const look = useMemo<ArticleLook>(() => {
    const overPhoto = inSlideshow;
    const textSpacingDefault = overPhoto || wordsOnPlate ? TEXT_SPACING_OVER : photoBeside ? TEXT_SPACING_BESIDE : TEXT_SPACING_UNDER;
    return {
      aspect: aspectOf(imageAspectRatio) ?? 4 / 5,
      photoRadius: numberInRange(photoCornerRadius, 0, 24, 12),
      photoGround: getThemeValue(imageBackgroundColor, "#F1F1F1"),
      // Only a PM's "off" hides the date.
      showDate: showDate !== false,
      titleLines: Math.round(numberInRange(titleLines, 1, 3, 2)),
      // Anything but "center" (a bad publish included) is left.
      centred: textAlign === "center",
      textSpacing: spacingStyle(textSpacing, textSpacingDefault),
      textGap: numberInRange(textGap, 0, 12, 6),
      // Only a PM's "on" shows the button; cleared words fall back to the default, so it always has some.
      button: showButton === true ? wordsOr(buttonLabel, DEFAULTS.buttonLabel) : null,
      buttonRadius: numberInRange(buttonCornerRadius, 0, 24, 0),
      colors: {
        date: getThemeValue(dateColor, overPhoto ? "colors.onPrimary" : "#707070"),
        title: getThemeValue(articleTitleColor, overPhoto ? "colors.onPrimary" : "colors.onBackground"),
        button: getThemeValue(buttonColor, "colors.primary"),
        buttonText: getThemeValue(buttonTextColor, "colors.onPrimary"),
      },
      dateTypography,
      articleTitleTypography,
      buttonTypography,
    };
  }, [
    inSlideshow,
    wordsOnPlate,
    photoBeside,
    imageAspectRatio,
    photoCornerRadius,
    imageBackgroundColor,
    showDate,
    titleLines,
    textAlign,
    textSpacing,
    textGap,
    showButton,
    buttonLabel,
    buttonCornerRadius,
    dateColor,
    articleTitleColor,
    buttonColor,
    buttonTextColor,
    dateTypography,
    articleTitleTypography,
    buttonTypography,
    getThemeValue,
  ]);
  const cardLook = useMemo<CardLook>(
    () => ({
      width: inRow ? Math.round(screenWidth * numberInRange(cardWidthFraction, 0.5, 0.9, 0.7)) : undefined,
      photoBeside,
      besidePhotoWidth: numberInRange(besidePhotoWidth, 60, 200, 120),
      wordsOverlapPhoto: wordsOnPlate,
      radius: numberInRange(cardRadius, 0, 24, 0),
      border: showCardBorder === true,
      colors: {
        card: getThemeValue(cardColor, "#FFFFFF"),
        border: getThemeValue(cardBorderColor, "#E2E2E2"),
        plate: getThemeValue(wordsBackgroundColor, "#FFFFFF"),
      },
    }),
    [inRow, screenWidth, cardWidthFraction, photoBeside, besidePhotoWidth, wordsOnPlate, cardRadius, showCardBorder, cardColor, cardBorderColor, wordsBackgroundColor,
      getThemeValue],
  );
  const shownArticles = useMemo(
    () => (Array.isArray(articles) ? articles : []).filter((article) => !!article?.id).slice(0, articleCountOf(articleCount)),
    [articles, articleCount],
  );
  const gapBetweenCards = numberInRange(gap, 4, 24, 12);
  // The slideshow's page: the section's width once measured, the screen's until then.
  const pageWidth = sectionWidth || screenWidth;
  const fade = numberInRange(scrimOpacity, 0, 1, 0.5);
  // What the row and the slideshow redraw their cards for.
  const rowInputs = useMemo(() => ({ look, cardLook, gapBetweenCards }), [look, cardLook, gapBetweenCards]);
  const slideInputs = useMemo(() => ({ look, pageWidth, fade }), [look, pageWidth, fade]);

  // Loading and the error show only while no articles are: a failed refresh keeps the cards on screen.
  const waiting = loading === true && shownArticles.length === 0;
  const failed = !waiting && error === true && shownArticles.length === 0;
  const errorWords = wordsOr(errorLabel, DEFAULTS.errorLabel);
  const errorShown = failed && hide !== true;
  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (errorShown && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorShown, errorWords]);

  // After every hook, so hiding never changes the hook order. Nothing to show draws nothing: no gap; on
  // the dev Live Layer, a placeholder a PM can see and fill (2026-10-19).
  if (hide === true) return null;
  if (shownArticles.length === 0 && !waiting && !failed) return <EmptyTilePlaceholder tileName="BlogSection01" height={260} message="Pick a blog in the dashboard" />;

  const titleWords = typeof title === "string" ? title.trim() : "";
  const subtitleWords = typeof subtitle === "string" ? subtitle.trim() : "";
  const headingShown = showTitle !== false && (titleWords !== "" || subtitleWords !== "");
  const viewAllShown = showViewAll !== false && !!onPressViewAll;
  // Anything but "center" (a bad publish included) is left.
  const headingCentred = titleAlign === "center";
  // A label the PM cleared falls back to its default: the button always has a name.
  const viewAllWords = wordsOr(viewAllLabel, DEFAULTS.viewAllLabel);
  const viewAllName = titleWords
    ? wordsOr(viewAllAccessibilityLabel, DEFAULTS.viewAllAccessibilityLabel).split("{viewAllLabel}").join(viewAllWords).split("{title}").join(titleWords)
    : viewAllWords;

  const heading = headingShown ? (
    <View style={styles.heading}>
      {titleWords ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="header"
          style={[headingCentred && styles.centred, { color: getThemeValue(titleColor, "colors.onBackground") }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
        >
          {titleWords}
        </Text>
      ) : null}
      {subtitleWords ? (
        <Text
          allowFontScaling={fontScaling}
          style={[
            styles.subtitle,
            headingCentred && styles.centred,
            { color: getThemeValue(subtitleColor, "#707070") },
            text("body", { size: 14 }, subtitleTypography),
          ]}
        >
          {subtitleWords}
        </Text>
      ) : null}
    </View>
  ) : null;
  const viewAll = viewAllShown ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={viewAllName}
      hitSlop={8}
      onPress={onPressViewAll}
      style={({ pressed }) => [
        styles.viewAll,
        {
          borderColor: getThemeValue(viewAllBorderColor, "colors.onBackground"),
          borderWidth: numberInRange(viewAllBorderWidth, 0, 2, 0),
          borderRadius: numberInRange(viewAllCornerRadius, 0, 20, 0),
        },
        pressed && styles.pressed,
      ]}
    >
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={1}
        style={[{ color: getThemeValue(viewAllColor, "colors.onBackground") }, text("body", { size: 14, weight: "500" }, viewAllTypography)]}
      >
        {viewAllWords}
      </Text>
    </Pressable>
  ) : null;
  const headingRow =
    heading || viewAll ? (
      <View style={styles.headingRow}>
        {heading}
        {viewAll}
      </View>
    ) : null;

  // Under the heading: the spinner, the error, or the articles.
  let body: ReactElement;
  if (waiting) {
    body = (
      <View style={styles.state}>
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={wordsOr(loadingLabel, DEFAULTS.loadingLabel)}
          color={getThemeValue("colors.primary")}
        />
      </View>
    );
  } else if (failed) {
    body = (
      <View style={styles.state}>
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.centred, { color: "#707070" }, text("body", { size: 14 })]}
        >
          {errorWords}
        </Text>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [styles.retry, { backgroundColor: getThemeValue("colors.primary") }, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue("colors.onPrimary") }, text("body", { size: 14, weight: "600" })]}>
              {wordsOr(retryLabel, DEFAULTS.retryLabel)}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  } else if (inSlideshow) {
    // One article a page, the section's width (its room at the sides inside the page). At most 12: a
    // FlatList that pages (FlashList is for lists over 15).
    const dotOn = Math.min(currentSlide, shownArticles.length - 1);
    const dotWindow = dotsInView(shownArticles.length, dotOn);
    const currentDot = getThemeValue(activeDotColor, "colors.onBackground");
    const otherDot = getThemeValue(dotColor, "#E2E2E2");
    const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const landedOn = Math.round(event.nativeEvent.contentOffset.x / Math.max(pageWidth, 1));
      setCurrentSlide(Math.min(shownArticles.length - 1, Math.max(0, landedOn)));
    };
    body = (
      <View>
        <FlatList
          testID="blog-section-slides"
          horizontal
          pagingEnabled
          data={shownArticles}
          keyExtractor={(article) => article.id}
          extraData={slideInputs}
          initialNumToRender={MOST_ARTICLES}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          onMomentumScrollEnd={onScrollEnd}
          getItemLayout={(_data, index) => ({ length: pageWidth, offset: pageWidth * index, index })}
          renderItem={({ item }) => {
            const photoUrl = item.image?.url;
            const photoLook = [styles.fullWidth, styles.clip, { aspectRatio: look.aspect, borderRadius: look.photoRadius, backgroundColor: look.photoGround }];
            return (
              <View style={[styles.slidePage, { width: pageWidth }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={articleName(item)}
                  onPress={() => onPressArticle?.(item)}
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  {photoUrl ? <Image source={{ uri: photoUrl }} style={photoLook} resizeMode="cover" transition={0} /> : <View style={photoLook} />}
                  {fade > 0 ? (
                    <LinearGradient
                      pointerEvents="none"
                      colors={["rgba(0,0,0,0)", `rgba(0,0,0,${fade})`]}
                      locations={[0.5, 1]}
                      style={[StyleSheet.absoluteFill, { borderRadius: look.photoRadius }]}
                    />
                  ) : null}
                  <View pointerEvents="none" style={styles.wordsOverPhoto}>
                    <ArticleWords article={item} look={look} />
                  </View>
                </Pressable>
              </View>
            );
          }}
        />
        {showDots !== false && shownArticles.length > 1 ? (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.dots}>
            {shownArticles.slice(dotWindow.first, dotWindow.last + 1).map((article, offset) => {
              const index = dotWindow.first + offset;
              const morePastIt = (index === dotWindow.first && index > 0) || (index === dotWindow.last && index < shownArticles.length - 1);
              return (
                <View
                  key={article.id}
                  testID={index === dotOn ? "blog-section-current-dot" : "blog-section-dot"}
                  style={[
                    styles.dot,
                    morePastIt && styles.dotAtEdge,
                    { backgroundColor: index === dotOn ? currentDot : otherDot },
                  ]}
                />
              );
            })}
          </View>
        ) : null}
      </View>
    );
  } else if (inList) {
    // One card per line, the section's width, the gap between the lines. At most 12, inside the page's scroll.
    body = (
      <View style={[styles.list, { gap: gapBetweenCards }]}>
        {shownArticles.map((article) => (
          <Card key={article.id} article={article} look={look} cardLook={cardLook} onPress={onPressArticle} />
        ))}
      </View>
    );
  } else {
    body = (
      // At most 12 cards: FlatList (FlashList is for lists over 15), every card drawn at once.
      <FlatList
        horizontal
        data={shownArticles}
        keyExtractor={(article) => article.id}
        extraData={rowInputs}
        initialNumToRender={MOST_ARTICLES}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        // Each card carries the gap after it.
        renderItem={({ item, index }) => (
          <View style={index < shownArticles.length - 1 && { paddingRight: gapBetweenCards }}>
            <Card article={item} look={look} cardLook={cardLook} onPress={onPressArticle} />
          </View>
        )}
      />
    );
  }

  return (
    <View
      style={spacingStyle(spacing, SPACING)}
      onLayout={inSlideshow ? (event: LayoutChangeEvent) => setSectionWidth(Math.round(event.nativeEvent.layout.width)) : undefined}
    >
      {headingRow}
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  // The heading (and its line) with View All at its right, the section's side room round both.
  headingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  // The heading and its line take the row's width, View All (when shown) at their right.
  heading: { flex: 1 },
  subtitle: { marginTop: 4 },
  // At the row's right edge, with or without a heading.
  viewAll: { marginLeft: "auto", paddingVertical: 6, paddingHorizontal: 12 },
  row: { paddingHorizontal: SIDE_ROOM },
  list: { paddingHorizontal: SIDE_ROOM },
  // A slideshow page: the section's width, its photo inside the side room.
  slidePage: { paddingHorizontal: SIDE_ROOM },
  // The spinner, or the error line and Retry, where the cards will be.
  state: { alignItems: "center", paddingVertical: 24, paddingHorizontal: SIDE_ROOM },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  clip: { overflow: "hidden" },
  fullWidth: { width: "100%" },
  // The photo at the card's left, the words at its right, level with the photo's middle.
  photoBesideWords: { flexDirection: "row", alignItems: "center" },
  besideWords: { flex: 1 },
  // The plate over the photo's foot, in from its sides.
  plate: { position: "absolute", left: PLATE_ROOM, right: PLATE_ROOM, bottom: PLATE_ROOM },
  // The slideshow's words over the photo's foot, inside the page's side room.
  wordsOverPhoto: { position: "absolute", left: 0, right: 0, bottom: WORDS_FROM_FOOT },
  wordsCentred: { alignItems: "center" },
  centred: { textAlign: "center" },
  // The button under the title: as wide as its words.
  button: { alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 16 },
  buttonCentred: { alignSelf: "center" },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingTop: 12 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  // The end dot with more articles past it: smaller (the row centres it).
  dotAtEdge: { width: 4, height: 4, borderRadius: 2 },
  pressed: { opacity: 0.85 },
});
