import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect } from "react";
import { captureWarning } from "@/core/utils/log";

/**
 * Keeps the phone's screen on while `active` is true (Freckled Poppy's `useKeepScreenAwake`): a live
 * show runs for an hour and is watched without a touch, so the phone's idle timer would put it to sleep
 * mid-show.
 *
 * - **Driven by a condition, not by the screen being mounted** (expo-keep-awake's own `useKeepAwake`):
 *   the Live screen stays mounted under the Cart and the variant page, where it has no claim on the
 *   screen.
 * - **One `tag` per caller.** expo-keep-awake releases by tag, so the Live screen and the live bubble
 *   holding the same tag would release each other's hold as the show moves between them.
 * - The release waits for the hold to have been taken: both cross to native, and a condition that turns
 *   off as soon as it turned on would otherwise release a hold not yet made, leaving it on for good.
 */
export function useKeepScreenAwake(active: boolean, tag: string): void {
  useEffect(() => {
    if (!active) return;
    const holding = activateKeepAwakeAsync(tag);
    holding.catch((error: unknown) => captureWarning(error, { at: "useKeepScreenAwake.activate", tag }));
    return () => {
      holding
        .then(() => deactivateKeepAwake(tag))
        .catch((error: unknown) => captureWarning(error, { at: "useKeepScreenAwake.deactivate", tag }));
    };
  }, [active, tag]);
}
