import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import { useReplayPage } from "@tiledev/sdk-apptile-live-selling";
import { useEffect, useState } from "react";
import { Platform, StatusBar, StyleSheet, View } from "react-native";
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
import { useStopsPreRecordedShow } from "@/core/hooks/useStopsPreRecordedShow";
import { APP_INFO, useAppSettings, useLLGroup, useTheme } from "@/core/providers";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
// The host's comments read as the store talking (old Amore's `hostName`).
const STORE_AS_HOST: ReplayComments01Props = { hostName: APP_INFO.name };

type ReplayRoute = RouteProp<{ Replay: { feedId?: string; streamId?: string; openAllProducts?: boolean } }, "Replay">;

/**
 * Back from a product with the variant page's ← (ENG-1000, as Live's ENG-971), "Shop this show" opens
 * once the page has slid away: on iOS a sheet can't open while the page is still leaving.
 */
const AFTER_PAGE_CLOSES_MS = 500;

// Neutral words, any store's, where the tile's own don't fit this place: what the store publishes goes over
// them (2026-10-19, docs/ARCHITECTURE.md §7.4). A screen sets no other values of its own.
const MISSING: EmptyState01Props = {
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
  // A pre-recorded show in its bubble stops: one show at a time.
  useStopsPreRecordedShow();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const openAllProducts = useRoute<ReplayRoute>().params?.openAllProducts === true;

  // "Shop this show" (the shop bar's sheet): the screen holds whether it is open, so the variant page's ←
  // can open it again (ENG-1000, 2026-10-26).
  const [shopSheetOpen, setShopSheetOpen] = useState(false);
  useEffect(() => {
    if (!openAllProducts) return;
    // The param is cleared once the sheet is open: clearing it first would end this wait.
    const open = () => {
      setShopSheetOpen(true);
      nav.setParams({ openAllProducts: undefined });
    };
    if (Platform.OS !== "ios") {
      open();
      return;
    }
    const wait = setTimeout(open, AFTER_PAGE_CLOSES_MS);
    return () => clearTimeout(wait);
  }, [openAllProducts, nav]);

  // The Settings panel's Common Buttons: each tile's default for these words and icons.
  const app = useAppSettings();

  const player = useLLGroup<ReplayPlayer01Props>(["replay", "tile1"]);
  const header = useLLGroup<ReplayHeader01Props>(["replay", "tile2"], undefined, { cartIcon: app.buttons.cartIcon });
  const controls = useLLGroup<ReplayControls01Props>(["replay", "tile3"]);
  const nowCard = useLLGroup<ReplayNowCard01Props>(["replay", "tile4"], undefined, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageFit: app.productPhotos.fit,
  });
  const comments = useLLGroup<ReplayComments01Props>(["replay", "tile5"], undefined, STORE_AS_HOST);
  const shopBar = useLLGroup<ReplayShopBar01Props>(["replay", "tile6"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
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
        {/* No recording, no controls (DEL-4168): the tile keeps a paused replay's controls up whatever `visible`
            says (ENG-953), and with nothing to play it is never playing, so its dead buttons would sit under
            "This show has ended". */}
        {!page.missing.visible && <ReplayControls01 llPath="replay.tile3" {...controls} {...page.controls} />}
        <ReplayNowCard01 llPath="replay.tile4" {...nowCard} {...page.nowCard} />
        <ReplayShopBar01
          llPath="replay.tile6"
          {...shopBar}
          {...page.shopBar}
          bottomInset={insets.bottom}
          sheetOpen={shopSheetOpen}
          onSheetOpenChange={setShopSheetOpen}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0, gap: 10 },
});
