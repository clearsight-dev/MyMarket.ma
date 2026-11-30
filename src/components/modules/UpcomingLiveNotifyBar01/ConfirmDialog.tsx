import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

export interface ConfirmDialogProps {
  visible: boolean;
  /** Keep, a tap on the backdrop and Android's back: the reminder stays. */
  onKeep: () => void;
  /** Turn off: the screen forgets the reminder. */
  onTurnOff: () => void;
  /** An empty title draws no heading. */
  title: string;
  /** An empty message draws nothing. */
  message: string;
  turnOffLabel: string;
  keepLabel: string;
  /** The colours to draw, worked out by the tile with its defaults (index.tsx): drawn as they are. */
  panelColor: string;
  titleColor: string;
  messageColor: string;
  backdropColor: string;
  /** Turn off's fill and words. */
  buttonColor: string;
  buttonTextColor: string;
  /** Keep's ring and words. */
  outlineColor: string;
  outlineTextColor: string;
  buttonRadius: number;
  panelRadius: number;
  reduceMotion: boolean;
}

/**
 * "Turn off the reminder?": the title, the message, then Keep and Turn off, centred over a dimmed
 * backdrop. Part of UpcomingLiveNotifyBar01, whose "You're on the list" button opens it
 * (docs/ARCHITECTURE.md §6.2 rule 13).
 */
export function ConfirmDialog({
  visible,
  onKeep,
  onTurnOff,
  title,
  message,
  turnOffLabel,
  keepLabel,
  panelColor,
  titleColor,
  messageColor,
  backdropColor,
  buttonColor,
  buttonTextColor,
  outlineColor,
  outlineTextColor,
  buttonRadius,
  panelRadius,
  reduceMotion,
}: ConfirmDialogProps) {
  const { text, fontScaling } = useTheme();
  const buttonWords = text("body", { size: 14, weight: "600" });

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? "none" : "fade"} onRequestClose={onKeep} statusBarTranslucent>
      <View style={styles.root}>
        {/* A tap on the dimmed backdrop keeps the reminder. The panel is drawn beside it, not inside it, and
            it is no button to a screen reader: Keep is the one way out it needs (§6.2 rule 9). */}
        <Pressable
          testID="confirm-dialog-backdrop"
          accessible={false}
          importantForAccessibility="no"
          onPress={onKeep}
          style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor }]}
        />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: panelColor, borderRadius: panelRadius }]}>
          {title ? (
            <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[styles.centred, { color: titleColor }, text("subheading", { size: 17.5, weight: "700" })]}>
              {title}
            </Text>
          ) : null}
          {message ? (
            <Text allowFontScaling={fontScaling} style={[styles.centred, { color: messageColor }, text("body", { size: 14, lineHeight: 21 })]}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={keepLabel}
              onPress={onKeep}
              style={({ pressed }) => [styles.action, styles.outlined, { borderColor: outlineColor, borderRadius: buttonRadius }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: outlineTextColor }, buttonWords]}>{keepLabel}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={turnOffLabel}
              onPress={onTurnOff}
              style={({ pressed }) => [styles.action, { backgroundColor: buttonColor, borderColor: buttonColor, borderRadius: buttonRadius }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: buttonTextColor }, buttonWords]}>{turnOffLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  panel: { width: "100%", maxWidth: 420, alignItems: "center", gap: 12, padding: 24 },
  centred: { textAlign: "center" },
  actions: { flexDirection: "row", gap: 12, alignSelf: "stretch", marginTop: 8 },
  action: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", paddingVertical: 12, borderWidth: 1 },
  outlined: { backgroundColor: "transparent" },
  pressed: { opacity: 0.7 },
});
