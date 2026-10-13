import { liveEngine } from "@tiledev/sdk-apptile-live-selling";
import { captureWarning } from "@/core/utils/log";

/**
 * An add to tell the live show's room about once it lands: the variant page's and quick add's
 * `announceToLiveRoom`, set only by the Live screen (`useLiveShop`). `lotNumber` is the lot's number
 * (the SDK's `sellId`), or null when the gateway hasn't issued one.
 */
export interface LiveRoomAnnouncement {
  lotNumber: string | null;
}

/**
 * Tells the room of the live show this phone is watching that the shopper put a product in their
 * cart: every phone in the room shows it as a cart chip ("Sold 104", or "Jane added …"), this one
 * included, as the room sends it back. **Only after the add landed** (Freckled Poppy's rule): a
 * refused add must not be announced, as the room reads the chip as "it is going".
 *
 * The SDK's own call (`liveEngine.sendCartAnnouncement`, which the session's
 * `actions.announceAddToCart` wraps), made here rather than through `useLiveSession()` so the variant
 * page and quick add can announce without reading the session, which they need for nothing else. (Until
 * "SDK move 2", 2026-10-06, a page that read the session was also drawn again on its clock; the session
 * no longer ticks.) The SDK has no other announce: this file only adds the app's error report and the
 * route param's type ("SDK move 5" kept it here). The phone is in one room at a time, the one the Live
 * screen holds (`holdStream`) while the variant page is over it; with no room (the show ended
 * meanwhile) nothing is sent. Never throws.
 */
export function announceAddToLiveRoom(productTitle: string, { lotNumber }: LiveRoomAnnouncement): void {
  void liveEngine.sendCartAnnouncement(productTitle, lotNumber).catch((error: unknown) => {
    captureWarning(error, { at: "announceAddToLiveRoom", productTitle, lotNumber });
  });
}
