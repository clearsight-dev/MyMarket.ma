import { useEffect } from "react";
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";

interface PageMessageProps {
  message: string;
  /** The colours are the tile's, worked out already: drawn as they are. */
  messageColor: string;
  /** An error: read out by screen readers as it appears. */
  isError?: boolean;
  /** The button under the message (Retry, or the web preview's Open Page); none without words. */
  buttonLabel?: string;
  onPressButton?: () => void;
  buttonColor: string;
  buttonTextColor: string;
}

/**
 * A message in place of the page, centred, with a button under it if there is one: the error and
 * offline messages with Retry, a link that isn't https (no button: trying again can't help), and the
 * web preview's note with its Open Page.
 */
export function PageMessage({ message, messageColor, isError = false, buttonLabel, onPressButton, buttonColor, buttonTextColor }: PageMessageProps) {
  const { text, fontScaling } = useTheme();

  // Android reads an error out through its live region; iOS has no live regions, and React Native gives
  // the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (isError && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(message);
  }, [isError, message]);

  return (
    <View style={styles.centred}>
      <Text
        allowFontScaling={fontScaling}
        accessibilityRole={isError ? "alert" : undefined}
        accessibilityLiveRegion={isError ? "polite" : undefined}
        style={[styles.centreText, { color: messageColor }, text("body", { size: 14, lineHeight: 21 })]}
      >
        {message}
      </Text>
      {buttonLabel && onPressButton ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={buttonLabel}
          onPress={onPressButton}
          style={({ pressed }) => [styles.button, { backgroundColor: buttonColor }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: buttonTextColor }, text("body", { size: 14, weight: "600" })]}>
            {buttonLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // As CheckoutWebView01's messages: centred, 24 from every edge.
  centred: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  centreText: { textAlign: "center" },
  button: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.8 },
});
