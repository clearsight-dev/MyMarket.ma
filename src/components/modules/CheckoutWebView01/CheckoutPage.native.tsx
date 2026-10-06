import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import { isOrderPlacedUrl, REPORT_ADDRESS_CHANGES_SCRIPT } from "@tiledev/sdk-shopify";
import { useTheme } from "@/core/providers";
import type { CheckoutPageProps } from "./shared";

/**
 * Shopify's checkout in a web view (react-native-webview), as production's Checkout screen: a cover in
 * the background colour with a spinner until the first page has loaded, the order noticed from the
 * page's address, and, new here, a message with Retry when the checkout can't load (production had
 * none, so a failure left a blank page).
 *
 * The order is placed when the address reaches one of the pages sdk-shopify's `isOrderPlacedUrl` knows:
 * the thank-you page (`/thank-you`, `/thank_you`), one-page checkout's `/confirmation`, or the order
 * status page (`/<shop id>/orders/<token>`). An order opened from the account menu a signed-in checkout
 * shows (`/account/orders/<id>`) is an old one and never counts. The SDK's
 * `REPORT_ADDRESS_CHANGES_SCRIPT` tells the tile each time the address changes.
 *
 * Cookies are shared with the app (`sharedCookiesEnabled`, iOS; `thirdPartyCookiesEnabled`, Android) as in
 * production, so the session that exists is visible to Shopify's scripts. The signed-in buyer comes
 * from the cart itself (its buyer identity), not from a cookie.
 */
export function CheckoutPage({
  url,
  onOrderPlaced,
  onNavigate,
  loadingLabel,
  errorText,
  retryLabel,
  backgroundColor,
  spinnerColor,
  messageColor,
  buttonColor,
  buttonTextColor,
}: CheckoutPageProps) {
  const { getThemeValue, text, fontScaling } = useTheme();
  const pageRef = useRef<WebView>(null);
  // Whether the web view has an earlier page of the checkout to go back to (Android's back goes there first).
  const canGoBackInPage = useRef(false);
  // The checkout whose order was already reported. The order-placed address arrives several times over
  // (a replaceState, a pushState, a couple of late "finished loading" events), and the order is one order.
  const orderReportedFor = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Each Retry draws a new web view, which loads the checkout from the start.
  const [attempt, setAttempt] = useState(0);

  // A new checkout starts clean: no error, nothing to go back to.
  useEffect(() => {
    setFailed(false);
    canGoBackInPage.current = false;
  }, [url]);

  // Android's back button goes back a page inside the checkout when it can (from payment to shipping,
  // say), and otherwise is left to the screen, which closes. Production closed the screen at once,
  // losing the shopper's place; going back in the page first is gentler.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBackInPage.current || !pageRef.current) return false;
      pageRef.current.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (failed && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorText);
  }, [failed, errorText]);

  /** Every address the checkout reports, from either channel: an order-placed page (`isOrderPlacedUrl`) means the order is placed. */
  const pageMovedTo = (address: string) => {
    onNavigate?.(address);
    if (!isOrderPlacedUrl(address) || orderReportedFor.current === url) return;
    orderReportedFor.current = url;
    onOrderPlaced(address);
  };

  // The web view's own channel: whole-page loads, and on Android history changes as well.
  const onNavigationStateChange = (event: WebViewNavigation) => {
    canGoBackInPage.current = event.canGoBack;
    pageMovedTo(event.url);
  };

  // The script's channel (REPORT_ADDRESS_CHANGES_SCRIPT): the same check, so a step reached only by
  // `pushState` or `replaceState` is seen too. Anything that isn't `{ url }` is ignored.
  const onMessage = (event: WebViewMessageEvent) => {
    let message: unknown;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (typeof message !== "object" || message === null || !("url" in message)) return;
    if (typeof message.url === "string" && message.url) pageMovedTo(message.url);
  };

  // The checkout's own page couldn't load (no connection, or Shopify answered with an error). The web
  // view reports these for the page itself, never for an image or script inside it.
  const showError = () => {
    canGoBackInPage.current = false;
    setFailed(true);
  };

  const retry = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };

  const background = getThemeValue(backgroundColor);

  if (failed) {
    return (
      <View style={styles.centred}>
        {/* An alert to screen readers; Android also announces it as it appears (the live region). */}
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.centreText, { color: getThemeValue(messageColor) }, text("body", { size: 14 })]}
        >
          {errorText}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
          onPress={retry}
          style={({ pressed }) => [styles.button, { backgroundColor: getThemeValue(buttonColor) }, pressed && styles.pressed]}
        >
          <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(buttonTextColor) }, text("body", { size: 14, weight: "600" })]}>
            {retryLabel}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <WebView
      key={attempt}
      ref={pageRef}
      style={styles.fill}
      source={{ uri: url }}
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      // The web view draws this until its first page has loaded: production's full cover, so the
      // shopper never sees a half-drawn checkout.
      startInLoadingState
      renderLoading={() => (
        <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: background }]}>
          <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={loadingLabel} color={getThemeValue(spinnerColor)} />
        </View>
      )}
      injectedJavaScript={REPORT_ADDRESS_CHANGES_SCRIPT}
      onNavigationStateChange={onNavigationStateChange}
      onMessage={onMessage}
      onError={showError}
      onHttpError={showError}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { alignItems: "center", justifyContent: "center" },
  centred: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  centreText: { textAlign: "center" },
  button: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.8 },
});
