import { StackActions, useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from "@react-navigation/native";
import {
  LivePlatformGate,
  UpdateAppToWatch,
  useCommentLinkCards,
  useHiddenShows,
  useLiveAuction,
  useLiveGiveawaysAndPolls,
  useLivePage,
  useLiveShop,
} from "@tiledev/sdk-apptile-live-selling";
import { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  LiveAuctionWin01,
  LiveBidBar01,
  LiveBiddingWar01,
  LiveCartChips01,
  LiveCommentBox01,
  LiveComments01,
  LiveFinalCountdown01,
  LiveGiveawayButton01,
  LiveGiveawayDraw01,
  LiveHeader01,
  LivePinnedComment01,
  LivePlayer01,
  LivePollButton01,
  LiveProductCard01,
  LiveReactionButton01,
  LiveReactions01,
  LiveShopButton01,
  LiveSoldChips01,
  reactionChoicesOf,
  type LiveAuctionWin01Props,
  type LiveBidBar01Props,
  type LiveBiddingWar01Props,
  type LiveCartChips01Props,
  type LiveCommentBox01Props,
  type LiveComments01Props,
  type LiveFinalCountdown01Props,
  type LiveGiveawayButton01Props,
  type LiveGiveawayDraw01Props,
  type LiveHeader01Props,
  type LivePinnedComment01Props,
  type LivePlayer01Props,
  type LivePollButton01Props,
  type LiveProductCard01Props,
  type LiveReactionButton01Props,
  type LiveReactions01Props,
  type LiveShopButton01Props,
  type LiveSoldChips01Props,
} from "@/components/modules";
import { usePreRecordedShow } from "@/core/hooks/usePreRecordedShow";
import { useStopsPreRecordedShow } from "@/core/hooks/useStopsPreRecordedShow";
import { useKeyboardHeight } from "@/core/hooks/useKeyboardHeight";
import { APP_INFO, useAppSettings, useLLGroup } from "@/core/providers";
import { useShowPlatform, type ShowPlatformRecord } from "@/core/services/livePlatform";

// From app.json, the store's own file: app-wide values, under anything the store publishes (a screen sets no
// Live Layer values of its own, 2026-10-19, docs/ARCHITECTURE.md §7.4).
// The host's lines read as the store talking when the show doesn't name the host (old Amore's `hostName`).
const STORE_AS_HOST: LiveComments01Props = { hostName: APP_INFO.name };

// Under the bottom group: this much over the safe area at rest, and this much over the keyboard while
// the comment box has it (old Amore's 20, 2026-09-09: at 8 the box looked to rest on the keys).
const GAP_AT_REST = 8;
const GAP_OVER_KEYBOARD = 20;

/**
 * Back from a product with the variant page's ← (ENG-971), All Products opens once the page has slid
 * away: on iOS a sheet can't open while the page is still leaving (the Shop button's own wait the other
 * way, `SHEET_CLOSE_WAIT_MS`). To check on an iPhone.
 */
const AFTER_PAGE_CLOSES_MS = 500;

/** A show whose record wasn't read in time (or failed): today's show, as every show played before. */
const TODAYS_SHOW: ShowPlatformRecord = { platform: "zego", liveVersion: 1, videoPlayback: null, isPreRecorded: false };

/** `openAllProducts`: back from a product with the variant page's ←, which sets it (ENG-971). */
type LiveRoute = RouteProp<{ Live: { streamId: string; openAllProducts?: boolean } }, "Live">;

/**
 * Live (Freckled Poppy's, phase 1: watching and the in-app bubble): a show on air, full screen, with
 * the header over it (back, LIVE, the clock, how many are watching, sound, picture-in-picture and the
 * cart). Picture-in-picture, back while it plays and the cart shrink the show into the app's floating
 * bubble (an app overlay, not a tile: `LiveBubble` in App.tsx). Opened by `streamId` (the Live tab's
 * card, a push, `live-selling/:streamId`); a link to a show that has ended goes to its recording.
 * Phase 2, while the show is on air: the chat, the pinned comment, the comment box (with "Commenting
 * As:"), the reaction button and the reactions rising over the video. Phase 3, shop and cart: the
 * product the host is featuring under the header, the Shop button and its sheet, and the room's "just
 * sold" and "added to cart" chips; a tap on a product opens the variant page over the show (on an
 * auction show, the lot's details with the auction notice and no add; 2026-10-05). Phase 5, giveaways and
 * polls: the poll chip and the giveaway pill under the product card, each with its sheet, and the
 * giveaway's draw over everything. Phase 4, auctions: the bid bar under the comment box while bidding is
 * open (with its custom-bid, rules, unpaid-wins and variant sheets), the round on the product card, the
 * lots in the Shop button's sheet, and over the video the final seconds, the bidding war and the winner.
 * Wiring is `useLivePage`, `useLiveChat` for the chat (`useCommentLinkCards` for its link cards),
 * `useLiveShop` for the shop, `useLiveGiveawaysAndPolls` for giveaways and polls and `useLiveAuction` for
 * auctions.
 *
 * A pre-recorded show (the merchant's uploaded video, played to everyone at once as if live) has no
 * Zego room: the show's record says so (`usePreRecordedShow`, read once and kept), and a link to one lands
 * on its own page, Pre Record Live (`PreRecordLive`, docs/pre-recorded-live.md), in this screen's place.
 * Nothing is joined until the record has answered; one that doesn't answer in time plays the show here,
 * as every show played before. A rehearsal this shopper may not see (`hiddenShows`) stays here too, which
 * sends its link to the Live tab.
 *
 * Live on Cloudflare (2026-12-20, apptile-live-selling docs/LIVE_CLOUDFLARE.md §7): the same read says
 * which platform the show runs on, and the SDK's `LivePlatformGate` picks the front. A Zego show plays
 * exactly as before (`ZegoLive`). A Cloudflare show plays on the new front (`CloudflareLive`): the same
 * tiles, over the SDK's realtime room engine, with the host's picture over WebRTC (react-native-webrtc,
 * drawn by `LivePlayer01`'s `LiveVideoTarget`). A build without react-native-webrtc can't play one, and
 * says to update the app instead.
 */
export default function Live() {
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const streamId = useRoute<LiveRoute>().params?.streamId ?? "";
  const kind = usePreRecordedShow(streamId);
  const platform = useShowPlatform(streamId);
  const hiddenShows = useHiddenShows();
  const preRecorded = kind.state === "preRecorded" && !hiddenShows.isHidden(kind.show);
  useEffect(() => {
    if (preRecorded) nav.dispatch(StackActions.replace("PreRecordLive", { streamId }));
  }, [preRecorded, nav, streamId]);
  if (kind.state === "checking" || preRecorded) {
    return (
      <View testID="live-checking" style={[styles.root, styles.checking]}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }
  return (
    <LivePlatformGate
      stream={platform ?? TODAYS_SHOW}
      zego={() => <ZegoLive />}
      realtime={() => <CloudflareLive />}
      updateRequired={() => <UpdateRequired onBack={() => nav.goBack()} />}
    />
  );
}

/**
 * A Live-on-Cloudflare show: the same screen as a Zego show. The SDK's session runs it on the realtime
 * room engine (comments, products, auctions, giveaways, polls, reactions) and `LiveVideoTarget` draws the
 * WebRTC picture, so every tile, sheet and flow below works unchanged.
 */
function CloudflareLive() {
  return <LiveShow />;
}

/** A Zego show: today's front, untouched. */
function ZegoLive() {
  return <LiveShow />;
}

/** A Cloudflare show on a build without WebRTC: the store's app must be updated to watch it. */
function UpdateRequired({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle="light-content" />
      <UpdateAppToWatch detail="This show needs the latest version of the app.">
        <Pressable testID="live-update-back" accessibilityRole="button" onPress={onBack} style={styles.updateBack}>
          <Text style={styles.updateBackLabel}>Go back</Text>
        </Pressable>
      </UpdateAppToWatch>
    </View>
  );
}

/** A show on air: the room's picture and the SDK's page models, whichever engine runs the room. */
function LiveShow() {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const openAllProducts = useRoute<LiveRoute>().params?.openAllProducts === true;
  const page = useLivePage();
  // A pre-recorded show in its bubble stops: one show at a time.
  useStopsPreRecordedShow();
  // A link the host added opens inside the app, the show in the bubble (`openLink`).
  const shop = useLiveShop({ openLink: page.openLink });
  const giveawaysAndPolls = useLiveGiveawaysAndPolls();
  // The store's own product or collection under a host's or moderator's link in the chat (link cards,
  // 2026-10-27), read against the store's own hosts, its Shopify domain among them.
  const linkCards = useCommentLinkCards(page.chat.comments.comments, APP_INFO.storeWebHosts);
  // "Checkout now" on the unpaid-wins sheet does what the header's cart does on an auction show.
  const auction = useLiveAuction({ openItemsYouWon: page.header.onCart });

  // The Settings panel's Common Buttons: the header's cart icon, as on every header.
  const app = useAppSettings();

  const player = useLLGroup<LivePlayer01Props>(["live", "tile1"]);
  const header = useLLGroup<LiveHeader01Props>(["live", "tile2"], undefined, { cartIcon: app.buttons.cartIcon });
  const comments = useLLGroup<LiveComments01Props>(["live", "tile3"], undefined, STORE_AS_HOST);
  const commentBox = useLLGroup<LiveCommentBox01Props>(["live", "tile4"]);
  const reactionButton = useLLGroup<LiveReactionButton01Props>(["live", "tile5"]);
  const reactions = useLLGroup<LiveReactions01Props>(["live", "tile6"]);
  const pinnedComment = useLLGroup<LivePinnedComment01Props>(["live", "tile7"]);
  const productCard = useLLGroup<LiveProductCard01Props>(["live", "tile10"], undefined, {
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageFit: app.productPhotos.fit,
  });
  const shopButton = useLLGroup<LiveShopButton01Props>(["live", "tile11"], undefined, {
    addToCartLabel: app.buttons.addToCartLabel,
    cartIcon: app.buttons.cartIcon,
    addFavoriteLabel: app.buttons.addToWishlistLabel,
    removeFavoriteLabel: app.buttons.removeFromWishlistLabel,
    favoriteSavedIcon: app.buttons.wishlistSavedIcon,
    favoriteNotSavedIcon: app.buttons.wishlistNotSavedIcon,
    imageAspectRatio: app.productPhotos.aspectRatio,
    imageFit: app.productPhotos.fit,
  });
  const soldChips = useLLGroup<LiveSoldChips01Props>(["live", "tile12"]);
  const cartChips = useLLGroup<LiveCartChips01Props>(["live", "tile13"]);
  const giveawayButton = useLLGroup<LiveGiveawayButton01Props>(["live", "tile17"]);
  const giveawayDraw = useLLGroup<LiveGiveawayDraw01Props>(["live", "tile18"]);
  const pollButton = useLLGroup<LivePollButton01Props>(["live", "tile19"]);
  const bidBar = useLLGroup<LiveBidBar01Props>(["live", "tile23"]);
  const finalCountdown = useLLGroup<LiveFinalCountdown01Props>(["live", "tile24"]);
  const biddingWar = useLLGroup<LiveBiddingWar01Props>(["live", "tile25"]);
  const auctionWin = useLLGroup<LiveAuctionWin01Props>(["live", "tile26"]);

  // The pinned comment, tapped: the chat comes back if put away, and brings the pinned line into view
  // (ENG-969, 2026-10-26).
  const [shownComment, setShownComment] = useState<{ id: string; text: string; at: number } | null>(null);
  const pin = page.chat.pinnedComment.pinnedComment;
  const showPinInChat = () => {
    if (!pin) return;
    if (page.chat.comments.hidden) page.chat.comments.onToggleHidden?.();
    setShownComment({ id: pin.id, text: pin.text, at: Date.now() });
  };

  // All Products (the Shop button's sheet): the screen holds whether it is open, so the variant page's ←
  // can open it again (ENG-971, decided 2026-10-22, Head of Engineering: "Back arrow → All Products").
  const [allProductsOpen, setAllProductsOpen] = useState(false);
  // The top controls' height, so a Cloudflare show's co-host tiles start under them (LivePlayer01).
  const [topControlsHeight, setTopControlsHeight] = useState(0);
  useEffect(() => {
    if (!openAllProducts) return;
    // The param is cleared once the sheet is open: clearing it first would end this wait.
    const open = () => {
      setAllProductsOpen(true);
      nav.setParams({ openAllProducts: undefined });
    };
    if (Platform.OS !== "ios") {
      open();
      return;
    }
    const wait = setTimeout(open, AFTER_PAGE_CLOSES_MS);
    return () => clearTimeout(wait);
  }, [openAllProducts, nav]);

  // The bottom group rises with the comment box's keyboard (only that one: another page's or sheet's
  // keyboard left it stuck up), to GAP_OVER_KEYBOARD above it.
  // - iOS: KeyboardAvoidingView pads it by what the keyboard covers plus `keyboardVerticalOffset`. The
  //   group already keeps the safe area and GAP_AT_REST clear, so the offset adds the rest of the gap
  //   and takes the safe area back.
  // - Android (ENG-575, 2026-10-19): React Native's keyboard events never tell of the emoji panel's
  //   taller height, so the group pads by Reanimated's keyboard height instead (`useKeyboardHeight`), and
  //   KeyboardAvoidingView stays off (both would lift it twice). Once the keyboard has gone it is back at
  //   rest, even with the box still focused (Android's back gesture leaves it so).
  const keyboardHeight = useKeyboardHeight();
  const liftedOnAndroid = Platform.OS === "android" && page.chat.typing && keyboardHeight > 0;
  const bottomGroupPadding = liftedOnAndroid ? keyboardHeight + GAP_OVER_KEYBOARD : insets.bottom + GAP_AT_REST;

  return (
    <View style={styles.root}>
      {page.lightStatusBar && <StatusBar barStyle="light-content" />}
      {/* The show fills the screen; the header sits over it. Always here, so its video view is the same one
          when Android's window opens and closes. */}
      <LivePlayer01 llPath="live.tile1" {...player} {...page.player} guestTilesTop={topControlsHeight ? topControlsHeight + 8 : undefined} />
      {/* Android's picture-in-picture window: only the player, so no sheet (each a window of its own) covers
          the video in it. Every hook above stays, so an open poll comes back with the screen. */}
      {page.inSystemWindow ? null : (
        <>
        {/* Reactions rise over the picture, under every control. */}
        <LiveReactions01 llPath="live.tile6" {...reactions} {...page.chat.reactions} choices={reactionChoicesOf(reactionButton)} />
        {/* With the comment box's keyboard up, a tap on the video puts it away (iOS has no key for that). */}
        {page.chat.keyboardUp && <Pressable accessible={false} onPress={Keyboard.dismiss} style={StyleSheet.absoluteFill} />}
        <View
          pointerEvents="box-none"
          style={[styles.top, { paddingTop: insets.top }]}
          onLayout={(event) => setTopControlsHeight(Math.round(event.nativeEvent.layout.height))}
        >
          <LiveHeader01 llPath="live.tile2" {...header} {...page.header} />
          <LiveProductCard01 llPath="live.tile10" {...productCard} {...shop.productCard} {...auction.productCard} />
          {/* Under the product card (old Amore's), side by side: the giveaway pill against the left edge, the
              poll chip on the right. One above the other, the giveaway sat a whole poll chip lower (ENG-969). */}
          <View testID="live-tags" pointerEvents="box-none" style={styles.tags}>
            <View pointerEvents="box-none" style={styles.tagSlot}>
              <LiveGiveawayButton01 llPath="live.tile17" {...giveawayButton} {...giveawaysAndPolls.giveawayButton} />
            </View>
            <View pointerEvents="box-none" style={styles.tagSlot}>
              <LivePollButton01 llPath="live.tile19" {...pollButton} {...giveawaysAndPolls.pollButton} />
            </View>
          </View>
        </View>
        {/* The bottom group, lifted over the comment box's keyboard (above). */}
        <KeyboardAvoidingView
          testID="keyboard-room"
          enabled={Platform.OS === "ios" && page.chat.typing}
          behavior="padding"
          keyboardVerticalOffset={GAP_OVER_KEYBOARD - GAP_AT_REST - insets.bottom}
          pointerEvents="box-none"
          style={styles.bottom}
        >
          <View testID="bottom-group" pointerEvents="box-none" style={[styles.bottomGroup, { paddingBottom: bottomGroupPadding }]}>
            <LiveSoldChips01 llPath="live.tile12" {...soldChips} {...shop.soldChips} />
            <LiveCartChips01 llPath="live.tile13" {...cartChips} {...shop.cartChips} />
            <LivePinnedComment01 llPath="live.tile7" {...pinnedComment} {...page.chat.pinnedComment} onPress={showPinInChat} />
            <LiveComments01 llPath="live.tile3" {...comments} {...page.chat.comments} showComment={shownComment} linkCards={linkCards} />
            {/* The bar along the bottom: the comment box takes the room the buttons leave. */}
            <View pointerEvents="box-none" style={styles.bar}>
              <LiveShopButton01
                llPath="live.tile11"
                {...shopButton}
                {...shop.shopButton}
                {...auction.shopButton}
                bottomInset={insets.bottom}
                sheetOpen={allProductsOpen}
                onSheetOpenChange={setAllProductsOpen}
              />
              <LiveCommentBox01 llPath="live.tile4" {...commentBox} {...page.chat.commentBox} />
              <LiveReactionButton01 llPath="live.tile5" {...reactionButton} {...page.chat.reactionButton} />
            </View>
            {/* Under the comment box while bidding is open (old Amore's): the bid and the clock, then the slide. */}
            <LiveBidBar01 llPath="live.tile23" {...bidBar} {...auction.bidBar} />
          </View>
        </KeyboardAvoidingView>
        {/* An auction's moments, over the video and taking no touches: the final seconds, the bidding war, the winner. */}
        <LiveFinalCountdown01 llPath="live.tile24" {...finalCountdown} {...auction.finalCountdown} />
        <LiveBiddingWar01 llPath="live.tile25" {...biddingWar} {...auction.biddingWar} />
        <LiveAuctionWin01 llPath="live.tile26" {...auctionWin} {...auction.win} />
        {/* The giveaway's draw, over everything and taking no touches. */}
        <LiveGiveawayDraw01 llPath="live.tile18" {...giveawayDraw} {...giveawaysAndPolls.giveawayDraw} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },
  checking: { alignItems: "center", justifyContent: "center" },
  updateBack: { marginTop: 24, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: "#FFFFFF" },
  updateBackLabel: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  /** The giveaway pill and the poll chip on one row; each tile's own alignment puts it left or right in its half. */
  tags: { flexDirection: "row", alignItems: "flex-start" },
  tagSlot: { flex: 1 },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0 },
  bottomGroup: { gap: 10 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
});
