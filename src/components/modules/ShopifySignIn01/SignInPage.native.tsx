import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { useTheme } from "@/core/providers";
import type { ShopifySignIn01Props } from "./index";
import { DEFAULTS } from "./shared";

export default function SignInPage({
  url,
  isCallback,
  callbackScheme,
  onCallback,
  onClose,
  topInset = 0,
  title = DEFAULTS.title,
  closeLabel,
  networkErrorText = DEFAULTS.networkErrorText,
  pageLoadingLabel,
  finishingSignInLabel,
  backgroundColor = "colors.background",
  titleColor = "colors.text",
  errorColor = "colors.destructive",
  spinnerColor = "colors.primary",
  titleTypography,
}: Omit<ShopifySignIn01Props, "hidden">) {
  const { getThemeValue, text, fontScaling } = useTheme();
  // Screen-reader labels the PM emptied fall back to their defaults: every control and spinner has a name.
  const closeButtonName = closeLabel || DEFAULTS.closeLabel;
  const pageLoadingName = pageLoadingLabel || DEFAULTS.pageLoadingLabel;
  const finishingSignInName = finishingSignInLabel || DEFAULTS.finishingSignInLabel;
  const [finishing, setFinishing] = useState(false);
  const [offline, setOffline] = useState(false);

  // A new sign-in page (a new attempt) starts clean: no spinner, no error. Each opening of the Sign In
  // page mounts this afresh as well.
  useEffect(() => {
    setFinishing(false);
    setOffline(false);
  }, [url]);

  // Android's back button closes the page, as the close button does. A Modal offered this as
  // `onRequestClose`; on a page the tile asks for it while it's on screen. Its handler runs before the
  // navigator's own back, so the page's `onClose` is what runs. Without `onClose`, back stays the
  // navigator's.
  useEffect(() => {
    if (!onClose) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (offline && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(networkErrorText);
  }, [offline, networkErrorText]);

  const onShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    if (!isCallback?.(request.url)) return true;
    // Shopify is redirecting back with the code: stop here and let the Sign In page finish signing in.
    setFinishing(true);
    setOffline(false);
    Promise.resolve(onCallback?.(request.url))
      .catch(() => setOffline(true))
      .finally(() => setFinishing(false));
    return false;
  };

  const colors = {
    lightBackground: getThemeValue("colors.surface"),
    secondaryText: getThemeValue("colors.muted"),
  };

  return (
    <View style={[styles.fill, { backgroundColor: getThemeValue(backgroundColor), paddingTop: topInset }]}>
      <View style={[styles.header, { borderBottomColor: getThemeValue("colors.border") }]}>
        <Text allowFontScaling={fontScaling} accessibilityRole="header" style={[{ color: getThemeValue(titleColor) }, text("heading", { size: 17.5, weight: "600" }, titleTypography)]}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeButtonName}
          hitSlop={8}
          onPress={onClose}
          style={({ pressed }) => [styles.close, { backgroundColor: colors.lightBackground }, pressed && styles.pressed]}
        >
          <Ionicons name="close" size={18} color={colors.secondaryText} />
        </Pressable>
      </View>
      {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
      {offline ? (
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.error, { color: getThemeValue(errorColor) }, text("body", { size: 13 })]}
        >
          {networkErrorText}
        </Text>
      ) : null}
      {url && !finishing && !offline ? (
        <WebView
          style={styles.fill}
          source={{ uri: url }}
          incognito
          // Without the redirect's scheme here, react-native-webview hands that URL to the OS as a
          // deep link instead of asking onShouldStartLoadWithRequest.
          originWhitelist={callbackScheme ? ["https://*", `${callbackScheme}://*`] : ["https://*"]}
          onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
          startInLoadingState
          renderLoading={() => (
            <ActivityIndicator
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={pageLoadingName}
              style={StyleSheet.absoluteFill}
              color={getThemeValue(spinnerColor)}
            />
          )}
        />
      ) : null}
      {finishing ? (
        <ActivityIndicator
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={finishingSignInName}
          style={styles.fill}
          color={getThemeValue(spinnerColor)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { alignItems: "center", justifyContent: "center", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth },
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
  error: { padding: 16, textAlign: "center" },
  pressed: { opacity: 0.7 },
});
