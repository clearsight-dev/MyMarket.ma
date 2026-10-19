import { CommonActions } from "@react-navigation/native";
import { LiveSessionProvider, viewerNameFor } from "@tiledev/sdk-apptile-live-selling";
import { useCustomer } from "@tiledev/sdk-shopify";
import type { ReactNode } from "react";
import { useBlockedNames } from "@/core/hooks/useBlockedNames";
import { navigationRef } from "@/navigation/navigationRef";

/**
 * Back to the Live screen for this show: the one already in the stack if there is one (the screens above
 * it close, the Cart included), else a new one. Never a second Live screen over the first: the engine
 * holds one room, and two players would fight over its one picture. Dispatched from outside the
 * navigator (the bubble, the session's `onPipRestore`), so it goes to whichever navigator holds the
 * Live route. The Live screen ends the bubble as it arrives.
 */
export function backToTheLiveShow(streamId: string | undefined) {
  if (!streamId || !navigationRef.isReady()) return;
  navigationRef.dispatch(CommonActions.navigate("Live", { streamId }, { pop: true }));
}

/**
 * The app's one live session (`LiveSessionProvider`, sdk-apptile-live-selling; decided 2026-10-05, Head
 * of Engineering: joined app-wide, as Freckled Poppy). Mounted in App.tsx above the navigator, inside
 * `AppLiveSellingProvider`, because Zego's engine holds exactly one room and several places show the
 * same show: the Live tab's card, the Live screen and the bubble. Each binds to the picture with the
 * SDK's `LiveVideoTarget`; none owns the room. Nothing is joined while no show is on air; while one is,
 * every open app is in its room (and counted as a viewer), silent until a surface shows it. Never a
 * rehearsal's room for a shopper who isn't on the team (the SDK's `hiddenShows`, src/core/providers/liveSelling.tsx).
 *
 * - **`viewerName`** is the signed-in shopper's name (Freckled Poppy's `LiveSessionHost`), passed as a
 *   prop so a name edited on Account reaches the room without a restart: the SDK's `viewerNameFor`,
 *   first and last name, else whichever of the two the account has. Never an email nor its part before
 *   the @ (sdk-apptile-live-selling 0.13.0, ENG-686; 0.12 still falls back to that part): the room
 *   shows it to everyone. Null with no name on the account, and the comment box asks once and saves the
 *   answer to it (`useLiveChat`); null when signed out, so a name the shopper typed on this phone stays
 *   in charge.
 * - **`blockedNames`**: the names nobody watching may go by, the show's team's (Settings › Live Room,
 *   Host and Moderator by default; `useBlockedNames`). The SDK treats one as no name, so the shopper is
 *   asked, and refuses to save one.
 * - **`onPipRestore`**: the phone's own picture-in-picture window, opened from the Live screen and then
 *   expanded (or, on iOS, left up when the shopper came back by the app's icon), comes back to the Live
 *   screen that's already open (`backToTheLiveShow`). A window opened from the bubble goes back to the
 *   bubble instead, which the SDK does itself without calling this ("Live picture-in-picture today").
 *
 * App-level: imported by App.tsx directly, not through the `@/core/providers` barrel tiles use.
 */
export function AppLiveSessionProvider({ children }: { children: ReactNode }) {
  const { customer } = useCustomer();
  const blockedNames = useBlockedNames();
  return (
    <LiveSessionProvider viewerName={viewerNameFor(customer)} blockedNames={blockedNames} onPipRestore={backToTheLiveShow}>
      {children}
    </LiveSessionProvider>
  );
}
