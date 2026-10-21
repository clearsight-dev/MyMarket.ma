/**
 * An article's card for the blog pages' lists: its photo, the day it was published, its title and
 * (when asked) the first words of it, all one link. `BlogsList01` and `ArticleGrid01` each hold a
 * byte-identical copy (a tile never imports another), as `CollectionHeader01` and `SearchResultsHeader01`
 * do their `GridToolbar.tsx`. The card's look and its field names are `BlogSection01`'s.
 */
import type { Article } from "@tiledev/sdk-shopify";
import { Image } from "@tiledev/react-native-performant-image";
import type { TSpacing, TTypography } from "@tiledev/types";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
export function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** A number in range, or the fallback when it isn't a number (a publish may send "2" or words). */
export function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  const asNumber = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof asNumber === "number" && Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
}

/** Words or a colour the PM set, or the default when emptied or not words: every button has a name. */
export function wordsOr(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** The photo's shapes (width:height). */
/**
 * A shape as width ÷ height, from the dashboard's aspect-ratio control: "W:H" (its presets, or a custom
 * ratio such as "31:20"), from 1:2 to 3:1. Anything else is null, so the caller keeps its default.
 */
export function aspectOf(value: unknown): number | null {
  const [width, height] = String(value ?? "").split(":").map(Number);
  const ratio = width / height;
  return width > 0 && height > 0 && ratio >= 0.5 && ratio <= 3 ? ratio : null;
}

/** The day an article was published, "June 14, 2026", in the phone's time zone. */
const LONG_DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

/** An article's day; empty for a date that can't be read. */
export function publishedDay(time: unknown): string {
  if (typeof time !== "string" || !time) return "";
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? "" : LONG_DATE.format(date);
}

/** What a screen reader calls an article: its title, then its day. */
export const articleName = (article: Article) => [article.title, publishedDay(article.publishedAt)].filter(Boolean).join(", ");

/** The first words of an article: the excerpt the merchant wrote, else its words, on one line. */
function firstWordsOf(article: Article): string {
  const words = typeof article.excerpt === "string" && article.excerpt.trim() ? article.excerpt : article.content;
  return typeof words === "string" ? words.replace(/\s+/g, " ").trim() : "";
}

/** How every card draws: one object, so the cards are memoised on it. Colours are theme tokens or colours. */
export interface CardLook {
  /** The card's width (a row's card); unset, it fills its place. */
  width?: number;
  aspect: number;
  photoRadius: number;
  radius: number;
  border: boolean;
  showDate: boolean;
  titleLines: number;
  /** Lines of the article's first words; 0 for none. */
  firstWordsLines: number;
  centred: boolean;
  textSpacing: TSpacing;
  textGap: number;
  colors: {
    card: string;
    border: string;
    photoGround: string;
    date: string;
    title: string;
    firstWords: string;
  };
  dateTypography?: TTypography;
  articleTitleTypography?: TTypography;
  excerptTypography?: TTypography;
}

interface ArticleCardProps {
  article: Article;
  look: CardLook;
  onPress?: (article: Article) => void;
}

/** One article: its photo above the day, the title and its first words. The whole card is one tap. */
export const ArticleCard = memo(function ArticleCard({ article, look, onPress }: ArticleCardProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const photoUrl = article.image?.url;
  const day = look.showDate ? publishedDay(article.publishedAt) : "";
  const firstWords = look.firstWordsLines > 0 ? firstWordsOf(article) : "";
  const photoLook = [
    styles.photo,
    { aspectRatio: look.aspect, borderRadius: look.photoRadius, backgroundColor: getThemeValue(look.colors.photoGround) },
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={articleName(article)}
      onPress={() => onPress?.(article)}
      style={({ pressed }) => [
        styles.card,
        {
          width: look.width,
          borderRadius: look.radius,
          borderWidth: look.border ? 1 : 0,
          borderColor: getThemeValue(look.colors.border),
          backgroundColor: getThemeValue(look.colors.card),
        },
        pressed && styles.pressed,
      ]}
    >
      {photoUrl ? <Image source={{ uri: photoUrl }} style={photoLook} resizeMode="cover" transition={0} /> : <View style={photoLook} />}
      <View style={[look.textSpacing, { gap: look.textGap }, look.centred && styles.wordsCentred]}>
        {day ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={1}
            style={[look.centred && styles.centred, { color: getThemeValue(look.colors.date) }, text("body", { size: 13 }, look.dateTypography)]}
          >
            {day}
          </Text>
        ) : null}
        <Text
          allowFontScaling={fontScaling}
          numberOfLines={look.titleLines}
          style={[
            look.centred && styles.centred,
            { color: getThemeValue(look.colors.title) },
            text("heading", { size: 16, weight: "500", lineHeight: 22 }, look.articleTitleTypography),
          ]}
        >
          {article.title}
        </Text>
        {firstWords ? (
          <Text
            allowFontScaling={fontScaling}
            numberOfLines={look.firstWordsLines}
            style={[
              look.centred && styles.centred,
              { color: getThemeValue(look.colors.firstWords) },
              text("body", { size: 14, lineHeight: 20 }, look.excerptTypography),
            ]}
          >
            {firstWords}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  photo: { width: "100%", overflow: "hidden" },
  wordsCentred: { alignItems: "center" },
  centred: { textAlign: "center" },
  pressed: { opacity: 0.85 },
});
