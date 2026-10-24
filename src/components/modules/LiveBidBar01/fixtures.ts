import type { Product, ProductVariant } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { LiveBidBar01Props } from "./index";

const dollars = (amount: string) => ({ amount, currencyCode: "USD" });

function variant(size: string, available: boolean): ProductVariant {
  return {
    id: `gid://shopify/ProductVariant/tote-${size.toLowerCase()}`,
    title: size,
    sku: null,
    availableForSale: available,
    quantityAvailable: available ? 1 : 0,
    price: dollars("120.00"),
    compareAtPrice: null,
    selectedOptions: [{ name: "Size", value: size }],
    image: null,
  };
}

/**
 * The lot under the hammer: a tote in two sizes, the large one sold out, with no star rating (`rating`,
 * sdk-shopify 0.20.0, typed so the fixture builds on an sdk-shopify without it too).
 */
export const lotWithSizes: Product & { rating: null } = {
  id: "gid://shopify/Product/8059452752187",
  handle: "leather-tote",
  title: "Leather Tote",
  description: "",
  descriptionHtml: "",
  vendor: "Example Store",
  productType: "",
  tags: [],
  totalInventory: 1,
  availableForSale: true,
  priceRange: { min: dollars("120.00"), max: dollars("120.00") },
  compareAtPriceRange: null,
  options: [{ id: "gid://shopify/ProductOption/1", name: "Size", values: ["Small", "Large"] }],
  variants: [variant("Small", true), variant("Large", false)],
  images: [],
  featuredImage: null,
  onlineStoreUrl: null,
  mediaContentTypes: [],
  hasVideo: false,
  media: [],
  metafields: {},
  rating: null,
  updatedAt: "2026-10-01T00:00:00Z",
  createdAt: "2026-09-01T00:00:00Z",
};

/** A minute and a bit from now: the clock reads 01m : 02s. Tests that read the clock pass their own. */
const inAMinute = () => Date.now() + 61_500;

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  // A round just open: nobody has bid, so the highest bid shows where bidding starts.
  justOpened: { highestBid: 0, nextBid: 20, closesAt: inAMinute(), shopName: "Example Store" },
  bidding: { highestBid: 45, nextBid: 50, closesAt: inAMinute() },
  leading: { highestBid: 50, nextBid: 55, isLeading: true, closesAt: inAMinute() },
  // The next bid is past the host's ceiling: no slide, the ceiling in words, no Custom.
  pastTheCeiling: { highestBid: 100, nextBid: 105, bidCap: 100, closesAt: inAMinute() },
  // The next bid is the ceiling itself: the slide bids it, and so can a custom bid of exactly it.
  atTheCeiling: { highestBid: 95, nextBid: 100, bidCap: 100, closesAt: inAMinute() },
  biddingWar: { highestBid: 80, nextBid: 85, extended: true, extendedSeconds: 30, closesAt: inAMinute() },
  // The clock has run out and the host hasn't closed the round: dimmed, no bid.
  clockStopped: { highestBid: 80, nextBid: 85, closesAt: Date.now() - 1_000 },
  // A bid just went out.
  bidOnItsWay: { highestBid: 45, nextBid: 50, busy: true, closesAt: inAMinute() },
  rulesToAccept: { highestBid: 45, nextBid: 50, step: "terms", shopName: "Example Store", closesAt: inAMinute() },
  unpaidWins: { highestBid: 45, nextBid: 50, step: "unpaidWins", closesAt: inAMinute() },
  // The account check (sdk-apptile-live-selling 0.16.0).
  blockedBidder: { highestBid: 45, nextBid: 50, step: "blocked", closesAt: inAMinute() },
  checkingAccount: { highestBid: 45, nextBid: 50, step: "checkingAccount", closesAt: inAMinute() },
  accountNotChecked: { highestBid: 45, nextBid: 50, step: "accountUnknown", closesAt: inAMinute() },
  variantToChoose: { highestBid: 45, nextBid: 50, step: "variant", lotProduct: lotWithSizes, closesAt: inAMinute() },
  refused: { highestBid: 60, nextBid: 65, refusal: { id: 1, reason: "outbid", amount: 65 }, closesAt: inAMinute() },
  // A bid that was sent and didn't go through (no one to take it, or the send failed).
  notSent: { highestBid: 45, nextBid: 50, refusal: { id: 1, reason: "notSent", amount: 50 }, closesAt: inAMinute() },
  hidden: { visible: false, highestBid: 45, nextBid: 50, closesAt: inAMinute() },
  yetToBid: { highestBid: 0, nextBid: 20, showStartingBidFirst: false, closesAt: inAMinute() },
  relabelled: {
    highestBid: 45,
    nextBid: 50,
    closesAt: inAMinute(),
    highestBidLabel: "Top bid:",
    customLabel: "Other",
    bidLabel: "Offer",
    customAccessibilityLabel: "Offer more than {amount}",
    slideAccessibilityLabel: "Slide to offer {amount}",
    infoAccessibilityLabel: "Top bid {amount}, {timeLeft} to go",
    termsCloseLabel: "Not now",
  },
  // Every word field cleared: each falls back to its default.
  wordsCleared: {
    highestBid: 45,
    nextBid: 50,
    closesAt: inAMinute(),
    highestBidLabel: "",
    yetToBidLabel: "",
    customLabel: "",
    bidLabel: "",
    leadingLabel: "",
    capLabel: "",
    outbidLabel: "",
    overCapLabel: "",
    notSentLabel: "",
    customBidTitle: "",
    skipLabel: "",
    amountPlaceholder: "",
    termsTitle: "",
    termsText: "",
    agreeLabel: "",
    infoAccessibilityLabel: "",
    customAccessibilityLabel: "",
    slideAccessibilityLabel: "",
    closeLabel: "",
    termsCloseLabel: "",
  },
  restyled: {
    highestBid: 45,
    nextBid: 50,
    closesAt: inAMinute(),
    accentColor: "#FFC107",
    trackColor: "#00000099",
    trackTextColor: "#FFF8E1",
    clockColor: "colors.primary",
    spacing: { paddingLeft: 4, marginBottom: 6 } as TSpacing,
  },
  // The words on each fill in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: { clockTextColor: "#101010" },
  // A see-through Custom button and track, outlined.
  outlined: { highestBid: 45, nextBid: 50, closesAt: inAMinute(), trackColor: "transparent", outlineColor: "colors.accent" },
  // The outline cleared: none.
  outlineCleared: { highestBid: 45, nextBid: 50, closesAt: inAMinute(), trackColor: "#00000099", outlineColor: "" },
  // What a bad publish could send to the colours: a hex cut short, words, blanks, a number, a name cut short.
  badColours: {
    highestBid: 45,
    nextBid: 50,
    closesAt: inAMinute(),
    accentColor: "#12",
    trackColor: "dark-ish",
    outlineColor: "",
    trackTextColor: "  ",
    slideTextColor: 7 as unknown as string,
    clockColor: "colors.",
    clockTextColor: "white-ish",
    sheetButtonColor: "#12",
    sheetButtonTextColor: "",
  },
  badBiddingWarColour: { highestBid: 80, nextBid: 85, extended: true, extendedSeconds: 30, closesAt: inAMinute(), biddingWarColor: "red-ish" },
  // What a bad publish could send: words where words go are numbers, colours aren't colours, spacing is broken.
  badLiveLayerValues: {
    highestBid: 45,
    nextBid: 50,
    closesAt: inAMinute(),
    bidLabel: 7 as unknown as string,
    customLabel: false as unknown as string,
    accentColor: 5 as unknown as string,
    outlineColor: 8 as unknown as string,
    termsText: 3 as unknown as string,
    notSentLabel: 42 as unknown as string,
    spacing: { paddingTop: "abc", marginLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, LiveBidBar01Props>;
