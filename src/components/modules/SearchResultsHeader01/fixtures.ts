import type { Filter, FilterValue } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { SearchResultsHeader01Props } from "./index";

/** One of a facet's values, as Shopify sends it: `input` is what the grid's query takes back. */
const value = (facetId: string, label: string, count: number, input: object): FilterValue => ({
  id: `${facetId}.${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
  label,
  count,
  input: JSON.stringify(input),
});

/** What the store sends as the inputs, so tests can say what the filter sheet hands back. */
export const inputs = {
  inStock: JSON.stringify({ available: true }),
  outOfStock: JSON.stringify({ available: false }),
  dresses: JSON.stringify({ productType: "Dresses" }),
  tops: JSON.stringify({ productType: "Tops" }),
  ivory: JSON.stringify({ variantOption: { name: "Color", value: "Ivory" } }),
  sage: JSON.stringify({ variantOption: { name: "Color", value: "Sage" } }),
  handmade: JSON.stringify({ productMetafield: { namespace: "custom", key: "handmade", value: "true" } }),
  priceTwentyToEighty: JSON.stringify({ price: { min: 20, max: 80 } }),
};

const availability: Filter = {
  id: "filter.v.availability",
  label: "Availability",
  type: "LIST",
  values: [
    value("filter.v.availability", "In stock", 24, { available: true }),
    value("filter.v.availability", "Out of stock", 6, { available: false }),
  ],
};

// Shopify's price facet has one value: the whole range the results' prices span.
const price: Filter = {
  id: "filter.v.price",
  label: "Price",
  type: "PRICE_RANGE",
  values: [{ id: "filter.v.price", label: "Price", count: 0, input: JSON.stringify({ price: { min: 0, max: 120 } }) }],
};

const productType: Filter = {
  id: "filter.p.product_type",
  label: "Product type",
  type: "LIST",
  values: [
    value("filter.p.product_type", "Dresses", 12, { productType: "Dresses" }),
    value("filter.p.product_type", "Tops", 8, { productType: "Tops" }),
    // No product in the results is one: shown, but it can't be picked.
    value("filter.p.product_type", "Ornaments", 0, { productType: "Ornaments" }),
  ],
};

const color: Filter = {
  id: "filter.v.option.color",
  label: "Color",
  type: "LIST",
  values: [
    value("filter.v.option.color", "Ivory", 9, { variantOption: { name: "Color", value: "Ivory" } }),
    value("filter.v.option.color", "Sage", 4, { variantOption: { name: "Color", value: "Sage" } }),
  ],
};

const handmade: Filter = {
  id: "filter.p.m.custom.handmade",
  label: "Handmade",
  type: "BOOLEAN",
  values: [value("filter.p.m.custom.handmade", "Yes", 5, { productMetafield: { namespace: "custom", key: "handmade", value: "true" } })],
};

// A facet the store lists with nothing in it: left out.
const material: Filter = { id: "filter.p.m.custom.material", label: "Material", type: "LIST", values: [] };

const everyFacet = [availability, price, productType, color, handmade, material];

/** What every state shares: a search with matches. */
const searched = { visible: true, query: "linen" };

/** The heading with its filter sheet open on every facet. */
const sheetOpen = { ...searched, count: 24, filterSheetVisible: true, filters: everyFacet };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  results: { ...searched, count: 24 },
  countOfZero: { ...searched, count: 0 },
  countOfOne: { ...searched, count: 1 },
  countNotKnownYet: { ...searched, count: null },
  filtersApplied: { ...searched, count: 6, filterActive: true },
  countHidden: { ...searched, count: 24, showCount: false },
  filterHidden: { ...searched, count: 24, showFilter: false },
  noResults: { visible: false, query: "linen", count: 0 },
  storeWording: {
    ...searched,
    count: 24,
    title: "Results for {query}",
    countLabel: "{count} pieces found",
    filterIcon: "funnel-outline",
    filterLabel: "Narrow these results",
  },
  storeWordingOneFound: { ...searched, count: 1, countLabel: "{count} pieces found", countLabelOne: "{count} piece found" },
  storeWordingFiltersApplied: { ...searched, count: 6, filterActive: true, filterLabel: "Narrow these results", filtersAppliedLabel: "some filters on" },
  filtersAppliedLabelCleared: { ...searched, count: 6, filterActive: true, filtersAppliedLabel: "" },
  filterLabelCleared: { ...searched, count: 6, filterLabel: "" },
  filterLabelClearedFiltersApplied: { ...searched, count: 6, filterActive: true, filterLabel: "" },
  unknownIcon: { ...searched, count: 24, filterIcon: "not-an-icon" },

  // What a bad publish could send: a number for the icon name, and words and negatives in the spacing.
  badLiveLayerValues: {
    ...searched,
    count: 24,
    filterIcon: 42 as unknown as string,
    spacing: { paddingTop: "lots", paddingLeft: -8, marginBottom: "12" } as unknown as TSpacing,
  },

  // The filter sheet.
  filterSheetNotOpenedYet: { ...searched, count: 24, filters: everyFacet, selectedFilters: [inputs.inStock] },
  filterSheetNothingPicked: { ...sheetOpen, selectedFilters: [] },
  filterSheetSomePicked: { ...sheetOpen, selectedFilters: [inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty] },
  // Open while there are no results to head: the filters applied left none.
  filterSheetOverHiddenHeader: { ...sheetOpen, visible: false, count: 0 },
  filterSheetNoFilters: { ...sheetOpen, filters: [] },
  filterSheetNoFiltersWithoutMessage: { ...sheetOpen, filters: [], emptyLabel: "" },
  filterSheetInStockToggleHidden: { ...sheetOpen, showInStock: false },
  filterSheetListFiltersHidden: { ...sheetOpen, showListFilters: false },
  filterSheetPriceHidden: { ...sheetOpen, showPriceFilter: false },
  filterSheetCountsHidden: { ...sheetOpen, showFilterCounts: false },
  filterSheetRelabelled: {
    ...sheetOpen,
    filterSheetTitle: "Refine",
    inStockLabel: "Ready to Ship",
    clearLabel: "Reset",
    applyLabel: "Show Results",
    closeLabel: "Close",
    priceMinLabel: "From",
    priceMaxLabel: "To",
    priceMinAccessibilityLabel: "Lowest price",
    priceMaxAccessibilityLabel: "Highest price",
  },
  // Every word a control or a screen reader needs, emptied by the PM.
  filterSheetLabelsCleared: {
    ...sheetOpen,
    filterSheetTitle: "",
    inStockLabel: "",
    clearLabel: "",
    applyLabel: "",
    closeLabel: "",
    priceMinAccessibilityLabel: "",
    priceMaxAccessibilityLabel: "",
  },
  // What a bad publish could send: a word, or a number past the 0–24 range, for the corner radius.
  filterSheetBadCornerRadius: { ...sheetOpen, filterSheetCornerRadius: "round" as unknown as number },
  filterSheetCornerRadiusTooLarge: { ...sheetOpen, filterSheetCornerRadius: 99 },
} satisfies Record<string, SearchResultsHeader01Props>;
