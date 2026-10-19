import { Keyboard, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, View } from "react-native";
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
import { APP_NAME } from "@/config";
import { useCommonButtons } from "@/core/hooks/useCommonButtons";
import { useKeyboardHeight } from "@/core/hooks/useKeyboardHeight";
import { useLiveAuction } from "@/core/hooks/useLiveAuction";
import { useLiveGiveawaysAndPolls } from "@/core/hooks/useLiveGiveawaysAndPolls";
import { useLivePage } from "@/core/hooks/useLivePage";
import { useLiveShop } from "@/core/hooks/useLiveShop";
import { useLLGroup } from "@/core/providers";

// Live Layer defaults, one per tile instance (`live.tile<N>`). The tiles' own defaults are Freckled
// Poppy's and old Amore's words (their `live.*` keys and status covers).
const PLAYER: LivePlayer01Props = {};
const HEADER: LiveHeader01Props = {};
// Chat and reactions (phase 2). The host's lines read as the store talking when the show doesn't name
// the host (old Amore's `hostName`, its store's name, as on Replay).
const COMMENTS: LiveComments01Props = { hostName: APP_NAME };
const COMMENT_BOX: LiveCommentBox01Props = {};
const REACTION_BUTTON: LiveReactionButton01Props = {};
const REACTIONS: LiveReactions01Props = {};
const PINNED_COMMENT: LivePinnedComment01Props = {};
// Shop and cart (phase 3): Freckled Poppy's and old Amore's words are the tiles' own defaults.
const PRODUCT_CARD: LiveProductCard01Props = {};
const SHOP_BUTTON: LiveShopButton01Props = {};
const SOLD_CHIPS: LiveSoldChips01Props = {};
const CART_CHIPS: LiveCartChips01Props = {};
// Giveaways and polls (phase 5): old Amore's words are the tiles' own defaults.
const GIVEAWAY_BUTTON: LiveGiveawayButton01Props = {};
const GIVEAWAY_DRAW: LiveGiveawayDraw01Props = {};
const POLL_BUTTON: LivePollButton01Props = {};
// Auctions (phase 4): old Amore's words are the tiles' own defaults.
const BID_BAR: LiveBidBar01Props = {};
const FINAL_COUNTDOWN: LiveFinalCountdown01Props = {};
const BIDDING_WAR: LiveBiddingWar01Props = {};
const AUCTION_WIN: LiveAuctionWin01Props = {};

// Under the bottom group: this much over the safe area at rest, and this much over the keyboard while
// the comment box has it (old Amore's 20, 2026-09-09: at 8 the box looked to rest on the keys).
const GAP_AT_REST = 8;
const GAP_OVER_KEYBOARD = 20;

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
 * Wiring is `useLivePage`, `useLiveChat` for the chat, `useLiveShop` for the shop,
 * `useLiveGiveawaysAndPolls` for giveaways and polls and `useLiveAuction` for auctions.
 */
export default function Live() {
  const insets = useSafeAreaInsets();
  const page = useLivePage();
  // A link the host added opens inside the app, the show in the bubble (`openLink`).
  const shop = useLiveShop({ openLink: page.openLink });
  const giveawaysAndPolls = useLiveGiveawaysAndPolls();
  // "Checkout now" on the unpaid-wins sheet does what the header's cart does on an auction show.
  const auction = useLiveAuction({ openItemsYouWon: page.header.onCart });

  // The Settings panel's Common Buttons: the header's cart icon, as on every header.
  const commonButtons = useCommonButtons();

  const player = useLLGroup(["live", "tile1"], PLAYER);
  const header = useLLGroup(["live", "tile2"], HEADER, commonButtons.headers);
  const comments = useLLGroup(["live", "tile3"], COMMENTS);
  const commentBox = useLLGroup(["live", "tile4"], COMMENT_BOX);
  const reactionButton = useLLGroup(["live", "tile5"], REACTION_BUTTON);
  const reactions = useLLGroup(["live", "tile6"], REACTIONS);
  const pinnedComment = useLLGroup(["live", "tile7"], PINNED_COMMENT);
  const productCard = useLLGroup(["live", "tile10"], PRODUCT_CARD, commonButtons.showProductCards);
  const shopButton = useLLGroup(["live", "tile11"], SHOP_BUTTON, commonButtons.productCards);
  const soldChips = useLLGroup(["live", "tile12"], SOLD_CHIPS);
  const cartChips = useLLGroup(["live", "tile13"], CART_CHIPS);
  const giveawayButton = useLLGroup(["live", "tile17"], GIVEAWAY_BUTTON);
  const giveawayDraw = useLLGroup(["live", "tile18"], GIVEAWAY_DRAW);
  const pollButton = useLLGroup(["live", "tile19"], POLL_BUTTON);
  const bidBar = useLLGroup(["live", "tile23"], BID_BAR);
  const finalCountdown = useLLGroup(["live", "tile24"], FINAL_COUNTDOWN);
  const biddingWar = useLLGroup(["live", "tile25"], BIDDING_WAR);
  const auctionWin = useLLGroup(["live", "tile26"], AUCTION_WIN);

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
      <LivePlayer01 llPath="live.tile1" {...player} {...page.player} />
      {/* Android's picture-in-picture window: only the player, so no sheet (each a window of its own) covers
          the video in it. Every hook above stays, so an open poll comes back with the screen. */}
      {page.inSystemWindow ? null : (
        <>
        {/* Reactions rise over the picture, under every control. */}
        <LiveReactions01 llPath="live.tile6" {...reactions} {...page.chat.reactions} choices={reactionChoicesOf(reactionButton)} />
        {/* With the comment box's keyboard up, a tap on the video puts it away (iOS has no key for that). */}
        {page.chat.keyboardUp && <Pressable accessible={false} onPress={Keyboard.dismiss} style={StyleSheet.absoluteFill} />}
        <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top }]}>
          <LiveHeader01 llPath="live.tile2" {...header} {...page.header} />
          <LiveProductCard01 llPath="live.tile10" {...productCard} {...shop.productCard} {...auction.productCard} />
          {/* Under the product card (old Amore's): the poll chip on the right, the giveaway pill against the left edge. */}
          <LivePollButton01 llPath="live.tile19" {...pollButton} {...giveawaysAndPolls.pollButton} />
          <LiveGiveawayButton01 llPath="live.tile17" {...giveawayButton} {...giveawaysAndPolls.giveawayButton} />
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
            <LivePinnedComment01 llPath="live.tile7" {...pinnedComment} {...page.chat.pinnedComment} />
            <LiveComments01 llPath="live.tile3" {...comments} {...page.chat.comments} />
            {/* The bar along the bottom: the comment box takes the room the buttons leave. */}
            <View pointerEvents="box-none" style={styles.bar}>
              <LiveShopButton01 llPath="live.tile11" {...shopButton} {...shop.shopButton} {...auction.shopButton} bottomInset={insets.bottom} />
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
  top: { position: "absolute", top: 0, left: 0, right: 0 },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0 },
  bottomGroup: { gap: 10 },
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
});
