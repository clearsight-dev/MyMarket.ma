import { useReplayPage } from "@tiledev/sdk-apptile-live-selling";
import { StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  EmptyState01,
  ReplayComments01,
  ReplayControls01,
  ReplayHeader01,
  ReplayNowCard01,
  ReplayPlayer01,
  ReplayShopBar01,
  type EmptyState01Props,
  type ReplayComments01Props,
  type ReplayControls01Props,
  type ReplayHeader01Props,
  type ReplayNowCard01Props,
  type ReplayPlayer01Props,
  type ReplayShopBar01Props,
} from "@/components/modules";
import { APP_NAME } from "@/config";
import { useAppSettings, useLLGroup, useTheme } from "@/core/providers";

// Live Layer defaults, one per tile instance (`replay.tile<N>`), in old Amore's words (its `replay.*` keys).
const PLAYER: ReplayPlayer01Props = {};
const HEADER: ReplayHeader01Props = {};
const CONTROLS: ReplayControls01Props = {};
const NOW_CARD: ReplayNowCard01Props = { buyLabel: "Buy" };
// The host's comments read as the store talking (old Amore's `hostName`, its store's name).
const COMMENTS: ReplayComments01Props = { hostName: APP_NAME };
const SHOP_BAR: ReplayShopBar01Props = { barLabel: "Shop this show", sheetTitle: "All Products", onScreenLabel: "ON SCREEN" };
const MISSING: EmptyState01Props = {
  icon: "videocam-off-outline",
  title: "This show has ended",
  message: "There's no recording to watch right now. Have a look at what else is on.",
  actionLabel: "Keep Shopping",
};

/**
 * Replay (old Amore's): a recorded live show full screen, the store's other recordings a swipe up or
 * down away. Over the video, at rest while the picture moves: the header (close, title, sound,
 * picture-in-picture and the cart, the old app's) at the top; at the bottom the chat, the playback
 * controls, the product on screen and "Shop this show". Picture-in-picture and the cart shrink the show
 * into the app's floating bubble (an app overlay, not a tile: `ReplayBubble` in App.tsx).
 * Products open the variant page over the show, and every add from there is credited to the recording.
 * "This show has ended" takes the player's place when there is no recording to play. Opened by
 * `feedId` (a Live tab card, `replays/:feedId`) or `streamId` (a push). Wiring is `useReplayPage`.
 */
export default function Replay() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const page = useReplayPage();

  // The Settings panel's app-wide values: each tile's default for these words, icons and photos.
  const app = useAppSettings();

  const player = useLLGroup(["replay", "tile1"], PLAYER);
  const header = useLLGroup(["replay", "tile2"], HEADER, { cartIcon: app.buttons.cartIcon });
  const controls = useLLGroup(["replay", "tile3"], CONTROLS);
  const nowCard = useLLGroup(["replay", "tile4"], NOW_CARD, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageFit: app.productPhotos.fit,
  });
  const comments = useLLGroup(["replay", "tile5"], COMMENTS);
  const shopBar = useLLGroup(["replay", "tile6"], SHOP_BAR, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    showQuickAdd: app.buttons.allowQuickAdd,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const missing = useLLGroup(["replay", "tile7"], MISSING);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {page.darkBehindStatusBar && <StatusBar barStyle="light-content" />}
      {/* The video fills the screen; the tiles below sit over it. */}
      <ReplayPlayer01 llPath="replay.tile1" {...player} {...page.player} />
      <EmptyState01 llPath="replay.tile7" {...missing} {...page.missing} />
      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top }]}>
        <ReplayHeader01 llPath="replay.tile2" {...header} {...page.header} />
      </View>
      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: insets.bottom + 8 }]}>
        <ReplayComments01 llPath="replay.tile5" {...comments} {...page.comments} />
        <ReplayControls01 llPath="replay.tile3" {...controls} {...page.controls} />
        <ReplayNowCard01 llPath="replay.tile4" {...nowCard} {...page.nowCard} />
        <ReplayShopBar01 llPath="replay.tile6" {...shopBar} {...page.shopBar} bottomInset={insets.bottom} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0, gap: 10 },
});
