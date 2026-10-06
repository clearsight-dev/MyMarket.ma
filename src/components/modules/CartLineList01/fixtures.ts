import type { TSpacing } from "@tiledev/types";
import type { CartLineList01Props, CartLineListItem } from "./index";

const MINUTE = 60_000;
/** A reservation ending `minutes` after the moment it's called (a negative number: already ended). */
export const reservedForMinutes = (minutes: number) => new Date(Date.now() + minutes * MINUTE).toISOString();

/** The cart's lines as the screen passes them, the money formatted. */
export const lines = {
  dress: {
    id: "line-1",
    title: "Blush Wrap Dress",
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
} satisfies Record<string, CartLineListItem>;

const everyLine: CartLineListItem[] = [lines.dress, lines.candleAdhesive, lines.holidayMug, lines.prizeEarrings, lines.lastBowClips];

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  lines: { items: everyLine },
  oneLine: { items: [lines.dress] },
  // A change to the dress is in flight.
  dressUpdating: { items: [{ ...lines.dress, busy: true }, lines.lastBowClips] },
  // The last one: `−` now means taking it out of the cart.
  quantityOne: { items: [{ ...lines.dress, quantity: 1 }] },
  reservationEnded: { items: [{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(-2) }] },
  // A reservation date that can't be read: no reservation line, the rest of the row as usual.
  reservationUnreadable: { items: [{ ...lines.candleAdhesive, reservedUntil: "tonight" }] },
  // Two of the mug on its plan: the note is for the whole line.
  preOrderTwo: { items: [{ ...lines.holidayMug, quantity: 2, preOrderDueLater: "$36.00" }] },
  // A cart read before the app asked for the amounts: neither is known.
  preOrderAmountsUnknown: { items: [{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }] },
  preOrderAmountsUnknownRelabelled: {
    items: [{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }],
    preOrderLabelWithoutAmount: "Coming soon",
  },
  // A PM's words without {amount} need none: shown as they are, known or not.
  preOrderWordsWithoutAmount: {
    items: [{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }],
    preOrderLabel: "Pre-order",
    preOrderNote: "Ships when it arrives",
  },
  loading: { loading: true },
  // A refetch while lines are showing keeps them.
  reloadingWithLines: { items: [lines.dress], loading: true },
  loadingRelabelled: { loading: true, loadingLabel: "Fetching your bag" },
  loadingLabelCleared: { loading: true, loadingLabel: "" },
  empty: { items: [] },
  hidden: { items: everyLine, hidden: true },
  hiddenWhileLoading: { hidden: true, loading: true },
  withBottomInset: { items: [lines.dress], bottomInset: 34 },
  relabelled: {
    items: everyLine,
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
  relabelledUpdating: { items: [{ ...lines.dress, busy: true }], updatingLabel: "Changing {title}" },
  relabelledEnded: { items: [{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(-2) }], reservationExpiredLabel: "Hold ended" },
  // A prize card in other colours, from the Live Layer.
  prizeRestyled: {
    items: [lines.prizeEarrings],
    prizeCardColor: "colors.surface",
    prizeCardBorderColor: "colors.primary",
    prizeIconColor: "colors.accent",
    prizeFullPriceColor: "colors.muted",
  },
  // A PM who empties every word: each falls back to its default.
  wordsCleared: {
    items: everyLine,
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
  wordsClearedEnded: { items: [{ ...lines.candleAdhesive, reservedUntil: reservedForMinutes(-2) }], reservationExpiredLabel: "" },
  wordsClearedAmountsUnknown: {
    items: [{ ...lines.holidayMug, preOrderDueNow: null, preOrderDueLater: null }],
    preOrderLabelWithoutAmount: "",
  },
  wordsClearedUpdating: { items: [{ ...lines.dress, busy: true }], updatingLabel: "" },
  pmHidesRemoveAndDividers: { items: [lines.dress, lines.lastBowClips], showRemoveButton: false, showDividers: false },
  pmLook: {
    items: [lines.dress, lines.candleAdhesive, lines.holidayMug],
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
  pmSpinnerColor: { items: [{ ...lines.dress, busy: true }], accentColor: "#BBBBBB" },
  // What a bad publish could send: words and out-of-range numbers in the number fields, and words
  // and negatives in the spacing.
  badLiveLayerValues: {
    items: everyLine,
    imageSize: "big" as unknown as number,
    imageRadius: 300,
    bottomInset: "tall" as unknown as number,
    sizeLabel: 3 as unknown as string,
    showRemoveButton: "yes" as unknown as boolean,
    spacing: { paddingTop: "lots", paddingLeft: -4, marginBottom: "6" } as unknown as TSpacing,
  },
} satisfies Record<string, CartLineList01Props>;
