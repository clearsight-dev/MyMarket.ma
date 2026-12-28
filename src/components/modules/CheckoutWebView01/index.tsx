import type { TColor, TSpacing, TText } from "@tiledev/types";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { CheckoutPage } from "./CheckoutPage";
import { DEFAULTS } from "./shared";

export interface CheckoutWebView01Props {
  llPath?: string;
  /** The page shows something else in its place: nothing renders, and Android's back button is left to the page. */
  hidden?: boolean;
  /**
   * Shopify's checkout for the cart (the cart's `checkoutUrl`). None, or a cart
   * with nothing in it: the empty message instead.
   */
  url: string | null;
  /** On a phone: Shopify's Checkout Kit sheet (the default), or `false` for Shopify's checkout page in a web view under the header. */
  checkoutKit?: boolean;
  /**
   * Checkout Kit says the order is placed (its `completed` event). Called once per checkout, with the
   * checkout's address, after the tile has closed the sheet. Never on web, where the checkout opens in a
   * new tab the preview can't watch.
   */
  onOrderPlaced: (url: string) => void;
  /** Every address the checkout moves to, for the page's log. Checkout Kit reports none, so only the web view did (until 2026-12-10). */
  onNavigate?: (url: string) => void;
  /**
   * The shopper closed Checkout Kit's sheet without ordering (swipe down, its ✕, Android's back): the
   * page goes back. Without it, the tile stays with an Open Checkout button (`openLabel`).
   */
  onClose?: () => void;
  /**
   * Checkout Kit's sheet was just put up over the app, each time it is (Retry and Open Checkout put it up
   * again): the Checkout page puts the show's bubble back above it (src/core/providers/BubbleLayer).
   */
  onPresented?: () => void;

  emptyText?: TText;
  /** For screen readers: the spinner while the checkout loads. */
  loadingLabel?: TText;
  /** When the checkout can't load, above its Retry. */
  errorText?: TText;
  retryLabel?: TText;
  /** Web preview only: in place of the checkout, above the button that opens it in a new tab. */
  previewMessage?: TText;
  /** The web preview's button that opens the checkout in a new tab; on a phone, the one that opens a closed checkout again (a page with no `onClose`). */
  openLabel?: TText;

  /** Behind the checkout, the cover while it loads, and the messages. Default: the theme's background. */
  backgroundColor?: TColor;
  /** Default: the theme's primary. */
  spinnerColor?: TColor;
  /** The empty, error and preview messages. Default: grey, #707070. */
  messageColor?: TColor;
  /** The Retry button, and the web preview's button. Default: the theme's primary. */
  buttonColor?: TColor;
  /** Default: the theme's onPrimary. */
  buttonTextColor?: TColor;
  /** Padding and margin. Default: none, so the checkout runs edge to edge. */
  spacing?: TSpacing;
}

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing, side by side. A side left empty stays 0, and so does one that isn't a number of 0
 * or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined): TSpacing {
  const merged: TSpacing = {};
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

/** The PM's words, or the default when they're empty or not words at all. */
const textOr = (words: unknown, fallback: string) => (typeof words === "string" && words ? words : fallback);

/**
 * Shopify's hosted checkout inside the app: the Checkout page's body, under its header. Shopify takes
 * the payment, shipping and taxes; the tile opens Shopify's Checkout Kit over the page and tells the
 * page when the order is placed, so the page can clear the cart and show its own confirmation, or when
 * the shopper closed it. With no checkout to show, it says the cart is empty.
 *
 * Native gets `CheckoutPage.native.tsx` (Checkout Kit, or a react-native-webview page with
 * `checkoutKit={false}`). Web (the Tile preview, a browser) has no Checkout Kit: it shows a short message and a button
 * that opens the checkout in a new tab, as OrderStatus01 does, and a placed order can't be noticed there.
 */
export default function CheckoutWebView01({
  hidden = false,
  url,
  checkoutKit = true,
  onOrderPlaced,
  onNavigate,
  onClose,
  onPresented,
  emptyText,
  loadingLabel,
  errorText,
  retryLabel,
  previewMessage,
  openLabel,
  backgroundColor,
  spinnerColor,
  messageColor,
  buttonColor,
  buttonTextColor,
  spacing,
}: CheckoutWebView01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (hidden) return null;

  const checkoutAddress = typeof url === "string" && url.trim() ? url : null;
  // Each colour with the tile's own default; the checkout page draws them as they are.
  const colours = {
    background: getThemeValue(backgroundColor, "colors.background"),
    spinner: getThemeValue(spinnerColor, "colors.primary"),
    message: getThemeValue(messageColor, "#707070"),
    button: getThemeValue(buttonColor, "colors.primary"),
    buttonText: getThemeValue(buttonTextColor, "colors.onPrimary"),
  };
  const frame = [styles.fill, { backgroundColor: colours.background }, spacingStyle(spacing)];
  const message = [styles.centreText, { color: colours.message }, text("body", { size: 14 })];

  if (!checkoutAddress) {
    return (
      <View style={frame}>
        <View style={styles.centred}>
          <Text allowFontScaling={fontScaling} style={message}>
            {textOr(emptyText, DEFAULTS.emptyText)}
          </Text>
        </View>
      </View>
    );
  }

  if (Platform.OS === "web") {
    const openWords = textOr(openLabel, DEFAULTS.openLabel);
    return (
      <View style={frame}>
        <View style={styles.centred}>
          <Text allowFontScaling={fontScaling} style={[message, text("body", { size: 14, lineHeight: 21 })]}>
            {textOr(previewMessage, DEFAULTS.previewMessage)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={openWords}
            // A browser can't hold a web view: the checkout opens in a new tab.
            onPress={() => void Linking.openURL(checkoutAddress).catch(() => undefined)}
            style={({ pressed }) => [styles.button, { backgroundColor: colours.button }, pressed && styles.pressed]}
          >
            <Text allowFontScaling={fontScaling} style={[{ color: colours.buttonText }, text("body", { size: 14, weight: "600" })]}>
              {openWords}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={frame}>
      <CheckoutPage
        url={checkoutAddress}
        checkoutKit={checkoutKit}
        onOrderPlaced={onOrderPlaced}
        onNavigate={onNavigate}
        onClose={onClose}
        onPresented={onPresented}
        loadingLabel={textOr(loadingLabel, DEFAULTS.loadingLabel)}
        errorText={textOr(errorText, DEFAULTS.errorText)}
        retryLabel={textOr(retryLabel, DEFAULTS.retryLabel)}
        openLabel={textOr(openLabel, DEFAULTS.openLabel)}
        backgroundColor={colours.background}
        spinnerColor={colours.spinner}
        messageColor={colours.message}
        buttonColor={colours.button}
        buttonTextColor={colours.buttonText}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Production's empty state: centred, 24 from every edge.
  centred: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  centreText: { textAlign: "center" },
  button: { borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  pressed: { opacity: 0.8 },
});
