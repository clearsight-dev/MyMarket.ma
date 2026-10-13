import { LiveVideoTarget, useLiveSession, type LivePipMode } from "@tiledev/sdk-apptile-live-selling";
import { Image } from "@tiledev/react-native-performant-image";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BubbleFrame } from "@/core/overlays/bubbleFrame";
import { useKeepScreenAwake } from "@/core/hooks/useKeepScreenAwake";
import { backToTheLiveShow } from "@/core/providers/liveSession";

/** Screen-reader words, Freckled Poppy's. */
const WORDS = {
  open: "Back to the live show",
  close: "Close the live show",
};

/**
 * The live show's floating bubble (Freckled Poppy's `LivePipBubble`, in the frame the replay's bubble
 * uses, `BubbleFrame`). An app overlay beside the navigator, not a tile, so it outlives the Live screen
 * that shrank the show. Shown while the session's picture is in the app's bubble (`pipMode` `inapp`):
 * the Live screen's back (while the show plays or waits for the host), picture-in-picture and cart
 * buttons put it there.
 *
 * - **The show's own picture**: the SDK's `LiveVideoTarget`, which claims the room's video while the
 *   bubble is up, at the shopper's own sound setting, over the show's poster.
 * - **A tap** goes back to the Live screen already open, or a new one (`backToTheLiveShow`), which ends
 *   the bubble as it arrives. **✕** stops the show and lets the session follow whatever is on air again.
 *   The show ending closes it (the session leaves `inapp` itself).
 * - **The screen stays on** while it shows, under its own hold (`useKeepScreenAwake`'s tag).
 * - **One shrunk show at a time**: the Live screen stops a replay's bubble as it opens, and the Replay
 *   screen this one.
 * - **The phone's own floating window** (`pipMode` `system`, phase 6: "Live picture-in-picture today").
 *   Putting the app away with the bubble up hands the show to it (the SDK arms it while the bubble shows
 *   a playing show), and coming back puts it in the bubble again (the SDK's rule).
 *   - **iOS** draws that window itself. When it came from the bubble, the bubble stays drawn behind it,
 *     its video view still bound, so coming back finds the same picture with no new binding and no
 *     black frame. When it came from the Live screen, nothing is drawn here.
 *   - **Android**'s window is the app, scaled down, so the picture fills it here, over the show's
 *     poster (Freckled Poppy's), whichever surface it came from.
 */
export function LiveBubble() {
  const { pipMode, status, stream, actions } = useLiveSession();

  // Where the picture was before the phone's window took it: the bubble (`inapp`) or the Live screen
  // (`none`). Kept from the last render outside the window, and updated during the render rather than in
  // an effect: an effect would leave the window's first render with the wrong answer, and on iOS that
  // render would take the bubble's video view down.
  const [lastPlaceOutsideTheWindow, setLastPlaceOutsideTheWindow] = useState<LivePipMode>(pipMode);
  if (pipMode !== "system" && pipMode !== lastPlaceOutsideTheWindow) setLastPlaceOutsideTheWindow(pipMode);
  const windowCameFromTheBubble = pipMode === "system" && lastPlaceOutsideTheWindow === "inapp";

  // Android's window is the app itself: the picture fills it.
  const fillsAndroidWindow = pipMode === "system" && Platform.OS === "android";
  // The session leaves `inapp` itself when the show ends; `status` covers the moment in between.
  const showIsUp = status !== "ended" && status !== "error";
  const bubbleShown = showIsUp && !fillsAndroidWindow && (pipMode === "inapp" || windowCameFromTheBubble);
  useKeepScreenAwake(bubbleShown || fillsAndroidWindow, "live-bubble");

  const posterUrl = stream?.thumbnailUrl ?? null;
  if (fillsAndroidWindow) {
    return (
      <View pointerEvents="none" style={styles.systemWindow}>
        {/* Under the picture, as in the bubble: a moment without frames shows the show, not black. */}
        {posterUrl ? <Image source={{ uri: posterUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" transition={0} /> : null}
        <LiveVideoTarget active style={styles.video} />
      </View>
    );
  }
  if (!bubbleShown) return null;

  const streamId = stream?.streamingId;
  return (
    <BubbleFrame
      posterUrl={posterUrl}
      onOpen={() => backToTheLiveShow(streamId)}
      onClose={() => {
        // Stopped outright, not handed back: without `stopVideo` the room plays on with no surface.
        actions.exitPip({ stopVideo: true });
        actions.releaseStream();
      }}
      openLabel={WORDS.open}
      closeLabel={WORDS.close}
    >
      {/* No `muted`: the shopper is still watching, so the bubble plays their own sound setting. */}
      <LiveVideoTarget active style={styles.video} />
    </BubbleFrame>
  );
}

const styles = StyleSheet.create({
  video: { ...StyleSheet.absoluteFillObject },
  /** Fills the app, which is the picture-in-picture window on Android. Black around a picture that doesn't fit. */
  systemWindow: { ...StyleSheet.absoluteFillObject, backgroundColor: "#000000", zIndex: 200 },
});
