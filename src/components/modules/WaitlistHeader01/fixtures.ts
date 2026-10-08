import type { TSpacing } from "@tiledev/types";
import { WAITLIST_READY_FILTER, WAITLIST_WAITING_FILTER, type WaitlistHeader01Props } from "./index";

/** What the sheet hands back, so tests can say what was applied. */
export const inputs = {
  ready: WAITLIST_READY_FILTER,
  waiting: WAITLIST_WAITING_FILTER,
  priceTwentyToSixty: JSON.stringify({ price: { min: 20, max: 60 } }),
  priceFromThirty: JSON.stringify({ price: { min: 30 } }),
};

/** Five sizes: three ready (two to buy, one in the cart), two waiting; $20 to $175. */
const waitlist = { count: 5, readyCount: 3, waitingCount: 2, lowestPrice: 20, highestPrice: 175 };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  fiveSizes: { ...waitlist },
  oneSize: { count: 1, readyCount: 0, waitingCount: 1, lowestPrice: 29, highestPrice: 29 },
  filtered: { ...waitlist, shownCount: 2, selectedFilters: [inputs.ready, inputs.priceTwentyToSixty] },
  filteredFrom: { ...waitlist, shownCount: 3, selectedFilters: [inputs.priceFromThirty] },
  nothingReady: { ...waitlist, readyCount: 0, waitingCount: 5 },
  sheetOpen: { ...waitlist, filterSheetVisible: true },
  sheetOpenFiltered: { ...waitlist, shownCount: 2, filterSheetVisible: true, selectedFilters: [inputs.ready, inputs.priceTwentyToSixty] },
  // One price on the whole waitlist: nothing to narrow, so no price section.
  sheetOpenOnePrice: { count: 2, readyCount: 1, waitingCount: 1, lowestPrice: 29, highestPrice: 29, filterSheetVisible: true },
  everythingHidden: { ...waitlist, showFilter: false, showCount: false },
  sheetOverHiddenBar: { ...waitlist, showFilter: false, showCount: false, filterSheetVisible: true },
  relabelled: {
    ...waitlist,
    shownCount: 2,
    selectedFilters: [inputs.ready],
    filterLabel: "Narrow",
    filteredCountLabel: "Showing {shown} / {count}",
    readyFilterLabel: "Buy now",
    filterSheetVisible: true,
    filterSheetTitle: "Narrow your list",
    statusFilterLabel: "Where it stands",
    waitingFilterLabel: "Still sold out",
    priceFilterLabel: "What it costs",
  },
  countRelabelled: { ...waitlist, countLabel: "{count} sizes saved" },
  // Words a PM emptied: every control keeps its default.
  wordsCleared: {
    ...waitlist,
    selectedFilters: [inputs.waiting],
    filterSheetVisible: true,
    filterLabel: "",
    countLabel: "",
    filteredCountLabel: "",
    statusFilterLabel: "",
    readyFilterLabel: "",
    waitingFilterLabel: "",
    priceFilterLabel: "",
    filterSheetTitle: "",
    applyLabel: "",
  },
  statusOnly: { ...waitlist, filterSheetVisible: true, showPriceFilter: false },
  priceOnly: { ...waitlist, filterSheetVisible: true, showStatusFilter: false },
  countsHidden: { ...waitlist, filterSheetVisible: true, showFilterCounts: false },
  // What a bad publish could send: words for the spacing and the corners, and counts that aren't counts.
  badLiveLayerValues: {
    count: "five" as unknown as number,
    readyCount: -2,
    waitingCount: Number.NaN,
    lowestPrice: Number.POSITIVE_INFINITY,
    highestPrice: 175,
    filterSheetVisible: true,
    spacing: { paddingLeft: "wide", marginTop: -10 } as unknown as TSpacing,
    filterSheetCornerRadius: "round" as unknown as number,
  },
  colored: { ...waitlist, shownCount: 3, selectedFilters: [inputs.ready], countColor: "#C2185B", appliedFilterColor: "#123456", toolbarButtonColor: "#ABCDEF" },
} satisfies Record<string, WaitlistHeader01Props>;
