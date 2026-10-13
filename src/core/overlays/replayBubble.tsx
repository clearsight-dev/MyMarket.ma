import { CommonActions } from "@react-navigation/native";
import { VideoView } from "expo-video";
import { StyleSheet } from "react-native";
import { BubbleFrame } from "@/core/overlays/bubbleFrame";
import { useReplayPlayer } from "@/core/providers/replayPlayer";
import { navigationRef } from "@/navigation/navigationRef";

/** Screen-reader words, production Amber's. */
const WORDS = {
  open: "Back to the replay",
  close: "Close the replay",
};

/**
 * Back to the Replay screen for this recording: the one already in the stack if there is one (the
 * screens above it close), else a new one. Never a second Replay screen over the first, which
 * production's plain `navigate` pushed (the audit's L4). Dispatched from outside the navigator, so it
 * goes to whichever navigator holds the Replay route.
 */
function backToTheRecording(recordingId: string) {
  if (!navigationRef.isReady()) return;
  navigationRef.dispatch(CommonActions.navigate("Replay", { feedId: recordingId }, { pop: true }));
}

/**
 * The replay's floating bubble (production Amber's `ReplayPipBubble`, rebuilt; decided 2026-10-05, Head
 * of Engineering). An app overlay beside the navigator, not a tile: it belongs to no screen and stays
 * over every one. Shown while the recording is in the bubble (`useReplayPlayer().bubbleShown`): the
 * Replay screen's picture-in-picture or cart button put it there. It plays the same player at the same
 * moment, with the same sound setting.
 *
 * The frame (drag and snap, the poster, ✕ and the expand mark) is `BubbleFrame`, shared with the live
 * show's bubble (`LiveBubble`). Here: **a tap** goes back to the recording's Replay screen, which closes
 * the bubble as it arrives; **✕** stops the video and closes the bubble.
 */
export function ReplayBubble() {
  const { recording, bubbleShown, player, stop, markVideoReady } = useReplayPlayer();
  if (!bubbleShown || !recording) return null;
  const recordingId = recording.id;
  return (
    <BubbleFrame
      posterUrl={recording.thumbnailUrl}
      onOpen={() => backToTheRecording(recordingId)}
      onClose={stop}
      openLabel={WORDS.open}
      closeLabel={WORDS.close}
    >
      <VideoView
        player={player}
        // A width and height, not just the edges: on web the video is an element that otherwise keeps its own size.
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
        onFirstFrameRender={markVideoReady}
      />
    </BubbleFrame>
  );
}

const styles = StyleSheet.create({
  video: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});
