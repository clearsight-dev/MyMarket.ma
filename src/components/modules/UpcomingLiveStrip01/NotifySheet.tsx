import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

/** Which sheet shows: "You're on the list" (`listed`) or the question before the phone's own (`ask`). */
export type NotifySheetKind = "listed" | "ask";

/** Every word the sheets show, already filled in (`{host}` replaced) and never empty where a button needs a name. */
export interface NotifySheetWords {
  listedTitle: string;
  listedBody: string;
  addToCalendar: string;
  done: string;
  askTitle: string;
  askBody: string;
  /** "Turn on notifications", or "Open settings" when the phone has refused them. */
  turnOn: string;
  turningOn: string;
  calendarInstead: string;
  notNow: string;
  /** The small red link under Done that takes the reminder back ("Remove reminder"). */
  remove: string;
}

/** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
export interface NotifySheetColors {
  sheet: string;
  title: string;
  body: string;
  backdrop: string;
  tint: string;
  tintIcon: string;
  buttonFill: string;
  buttonWords: string;
  outline: string;
  outlineWords: string;
  /** Remove reminder's words: red by default. */
  remove: string;
}

/** The show the "You're on the list" sheet sums up: its title, and its time in the phone's own words. */
export interface ShowSummary {
  title: string;
  /** The tear-off's header ("WED") and big number ("3"); none when the show has no time. */
  weekday: string;
  day: string;
  /** "Wednesday, December 3 at 10:00 AM PST"; empty when the show has no time. */
  when: string;
}

export interface NotifySheetProps {
  visible: boolean;
  kind: NotifySheetKind;
  words: NotifySheetWords;
  colors: NotifySheetColors;
  summary: ShowSummary;
  /** The phone's question is open: a spinner on Turn on, and nothing else takes a tap. */
  turningOn: boolean;
  bottomInset: number;
  buttonHeight: number;
  buttonRadius: number;
  sheetRadius: number;
  reduceMotion: boolean;
  /** A tap on the backdrop or Android's back: Done on "You're on the list", Not now on the question. */
  onClose: () => void;
  onAddToCalendar: () => void;
  onDone: () => void;
  onTurnOn: () => void;
  onCalendarInstead: () => void;
  onNotNow: () => void;
  /**
   * On "You're on the list" for a set reminder (right after Remind me, or from Reminder set): a small red
   * Remove reminder link under Done, out of the way on purpose. None when absent (and never on the question).
   */
  onRemove?: () => void;
}

/**
 * The strip's sheet (a copy of UpcomingLiveNotifyBar01's: a tile never imports another), up from the bottom over a dimmed backdrop: "You're on the list" with the show's
 * summary, or the question asked before the phone's own about notifications. One sheet, so Turn on
 * that the phone allows turns the question into "You're on the list" without a second slide.
 */
export function NotifySheet({
  visible,
  kind,
  words,
  colors,
  summary,
  turningOn,
  bottomInset,
  buttonHeight,
  buttonRadius,
  sheetRadius,
  reduceMotion,
  onClose,
  onAddToCalendar,
  onDone,
  onTurnOn,
  onCalendarInstead,
  onNotNow,
  onRemove,
}: NotifySheetProps) {
  const { text, fontScaling } = useTheme();
  const close = turningOn ? undefined : onClose;
  const button = { height: buttonHeight, borderRadius: buttonRadius };
  const buttonWords = text("body", { size: 15, weight: "600" });
  const listed = kind === "listed";

  const filledButton = (label: string, onPress: () => void, busy = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: turningOn, busy }}
      disabled={turningOn}
      onPress={onPress}
      style={({ pressed }) => [styles.button, button, { backgroundColor: colors.buttonFill, borderColor: colors.buttonFill }, pressed && styles.pressed]}
    >
      {busy ? (
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={words.turningOn} color={colors.buttonWords} />
      ) : (
        <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: colors.buttonWords }, buttonWords]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );

  const outlinedButton = (label: string, onPress: () => void, icon?: "calendar-outline") => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: turningOn }}
      disabled={turningOn}
      onPress={onPress}
      style={({ pressed }) => [styles.button, button, { borderColor: colors.outline }, turningOn && styles.disabled, pressed && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={18} color={colors.outlineWords} /> : null}
      <Text allowFontScaling={fontScaling} style={[styles.buttonLabel, { color: colors.outlineWords }, buttonWords]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "slide"} onRequestClose={() => close?.()} statusBarTranslucent>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop closes the sheet as its own last button does. The sheet is a plain
            view drawn beside it, not inside it, and it is no button to a screen reader (§6.2 rule 9). */}
        <Pressable
          testID="notify-sheet-backdrop"
          accessible={false}
          importantForAccessibility="no"
          disabled={turningOn}
          onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: colors.sheet, borderTopLeftRadius: sheetRadius, borderTopRightRadius: sheetRadius, paddingBottom: Math.max(bottomInset, 16) },
          ]}
        >
          <View style={[styles.circle, { backgroundColor: colors.tint }]}>
            <Ionicons name={listed ? "checkmark" : "notifications-outline"} size={28} color={colors.tintIcon} />
          </View>
          <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.centred, { color: colors.title }, text("heading", { size: 20, weight: "700" })]}>
            {listed ? words.listedTitle : words.askTitle}
          </Text>
          {(listed ? words.listedBody : words.askBody) ? (
            <Text allowFontScaling={fontScaling} style={[styles.centred, { color: colors.body }, text("body", { size: 15, lineHeight: 22 })]}>
              {listed ? words.listedBody : words.askBody}
            </Text>
          ) : null}

          {listed && (summary.title || summary.when) ? (
            <View style={styles.summary}>
              {summary.day ? (
                <View style={styles.tearOff} accessible={false} importantForAccessibility="no-hide-descendants">
                  <Text allowFontScaling={fontScaling} style={[styles.tearOffHeader, { backgroundColor: colors.buttonFill, color: colors.buttonWords }, text("body", { size: 10, weight: "700" })]}>
                    {summary.weekday}
                  </Text>
                  <Text allowFontScaling={fontScaling} style={[styles.tearOffDay, { color: colors.title }, text("heading", { size: 18, weight: "700" })]}>
                    {summary.day}
                  </Text>
                </View>
              ) : null}
              <View style={styles.summaryWords}>
                {summary.title ? (
                  <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: colors.title }, text("body", { size: 15, weight: "600" })]}>
                    {summary.title}
                  </Text>
                ) : null}
                {summary.when ? (
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.body }, text("body", { size: 13 })]}>{summary.when}</Text>
                ) : null}
              </View>
            </View>
          ) : null}

          <View style={styles.actions}>
            {listed ? (
              <>
                {outlinedButton(words.addToCalendar, onAddToCalendar, "calendar-outline")}
                {filledButton(words.done, onDone)}
                {onRemove ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={words.remove}
                    onPress={onRemove}
                    hitSlop={8}
                    style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
                  >
                    <Text allowFontScaling={fontScaling} style={[{ color: colors.remove }, text("body", { size: 13, weight: "500" })]}>
                      {words.remove}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <>
                {filledButton(words.turnOn, onTurnOn, turningOn)}
                {outlinedButton(words.calendarInstead, onCalendarInstead, "calendar-outline")}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={words.notNow}
                  accessibilityState={{ disabled: turningOn }}
                  disabled={turningOn}
                  onPress={onNotNow}
                  style={({ pressed }) => [styles.textButton, turningOn && styles.disabled, pressed && styles.pressed]}
                >
                  <Text allowFontScaling={fontScaling} style={[{ color: colors.body }, buttonWords]}>{words.notNow}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  sheet: { alignItems: "center", gap: 12, paddingTop: 28, paddingHorizontal: 20 },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  centred: { textAlign: "center" },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 12,
    marginTop: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E2E2",
  },
  tearOff: { width: 48, borderRadius: 8, borderWidth: 1, borderColor: "#E2E2E2", overflow: "hidden", alignItems: "stretch" },
  tearOffHeader: { textAlign: "center", paddingVertical: 2 },
  tearOffDay: { textAlign: "center", paddingVertical: 4 },
  summaryWords: { flex: 1, gap: 2 },
  actions: { alignSelf: "stretch", gap: 10, marginTop: 8 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, paddingHorizontal: 16 },
  buttonLabel: { flexShrink: 1, textAlign: "center" },
  textButton: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  // Small and plain, under Done: there to be found, not to be tapped by accident.
  removeButton: { alignSelf: "center", paddingVertical: 6, paddingHorizontal: 12, marginTop: 2 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
