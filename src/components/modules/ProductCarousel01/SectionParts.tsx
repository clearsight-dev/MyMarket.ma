/**
 * What every product section draws round its cards: the heading with View All at its right, View All
 * under the cards, and the spinner, the error with Retry or a line in the cards' place. `ProductCarousel01`,
 * `ProductGridSection01` and `ProductTabs01` each hold a byte-identical copy (a tile never imports
 * another, §6.2 rule 5), beside their `ProductCard.tsx`. It is `ProductSection01`'s (split into the three
 * on 2026-10-20), with the heading's alignment (`titleAlign`) added.
 */
import type { TBoolean, TColor, TEnum, TNumber, TText, TTypography } from "@tiledev/types";
import { useEffect } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/core/providers";
import { clamp, fillIn, FULLY_ROUND, wordsOr } from "./ProductCard";

/** The words the section falls back to. */
export const SECTION_DEFAULTS = {
  viewAllLabel: "View All",
  viewAllAccessibilityLabel: "{viewAllLabel}: {title}",
  errorLabel: "Couldn't load products",
  retryLabel: "Retry",
  loadingLabel: "Loading products",
  emptyLabel: "No products here yet",
} as const;

/** The section's own room at the screen's left and right, round the heading and the cards. */
export const SIDE_ROOM = 16;

/** The heading's fields, by the tile's prop names. */
export interface HeadingFields {
  title?: TText;
  showTitle?: TBoolean;
  titleAlign?: TEnum<"left" | "center">;
  titleOnPill?: TBoolean;
  titlePillColor?: TColor;
  titleColor?: TColor;
  titleTypography?: TTypography;
}

/** View All's fields, by the tile's prop names. */
export interface ViewAllFields {
  showViewAll?: TBoolean;
  viewAllLabel?: TText;
  viewAllAccessibilityLabel?: TText;
  viewAllColor?: TColor;
  viewAllBorderColor?: TColor;
  viewAllBorderWidth?: TNumber;
  viewAllCornerRadius?: TNumber;
  viewAllTypography?: TTypography;
  viewAllPlacement?: TEnum<"besideHeading" | "underCards">;
}

interface HeadingProps {
  heading: HeadingFields;
  viewAll: ViewAllFields;
  /** Where View All goes. Without it, View All isn't drawn. */
  onPressViewAll?: () => void;
}

/** The heading's words, trimmed: none when the PM hid or emptied it. */
const headingWordsOf = (heading: HeadingFields) =>
  heading.showTitle !== false && typeof heading.title === "string" ? heading.title.trim() : "";

/** Whether View All shows, where, its words and its screen-reader name (with the heading's words). */
function viewAllOf({ heading, viewAll, onPressViewAll }: HeadingProps) {
  const shown = viewAll.showViewAll !== false && !!onPressViewAll;
  // Anything but "underCards" (a bad publish included) is beside the heading.
  const underCards = shown && viewAll.viewAllPlacement === "underCards";
  // A label the PM cleared falls back to its default: the button always has a name.
  const words = wordsOr(viewAll.viewAllLabel, SECTION_DEFAULTS.viewAllLabel);
  const titleWords = typeof heading.title === "string" ? heading.title.trim() : "";
  const name = titleWords
    ? fillIn(wordsOr(viewAll.viewAllAccessibilityLabel, SECTION_DEFAULTS.viewAllAccessibilityLabel), { viewAllLabel: words, title: titleWords })
    : words;
  return { shown, underCards, besideHeading: shown && !underCards, words, name };
}

function ViewAllButton({ place, viewAll, words, name, onPress }: { place: StyleProp<ViewStyle>; viewAll: ViewAllFields; words: string; name: string; onPress?: () => void }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        place,
        {
          borderColor: getThemeValue(viewAll.viewAllBorderColor ?? "colors.text"),
          borderWidth: clamp(viewAll.viewAllBorderWidth, 0, 2, 1),
          borderRadius: clamp(viewAll.viewAllCornerRadius, 0, 20, 0),
        },
        pressed && styles.pressed,
      ]}
    >
      <Text
        allowFontScaling={fontScaling}
        numberOfLines={1}
        style={[{ color: getThemeValue(viewAll.viewAllColor ?? "colors.text") }, text("body", { size: 12.25, weight: "600" }, viewAll.viewAllTypography)]}
      >
        {words}
      </Text>
    </Pressable>
  );
}

/**
 * The heading, at the left or centred, on a pill if asked, with View All at its right (unless it sits
 * under the cards). Nothing when there is neither.
 */
export function SectionHeading({ heading, viewAll, onPressViewAll }: HeadingProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const titleWords = headingWordsOf(heading);
  const button = viewAllOf({ heading, viewAll, onPressViewAll });
  // Only a PM's "on" puts the heading on a pill; anything but "center" is at the left.
  const onPill = heading.titleOnPill === true;
  const centred = heading.titleAlign === "center";
  // Beside View All the heading takes the room left of it, its words in the middle of that when centred.
  const place = button.besideHeading ? [styles.headingBesideViewAll, centred && styles.fill] : styles.heading;
  const words = titleWords ? (
    <Text
      allowFontScaling={fontScaling}
      accessibilityRole="header"
      style={[
        !onPill && place,
        centred && styles.centred,
        { color: getThemeValue(heading.titleColor ?? (onPill ? "colors.onPrimary" : "colors.text")) },
        text("heading", { size: 17.5, weight: "600" }, heading.titleTypography),
      ]}
    >
      {titleWords}
    </Text>
  ) : null;
  // On a pill: the words on a rounded patch as wide as they are, in the heading's place.
  const drawnHeading =
    words && onPill ? (
      <View style={place}>
        <View style={[styles.headingPill, centred && styles.pillCentred, { backgroundColor: getThemeValue(heading.titlePillColor ?? "colors.primary") }]}>{words}</View>
      </View>
    ) : (
      words
    );
  if (!button.besideHeading) return drawnHeading;
  return (
    <View style={styles.headingRow}>
      {drawnHeading}
      <ViewAllButton place={styles.viewAll} viewAll={viewAll} words={button.words} name={button.name} onPress={onPressViewAll} />
    </View>
  );
}

/** View All centred under the cards, when the PM put it there. */
export function ViewAllUnderCards({ heading, viewAll, onPressViewAll }: HeadingProps) {
  const button = viewAllOf({ heading, viewAll, onPressViewAll });
  if (!button.underCards) return null;
  return <ViewAllButton place={styles.viewAllUnderCards} viewAll={viewAll} words={button.words} name={button.name} onPress={onPressViewAll} />;
}

/** The spinner, in the brand colour, where the cards will be. */
export function SectionLoading({ loadingLabel }: { loadingLabel?: TText }) {
  const { getThemeValue } = useTheme();
  return (
    <View style={styles.state}>
      <ActivityIndicator
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={wordsOr(loadingLabel, SECTION_DEFAULTS.loadingLabel)}
        color={getThemeValue("colors.primary")}
      />
    </View>
  );
}

/** The products couldn't be read: a line, announced, and Retry when the screen gives it something to do. */
export function SectionError({ errorLabel, retryLabel, onRetry }: { errorLabel?: TText; retryLabel?: TText; onRetry?: () => void }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const errorWords = wordsOr(errorLabel, SECTION_DEFAULTS.errorLabel);
  // Android reads the error out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorWords);
  }, [errorWords]);
  return (
    <View style={styles.state}>
      <Text
        allowFontScaling={fontScaling}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[styles.centred, { color: getThemeValue("colors.muted") }, text("body", { size: 14 })]}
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
            {wordsOr(retryLabel, SECTION_DEFAULTS.retryLabel)}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A line where the cards would be: the chosen collection has no products. */
export function SectionEmpty({ emptyLabel }: { emptyLabel?: TText }) {
  const { getThemeValue, text, fontScaling } = useTheme();
  return (
    <View style={styles.state}>
      <Text allowFontScaling={fontScaling} style={[styles.centred, { color: getThemeValue("colors.muted") }, text("body", { size: 14 })]}>
        {wordsOr(emptyLabel, SECTION_DEFAULTS.emptyLabel)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  // The heading with View All at its right: the heading's own padding, round both.
  headingRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: SIDE_ROOM, paddingBottom: 12 },
  headingBesideViewAll: { flexShrink: 1 },
  fill: { flex: 1 },
  centred: { textAlign: "center" },
  // The heading on a rounded patch as wide as its words.
  headingPill: { alignSelf: "flex-start", borderRadius: FULLY_ROUND, paddingHorizontal: 14, paddingVertical: 5 },
  pillCentred: { alignSelf: "center" },
  // At the row's right edge, with or without a heading.
  viewAll: { marginLeft: "auto", paddingVertical: 6, paddingHorizontal: 12 },
  // Under the cards, in the middle.
  viewAllUnderCards: { alignSelf: "center", marginTop: 12, paddingVertical: 6, paddingHorizontal: 12 },
  // The spinner, or the error line and Retry, where the cards will be.
  state: { alignItems: "center", paddingVertical: 24, paddingHorizontal: SIDE_ROOM },
  retry: { marginTop: 12, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.85 },
});
