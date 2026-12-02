import { useEffect } from "react";
import { InteractionManager } from "@/core/afterInteractions";
import { askForTracking } from "@/core/services/trackingPermission";

/**
 * The permission questions at launch, in their order: the App Tracking Transparency question first,
 * started here once the first screen is drawn; push second, by `TileNotificationProvider`, whose
 * `onesignal.init()` waits for the tracking answer (`waitForTrackingAnswer`). iOS shows one system alert
 * at a time, and drops a request made while the app isn't on screen, so the tracking question waits for
 * the first frame and then asks in rounds until iOS shows it (`trackingPermission.ts`; docs/ARCHITECTURE.md
 * §8.2, "Launch permissions").
 *
 * Renders nothing. Mounted once in App.tsx, near the top, so it doesn't wait for the Live Layer or the
 * store to load. Not an AppState listener: at launch `AppState.currentState` can say "inactive" while
 * the app is active, with no "change" event to follow, so "after the first frame" is the signal instead.
 */

/**
 * A moment after the first frame, before the question: the shopper sees the store first, and the launch's
 * own moments of not being active (the splash closing, the first render) are over.
 */
const PAUSE_AFTER_FIRST_FRAME_MS = 1_500;

export function LaunchPermissions() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Once the first render's work is done. React Native 0.81 turns InteractionManager off by default
    // (`disableInteractionManager`): this no longer waits for animations, so nothing on screen can hold
    // the question back, and the pause is what gives the app time to be on screen. Asked once per
    // launch, however often this mounts.
    const task = InteractionManager.runAfterInteractions(() => {
      timer = setTimeout(askForTracking, PAUSE_AFTER_FIRST_FRAME_MS);
    });
    return () => {
      task.cancel();
      if (timer) clearTimeout(timer);
    };
  }, []);
  return null;
}
