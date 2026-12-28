import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface Review {
  id: string;
  rating: number;
  date?: string;
  author?: string;
  verified?: boolean;
  title?: string;
  body?: string;
  reply?: string;
  photos?: { thumb: string; full: string }[];
}
export interface ReviewLook {
  star: string;
  accent: string;
  tint: string;
  text: string;
  line: string;
  background: string;
  verifiedLabel: string;
  anonymousLabel: string;
  replyLabel: string;
}

/** Stars filled to the rating, over grey ones. */
export function Stars({ value, size, color }: { value: number; size: number; color: string }) {
  return (
    <View style={styles.row}>
      {[0, 1, 2, 3, 4].map((index) => {
        const share = Math.min(1, Math.max(0, value - index));
        return (
          <View key={index} style={{ width: size + 1 }}>
            <Ionicons name="star" size={size} color="#D6D6D6" />
            {share > 0 ? (
              <View style={[styles.fill, { width: size * share }]}>
                <Ionicons name="star" size={size} color={color} />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** "26/11/2026", the day first as in Morocco. */
function dayOf(value: string | undefined): string {
  const date = new Date(value ?? "");
  if (!value || Number.isNaN(date.getTime())) return "";
  const two = (part: number) => String(part).padStart(2, "0");
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** A review's words: the initial, the stars and day, the name and its verified badge, the title, the text, the store's answer. */
export function ReviewDetails({ review, look }: { review: Review; look: ReviewLook }) {
  const { text, fontScaling } = useTheme();
  const name = review.author || look.anonymousLabel;
  return (
    <View>
      <View style={styles.row}>
        <View style={[styles.initial, { backgroundColor: look.tint }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: look.accent }, text("subheading", { size: 18, weight: "500", lineHeight: 22 })]}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex}>
          <View style={[styles.row, styles.between]}>
            <Stars value={review.rating} size={15} color={look.star} />
            <Text allowFontScaling={fontScaling} style={[styles.muted, text("body", { size: 13, lineHeight: 18 })]}>{dayOf(review.date)}</Text>
          </View>
          <View style={[styles.row, styles.author]}>
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.shrink, { color: look.text }, text("subheading", { size: 16, weight: "500", lineHeight: 22 })]}>{name}</Text>
            {review.verified ? (
              <View style={[styles.row, styles.verified, { backgroundColor: look.tint }]}>
                <Ionicons name="checkmark-circle" size={14} color={look.accent} />
                <Text allowFontScaling={fontScaling} style={[styles.dark, text("body", { size: 12, lineHeight: 16 })]}>{look.verifiedLabel}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
      {review.title ? <Text allowFontScaling={fontScaling} style={[styles.title, { color: look.text }, text("subheading", { size: 15, weight: "500", lineHeight: 22 })]}>{review.title}</Text> : null}
      {review.body ? <Text allowFontScaling={fontScaling} style={[styles.body, text("body", { size: 14, lineHeight: 21 })]}>{review.body}</Text> : null}
      {review.reply ? (
        <View style={[styles.reply, { borderStartColor: look.accent }]}>
          <Text allowFontScaling={fontScaling} style={[{ color: look.text }, text("subheading", { size: 13, weight: "500", lineHeight: 18 })]}>{look.replyLabel}</Text>
          <Text allowFontScaling={fontScaling} style={[styles.dark, text("body", { size: 13, lineHeight: 19 })]}>{review.reply}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  between: { justifyContent: "space-between" },
  fill: { position: "absolute", top: 0, start: 0, overflow: "hidden" },
  initial: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginEnd: 12 },
  author: { marginTop: 6 },
  verified: { gap: 4, marginStart: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  title: { marginTop: 12 },
  body: { marginTop: 10, color: "#333333" },
  reply: { marginTop: 12, paddingStart: 12, borderStartWidth: 2, gap: 2 },
  muted: { color: "#707070" },
  dark: { color: "#4A4A4A" },
});
