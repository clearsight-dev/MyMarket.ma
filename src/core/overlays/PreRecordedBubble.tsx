import { BubbleFrame } from "@tiledev/sdk-apptile-live-selling";
import { VideoView } from "expo-video";
import { StyleSheet } from "react-native";

import { useAutoPictureInPicture } from "@/core/hooks/useAutoPictureInPicture";
import { usePreRecordedPlayer } from "@/core/providers/PreRecordedPlayerProvider";

/** Screen-reader words, as the live show's bubble. */
const WORDS = {
  open: "Back to the live show",
  close: "Close the live show",
};

export interface PreRecordedBubbleProps {
  /** A tap: back to the show's Pre Record Live screen (the one in the stack, never a second). */
  onOpen: (streamingId: string) => void;
  /** Behind the ✕ and the expand mark: as the other bubbles'. */
  chipColor?: string;
}

/**
 * A pre-recorded show's floating bubble (docs/pre-recorded-live.md), on the SDK's `BubbleFrame` as the
 * replay's and the live show's are. Shown while the show is in the bubble (`usePreRecordedPlayer().bubbleShown`):
 * Pre Record Live's picture-in-picture button, back, the cart or Checkout put it there. It plays the same
 * player at the same shared moment. A tap goes back to the show, which closes the bubble as it arrives;
 * ✕ stops the show. Put away with the show in the bubble, the phone takes it into its own window.
 */
export function PreRecordedBubble({ onOpen, chipColor }: PreRecordedBubbleProps) {
  const { show, bubbleShown, playback, stop, noteSystemWindow } = usePreRecordedPlayer();
  const startsPictureInPictureAutomatically = useAutoPictureInPicture(bubbleShown && !!show);
  if (!bubbleShown || !show) return null;
  const streamingId = show.streamingId;
  return (
    <BubbleFrame
      posterUrl={show.posterUrl}
      onOpen={() => onOpen(streamingId)}
      onClose={stop}
      openLabel={WORDS.open}
      closeLabel={WORDS.close}
      chipColor={chipColor}
    >
      <VideoView
        testID="pre-recorded-bubble-video"
        player={playback.player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture
        startsPictureInPictureAutomatically={startsPictureInPictureAutomatically}
        onPictureInPictureStart={() => noteSystemWindow(true)}
        onPictureInPictureStop={() => noteSystemWindow(false)}
      />
    </BubbleFrame>
  );
}

const styles = StyleSheet.create({
  // A width and height, not just the edges: on web the video is an element that otherwise keeps its own size.
  video: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
});
