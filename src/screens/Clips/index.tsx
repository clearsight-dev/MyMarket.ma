import { useRoute, type RouteProp } from "@react-navigation/native";
import { StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClipReel01, ReplayHeader01, type ClipReel01Props, type ReplayHeader01Props } from "@/components/modules";
import { useClipsPage } from "@/core/hooks/useClipsPage";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useLLGroup } from "@/core/providers";

// Typed here, not from @/navigation: the navigator imports this screen (§9).
type ClipsRoute = RouteProp<{ Clips: { clipId?: string } | undefined }, "Clips">;

// Live Layer defaults, one per tile instance (`clips.tile<N>`; tile1–8 were the old Clips tab's, never reused).
// Over the reel: close and the cart. The reel has its own sound button, and clips have no picture-in-picture.
const HEADER: ReplayHeader01Props = { showTitle: false, showMute: false, showPip: false };
const REEL: ClipReel01Props = {};

/**
 * The clips reel (2026-10-18): every recent shoppable clip, full screen, opened on the one a shopper
 * tapped in a rail of clips (`ClipsRail01`, route param `clipId`). The bar over it closes the page and
 * opens the cart. Wiring is `useClipsPage`. Light status bar glyphs over the video.
 */
export default function Clips() {
  const insets = useSafeAreaInsets();
  const { params } = useRoute<ClipsRoute>();
  const page = useClipsPage();

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const commonButtons = useCommonButtons();

  const header = useLLGroup(["clips", "tile9"], HEADER, commonButtons.headers);
  const reel = useLLGroup(["clips", "tile10"], REEL);

  return (
    <View style={styles.root}>
      {page.isFocused && <StatusBar barStyle="light-content" />}
      <ClipReel01 llPath="clips.tile10" {...reel} {...page.reel} firstClipId={params?.clipId} />
      {/* Over the video rather than above it, so the video runs full-bleed behind it. */}
      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top }]}>
        <ReplayHeader01 llPath="clips.tile9" {...header} {...page.header} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
});
