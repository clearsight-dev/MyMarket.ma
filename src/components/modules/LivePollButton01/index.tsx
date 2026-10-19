import { Ionicons } from "@expo/vector-icons";
import type { LivePollView } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import type { TColor, TNumber, TSpacing, TText } from "@tiledev/types";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ToastHost, useTheme } from "@/core/providers";

export interface LivePollButton01Props {
  llPath?: string;
  /** The screen shows the chip now (a poll is open on a show that is on air). Nothing renders otherwise. */
  visible?: boolean;
  /**
   * The host's open poll (the SDK's `session.poll`): the question, each choice with its votes and share,
   * the total (the host's multiplier applied) and which choice this phone voted for. Null: no poll.
   */
  poll?: LivePollView | null;
  /** The show's poster, drawn in the ring beside the question. None: a chart icon. */
  logoUrl?: string | null;
  /** The poll sheet, part of this tile (§6.2 rule 13). The screen decides when it is open. */
  sheetVisible?: boolean;
  /** The chip: the screen opens the sheet. */
  onOpenSheet?: () => void;
  /** The sheet's close button, a tap on its backdrop, or Android's back button. */
  onCloseSheet?: () => void;
  /** A choice tapped before this phone has voted. One vote a poll: once voted, the choices are off. */
  onVote?: (optionId: string) => void;

  /** The chip's word. */
  label?: TText;
  sheetTitle?: TText;
  /** Under the choices until this phone votes, before the count. */
  promptLabel?: TText;
  /** The chip's count. `{count}` becomes the number of votes. */
  voteCountLabel?: TText;
  /** The chip's count at exactly one vote. `{count}` becomes 1. */
  oneVoteLabel?: TText;
  /** The count under the choices. `{count}` becomes the number of votes. */
  footerVoteCountLabel?: TText;
  /** For screen readers: the chip. `{label}` and `{count}` become the chip's word and the votes. */
  chipAccessibilityLabel?: TText;
  /** For screen readers: a choice before voting. `{option}` becomes its words. */
  voteForLabel?: TText;
  /** For screen readers: a choice once voted. `{option}` and `{percent}` become its words and share. */
  resultLabel?: TText;
  /** For screen readers: the sheet's close button. */
  closeLabel?: TText;

  /** The chip's fill. */
  chipColor?: TColor;
  /** The chip's words and icon. */
  chipTextColor?: TColor;
  sheetColor?: TColor;
  /** The title, the question, the choices and the count. */
  textColor?: TColor;
  /** Each choice's row. */
  optionColor?: TColor;
  /** The other choices' result bars, once voted, drawn as given (transparency, if any, in the colour: #RRGGBBAA). */
  barColor?: TColor;
  /** The shopper's own choice's result bar, once voted, drawn as given. */
  pickedBarColor?: TColor;
  /** The shopper's own choice's words and percentage, once voted. */
  pickedTextColor?: TColor;
  /** The sheet's tallest, as a share of the screen, 40–90 (%). Many choices scroll inside it. */
  sheetHeightPercent?: TNumber;
  /** Padding and margin around the chip. Default: 10 above, 12 on the right. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  // The poll's words (the `live.poll.*` keys and the ui-kit's LivePoll01).
  label: "Poll",
  sheetTitle: "Poll",
  promptLabel: "Vote to see results",
  voteCountLabel: "{count} Votes",
  oneVoteLabel: "{count} Vote",
  footerVoteCountLabel: "{count} votes",
  chipAccessibilityLabel: "{label}, {count} votes",
  voteForLabel: "Vote for {option}",
  resultLabel: "{option}, {percent}%",
  closeLabel: "Close poll",
  sheetHeightPercent: 70,
};

/** The chip's place: under the product card, on the right. */
const SPACING: TSpacing = { marginTop: 10, marginRight: 12 };
/** The ring beside the question. */
const LOGO_SIZE = 50;
/**
 * The result colours (Head of Engineering, 2026-10-05: faint grey bars didn't show the pick):
 * the shopper's own choice a light blue bar, its words and percentage blue and bold; the others a light
 * grey bar, their words in the text colour. Each colour is drawn as given, its transparency included, so
 * what a PM picks is what shows.
 */
const RESULT_COLORS = { pickedBar: "#1060E033", pickedText: "#1060E0", otherBar: "#E8E6E6" } as const;
/** The sheet's close button: 32, reaching 6 more each way, so 44 to a finger. */
const CLOSE_REACH = 6;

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

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
/** A colour from the Live Layer, or the default when it isn't one (a bad publish still draws). */
const colorOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);
/** A count the SDK gave, as a whole number of 0 or more. */
const wholeCount = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));

/** Whether the phone asks for less motion (iOS Reduce Motion, Android's Remove animations). */
function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(!!enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => setReduceMotion(!!enabled));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return reduceMotion;
}

/**
 * The host's poll on a live show (the ui-kit's `LivePoll01`): a dark chip under the product card with
 * the votes so far, and its sheet (part of this tile, §6.2 rule 13): the question beside the show's
 * poster, a row per choice, and the count.
 *
 * - **Nothing opens by itself:** a sheet that took the screen the moment the host started a poll would
 *   interrupt the show it belongs to. The chip opens it.
 * - **The results stay hidden until this phone votes** (the host dashboard's rule):
 *   then each row fills with its share, the shopper's own choice stronger and in bold, with its
 *   percentage, and the choices are off. One vote a poll; the SDK keeps it on the phone.
 * - The sheet has a close button beside the title (it is modal to a screen reader, so the backdrop
 *   alone would leave no way out), and no empty box under it for the home indicator.
 */
export default function LivePollButton01({
  visible = true,
  poll = null,
  logoUrl = null,
  sheetVisible = false,
  onOpenSheet,
  onCloseSheet,
  onVote,
  label = DEFAULTS.label,
  sheetTitle = DEFAULTS.sheetTitle,
  promptLabel = DEFAULTS.promptLabel,
  voteCountLabel = DEFAULTS.voteCountLabel,
  oneVoteLabel = DEFAULTS.oneVoteLabel,
  footerVoteCountLabel = DEFAULTS.footerVoteCountLabel,
  chipAccessibilityLabel = DEFAULTS.chipAccessibilityLabel,
  voteForLabel = DEFAULTS.voteForLabel,
  resultLabel = DEFAULTS.resultLabel,
  closeLabel = DEFAULTS.closeLabel,
  chipColor = "colors.text",
  chipTextColor = "colors.background",
  sheetColor = "colors.background",
  textColor = "colors.text",
  optionColor = "colors.background",
  barColor = RESULT_COLORS.otherBar,
  pickedBarColor = RESULT_COLORS.pickedBar,
  pickedTextColor = RESULT_COLORS.pickedText,
  sheetHeightPercent,
  spacing,
}: LivePollButton01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  if (!visible || !poll) return null;

  const chipWords = wordsOr(label, DEFAULTS.label);
  const votes = wholeCount(poll.totalVotes);
  const countWords = fill(votes === 1 ? wordsOr(oneVoteLabel, DEFAULTS.oneVoteLabel) : wordsOr(voteCountLabel, DEFAULTS.voteCountLabel), { count: String(votes) });
  const onChip = getThemeValue(colorOr(chipTextColor, "colors.background"));
  const ink = getThemeValue(colorOr(textColor, "colors.text"));
  const bar = getThemeValue(colorOr(barColor, RESULT_COLORS.otherBar));
  const pickedBar = getThemeValue(colorOr(pickedBarColor, RESULT_COLORS.pickedBar));
  const pickedInk = getThemeValue(colorOr(pickedTextColor, RESULT_COLORS.pickedText));
  const close = wordsOr(closeLabel, DEFAULTS.closeLabel);
  const voted = poll.votedOptionId ?? null;
  const choices = Array.isArray(poll.choices) ? poll.choices : [];
  const footer = fill(wordsOr(footerVoteCountLabel, DEFAULTS.footerVoteCountLabel), { count: String(votes) });

  return (
    <View style={[styles.root, spacingStyle(spacing, SPACING)]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={fill(wordsOr(chipAccessibilityLabel, DEFAULTS.chipAccessibilityLabel), { label: chipWords, count: String(votes) })}
        hitSlop={6}
        onPress={onOpenSheet}
        style={({ pressed }) => [styles.chip, { backgroundColor: getThemeValue(colorOr(chipColor, "colors.text")) }, pressed && styles.pressed]}
      >
        <View style={styles.chipHead}>
          <Ionicons name="stats-chart" size={14} color={onChip} />
          <Text allowFontScaling={fontScaling} style={[{ color: onChip }, text("body", { size: 16, weight: "600" })]}>
            {chipWords}
          </Text>
        </View>
        <Text allowFontScaling={fontScaling} style={[{ color: onChip }, text("body", { size: 14 })]}>
          {countWords}
        </Text>
      </Pressable>

      <Modal
        visible={sheetVisible}
        transparent
        animationType={reduceMotion ? "none" : "slide"}
        onRequestClose={() => onCloseSheet?.()}
        statusBarTranslucent
      >
        <View style={styles.sheetRoot}>
          {/* The backdrop is beside the sheet, never around it, so each choice stays reachable. A tap on it
              closes the sheet, but it is no button to a screen reader: the sheet's ✕ is its one Close
              (docs/ARCHITECTURE.md §6.2 rule 9). */}
          <Pressable
            testID="poll-sheet-backdrop"
            accessible={false}
            importantForAccessibility="no"
            onPress={onCloseSheet}
            style={[StyleSheet.absoluteFill, { backgroundColor: getThemeValue("colors.backdrop") }]}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                backgroundColor: getThemeValue(colorOr(sheetColor, "colors.background")),
                maxHeight: `${clamp(sheetHeightPercent, 40, 90, DEFAULTS.sheetHeightPercent)}%`,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View style={styles.titleRow}>
              <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.title, { color: ink }, text("heading", { size: 20, weight: "700" })]}>
                {wordsOr(sheetTitle, DEFAULTS.sheetTitle)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={close}
                hitSlop={CLOSE_REACH}
                onPress={onCloseSheet}
                style={({ pressed }) => [styles.close, { backgroundColor: getThemeValue("colors.surface") }, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={18} color={getThemeValue("colors.muted")} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
              <View style={[styles.logo, { borderColor: ink, backgroundColor: getThemeValue(colorOr(optionColor, "colors.background")) }]}>
                {logoUrl ? (
                  <Image source={{ uri: logoUrl }} style={styles.logoImage} resizeMode="contain" transition={0} />
                ) : (
                  <Ionicons name="stats-chart" size={20} color={ink} />
                )}
              </View>
              <View style={styles.detail}>
                <Text allowFontScaling={fontScaling} style={[styles.question, { color: ink }, text("body", { size: 18, weight: "600", lineHeight: 25 })]}>
                  {poll.question}
                </Text>
                {choices.map((choice) => {
                  const picked = choice.optionId === voted;
                  const percent = clamp(choice.percent, 0, 100, 0);
                  return (
                    <Pressable
                      key={choice.optionId}
                      // Off rather than hidden once voted: the choices still answer the question above
                      // them, and a vote can't be taken back.
                      disabled={!!voted}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: !!voted, selected: picked }}
                      accessibilityLabel={
                        voted
                          ? fill(wordsOr(resultLabel, DEFAULTS.resultLabel), { option: choice.text, percent: String(percent) })
                          : fill(wordsOr(voteForLabel, DEFAULTS.voteForLabel), { option: choice.text })
                      }
                      onPress={() => onVote?.(choice.optionId)}
                      style={({ pressed }) => [styles.option, { backgroundColor: getThemeValue(colorOr(optionColor, "colors.background")) }, pressed && styles.pressed]}
                    >
                      {/* The share, as a bar behind the words: none before voting, so the row reads as a
                          plain choice until there is something to show. */}
                      <View
                        testID={`poll-bar-${choice.optionId}`}
                        style={[
                          styles.bar,
                          {
                            backgroundColor: picked ? pickedBar : bar,
                            width: voted ? `${percent}%` : 0,
                          },
                        ]}
                      />
                      <View style={styles.optionRow}>
                        <Text
                          allowFontScaling={fontScaling}
                          numberOfLines={3}
                          style={[styles.optionText, { color: picked ? pickedInk : ink }, text("body", { size: 15, weight: picked ? "700" : "400", lineHeight: 21 })]}
                        >
                          {choice.text}
                        </Text>
                        {voted ? (
                          <Text allowFontScaling={fontScaling} style={[{ color: picked ? pickedInk : ink }, text("body", { size: 15, weight: "600" })]}>
                            {`${percent}%`}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
                <Text allowFontScaling={fontScaling} style={[styles.footer, { color: ink }, text("body", { size: 14 })]}>
                  {voted ? footer : `${wordsOr(promptLabel, DEFAULTS.promptLabel)}  •  ${footer}`}
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
        {/* The sheet's own toast surface: a Modal draws above the app's. */}
        <ToastHost />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: "flex-end" },
  // The chip: 8 corners, more room on the right than the left, two lines so the count can
  // change without the chip changing width under a thumb.
  chip: { alignItems: "flex-start", gap: 2, borderRadius: 8, paddingLeft: 10, paddingRight: 16, paddingVertical: 6 },
  chipHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" },
  // The title: 24 from the top, centred; the close button sits at the right of the same row.
  titleRow: { marginTop: 24, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  title: { textAlign: "center" },
  close: { position: "absolute", right: 16, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  body: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 24 },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: LOGO_SIZE / 2, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  logoImage: { width: "100%", height: "100%" },
  detail: { flex: 1, gap: 14 },
  question: { paddingTop: 4 },
  option: { borderRadius: 8, overflow: "hidden" },
  bar: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 8 },
  optionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 12 },
  optionText: { flex: 1 },
  footer: { textAlign: "right" },
  pressed: { opacity: 0.6 },
});
