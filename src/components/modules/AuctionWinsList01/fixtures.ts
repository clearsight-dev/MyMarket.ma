import type { TSpacing } from "@tiledev/types";
import type { AuctionWinItem, AuctionWinsList01Props } from "./index";

/** Wins as the screen passes them, the money formatted. */
export const wins = {
  santa: {
    id: "win-1",
    title: "Vintage Santa Figurine",
    variantTitle: "Large",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/santa.jpg",
    bid: "$25.00",
  },
  // A product with no real options, and no photo.
  candle: {
    id: "win-2",
    title: "Cinnamon Candle",
    variantTitle: "Default Title",
    imageUrl: null,
    bid: "$12.00",
  },
  // Won in a giveaway: free, its usual price struck through.
  earrings: {
    id: "win-3",
    title: "Pearl Drop Earrings",
    variantTitle: "Gold",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop_660x.jpg",
    bid: "$0.00",
    giveaway: true,
    retailPrice: "$32.99",
  },
  // A giveaway whose usual price isn't known.
  mug: {
    id: "win-4",
    title: "Holiday Mug",
    bid: "$0.00",
    giveaway: true,
    retailPrice: null,
  },
} satisfies Record<string, AuctionWinItem>;

const won: AuctionWinItem[] = [wins.santa, wins.candle, wins.earrings, wins.mug];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  won: { items: won },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Finding your wins" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  // A refetch while items are showing keeps them.
  reloadingWithItems: { items: won, loading: true },
  error: { error: true },
  errorRelabelled: { error: true, errorLabel: "No wins to show right now", retryLabel: "Try Again" },
  errorWordsCleared: { error: true, errorLabel: "", retryLabel: "" },
  // A failed refresh keeps the items already shown.
  errorWithItems: { items: won, error: true },
  empty: { items: [] },
  hidden: { items: won, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  refreshing: { items: won, refreshing: true },
  withBottomInset: { items: won, bottomInset: 34 },
  bannerHidden: { items: won, showBanner: false },
  relabelled: {
    items: won,
    bannerTitle: "Your Wins",
    bannerSubtitle: "Pay before Friday",
    bidLabel: "Won at {bid}",
    priceLabel: "Worth",
    freeLabel: "On us",
    giveawayLabel: "Giveaway prize",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    items: won,
    bannerTitle: "",
    bannerSubtitle: "",
    bidLabel: "",
    priceLabel: "",
    freeLabel: "",
    giveawayLabel: "",
  },
  pmLook: {
    items: won,
    showDividers: false,
    bannerTitleColor: "#111111",
    bannerTitleTypography: { fontSize: 18 },
    bannerSubtitleColor: "#222222",
    titleColor: "#333333",
    titleTypography: { fontSize: 14 },
    variantColor: "#444444",
    priceColor: "#555555",
    priceTypography: { fontSize: 14 },
    prizeCardColor: "#666666",
    prizeIconColor: "#777777",
    prizeFullPriceColor: "#999999",
    imageSize: 72,
    imageRadius: 36,
    accentColor: "#888888",
    spacing: { paddingTop: 8, paddingBottom: 8, marginLeft: 4 },
  },
  pmDividerColor: { items: won, dividerColor: "#999999" },
  // What a bad publish could send: words and out-of-range numbers in the number fields, and words
  // and negatives in the spacing.
  badLiveLayerValues: {
    items: won,
    imageSize: "big" as unknown as number,
    imageRadius: -3,
    bottomInset: "tall" as unknown as number,
    bidLabel: 9 as unknown as string,
    showBanner: "yes" as unknown as boolean,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, AuctionWinsList01Props>;
