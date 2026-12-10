import type { ReactNode } from "react";
import { requireOptionalNativeModule } from "expo-modules-core";
import { FullWindowOverlay } from "react-native-screens";

/** The app's own native helper (modules/bubble-layer), in every iOS build since 2026-12-10. */
const nativeLayer = requireOptionalNativeModule<{ raise(): void }>("BubbleLayer");

/**
 * The live and replay bubbles' layer on iOS (2026-12-10): react-native-screens' FullWindowOverlay, a view
 * of its own straight on the window, over every screen. Shopify's Checkout Kit opens its sheet over the
 * app, which covered the bubble in the app's own view; from this layer the bubble can be put back above
 * the sheet (`raiseBubbleLayer`), so the show stays on screen while the shopper checks out.
 *
 * The layer takes touches only on what it holds (the bubble), so everything under it works as before.
 * VoiceOver reads the rest of the screen too: the overlay's "modal" switch is off.
 */
export function BubbleLayer({ children }: { children: ReactNode }) {
  return <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{children}</FullWindowOverlay>;
}

/**
 * Puts the bubbles' layer in front of a sheet just presented over the app. A sheet presented later than
 * the layer is in front of it; the native helper moves the layer back in front over the next second.
 * A build without the helper (an OTA onto an older build) does nothing: the sheet covers the bubble.
 */
export function raiseBubbleLayer() {
  nativeLayer?.raise();
}
