import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { TBoolean, TColor, TEnum, TNumber, TSpacing, TText, TTypography } from "@tiledev/types";
import { Image } from "@tiledev/react-native-performant-image";
import { Image as PictureFromCode, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/core/providers";
import { FLAME_PICTURE } from "./flame";

type IconName = keyof typeof Ionicons.glyphMap;

/** The product the host is featuring, ready to draw: the screen formats the money. */
export interface LiveFeaturedProduct {
  id: string;
  title: string;
  /** Formatted ("$58.00"). */
  price: string;
  imageUrl?: string | null;
  /** The lot's number, the one the host reads out ("104"). None: no badge. */
  lotNumber?: string | null;
  /** An auction lot's opening bid, formatted ("$20.00"). None on a live show. */
  startingBid?: string | null;
  /**
   * A link the host featured (a lot that is a web address, not a product of the store; 2026-10-19): the
   * photo's bar says `openLabel`, there is no star and no auction line, and a tap opens its page, on any
   * show (a link is opened, never bought or bid on).
   */
  isLink?: boolean;
  /**
   * False: the card is words, not a button, and has no bar (a link the app can't open: the app's web page
   * loads https only). Default: a button.
   */
  canOpen?: boolean;
}

/**
 * Where the featured lot stands in its auction, ready to draw (the screen formats the money): bidding
 * on it is open now, it has been won, or the host hasn't opened it yet.
 */
export interface LiveAuctionRound {
  state: "open" | "closed" | "upcoming";
  /** The highest bid so far, formatted ("$45.00"). None before the first bid. */
  highestBid: string | null;
  /** Who holds it, as the room shows them (never an email). None before the first bid. */
  leaderName: string | null;
  /** The shopper holds it. */
  leaderIsYou: boolean;
}

export interface LiveProductCard01Props {
  llPath?: string;
  /** The screen shows the card now. Nothing renders otherwise. */
  visible?: boolean;
  /** What the host is featuring. None: the "between lots" card when `betweenLots`, else nothing. */
  product?: LiveFeaturedProduct | null;
  /** Nothing is featured and the screen wants the slot held (an auction between lots). */
  betweenLots?: boolean;
  /**
   * The product can be bought here: the photo has its Buy bar and the card's button says Buy. Off on an
   * auction lot (it is bid on): the card's button reads the lot, and opens its details.
   */
  canBuy?: boolean;
  /**
   * The product can be shared here: the share button shows, when the Live Layer's "Show the Share
   * Button" is on too. The screen turns it off on an auction show (decided 2026-10-05, Head of
   * Engineering: "Share icon should be hidden for live auctions").
   */
  canShare?: boolean;
  /** The product is in the shopper's favourites. */
  favorite?: boolean;
  /**
   * The card's button (the photo, the title and the price or bid; a tap on the lot chip too): the screen
   * opens the product. On a live show that is the variant page to buy it; on an auction lot, its details.
   */
  onOpenProduct?: () => void;
  onToggleFavorite?: () => void;
  /** The share button: the screen opens the phone's share sheet with the product's link. */
  onShare?: () => void;
  /** On an auction show: where the featured lot stands. None on a live show. */
  auctionRound?: LiveAuctionRound | null;

  /** The word on the photo's Buy bar. */
  buyLabel?: TText;
  /** The word on the photo's bar when the host featured a link: a tap opens its page. */
  openLabel?: TText;
  /** The lot chip, bottom right of the card, under the star and share. `{lotNumber}` becomes the lot's number. */
  lotLabel?: TText;
  /** The auction line under the title, where a live show's price sits. `{price}` becomes the opening bid. */
  startingBidLabel?: TText;
  /** The card between lots, when nothing is featured. */
  betweenLotsLabel?: TText;
  /** The auction line once someone has bid. `{price}` becomes the highest bid, in the bidding green. */
  highestBidLabel?: TText;
  /** The lot's state, bottom right of the card under the star (where a live show's lot chip sits): bidding is open. */
  biddingLiveLabel?: TText;
  /** The lot's state: it has been won. */
  biddingClosedLabel?: TText;
  /** The lot's state: the host hasn't opened bidding on it yet. */
  upcomingLabel?: TText;
  /** Under the card while a round is open: after the leader's name ("Jane is winning!"). */
  leaderSuffix?: TText;
  /** Under the card: the name when the shopper leads. */
  youName?: TText;
  /** Under the card: after "You" ("You are winning!"). */
  youSuffix?: TText;
  /** For screen readers: the card. `{buyLabel}`, `{title}`, `{price}` and `{lotNumber}` become its words. */
  buyAccessibilityLabel?: TText;
  /** For screen readers: the same card with a lot number. */
  buyWithLotAccessibilityLabel?: TText;
  /** For screen readers: the star on a product that isn't a favourite yet. */
  addFavoriteLabel?: TText;
  /** For screen readers: the star on a favourite. */
  removeFavoriteLabel?: TText;
  /** For screen readers: the share button. `{title}` becomes the product's title. */
  shareAccessibilityLabel?: TText;
  /** An Ionicons name: the star on a favourite. */
  favoriteSavedIcon?: TText;
  /** An Ionicons name: the star on a product that isn't a favourite yet. */
  favoriteNotSavedIcon?: TText;
  /** An Ionicons name: the share button's icon. */
  shareIcon?: TText;
  showBuyLabel?: TBoolean;
  /** How the product's photo fills its square: `cover` (the default) fills it, cropping the edges; `contain` shows it whole. */
  imageFit?: TEnum<"cover" | "contain">;
  /** The lot chip, bottom right of the card, under the star and share. */
  showLotNumber?: TBoolean;
  showFavorite?: TBoolean;
  showShare?: TBoolean;
  /** On an auction show: the lot's state chip. */
  showRoundState?: TBoolean;
  /** On an auction show: who is winning, under the card. */
  showLeader?: TBoolean;

  /** Default: see-through black, #00000073. */
  cardColor?: TColor;
  /** The title, the price and the auction line (all but its green amount). Default: white. */
  textColor?: TColor;
  /** Default: the theme's primary. */
  buyStripColor?: TColor;
  /** Default: the theme's onPrimary. */
  buyLabelColor?: TColor;
  /** Default: the theme's background. */
  lotColor?: TColor;
  /** Default: the theme's onBackground. */
  lotTextColor?: TColor;
  /** The favourite and share buttons' squares. Default: the theme's background. */
  actionColor?: TColor;
  /** The star (not saved) and the share icon. Default: the theme's onBackground. */
  actionIconColor?: TColor;
  /** The star on a favourite. Default: the theme's accent. */
  favoriteColor?: TColor;
  /** The highest bid and the leader's name: the bidding green. Default: green, #00FF26. */
  bidColor?: TColor;
  /** Who is winning: the chip under the card. Default: see-through black, #00000073. */
  leaderChipColor?: TColor;
  /** Who is winning: the words after the name. Default: white. */
  leaderTextColor?: TColor;
  titleTypography?: TTypography;
  priceTypography?: TTypography;
  /** Card corner radius, 0–24. */
  cardRadius?: TNumber;
  /** Padding and margin. Default: 8 of padding all round, 12 of margin at the sides. */
  spacing?: TSpacing;
}

const DEFAULTS = {
  buyLabel: "Buy",
  openLabel: "Open",
  lotLabel: "{lotNumber}",
  startingBidLabel: "Starting Bid: {price}",
  betweenLotsLabel: "Waiting for the next lot…",
  // The auction words (AuctionInfo01, AuctionLotsSheet01 and AuctionLeaderChip01).
  highestBidLabel: "Highest Bid: {price}",
  biddingLiveLabel: "Bidding Live",
  biddingClosedLabel: "Bidding Closed",
  upcomingLabel: "Upcoming",
  leaderSuffix: "is winning!",
  youName: "You",
  youSuffix: "are winning!",
  buyAccessibilityLabel: "{buyLabel} {title}, {price}",
  buyWithLotAccessibilityLabel: "{buyLabel} {title}, {price}, lot {lotNumber}",
  addFavoriteLabel: "Add to favorites",
  removeFavoriteLabel: "Remove from favorites",
  shareAccessibilityLabel: "Share {title}",
  favoriteSavedIcon: "star" as IconName,
  favoriteNotSavedIcon: "star-outline" as IconName,
  shareIcon: "share-outline" as IconName,
};

// The ui-kit's ActiveProductCard01 in one row (decided 2026-10-05, Head of Engineering: mockup B,
// "one row"), 72 points tall (decided 2026-10-05, Head of
// Engineering: "decrease the height of the product card"; it was 94).
/** The bidding green (`AUCTION_GREEN`, #00FF26). */
const BID_GREEN = "#00FF26";
/**
 * Freckled Poppy's look over the video (Head of Engineering, 2026-10-22, ENG-969): the card and the leader's
 * chip see-through black, so the show reads through them, with white words on them.
 */
const LOOK = { seeThrough: "#00000073", onSeeThrough: "#FFFFFF" } as const;
/** The photo, square. Its height is the row's, so the card is 8 + 56 + 8 = 72 tall. */
const PHOTO_SIZE = 56;
/** The favourite and share squares. */
const SQUARE_SIZE = 28;
/** Between the star and share, side by side at the top of the right column. */
const SQUARE_GAP = 16;
/** Between the photo, the words and the right column. */
const ROW_GAP = 10;
const CARD_PADDING = 8;
/**
 * The space around each square that a finger can still press: 8 on every side, so the 28 square is
 * 44 by 44 points to a finger. Each side's 8 fits:
 * - toward the other square, half of the 16 between them, so the star and share never claim the same spot;
 * - on the left, inside the 10 between the words and the right column, so it never covers the card's button;
 * - above and on the right, the card's own padding (8), so nothing reaches outside the card;
 * - below, the space down to the chip, which the right column keeps at least this wide.
 *
 * It is a real box around the square (padding, given back as a negative margin so the card doesn't
 * grow), not `hitSlop`: iOS hands a touch outside a view's own box to its children only when a child's
 * box reaches out there, and `hitSlop` doesn't count, so a `hitSlop` above the column could never be pressed.
 */
const SQUARE_REACH = 8;
/**
 * The header's row reaches 4 below its buttons (their 44-point targets), so the card sits right under
 * it, 4 below the buttons.
 */
const SPACING: TSpacing = { marginRight: 12, marginLeft: 12 };

const SPACING_SIDES = [
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
] as const;

/**
 * The PM's spacing over this tile's own, side by side. A side left empty keeps the default, and so
 * does one that isn't a number of 0 or more: a bad value can spoil the layout but never the app.
 */
function spacingStyle(requestedSpacing: TSpacing | undefined, defaults: TSpacing): TSpacing {
  const merged: TSpacing = { ...defaults };
  for (const side of SPACING_SIDES) {
    const sideValue: unknown = requestedSpacing?.[side];
    const asNumber = typeof sideValue === "string" && sideValue.trim() !== "" ? Number(sideValue) : sideValue;
    if (typeof asNumber === "number" && Number.isFinite(asNumber) && asNumber >= 0) merged[side] = asNumber;
  }
  return merged;
}

const clamp = (value: unknown, min: number, max: number, fallback: number) => {
  const asNumber = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(asNumber) ? Math.min(max, Math.max(min, asNumber)) : fallback;
};

/** An Ionicons name the app can draw (its own name, not one every object has, like "constructor"), else the default. */
const iconOr = (value: unknown, fallback: IconName) =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? (value as IconName) : fallback;
/** Words from the Live Layer, or the default when they're empty or not words. */
const wordsOr = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value : fallback);
const fill = (template: string, words: Record<string, string>) =>
  Object.entries(words).reduce((filled, [key, value]) => filled.split(`{${key}}`).join(value), template);

/**
 * The product the host is featuring on a live show, over the video, in one
 * row (decided 2026-10-05, Head of Engineering, of the mockups: "one row looks good just sold id should
 * touch bottom vertically aligned with amount"). A dark card: on the left the photo, its Buy bar along
 * the photo's bottom edge; in the middle the title (two lines) at the top and the price at the bottom;
 * on the right, at the top, a light square favourite star and a light square share button side by
 * side and, at the bottom, the lot chip. The price and the lot chip sit on the card's bottom edge.
 * 72 points tall (decided 2026-10-05, Head of Engineering: "decrease the height of the product card"):
 * it was 94, with the star above share. Before the one row the card had two rows (167 points): under
 * a divider, the title again with the star and share.
 *
 * - **No control inside another** (not one button holding Buy, the star and share): the
 *   photo, Buy and the words are one button that opens the product (`onOpenProduct`); the star and
 *   share sit beside it. The chip opens it too on a tap, as it did inside the card's button, but is left
 *   out for a screen reader, which has the card's button saying the same.
 * - On an auction lot the card says where bidding starts, where the price sits, and has no Buy: it is
 *   bid on, not bought. The card is still a button (decided 2026-10-05, Head of Engineering: "I should
 *   be able to open product details by clicking on product card in shop or at top of live and
 *   auction"): the screen opens the lot's details. Its screen-reader name is what the card shows, in the
 *   Live Layer's words: the title, the auction line and the lot's state. No share button when the screen
 *   says the product can't be shared (`canShare`: off on an auction show).
 *   Between lots, when the screen asks for it, the card holds its place and says so.
 * - **The lot number** (the show's sell id, the number the host reads out) is a small light chip at the
 *   bottom right, under the star and share (decided 2026-10-05, Head of Engineering); the
 *   Live Layer can turn it off (`showLotNumber`).
 * - Every button is 44 points to a finger.
 * - **On an auction show** (phase 4, `auctionRound`): where the lot chip sits, under the star, the lot's
 *   state ("Bidding Live" with a gavel, "Bidding Closed", "Upcoming"; the lots list's words); under
 *   the title, once someone has bid, "Highest Bid: $45.00" with the amount in the bidding green; and
 *   under the card while bidding is open, the leader chip: the flame, the leader's name in
 *   green, "is winning!" ("You are winning!" for the shopper). The chip is drawn under the card,
 *   outside it.
 * - **A link the host featured** (`product.isLink`, 2026-10-19): the same card, its bar saying "Open"
 *   (`openLabel`), the host's price, no star and no auction line, on any show; a tap opens its page
 *   (the screen opens it in the app). Share, when the screen allows it, shares its address. A link the app
 *   can't open (`canOpen` false) is words, not a button, with no bar.
 */
export default function LiveProductCard01({
  visible = true,
  product,
  betweenLots = false,
  canBuy = true,
  canShare = true,
  favorite = false,
  onOpenProduct,
  onToggleFavorite,
  onShare,
  auctionRound = null,
  buyLabel = DEFAULTS.buyLabel,
  openLabel = DEFAULTS.openLabel,
  lotLabel = DEFAULTS.lotLabel,
  startingBidLabel = DEFAULTS.startingBidLabel,
  betweenLotsLabel = DEFAULTS.betweenLotsLabel,
  highestBidLabel,
  biddingLiveLabel,
  biddingClosedLabel,
  upcomingLabel,
  leaderSuffix,
  youName,
  youSuffix,
  buyAccessibilityLabel = DEFAULTS.buyAccessibilityLabel,
  buyWithLotAccessibilityLabel = DEFAULTS.buyWithLotAccessibilityLabel,
  addFavoriteLabel = DEFAULTS.addFavoriteLabel,
  removeFavoriteLabel = DEFAULTS.removeFavoriteLabel,
  shareAccessibilityLabel = DEFAULTS.shareAccessibilityLabel,
  favoriteSavedIcon = DEFAULTS.favoriteSavedIcon,
  favoriteNotSavedIcon = DEFAULTS.favoriteNotSavedIcon,
  shareIcon = DEFAULTS.shareIcon,
  showBuyLabel = true,
  imageFit = "cover",
  showLotNumber = true,
  showFavorite = true,
  showShare = true,
  showRoundState = true,
  showLeader = true,
  cardColor,
  textColor,
  buyStripColor,
  buyLabelColor,
  lotColor,
  lotTextColor,
  actionColor,
  actionIconColor,
  favoriteColor,
  bidColor,
  leaderChipColor,
  leaderTextColor,
  titleTypography,
  priceTypography,
  cardRadius,
  spacing,
}: LiveProductCard01Props) {
  const { getThemeValue, text, fontScaling } = useTheme();
  if (!visible || (!product && !betweenLots)) return null;
  const ink = getThemeValue(textColor, LOOK.onSeeThrough);
  const cardStyle = [
    styles.card,
    { backgroundColor: getThemeValue(cardColor, LOOK.seeThrough), borderRadius: clamp(cardRadius, 0, 24, 16) },
    spacingStyle(spacing, SPACING),
  ];

  if (!product) {
    return (
      <View style={[cardStyle, styles.waitingCard]}>
        <Text allowFontScaling={fontScaling} style={[styles.centred, { color: ink }, text("body", { size: 14, weight: "500" }, titleTypography)]}>
          {wordsOr(betweenLotsLabel, DEFAULTS.betweenLotsLabel)}
        </Text>
      </View>
    );
  }

  // A link the host featured is opened, never bought or bid on: "Open" on its bar, on any show.
  const isLink = product.isLink === true;
  const opens = product.canOpen !== false;
  const buyWord = isLink ? wordsOr(openLabel, DEFAULTS.openLabel) : wordsOr(buyLabel, DEFAULTS.buyLabel);
  const lotNumber = showLotNumber !== false && product.lotNumber ? product.lotNumber : null;
  const words = { buyLabel: buyWord, title: product.title, price: product.price, lotNumber: lotNumber ?? "" };
  const buyable = (isLink || canBuy !== false) && opens;
  // No auction line or state on a link: it isn't on the block.
  const round = isLink ? null : auctionRound;
  const actionFill = getThemeValue(actionColor, "colors.background");
  const actionInk = getThemeValue(actionIconColor, "colors.onBackground");
  const chipFill = getThemeValue(lotColor, "colors.background");
  const chipInk = getThemeValue(lotTextColor, "colors.onBackground");
  // Under the title: the price, or on an auction lot the auction line: where bidding
  // starts, and once someone has bid, the highest bid in the bidding green. A lot with neither shows
  // its price.
  const bid = getThemeValue(bidColor, BID_GREEN);
  const highestBid = round?.highestBid ?? null;
  const [beforeBid, afterBid] = highestBid ? splitAround(wordsOr(highestBidLabel, DEFAULTS.highestBidLabel), "{price}") : ["", ""];
  const startingBidLine = product.startingBid && !isLink ? fill(wordsOr(startingBidLabel, DEFAULTS.startingBidLabel), { price: product.startingBid }) : null;
  // An auction lot's state, where a live show's lot chip sits.
  const roundState =
    round && showRoundState !== false
      ? round.state === "open"
        ? wordsOr(biddingLiveLabel, DEFAULTS.biddingLiveLabel)
        : round.state === "closed"
          ? wordsOr(biddingClosedLabel, DEFAULTS.biddingClosedLabel)
          : wordsOr(upcomingLabel, DEFAULTS.upcomingLabel)
      : null;
  // The card's screen-reader name. A live show's: Buy, the product and its lot (the PM's words); a
  // link's the same with Open. An auction lot's: what the card shows, in its order and the Live Layer's
  // words: the title, the line under it, the lot's state (the chip is left out for a screen reader). A
  // link with no price leaves no comma hanging.
  const amountWords = highestBid ? `${beforeBid}${highestBid}${afterBid}`.trim() : (startingBidLine ?? product.price);
  const cardName = buyable
    ? fill(
        lotNumber ? wordsOr(buyWithLotAccessibilityLabel, DEFAULTS.buyWithLotAccessibilityLabel) : wordsOr(buyAccessibilityLabel, DEFAULTS.buyAccessibilityLabel),
        words,
      )
        .replace(/,\s*,/g, ",")
        .replace(/[,\s]+$/, "")
    : [product.title, amountWords, roundState].filter(Boolean).join(", ");

  const amount = highestBid ? (
    <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: ink }, text("body", { size: 13, weight: "700" })]}>
      {beforeBid}
      <Text allowFontScaling={fontScaling} style={[{ color: bid }, text("body", { size: 13, weight: "700" })]}>
        {highestBid}
      </Text>
      {afterBid}
    </Text>
  ) : startingBidLine ? (
    <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: ink }, text("body", { size: 13, weight: "700" })]}>
      {startingBidLine}
    </Text>
  ) : (
    <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: ink }, text("body", { size: 14, weight: "700" }, priceTypography)]}>
      {product.price}
    </Text>
  );

  // The card's one button: the photo with its Buy bar, then the title at the top and the price (or the
  // auction line) at the bottom. It runs the row's full height, so the price sits on the card's bottom edge.
  // A link the app can't open is the same, as words, not a button.
  const cardButton = (
    <Pressable
      accessibilityRole={opens ? "button" : "text"}
      accessibilityLabel={cardName}
      disabled={!opens}
      onPress={onOpenProduct}
      style={({ pressed }) => [styles.cardButton, pressed && styles.pressed]}
    >
      <View style={[styles.photo, { backgroundColor: getThemeValue("colors.background") }]}>
        {product.imageUrl ? (
          <Image
            source={{ uri: product.imageUrl }}
            style={StyleSheet.absoluteFill}
            // Anything but "contain" (a bad publish included) fills the square.
            resizeMode={imageFit === "contain" ? "contain" : "cover"}
            transition={0}
          />
        ) : null}
        {buyable && showBuyLabel !== false ? (
          <View style={[styles.buyBar, { backgroundColor: getThemeValue(buyStripColor, "colors.primary"), shadowColor: getThemeValue("colors.onBackground") }]}>
            <Text
              allowFontScaling={fontScaling}
              numberOfLines={1}
              style={[{ color: getThemeValue(buyLabelColor, "colors.onPrimary") }, text("body", { size: 11, weight: "600" }), styles.buyWord]}
            >
              {buyWord}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.words}>
        <Text allowFontScaling={fontScaling} numberOfLines={2} style={[{ color: ink }, text("body", { size: 13, weight: "600", lineHeight: 16 }, titleTypography)]}>
          {product.title}
        </Text>
        {amount}
      </View>
    </Pressable>
  );

  // The chips, light on the dark card as the squares are: the lot's state on an auction lot, the lot
  // number on a live show. A tap opens the product, as it did when the chip was inside the card's
  // button. A screen reader skips them: the card's button says the same, and saying it twice would
  // read the lot twice.
  const chips =
    roundState || lotNumber ? (
      <Pressable
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        disabled={!opens}
        onPress={onOpenProduct}
        style={({ pressed }) => [styles.chips, pressed && styles.pressed]}
      >
        {roundState ? (
          <View style={[styles.chip, styles.roundState, { backgroundColor: chipFill }]}>
            {round?.state === "open" ? <MaterialCommunityIcons name="gavel" size={12} color={chipInk} /> : null}
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: chipInk }, text("body", { size: 11, weight: "700" })]}>
              {roundState}
            </Text>
          </View>
        ) : null}
        {lotNumber ? (
          <View style={[styles.chip, { backgroundColor: chipFill }]}>
            <Text allowFontScaling={fontScaling} numberOfLines={1} style={[{ color: chipInk }, text("body", { size: 11, weight: "700" })]}>
              {fill(wordsOr(lotLabel, DEFAULTS.lotLabel), words)}
            </Text>
          </View>
        ) : null}
      </Pressable>
    ) : null;

  // A link isn't a product: nothing to keep in favourites.
  const starShown = showFavorite !== false && !isLink;
  const shareShown = showShare !== false && canShare !== false;
  const star = starShown ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={favorite ? wordsOr(removeFavoriteLabel, DEFAULTS.removeFavoriteLabel) : wordsOr(addFavoriteLabel, DEFAULTS.addFavoriteLabel)}
      accessibilityState={{ selected: favorite }}
      onPress={onToggleFavorite}
      style={styles.squareReach}
    >
      {({ pressed }) => (
        <View style={[styles.square, { backgroundColor: actionFill }, pressed && styles.pressed]}>
          <Ionicons
            name={favorite ? iconOr(favoriteSavedIcon, DEFAULTS.favoriteSavedIcon) : iconOr(favoriteNotSavedIcon, DEFAULTS.favoriteNotSavedIcon)}
            size={16}
            color={favorite ? getThemeValue(favoriteColor, "colors.accent") : actionInk}
          />
        </View>
      )}
    </Pressable>
  ) : null;
  const share = shareShown ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fill(wordsOr(shareAccessibilityLabel, DEFAULTS.shareAccessibilityLabel), { title: product.title })}
      onPress={onShare}
      style={styles.squareReach}
    >
      {({ pressed }) => (
        <View style={[styles.square, { backgroundColor: actionFill }, pressed && styles.pressed]}>
          <Ionicons name={iconOr(shareIcon, DEFAULTS.shareIcon)} size={16} color={actionInk} />
        </View>
      )}
    </Pressable>
  ) : null;

  // The right column: the star and share side by side at the top; the chip at the bottom, on the
  // card's bottom edge with the price.
  const rightColumn =
    star || share || chips ? (
      <View style={styles.rightColumn}>
        {star || share ? (
          <View style={styles.topRow}>
            {star}
            {share}
          </View>
        ) : null}
        {chips}
      </View>
    ) : null;

  // Who is winning, under the card while a round is open (AuctionLeaderChip01): the flame, the
  // name in the bidding green, then the words.
  const leaderShown = !!round && round.state === "open" && !!round.leaderName && showLeader !== false;
  const leaderName = round?.leaderIsYou ? wordsOr(youName, DEFAULTS.youName) : (round?.leaderName ?? "");
  const leaderWords = round?.leaderIsYou ? wordsOr(youSuffix, DEFAULTS.youSuffix) : wordsOr(leaderSuffix, DEFAULTS.leaderSuffix);
  const sides = spacingStyle(spacing, SPACING);
  const leaderChip = leaderShown ? (
    <View
      pointerEvents="none"
      accessible
      accessibilityLabel={`${leaderName} ${leaderWords}`}
      style={[styles.leaderRow, { marginLeft: sides.marginLeft, marginRight: sides.marginRight }]}
    >
      <View style={[styles.leaderChip, { backgroundColor: getThemeValue(leaderChipColor, LOOK.seeThrough) }]}>
        <PictureFromCode source={{ uri: FLAME_PICTURE }} resizeMode="contain" style={styles.leaderFlame} />
        <Text allowFontScaling={fontScaling} numberOfLines={1} style={[styles.leaderName, { color: bid }, text("body", { size: 14, weight: "700" })]}>
          {leaderName}
        </Text>
        <Text allowFontScaling={fontScaling} style={[{ color: getThemeValue(leaderTextColor, LOOK.onSeeThrough) }, text("body", { size: 14, weight: "400" })]}>
          {leaderWords}
        </Text>
      </View>
    </View>
  ) : null;

  const card = (
    <View style={[cardStyle, styles.row]}>
      {cardButton}
      {rightColumn}
    </View>
  );
  // The leader's chip sits under the card, outside it.
  return leaderChip ? (
    <>
      {card}
      {leaderChip}
    </>
  ) : (
    card
  );
}

/** A template split at its placeholder: the words before and after it (all of it before, when it has none). */
function splitAround(template: string, placeholder: string): [string, string] {
  const at = template.indexOf(placeholder);
  return at < 0 ? [`${template} `, ""] : [template.slice(0, at), template.slice(at + placeholder.length)];
}

const styles = StyleSheet.create({
  card: { padding: CARD_PADDING },
  waitingCard: { alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  centred: { textAlign: "center" },
  // One row, as tall as its tallest part: the photo (56), on a live show and an auction lot alike, so
  // the card is 8 + 56 + 8 = 72. The others fit under it at the phone's default text size: the words
  // (two lines of 16, 4, the price about 17: about 53) and the right column (the squares 28, at least
  // 8, the chip about 17: about 53). The card's button and the right column run the row's full height,
  // so the price and the chip meet the card's bottom edge.
  row: { flexDirection: "row", gap: ROW_GAP },
  cardButton: { flex: 1, flexDirection: "row", gap: ROW_GAP },
  photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: 8, overflow: "hidden" },
  // Along the photo's bottom edge; it grows with its word rather than clip it. The shadow lifts it off
  // a photo of any colour. Square on top, the photo's own corners below (ENG-969, 2026-10-22: "remove
  // corner radius from buy button of the product card from top two corners").
  buyBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    minHeight: 18,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  buyWord: { letterSpacing: 0.3 },
  // The title at the top, the price at the bottom; at least 4 apart when larger text fills the column.
  words: { flex: 1, justifyContent: "space-between", gap: 4 },
  // The star and share at the top, right-aligned; the chip pushed to the bottom. At least the squares'
  // reach between them, so a tap on the chip is never the star's or share's, even with larger text.
  rightColumn: { alignItems: "flex-end", gap: SQUARE_REACH },
  // The star, then share, side by side.
  topRow: { flexDirection: "row", gap: SQUARE_GAP },
  // The chip, its bottom on the card's bottom edge, level with the price.
  chips: { marginTop: "auto", flexDirection: "row", alignItems: "flex-end", gap: 4 },
  chip: { borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 2, minWidth: 28, alignItems: "center" },
  // The lot's state: the lot chip's look, with a gavel while bidding is open.
  roundState: { flexDirection: "row", gap: 4 },
  square: { width: SQUARE_SIZE, height: SQUARE_SIZE, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  // Each square's reach (SQUARE_REACH): padding all round it, given back as a negative margin.
  squareReach: { padding: SQUARE_REACH, margin: -SQUARE_REACH },
  pressed: { opacity: 0.9 },
  // The leader chip: 8 under the card, from its left edge, as wide as its words; 4 rounded, the
  // flame 16, the words 14 (its fs(16)).
  leaderRow: { flexDirection: "row", marginTop: 8 },
  leaderChip: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, maxWidth: "100%" },
  leaderFlame: { width: 16, height: 16 },
  leaderName: { flexShrink: 1 },
});
