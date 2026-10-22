import type { CartLine, CartPageLine, Money } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { CartLineList01Props } from "./index";

/** A line as a test describes it: what the row should show, with prices as the shopper reads them. */
export interface LineSpec {
  id: string;
  title: string;
  handle?: string;
  variantTitle?: string;
  imageUrl?: string | null;
  price: string;
  quantity: number;
  canIncrease: boolean;
  preOrder?: boolean;
  preOrderDueNow?: string | null;
  preOrderDueLater?: string | null;
  reservedUntil?: string | null;
  giveaway?: boolean;
  costsNothing?: boolean;
  fullPrice?: string | null;
  busy?: boolean;
  service?: boolean;
  /** The size can't be bought any more. */
  soldOut?: boolean;
}

const usd = (text: string): Money => ({ amount: text.replace(/[^0-9.]/g, ""), currencyCode: "USD" });

/**
 * sdk-shopify's `CartPageLine` for a spec, as `useCartPage` hands it over: the money as `Money`, the
 * reservation as a time, a prize's price and a pre-order's amounts. The tile formats them back.
 */
export function cartLine(spec: LineSpec): CartPageLine {
  const price = usd(spec.price);
  const holdEndsAt = spec.reservedUntil ? Date.parse(spec.reservedUntil) : Number.NaN;
  const line = {
    id: spec.id,
    quantity: spec.quantity,
    merchandise: {
      id: `gid://shopify/ProductVariant/${spec.id}`,
      title: spec.variantTitle ?? "Default Title",
      availableForSale: spec.soldOut !== true,
      price,
      image: spec.imageUrl ? { url: spec.imageUrl, altText: null, width: null, height: null } : null,
    },
    product: { id: `gid://shopify/Product/${spec.id}`, title: spec.title, handle: spec.handle ?? `product-${spec.id}` },
    attributes: [],
    sellingPlanId: spec.preOrder ? "gid://shopify/SellingPlan/1" : null,
    cost: {
      totalAmount: { amount: (Number(price.amount) * spec.quantity).toFixed(2), currencyCode: "USD" },
      amountPerQuantity: price,
      compareAtAmountPerQuantity: null,
    },
  } as unknown as CartLine;
  return {
    id: spec.id,
    line,
    quantity: spec.quantity,
    unitPrice: price,
    canIncrease: spec.canIncrease,
    preOrder: spec.preOrder
      ? { dueNow: spec.preOrderDueNow ? usd(spec.preOrderDueNow) : null, dueLater: spec.preOrderDueLater ? usd(spec.preOrderDueLater) : null }
      : null,
    busy: spec.busy === true,
    holdExpiresAt: Number.isFinite(holdEndsAt) ? holdEndsAt : null,
    prize: spec.giveaway ? { nowPerUnit: price, costsNothing: spec.costsNothing === true, fullPrice: spec.fullPrice ? usd(spec.fullPrice) : null } : null,
    isServiceLine: spec.service === true,
  };
}

export const cartLines = (specs: LineSpec[]): CartPageLine[] => specs.map(cartLine);

const MINUTE = 60_000;
/** A reservation ending `minutes` after the moment it's called (a negative number: already ended). */
export const reservedForMinutes = (minutes: number) => new Date(Date.now() + minutes * MINUTE).toISOString();

/** The cart's lines, as specs (`cartLine` turns each into what the SDK hands the tile). */
export const lines = {
  dress: {
    id: "line-1",
    title: "Blush Wrap Dress",
    handle: "blush-wrap-dress",
    variantTitle: "S",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/blush-wrap.jpg",
    price: "$29.00",
    quantity: 2,
    canIncrease: true,
  },
  // Reserved by Cart Hold, a product with no real options, and a photo the SDK already sized.
  candleAdhesive: {
    id: "line-2",
    title: "Fox Run Stick-Um Candle Adhesive, 0.5-Ounce",
    variantTitle: "Default Title",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/stick-um_660x.jpg",
    price: "$6.99",
    quantity: 1,
    canIncrease: true,
    reservedUntil: reservedForMinutes(30),
  },
  // A pre-order with no photo, on a pre-authorize plan: nothing at checkout, the price when it ships.
  holidayMug: {
    id: "line-3",
    title: "Holiday Mug",
    variantTitle: "12 oz",
    imageUrl: null,
    price: "$18.00",
    quantity: 1,
    canIncrease: true,
    preOrder: true,
    preOrderDueNow: "$0.00",
    preOrderDueLater: "$18.00",
  },
  // A giveaway prize the store has made free. An earlier build may have stamped it with a reservation: it shows none.
  prizeEarrings: {
    id: "line-4",
    title: "Pearl Drop Earrings",
    handle: "pearl-drop-earrings",
    variantTitle: "Gold",
    imageUrl: "https://cdn.shopify.com/s/files/1/0688/products/pearl-drop.jpg",
    price: "$0.00",
    quantity: 1,
    canIncrease: true,
    giveaway: true,
    costsNothing: true,
    fullPrice: "$32.99",
    reservedUntil: reservedForMinutes(30),
  },
  // The cart holds every unit in stock: `+` is off.
  lastBowClips: {
    id: "line-5",
    title: "Velvet Bow Clip",
    price: "$12.00",
    quantity: 3,
    canIncrease: false,
  },
} satisfies Record<string, LineSpec>;

export const everyLine: LineSpec[] = [lines.dress, lines.candleAdhesive, lines.holidayMug, lines.prizeEarrings, lines.lastBowClips];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  lines: { lines: cartLines(everyLine) },
  oneLine: { lines: cartLines([lines.dress]) },
  // A change to the dress is in flight.
  dressUpdating: { lines: cartLines([{ ...lines.dress, busy: true }, lines.lastBowClips]) },
  // The last one: `−` now means taking it out of the cart.
  quantityOne: { lines: cartLines([{ ...lines.dress, quantity: 1 }]) },
  reservationEnded: { lines: cartLines([{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(-2) }]) },
  // A reservation date that can't be read: no reservation line, the rest of the row as usual.
  reservationUnreadable: { lines: cartLines([{ ...lines.candleAdhesive, reservedUntil: "tonight" }]) },
  // Two of the mug on its plan: the note is for the whole line.
  preOrderTwo: { lines: cartLines([{ ...lines.holidayMug, quantity: 2, preOrderDueLater: "$36.00" }]) },
  // A cart read before the app asked for the amounts: neither is known.
  preOrderAmountsUnknown: { lines: cartLines([{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }]) },
  preOrderAmountsUnknownRelabelled: {
    lines: cartLines([{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }]),
    preOrderLabelWithoutAmount: "Coming soon",
  },
  // A PM's words without {amount} need none: shown as they are, known or not.
  preOrderWordsWithoutAmount: {
    lines: cartLines([{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }]),
    preOrderLabel: "Pre-order",
    preOrderNote: "Ships when it arrives",
  },
  loading: { loading: true },
  // A refetch while lines are showing keeps them.
  reloadingWithLines: { lines: cartLines([lines.dress]), loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Fetching your bag" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  empty: { lines: cartLines([]) },
  hidden: { lines: cartLines(everyLine), hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  withBottomInset: { lines: cartLines([lines.dress]), bottomInset: 34 },
  relabelled: {
    lines: cartLines(everyLine),
    sizeLabel: "{size} size",
    preOrderLabel: "Held for {amount}",
    preOrderNote: "{amount} when it lands",
    reservedLabel: "Held until {time}",
    reservationExpiredLabel: "Hold ended",
    freeLabel: "On us",
    prizePriceLabel: "Cost:",
    prizeLabel: "You won this",
    fullPriceLabel: "{price} before",
    increaseLabel: "One more {title}",
    decreaseLabel: "One less {title}",
    removeLabel: "Take out {title}",
    quantityLabel: "{count} in the bag",
    updatingLabel: "Changing {title}",
  },
  relabelledUpdating: { lines: cartLines([{ ...lines.dress, busy: true }]), updatingLabel: "Changing {title}" },
  relabelledEnded: { lines: cartLines([{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(-2) }]), reservationExpiredLabel: "Hold ended" },
  // A prize card in other colours, from the Live Layer.
  prizeRestyled: {
    lines: cartLines([lines.prizeEarrings]),
    prizeCardColor: "#F1F1F1",
    prizeCardBorderColor: "colors.primary",
    prizeIconColor: "colors.accent",
    prizeFullPriceColor: "#707070",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    lines: cartLines(everyLine),
    sizeLabel: "",
    preOrderLabel: "",
    preOrderNote: "",
    preOrderLabelWithoutAmount: "",
    reservedLabel: "",
    reservationExpiredLabel: "",
    freeLabel: "",
    prizePriceLabel: "",
    prizeLabel: "",
    fullPriceLabel: "",
    increaseLabel: "",
    decreaseLabel: "",
    removeLabel: "",
    quantityLabel: "",
    updatingLabel: "",
  },
  wordsClearedEnded: { lines: cartLines([{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(-2) }]), reservationExpiredLabel: "" },
  wordsClearedAmountsUnknown: {
    lines: cartLines([{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }]),
    preOrderLabelWithoutAmount: "",
  },
  wordsClearedUpdating: { lines: cartLines([{ ...lines.dress, busy: true }]), updatingLabel: "" },
  pmHidesRemoveAndDividers: { lines: cartLines([lines.dress, lines.lastBowClips]), showRemoveButton: false, showDividers: false },
  pmLook: {
    lines: cartLines([lines.dress, lines.candleAdhesive, lines.holidayMug]),
    imageSize: 80,
    imageRadius: 40,
    titleColor: "#111111",
    titleTypography: { fontSize: 14 },
    sizeColor: "#222222",
    priceColor: "#333333",
    priceTypography: { fontSize: 14 },
    reservationColor: "#444444",
    preOrderColor: "#555555",
    preOrderBackgroundColor: "#666666",
    stepperBorderColor: "#777777",
    stepperIconColor: "#888888",
    removeIconColor: "#999999",
    dividerColor: "#AAAAAA",
    spacing: { paddingTop: 8, paddingBottom: 8, marginLeft: 4 },
  },
  pmSpinnerColor: { lines: cartLines([{ ...lines.dress, busy: true }]), accentColor: "#BBBBBB" },
  // Each line on a card: the stack 8 in from the edges, the cards in their own defaults.
  cards: {
    lines: cartLines([lines.dress, lines.prizeEarrings, lines.lastBowClips]),
    lineStyle: "cards",
    spacing: { paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8 },
  },
  cardsRestyled: {
    lines: cartLines([lines.dress, lines.lastBowClips]),
    lineStyle: "cards",
    cardColor: "#F1F1F1",
    cardRadius: 10,
    cardSpacing: { paddingTop: 12, paddingRight: 12, paddingBottom: 12, paddingLeft: 12 },
    cardGap: 20,
  },
  // A boutique's line: a tall photo shown whole on white, the size beside the title, the line's total,
  // the box stepper, and words on a line that sold out.
  boutiqueLine: {
    lines: cartLines([lines.dress, { ...lines.lastBowClips, soldOut: true }]),
    imageSize: 90,
    imageAspectRatio: "5:7",
    imageFit: "contain",
    imageBackgroundColor: "#FFFFFF",
    sizePlacement: "besideTitle",
    sizeLabel: "{size}",
    priceShows: "lineTotal",
    stepperStyle: "box",
    showSoldOut: true,
    soldOutColor: "colors.accent",
  },
  boutiqueLineUpdating: { lines: cartLines([{ ...lines.dress, busy: true }]), stepperStyle: "box" },
  // A line that sold out beside one that didn't, every line option left as it is.
  soldOutLine: { lines: cartLines([lines.dress, { ...lines.lastBowClips, soldOut: true }]) },
  soldOutWordsCleared: { lines: cartLines([{ ...lines.lastBowClips, soldOut: true }]), showSoldOut: true, soldOutLabel: "" },
  // The PM's colours as the theme's: the six names.
  themeColours: {
    lines: cartLines([lines.dress, lines.candleAdhesive, lines.holidayMug, { ...lines.lastBowClips, soldOut: true }]),
    showSoldOut: true,
    imageBackgroundColor: "colors.accent",
    titleColor: "colors.primary",
    sizeColor: "colors.accent",
    priceColor: "colors.primary",
    reservationColor: "colors.accent",
    preOrderColor: "colors.onAccent",
    preOrderBackgroundColor: "colors.accent",
    stepperBorderColor: "colors.primary",
    stepperIconColor: "colors.primary",
    removeIconColor: "colors.accent",
    dividerColor: "colors.onBackground",
    soldOutColor: "colors.primary",
  },
  // What a bad publish could send to the colours: a hex cut short, words, a blank, a number, a name cut short.
  badColours: {
    lines: cartLines([lines.dress, lines.candleAdhesive, lines.holidayMug, lines.prizeEarrings, { ...lines.lastBowClips, soldOut: true }]),
    showSoldOut: true,
    imageBackgroundColor: "#12",
    titleColor: "grey-ish",
    sizeColor: "  ",
    priceColor: 7 as unknown as string,
    reservationColor: "colors.",
    preOrderColor: "#GGGGGG",
    preOrderBackgroundColor: "",
    prizeCardColor: "blush",
    prizeCardBorderColor: "rose",
    prizeIconColor: "#1",
    prizeFullPriceColor: "warm grey",
    stepperBorderColor: "ring",
    stepperIconColor: "ink",
    removeIconColor: "bin",
    dividerColor: "line",
    soldOutColor: "red-ish",
  },
  badCardAndSpinnerColours: { lines: cartLines([{ ...lines.dress, busy: true }]), lineStyle: "cards", cardColor: "#12", accentColor: "brand" },
  // What a bad publish could send: words and out-of-range numbers in the number fields, and words
  // and negatives in the spacing.
  badLiveLayerValues: {
    lines: cartLines(everyLine),
    imageSize: "big" as unknown as number,
    imageRadius: 300,
    bottomInset: "tall" as unknown as number,
    sizeLabel: 3 as unknown as string,
    showRemoveButton: "yes" as unknown as boolean,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
  // What a bad publish could send to the line options: choices that don't exist, and words and
  // out-of-range numbers for the cards.
  badLineOptions: {
    lines: cartLines([lines.dress, { ...lines.lastBowClips, soldOut: true }]),
    lineStyle: "grid" as unknown as "cards",
    imageAspectRatio: "tall",
    imageFit: "stretch" as unknown as "cover",
    sizePlacement: "above" as unknown as "below",
    priceShows: "both" as unknown as "unit",
    stepperStyle: "pill" as unknown as "box",
    showSoldOut: "yes" as unknown as boolean,
  },
  badCardValues: {
    lines: cartLines([lines.dress, lines.lastBowClips]),
    lineStyle: "cards",
    cardRadius: 99,
    cardGap: "wide" as unknown as number,
    cardSpacing: { paddingTop: -3, paddingLeft: "lots" } as unknown as TSpacing,
  },
} satisfies Record<string, CartLineList01Props>;
