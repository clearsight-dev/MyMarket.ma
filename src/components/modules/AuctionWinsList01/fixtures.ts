import type { AuctionWinRow } from "@tiledev/sdk-apptile-live-selling";
import type { TSpacing } from "@tiledev/types";
import type { AuctionWinsList01Props } from "./index";

/** What a test says about a win; the rest of sdk-apptile-live-selling's `AuctionWinRow` is filled in. */
interface WinSpec {
  id: string;
  title: string;
  /** The variant's title; Shopify's placeholder when the product has no real options. */
  variantTitle?: string;
  /** The variant's usual price, as the catalogue writes it ("32.99"), or null when it isn't known. */
  variantPrice?: string | null;
  imageUrl?: string | null;
  winningBid: number;
  isGiveaway?: boolean;
  /** The product's currency. Null: the catalogue didn't say. */
  currencyCode?: string | null;
}

/** A win as `useAuctionWins().rows` hands it over: the product and variant resolved, its ledger entry beside it. */
export function winRow({ id, title, variantTitle = "Default Title", variantPrice = null, imageUrl = null, winningBid, isGiveaway = false, currencyCode = "USD" }: WinSpec): AuctionWinRow {
  const number = id.replace(/\D/g, "") || "0";
  const variant = { id: `gid://shopify/ProductVariant/${number}0`, title: variantTitle, price: variantPrice, available: true };
  const discountCode = isGiveaway ? `GIVEAWAY-${number}` : null;
  return {
    id,
    product: {
      id: `gid://shopify/Product/${number}`,
      storeProductId: number,
      title,
      price: variantPrice,
      currencyCode,
      imageUrl,
      variants: [variant],
    },
    variant,
    winningBid,
    isGiveaway,
    discountCode,
    imageUrl,
    item: { productGid: `gid://shopify/Product/${number}`, variantId: variant.id, winningBid, isGiveaway, discountCode, streamingId: "stream-501" },
  };
}

/** Wins as the SDK hands them over: the tile formats the money. */
export const wins = {
  santa: winRow({
    id: "win-1",
    title: "Vintage Santa Figurine",
    variantTitle: "Large",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/santa.jpg",
    winningBid: 25,
  }),
  // A product with no real options, and no photo.
  candle: winRow({
    id: "win-2",
    title: "Cinnamon Candle",
    variantTitle: "Default Title",
    imageUrl: null,
    winningBid: 12,
  }),
  // Won in a giveaway: free, its usual price struck through.
  earrings: winRow({
    id: "win-3",
    title: "Pearl Drop Earrings",
    variantTitle: "Gold",
    variantPrice: "32.99",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop_660x.jpg",
    winningBid: 0,
    isGiveaway: true,
  }),
  // A giveaway whose usual price isn't known.
  mug: winRow({
    id: "win-4",
    title: "Holiday Mug",
    winningBid: 0,
    isGiveaway: true,
    variantPrice: null,
  }),
} satisfies Record<string, AuctionWinRow>;

const won: AuctionWinRow[] = [wins.santa, wins.candle, wins.earrings, wins.mug];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  won: { rows: won },
  // Wins in other currencies: a euro bid in the thousands, a prize priced in pounds, and a product whose
  // currency the catalogue didn't say (dollars).
  otherCurrencies: {
    rows: [
      winRow({ id: "win-11", title: "Silk Scarf", variantTitle: "Rose", winningBid: 1500, currencyCode: "EUR" }),
      winRow({ id: "win-12", title: "Wool Beret", variantPrice: "1234.5", winningBid: 0, isGiveaway: true, currencyCode: "GBP" }),
      winRow({ id: "win-13", title: "Linen Tote", winningBid: 8.5, currencyCode: null }),
    ],
  },
  // What a bad feed could send: a gap, a win with no id, one with no product, a bid that isn't a number,
  // and a prize whose usual price isn't one.
  badRows: {
    rows: [
      null,
      { ...wins.santa, id: undefined },
      { ...wins.candle, id: "win-21", product: null },
      { ...wins.santa, id: "win-22", winningBid: Number.NaN },
      { ...wins.earrings, id: "win-23", variant: { ...wins.earrings.variant, price: "ask us" } },
      wins.candle,
    ] as unknown as AuctionWinRow[],
  },
  loading: { loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Finding your wins" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  // A refetch while items are showing keeps them.
  reloadingWithItems: { rows: won, loading: true },
  error: { error: true },
  errorRelabelled: { error: true, errorLabel: "No wins to show right now", retryLabel: "Try Again" },
  errorWordsCleared: { error: true, errorLabel: "", retryLabel: "" },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { retryTextColor: "#101010" },
  // A failed refresh keeps the items already shown.
  errorWithItems: { rows: won, error: true },
  empty: { rows: [] },
  hidden: { rows: won, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  refreshing: { rows: won, refreshing: true },
  withBottomInset: { rows: won, bottomInset: 34 },
  bannerHidden: { rows: won, showBanner: false },
  relabelled: {
    rows: won,
    bannerTitle: "Your Wins",
    bannerSubtitle: "Pay before Friday",
    bidLabel: "Won at {bid}",
    priceLabel: "Worth",
    freeLabel: "On us",
    giveawayLabel: "Giveaway prize",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    rows: won,
    bannerTitle: "",
    bannerSubtitle: "",
    bidLabel: "",
    priceLabel: "",
    freeLabel: "",
    giveawayLabel: "",
  },
  pmLook: {
    rows: won,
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
  pmDividerColor: { rows: won, dividerColor: "#999999" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    rows: won,
    bannerTitleColor: "colors.primary",
    bannerSubtitleColor: "colors.accent",
    titleColor: "colors.primary",
    variantColor: "colors.accent",
    priceColor: "colors.accent",
    prizeCardColor: "colors.background",
    prizeCardBorderColor: "colors.primary",
    prizeIconColor: "colors.accent",
    prizeFullPriceColor: "colors.onBackground",
    dividerColor: "colors.onBackground",
    accentColor: "colors.accent",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    rows: won,
    bannerTitleColor: "#12",
    bannerSubtitleColor: "grey-ish",
    titleColor: "  ",
    variantColor: 7 as unknown as string,
    priceColor: "colors.",
    prizeCardColor: "#GGGGGG",
    prizeCardBorderColor: "",
    prizeIconColor: "rose-ish",
    prizeFullPriceColor: "#1",
    dividerColor: "line",
    accentColor: "brand",
    retryTextColor: "white-ish",
  },
  // What a bad publish could send: words and out-of-range numbers in the number fields, and words
  // and negatives in the spacing.
  badLiveLayerValues: {
    rows: won,
    imageSize: "big" as unknown as number,
    imageRadius: -3,
    bottomInset: "tall" as unknown as number,
    bidLabel: 9 as unknown as string,
    showBanner: "yes" as unknown as boolean,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, AuctionWinsList01Props>;
