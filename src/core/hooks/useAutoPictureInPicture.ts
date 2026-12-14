import { useEffect, useState } from "react";

import { REARM_AT_MS } from "@/core/services/preRecorded/systemWindow";

/**
 * Whether this surface asks the phone to take its picture into a window when the app is put away:
 * `startsPictureInPictureAutomatically` for its `VideoView` (see `systemWindow.ts`). Said again across the
 * hand-over between the screen and the bubble.
 *
 * @param enabled This surface draws the show now and it is on air.
 */
export function useAutoPictureInPicture(enabled: boolean): boolean {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setArmed(false);
      return;
    }
    let frame: ReturnType<typeof requestAnimationFrame> | undefined;
    const sayItAgain = () => {
      setArmed(false);
      frame = requestAnimationFrame(() => setArmed(true));
    };
    sayItAgain();
    const timers = REARM_AT_MS.map((delay) => setTimeout(sayItAgain, delay));
    return () => {
      timers.forEach(clearTimeout);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [enabled]);

  return armed;
}
