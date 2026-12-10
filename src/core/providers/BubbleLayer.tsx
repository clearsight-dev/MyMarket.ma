import type { ReactNode } from "react";

/**
 * Android and web: the bubbles stay in the app's own view, as before. Only iOS has a layer above a native
 * sheet to put them in (BubbleLayer.ios.tsx); Checkout Kit's Android dialog covers them while it is open.
 */
export function BubbleLayer({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** Nothing to raise off iOS. */
export function raiseBubbleLayer() {}
