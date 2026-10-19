import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTheme } from "@/core/providers";
import type { ShopifyOrderPageProps } from "./shared";

/**
 * Shopify's page for the order (tracking, returns and the rest), full screen inside the app: a header
 * with the close button, then the page in a web view, with a spinner while it loads and, when it
 * can't load, a message with Retry. Part of OrderStatus01, whose "View on Shopify" opens it
 * (docs/ARCHITECTURE.md §6.2 rule 13). A React Native Modal, as the card sits in the order page's
 * ScrollView; Android's back button arrives as `onRequestClose`.
 *
 * Incognito, as the Sign In page's web view: nothing of one shopper's Shopify session outlives the
 * page, so on a shared phone the next shopper never lands in it.
 */
export function ShopifyOrderPage({
  url,
  onClose,
  title,
  closeLabel,
  loadingLabel,
  errorText,
  retryLabel,
  backgroundColor,
  titleColor,
  errorTextColor,
  accentColor,
  retryTextColor,
  titleTypography,
}: ShopifyOrderPageProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const insets = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  // Each Retry draws a new web view, which loads the page from the start.
  const [attempt, setAttempt] = useState(0);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (failed && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorText);
  }, [failed, errorText]);

  const accent = getThemeValue(accentColor);
  const retry = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={onClose}>
      <View
        accessibilityViewIsModal
        style={[styles.fill, { backgroundColor: getThemeValue(backgroundColor), paddingTop: insets.top, paddingBottom: insets.bottom }]}
      >
        <View style={[styles.header, { borderBottomColor: getThemeValue("colors.border") }]}>
          <Text
            allowFontScaling={fontScaling}
            accessibilityRole="header"
            numberOfLines={1}
            style={[{ color: getThemeValue(titleColor) }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}
          >
            {title}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            hitSlop={8}
            onPress={onClose}
            style={({ pressed }) => [styles.close, { backgroundColor: getThemeValue("colors.surface") }, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={18} color={getThemeValue("colors.muted")} />
          </Pressable>
        </View>
        {failed ? (
          <View style={styles.failed}>
            {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
            <Text
              allowFontScaling={fontScaling}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.centreText, { color: getThemeValue(errorTextColor) }, text("body", { size: 14 })]}
            >
              {errorText}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={retryLabel}
              onPress={retry}
              style={({ pressed }) => [styles.retry, { backgroundColor: accent }, pressed && styles.pressed]}
            >
              <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(retryTextColor) }, text("body", { size: 14, weight: "600" })]}>
                {retryLabel}
              </Text>
            </Pressable>
          </View>
        ) : (
          <WebView
            key={attempt}
            style={styles.fill}
            source={{ uri: url }}
            incognito
            // Other addresses (mail, phone) go to the phone's own apps.
            originWhitelist={["https://*"]}
            startInLoadingState
            renderLoading={() => (
              <ActivityIndicator
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={loadingLabel}
                style={StyleSheet.absoluteFill}
                color={accent}
              />
            )}
            onError={() => setFailed(true)}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { alignItems: "center", justifyContent: "center", paddingVertical: 16, paddingHorizontal: 56, borderBottomWidth: StyleSheet.hairlineWidth },
  close: {
    position: "absolute",
    right: 16,
    // Centred by the header (justifyContent: "center"). It was `top: "50%"` with a negative margin, which on
    // a phone resolved against the header's inner height and put the button above the sheet (fixed 2026-10-08).
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
  },
  failed: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  centreText: { textAlign: "center" },
  retry: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.7 },
});
