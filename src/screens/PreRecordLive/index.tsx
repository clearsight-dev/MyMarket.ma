import {
  StackActions,
  useNavigation,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from "@react-navigation/native";
import { useCommentLinkCards, useHiddenShows } from "@tiledev/sdk-apptile-live-selling";
import { VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  LiveCartChips01,
  LiveCommentBox01,
  LiveComments01,
  LiveHeader01,
  LivePinnedComment01,
  LivePlayer01,
  LiveProductCard01,
  LiveReactionButton01,
  LiveReactions01,
  LiveShopButton01,
  reactionChoicesOf,
  type LiveCartChips01Props,
  type LiveCommentBox01Props,
  type LiveComments01Props,
  type LiveHeader01Props,
  type LivePinnedComment01Props,
  type LivePlayer01Props,
  type LiveProductCard01Props,
  type LiveReactionButton01Props,
  type LiveReactions01Props,
  type LiveShopButton01Props,
} from "@/components/modules";
import { usePreRecordedLivePage } from "@/core/hooks/usePreRecordedLivePage";
import { usePreRecordedShow } from "@/core/hooks/usePreRecordedShow";
import { useKeyboardHeight } from "@/core/hooks/useKeyboardHeight";
import { APP_INFO, useAppSettings, useLLGroup } from "@/core/providers";
import type { PreRecordedShow } from "@/core/services/preRecorded";

// From app.json, as the Live screen's: the host's lines read as the store talking.
const STORE_AS_HOST: LiveComments01Props = { hostName: APP_INFO.name };

// Under the bottom group, as the Live screen's: over the safe area at rest, over the keyboard while typing.
const GAP_AT_REST = 8;
const GAP_OVER_KEYBOARD = 20;

/** How long the page waits on the show's record before handing the show to the Live screen. */
const RECORD_WAIT_MS = 10_000;

type PreRecordLiveRoute = RouteProp<{ PreRecordLive: { streamId: string } }, "PreRecordLive">;

/**
 * Pre Record Live (2026-12-02, docs/pre-recorded-live.md): a pre-recorded show, the merchant's uploaded
 * video played to every viewer at the same moment as if live. No Zego: the picture is the app's own video
 * on the shared clock, and the chat, hearts, "added to cart" chips and viewer count are the show's comment
 * room. Otherwise it looks and acts as the Live screen does, on the same tiles: the header (LIVE, the clock,
 * how many are watching, sound, the cart), the product the merchant's schedule has on screen, the chat,
 * the pinned comment, the comment box ("Commenting As:", sign in to comment), hearts, the Shop button and
 * its sheet, the variant page over the playing show, back to Home. On air, picture-in-picture, back and
 * the cart shrink it into its bubble, and putting the app away hands it to the phone's own window.
 *
 * Opened by `streamId`: the Live tab's and Home's cards open it for a pre-recorded show, and a link to the
 * Live screen (a push, `live-selling/:streamId`, the upcoming page going live) hands such a show on to it.
 * A show that isn't pre-recorded after all, or a rehearsal this shopper may not see, goes back to the Live
 * screen, which plays it or sends the link on as for any show. Wiring is `usePreRecordedLivePage`.
 */
export default function PreRecordLive() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const streamId = useRoute<PreRecordLiveRoute>().params?.streamId ?? "";
  const kind = usePreRecordedShow(streamId, RECORD_WAIT_MS);
  const hiddenShows = useHiddenShows();
  const playable = kind.state === "preRecorded" && !hiddenShows.isHidden(kind.show) ? kind.show : null;
  const handBack = kind.state === "other" || (kind.state === "preRecorded" && !playable);

  useEffect(() => {
    if (handBack) nav.dispatch(StackActions.replace("Live", { streamId }));
  }, [handBack, nav, streamId]);

  if (!playable) {
    return (
      <View testID="pre-record-live-checking" style={[styles.root, styles.checking]}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }
  return <PreRecordedShowPage key={playable.streamingId} show={playable} />;
}

/** The show itself, once its record has been read. */
function PreRecordedShowPage({ show }: { show: PreRecordedShow }) {
  const insets = useSafeAreaInsets();
  const app = useAppSettings();

  const player = useLLGroup<LivePlayer01Props>(["preRecordLive", "tile1"]);
  const header = useLLGroup<LiveHeader01Props>(["preRecordLive", "tile2"], undefined, { cartIcon: app.buttons.cartIcon });
  const comments = useLLGroup<LiveComments01Props>(["preRecordLive", "tile3"], undefined, STORE_AS_HOST);
  const commentBox = useLLGroup<LiveCommentBox01Props>(["preRecordLive", "tile4"]);
  const reactionButton = useLLGroup<LiveReactionButton01Props>(["preRecordLive", "tile5"]);
  const reactions = useLLGroup<LiveReactions01Props>(["preRecordLive", "tile6"]);
  const pinnedComment = useLLGroup<LivePinnedComment01Props>(["preRecordLive", "tile7"]);
  const productCard = useLLGroup<LiveProductCard01Props>(["preRecordLive", "tile10"], undefined, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageFit: app.productPhotos.fit,
  });
  const shopButton = useLLGroup<LiveShopButton01Props>(["preRecordLive", "tile11"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const cartChips = useLLGroup<LiveCartChips01Props>(["preRecordLive", "tile13"]);

  // The tray's reactions: a tap goes to the room as its own, and others' rise in theirs (in the first
  // one's when the room doesn't say which).
  const choices = reactionChoicesOf(reactionButton);
  const page = usePreRecordedLivePage(show, { reactionChoices: choices });
  // The store's own product or collection under a host's or moderator's link in the chat, as on Live.
  const linkCards = useCommentLinkCards(page.chat.comments.comments, APP_INFO.storeWebHosts);

  // The pinned comment, tapped: the chat comes back if put away and brings the pinned line into view.
  const [shownComment, setShownComment] = useState<{ id: string; text: string; at: number } | null>(null);
  const pin = page.chat.pinnedComment.pinnedComment;
  const showPinInChat = () => {
    if (!pin) return;
    if (page.chat.comments.hidden) page.chat.comments.onToggleHidden();
    setShownComment({ id: pin.id, text: pin.text, at: Date.now() });
  };
  const [allProductsOpen, setAllProductsOpen] = useState(false);

  // The bottom group rises with the comment box's keyboard, as on the Live screen (Android by Reanimated's
  // keyboard height, iOS by KeyboardAvoidingView).
  const keyboardHeight = useKeyboardHeight();
  const liftedOnAndroid = Platform.OS === "android" && page.chat.typing && keyboardHeight > 0;
  const bottomGroupPadding = liftedOnAndroid ? keyboardHeight + GAP_OVER_KEYBOARD : insets.bottom + GAP_AT_REST;

  // The video, drawn in the room's place; the player's covers go over it while it isn't playing. None
  // while the bubble draws it (one view per player), and never the room's picture (`false`, not null,
  // which the tile would fill with Zego's).
  const { videoPlayer, startsPictureInPictureAutomatically, onPictureInPictureStart, onPictureInPictureStop, ...playerState } =
    page.player;
  const video = videoPlayer ? (
    <VideoView
      testID="pre-recorded-video"
      player={videoPlayer}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
      allowsPictureInPicture
      startsPictureInPictureAutomatically={startsPictureInPictureAutomatically}
      onPictureInPictureStart={onPictureInPictureStart}
      onPictureInPictureStop={onPictureInPictureStop}
    />
  ) : (
    false
  );

  return (
    <View style={styles.root}>
      {page.lightStatusBar && <StatusBar barStyle="light-content" />}
      <LivePlayer01 llPath="preRecordLive.tile1" {...player} {...playerState} picture={video} />
      {/* Reactions rise over the picture, under every control. */}
      <LiveReactions01 llPath="preRecordLive.tile6" {...reactions} {...page.chat.reactions} choices={choices} />
      {page.chat.keyboardUp && <Pressable accessible={false} onPress={Keyboard.dismiss} style={StyleSheet.absoluteFill} />}
      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top }]}>
        <LiveHeader01 llPath="preRecordLive.tile2" {...header} {...page.header} />
        <LiveProductCard01 llPath="preRecordLive.tile10" {...productCard} {...page.shop.productCard} />
      </View>
      <KeyboardAvoidingView
        testID="keyboard-room"
        enabled={Platform.OS === "ios" && page.chat.typing}
        behavior="padding"
        keyboardVerticalOffset={GAP_OVER_KEYBOARD - GAP_AT_REST - insets.bottom}
        pointerEvents="box-none"
        style={styles.bottom}
      >
        <View testID="bottom-group" pointerEvents="box-none" style={[styles.bottomGroup, { paddingBottom: bottomGroupPadding }]}>
          <LiveCartChips01 llPath="preRecordLive.tile13" {...cartChips} {...page.shop.cartChips} />
          <LivePinnedComment01 llPath="preRecordLive.tile7" {...pinnedComment} {...page.chat.pinnedComment} onPress={showPinInChat} />
          <LiveComments01 llPath="preRecordLive.tile3" {...comments} {...page.chat.comments} showComment={shownComment} linkCards={linkCards} />
          {/* The bar along the bottom: the comment box takes the room the buttons leave. */}
          <View pointerEvents="box-none" style={styles.bar}>
            <LiveShopButton01
              llPath="preRecordLive.tile11"
              {...shopButton}
              {...page.shop.shopButton}
              bottomInset={insets.bottom}
              sheetOpen={allProductsOpen}
              onSheetOpenChange={setAllProductsOpen}
            />
            <LiveCommentBox01 llPath="preRecordLive.tile4" {...commentBox} {...page.chat.commentBox} />
            <LiveReactionButton01 llPath="preRecordLive.tile5" {...reactionButton} {...page.chat.reactionButton} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },
  checking: { alignItems: "center", justifyContent: "center" },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0 },
  bottomGroup: { gap: 10 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
});
