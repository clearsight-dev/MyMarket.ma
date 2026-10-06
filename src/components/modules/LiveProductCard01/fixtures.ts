import type { TSpacing } from "@tiledev/types";
import type { LiveFeaturedProduct, LiveProductCard01Props } from "./index";

const cardigan: LiveFeaturedProduct = {
  id: "gid://shopify/Product/8059433648443",
  title: "Brushed Knit Cardigan",
  price: "$58.00",
  imageUrl: "https://cdn.shopify.com/s/files/cardigan.jpg",
  lotNumber: "104",
};

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  featured: { product: cardigan },
  favourite: { product: cardigan, favorite: true },
  // The PM turns the lot number off.
  lotNumberOff: { product: cardigan, showLotNumber: false },
  // The gateway hasn't issued the lot a number yet: no pill.
  noLotNumber: { product: { ...cardigan, lotNumber: null } },
  noPhoto: { product: { ...cardigan, imageUrl: null } },
  // An auction lot: where bidding opens, no Buy, no lot badge and no share (the screen passes none).
  auctionLot: { product: { ...cardigan, lotNumber: null, startingBid: "$20.00" }, canBuy: false, canShare: false },
  // An auction lot the show gave no starting bid: its price under the title.
  auctionNoStartingBid: { product: { ...cardigan, lotNumber: null }, canBuy: false, canShare: false },
  // An auction lot whose round is open, someone else leading.
  auctionOpen: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: "$45.00", leaderName: "Jane", leaderIsYou: false },
  },
  // The round is open and the shopper leads it.
  auctionYouLead: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: "$50.00", leaderName: "Jess", leaderIsYou: true },
  },
  // Open, nobody has bid yet: the starting bid, no leader.
  auctionNoBidsYet: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: null, leaderName: null, leaderIsYou: false },
  },
  auctionWon: { product: { ...cardigan, lotNumber: null, startingBid: "$20.00" }, canBuy: false, canShare: false, auctionRound: { state: "closed", highestBid: null, leaderName: null, leaderIsYou: false } },
  auctionUpcoming: { product: { ...cardigan, lotNumber: null, startingBid: "$20.00" }, canBuy: false, canShare: false, auctionRound: { state: "upcoming", highestBid: null, leaderName: null, leaderIsYou: false } },
  auctionExtrasHidden: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: "$45.00", leaderName: "Jane", leaderIsYou: false },
    showRoundState: false,
    showLeader: false,
  },
  auctionRelabelled: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: "$45.00", leaderName: "Jane", leaderIsYou: false },
    highestBidLabel: "Top bid {price} so far",
    biddingLiveLabel: "Live now",
    leaderSuffix: "leads!",
    bidColor: "#FFC107",
    leaderChipColor: "#333333",
    spacing: { marginLeft: 20, marginRight: 4 } as TSpacing,
  },
  auctionWordsCleared: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: "$50.00", leaderName: "Jess", leaderIsYou: true },
    highestBidLabel: "",
    biddingLiveLabel: "",
    biddingClosedLabel: "",
    upcomingLabel: "",
    leaderSuffix: "",
    youName: "",
    youSuffix: "",
  },
  // What a bad publish could send to an auction lot's card: its words as numbers, objects and booleans.
  auctionBadLiveLayerValues: {
    product: { ...cardigan, lotNumber: null, startingBid: "$20.00" },
    canBuy: false,
    canShare: false,
    auctionRound: { state: "open", highestBid: "$45.00", leaderName: "Jane", leaderIsYou: false },
    highestBidLabel: 9 as unknown as string,
    biddingLiveLabel: false as unknown as string,
    startingBidLabel: {} as unknown as string,
    showRoundState: "yes" as unknown as boolean,
  },
  // A live show's product the screen says can't be shared: no share button, the star and the lot chip stay.
  shareOff: { product: cardigan, canShare: false },
  // The PM turns the star off: the lot chip and share stay on the card's bottom edge.
  starOff: { product: cardigan, showFavorite: false },
  // An auction between lots: the slot keeps its place.
  betweenLots: { product: null, betweenLots: true },
  // A live show with nothing featured: no card.
  nothingFeatured: { product: null },
  hidden: { visible: false, product: cardigan },
  extrasHidden: { product: cardigan, showBuyLabel: false, showLotNumber: false, showFavorite: false, showShare: false },
  relabelled: {
    product: cardigan,
    buyLabel: "Shop",
    lotLabel: "Lot {lotNumber}",
    betweenLotsLabel: "Next lot coming up",
    buyAccessibilityLabel: "{title} at {price}: {buyLabel}",
    buyWithLotAccessibilityLabel: "Lot {lotNumber}, {title} at {price}: {buyLabel}",
    addFavoriteLabel: "Save",
    removeFavoriteLabel: "Unsave",
    shareAccessibilityLabel: "Send {title} to a friend",
    favoriteSavedIcon: "heart",
    favoriteNotSavedIcon: "heart-outline",
    shareIcon: "paper-plane-outline",
  },
  relabelledAuction: { product: { ...cardigan, lotNumber: null, startingBid: "$20.00" }, canBuy: false, canShare: false, startingBidLabel: "Bids open at {price}" },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    product: cardigan,
    buyLabel: "",
    lotLabel: "",
    startingBidLabel: "",
    betweenLotsLabel: "",
    buyAccessibilityLabel: "",
    buyWithLotAccessibilityLabel: "",
    addFavoriteLabel: "",
    removeFavoriteLabel: "",
    shareAccessibilityLabel: "",
    favoriteSavedIcon: "",
    favoriteNotSavedIcon: "",
    shareIcon: "",
  },
  restyled: {
    product: cardigan,
    favorite: true,
    cardColor: "#00000099",
    textColor: "#FFF8E1",
    buyStripColor: "colors.primary",
    buyLabelColor: "colors.onPrimary",
    lotColor: "#F5C451",
    lotTextColor: "#1C1714",
    actionColor: "colors.surface",
    actionIconColor: "#2E7D32",
    favoriteColor: "#F599B3",
    cardRadius: 4,
    spacing: { marginLeft: 20, marginBottom: 8 } as TSpacing,
  },
  // What a bad publish could send: words where numbers go, icons the app can't draw, a broken spacing.
  badLiveLayerValues: {
    product: cardigan,
    cardRadius: "round" as unknown as number,
    favoriteNotSavedIcon: "not-an-icon",
    shareIcon: "constructor",
    actionColor: false as unknown as string,
    cardColor: 5 as unknown as string,
    lotLabel: 7 as unknown as string,
    spacing: { paddingTop: "abc", marginLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  radiusOutOfRange: { product: cardigan, cardRadius: 99 },
} satisfies Record<string, LiveProductCard01Props>;
