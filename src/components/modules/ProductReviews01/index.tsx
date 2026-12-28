import { Ionicons } from "@expo/vector-icons";
import type { TBoolean, TColor, TNumber, TText, TTypography } from "@tiledev/types";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { ReviewPhotos } from "./ReviewPhotos";
import { ReviewDetails, Stars, type Review, type ReviewLook } from "./ReviewRow";

export interface ProductReviews01Props {
  llPath?: string;
  reviews?: Review[];
  /** Every review the product has; the list may hold fewer. */
  total?: TNumber;
  loading?: TBoolean;
  /** Default: off. */
  hide?: TBoolean;
  title?: TText;
  /** Under the average: `{count}` becomes how many reviews. */
  countLabel?: TText;
  /** Over the shoppers' photos. */
  photosTitle?: TText;
  /** Default: on. */
  showPhotos?: TBoolean;
  /** Reviews shown before Show More, 1–10 (default 5). */
  reviewsShown?: TNumber;
  showMoreLabel?: TText;
  emptyLabel?: TText;
  verifiedLabel?: TText;
  anonymousLabel?: TText;
  /** Over the store's answer to a review. */
  replyLabel?: TText;
  loadingLabel?: TText;
  /** For screen readers: a photo; `{number}` is its place. */
  openPhotoLabel?: TText;
  previousLabel?: TText;
  nextLabel?: TText;
  closeLabel?: TText;
  /** Default: the theme's primary. */
  starColor?: TColor;
  /** The initials, badges and Show More. Default: the theme's primary. */
  accentColor?: TColor;
  /** Behind the initials and badges. Default: pale blue, #E9EFF7. */
  tintColor?: TColor;
  /** Default: the theme's onBackground. */
  textColor?: TColor;
  titleTypography?: TTypography;
}

const DEFAULTS = {
  title: "Customer Reviews",
  countLabel: "{count} reviews",
  photosTitle: "Customer photos",
  showMoreLabel: "Show more reviews",
  emptyLabel: "No reviews yet",
  verifiedLabel: "Verified",
  anonymousLabel: "Anonymous",
  replyLabel: "Store’s reply",
  loadingLabel: "Loading reviews",
  openPhotoLabel: "Open photo {number}",
  previousLabel: "Previous photo",
  nextLabel: "Next photo",
  closeLabel: "Close",
};
const LINE = "#E6E6E6";
const MORE = 10;

/**
 * A product's reviews: a card with the average and how many gave each star, the shoppers' photos (each opens large
 * with its review), then the reviews, the first few with the rest under Show More.
 */
export default function ProductReviews01({
  reviews = [],
  total,
  loading = false,
  hide = false,
  showPhotos = true,
  reviewsShown,
  starColor,
  accentColor,
  tintColor,
  textColor,
  titleTypography,
  ...given
}: ProductReviews01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const [more, setMore] = useState(0);
  if (hide) return null;
  const words = Object.fromEntries(
    Object.entries(DEFAULTS).map(([name, fallback]) => {
      const value = given[name as keyof typeof DEFAULTS];
      return [name, typeof value === "string" && value.trim() ? value : fallback];
    }),
  ) as typeof DEFAULTS;
  const look: ReviewLook = {
    star: getThemeValue(starColor, "colors.primary"),
    accent: getThemeValue(accentColor, "colors.primary"),
    tint: getThemeValue(tintColor, "#E9EFF7"),
    text: getThemeValue(textColor, "colors.onBackground"),
    background: getThemeValue("colors.background"),
    line: LINE,
    verifiedLabel: words.verifiedLabel,
    anonymousLabel: words.anonymousLabel,
    replyLabel: words.replyLabel,
  };
  const wanted = Number(reviewsShown);
  const first = Number.isFinite(wanted) && wanted > 0 ? Math.min(10, Math.max(1, Math.round(wanted))) : 5;
  const shown = reviews.slice(0, first + more);
  const count = Math.max(reviews.length, Number(total) || 0);
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
  const line = (value: string, size: number) => <Text allowFontScaling={fontScaling} style={[styles.muted, styles.centred, text("body", { size, lineHeight: size + 6 })]}>{value}</Text>;

  return (
    <View style={styles.section}>
      <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.centred, { color: look.text }, text("heading", { size: 22, weight: "700", lineHeight: 30 }, titleTypography)]}>{words.title}</Text>
      {loading ? (
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.loadingLabel} color={look.accent} style={styles.waiting} />
      ) : reviews.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: look.tint }]} testID="reviews-empty">
          <Stars value={0} size={22} color={look.star} />
          <Text allowFontScaling={fontScaling} style={[styles.centred, { color: look.text }, text("subheading", { size: 15, weight: "500", lineHeight: 22 })]}>{words.emptyLabel}</Text>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.score}>
              <Text allowFontScaling={fontScaling} style={[{ color: look.text }, text("subheading", { size: 40, weight: "500", lineHeight: 46 })]}>{average.toFixed(1)}</Text>
              <Stars value={average} size={15} color={look.star} />
              {line(words.countLabel.split("{count}").join(String(count)), 12)}
            </View>
            <View style={styles.bars}>
              {[5, 4, 3, 2, 1].map((rating) => {
                const gave = reviews.filter((review) => review.rating === rating).length;
                return (
                  <View key={rating} accessible accessibilityLabel={`${rating}/5: ${gave}`} style={styles.bar}>
                    <Text allowFontScaling={fontScaling} style={[styles.barRating, text("body", { size: 13, lineHeight: 18 })]}>{rating}</Text>
                    <Ionicons name="star" size={12} color={look.star} />
                    <View style={styles.track}>
                      <View style={[styles.trackFill, { width: `${(gave / reviews.length) * 100}%`, backgroundColor: look.star }]} />
                    </View>
                    <Text allowFontScaling={fontScaling} style={[styles.muted, styles.barCount, text("body", { size: 12, lineHeight: 16 })]}>{gave}</Text>
                  </View>
                );
              })}
            </View>
          </View>
          {showPhotos && reviews.some((review) => review.photos?.length) ? (
            <View style={styles.photos}>
              <Text allowFontScaling={fontScaling} style={[{ color: look.text }, text("subheading", { size: 16, weight: "500", lineHeight: 24 })]}>{words.photosTitle}</Text>
              <ReviewPhotos reviews={reviews} size={104} look={look} words={words} />
            </View>
          ) : null}
          {shown.map((review) => (
            <View key={review.id} style={styles.review}>
              <ReviewDetails review={review} look={look} />
              <ReviewPhotos reviews={[review]} size={72} look={look} words={words} />
            </View>
          ))}
          {reviews.length > shown.length ? (
            <Pressable accessibilityRole="button" onPress={() => setMore(more + MORE)} style={({ pressed }) => [styles.more, { borderColor: look.accent }, pressed && styles.pressed]}>
              <Text allowFontScaling={fontScaling} style={[{ color: look.accent }, text("subheading", { size: 15, weight: "500", lineHeight: 22 })]}>{words.showMoreLabel}</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16 },
  centred: { textAlign: "center" },
  waiting: { paddingVertical: 24 },
  empty: { alignItems: "center", gap: 8, marginTop: 12, paddingVertical: 20, paddingHorizontal: 16, borderRadius: 12 },
  card: {
    flexDirection: "row", alignItems: "center", marginTop: 16, marginBottom: 8, padding: 16, borderRadius: 12, backgroundColor: "#FFFFFF",
    shadowColor: "#000000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 2,
  },
  score: { alignItems: "center", gap: 4, minWidth: 96, paddingEnd: 16, marginEnd: 16, borderEndWidth: 1, borderEndColor: LINE },
  bars: { flex: 1, gap: 6 },
  bar: { flexDirection: "row", alignItems: "center" },
  barRating: { width: 12, marginEnd: 3, color: "#4A4A4A" },
  track: { flex: 1, height: 6, marginHorizontal: 8, borderRadius: 3, overflow: "hidden", backgroundColor: "#EDEDED" },
  trackFill: { height: "100%", borderRadius: 3 },
  barCount: { minWidth: 20, textAlign: "right" },
  photos: { marginTop: 8 },
  review: { paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  more: { minHeight: 46, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 8 },
  muted: { color: "#707070" },
  pressed: { opacity: 0.6 },
});
