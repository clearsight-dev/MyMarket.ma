import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useShopifyCheckoutSheet, type CheckoutException } from "@shopify/checkout-sheet-kit";
import { useTheme } from "@/core/providers";
import type { CheckoutPageProps } from "./shared";

/** What the checkout is doing: open in Shopify's sheet, closed by the shopper, or failed to load. */
type SheetState = "open" | "closed" | "failed";

/**
 * Shopify's checkout in Shopify's Checkout Kit (`@shopify/checkout-sheet-kit`, 2026-12-10, in place of
 * the react-native-webview page): Shopify's own sheet on iOS and its own dialog on Android, over the
 * page, with Apple Pay, Shop Pay and the rest working as they do in a browser. App.tsx holds Checkout
 * Kit's provider (src/core/providers/CheckoutSheetProvider).
 *
 * - **While the sheet is open**, the page underneath shows the cover in the background colour with a
 *   spinner, as the web view did while its first page loaded. Each time the sheet goes up the tile says
 *   so (`onPresented`), so the page can put the show's bubble back above it.
 * - **The order is placed** when Checkout Kit says so (`completed`). The tile closes the sheet itself
 *   and tells the page once, with the checkout's address, so the page can show its own confirmation.
 *   No address watching: Checkout Kit knows the order landed.
 * - **The shopper closes the sheet** without ordering (swipe down, ✕, Android's back): `onClose`, and
 *   the page goes back. A page that passes none keeps the tile with an Open Checkout button.
 * - **The checkout can't load**: an error Checkout Kit can recover from it recovers from itself (its
 *   fallback page); any other closes the sheet and shows the message with Retry, which opens it again.
 * - **The tile goes away while the sheet is open** (the cart emptied when a reservation ran out, so
 *   there's nothing to check out): the sheet closes with it.
 *
 * The signed-in buyer comes from the cart itself (its buyer identity), as before.
 */
export function CheckoutKitPage({
  url,
  onOrderPlaced,
  onClose,
  onPresented,
  loadingLabel,
  errorText,
  retryLabel,
  openLabel,
  backgroundColor,
  spinnerColor,
  messageColor,
  buttonColor,
  buttonTextColor,
}: Omit<CheckoutPageProps, "checkoutKit">) {
  const { text, fontScaling } = useTheme();
  const sheet = useShopifyCheckoutSheet();
  const [state, setState] = useState<SheetState>("open");
  // Each Retry or Open Checkout presents the checkout again.
  const [attempt, setAttempt] = useState(0);
  // The checkout whose order was already reported: Checkout Kit's `completed` is one order.
  const orderReportedFor = useRef<string | null>(null);
  // The newest props, for the sheet's events, which outlive a render.
  const latest = useRef({ url, onOrderPlaced, onClose, onPresented });
  latest.current = { url, onOrderPlaced, onClose, onPresented };

  // A new checkout (an auction win's, after the cart's) starts open.
  useEffect(() => {
    setState("open");
  }, [url]);

  useEffect(() => {
    if (state !== "open") return;
    // Whether the sheet is up, and whether a close is the tile's own (after the order, an error, or
    // leaving) rather than the shopper's.
    let presented = true;
    let closingItself = false;
    const close = () => {
      presented = false;
      closingItself = true;
      sheet.dismiss();
    };
    const subscriptions = [
      sheet.addEventListener("completed", () => {
        const { url: placedUrl, onOrderPlaced: placed } = latest.current;
        close();
        if (orderReportedFor.current === placedUrl) return;
        orderReportedFor.current = placedUrl;
        placed(placedUrl);
      }),
      sheet.addEventListener("close", () => {
        presented = false;
        if (closingItself || orderReportedFor.current === latest.current.url) return;
        if (latest.current.onClose) latest.current.onClose();
        else setState("closed");
      }),
      sheet.addEventListener("error", (error: CheckoutException) => {
        if (error.recoverable) return;
        close();
        setState("failed");
      }),
    ];
    sheet.present(url);
    latest.current.onPresented?.();
    return () => {
      for (const subscription of subscriptions) subscription?.remove();
      if (presented) close();
    };
  }, [sheet, url, attempt, state]);

  // Android reads the message out through its live region; iOS has no live regions, and React Native
  // gives the alert role no meaning there, so VoiceOver is told directly.
  useEffect(() => {
    if (state === "failed" && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(errorText);
  }, [state, errorText]);

  const openAgain = () => {
    setState("open");
    setAttempt((count) => count + 1);
  };

  if (state === "open") {
    return (
      <View style={[styles.fill, styles.cover, { backgroundColor }]}>
        <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel={loadingLabel} color={spinnerColor} />
      </View>
    );
  }

  const failed = state === "failed";
  const buttonWords = failed ? retryLabel : openLabel;
  return (
    <View style={styles.centred}>
      {failed && (
        // An alert to screen readers; Android also announces it as it appears (the live region).
        <Text
          allowFontScaling={fontScaling}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[styles.centreText, { color: messageColor }, text("body", { size: 14 })]}
        >
          {errorText}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonWords}
        onPress={openAgain}
        style={({ pressed }) => [styles.button, { backgroundColor: buttonColor }, pressed && styles.pressed]}
      >
        <Text allowFontScaling={fontScaling} style={[{ color: buttonTextColor }, text("body", { size: 14, weight: "600" })]}>
          {buttonWords}
        </Text>
      </Pressable>
    </View>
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
