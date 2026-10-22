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

/** The heading over every facet: its filter button opens them in the sheet. */
const withEveryFacet = { ...searched, count: 24, filters: everyFacet };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  results: { ...searched, count: 24 },
  countOfZero: { ...searched, count: 0 },
  countOfOne: { ...searched, count: 1 },
  countNotKnownYet: { ...searched, count: null },
  countHidden: { ...searched, count: 24, showCount: false },
  buttonsHidden: { ...searched, count: 24, showFilter: false, showSort: false, showLayoutSwitch: false },
  noResults: { visible: false, query: "linen", count: 0 },
  storeWording: {
    ...searched,
    count: 24,
    title: "Results for {query}",
    countLabel: "{count} pieces found",
    sortLabel: "Order",
    filterLabel: "Refine",
  },
  storeWordingOneFound: { ...searched, count: 1, countLabel: "{count} pieces found", countLabelOne: "{count} piece found" },
  // What a bad publish could send: words and negatives in the spacing.
  badLiveLayerValues: {
    ...searched,
    count: 24,
    spacing: { paddingTop: "lots", paddingLeft: -8, marginBottom: "12" } as unknown as TSpacing,
  },
  threePerRow: { ...searched, count: 24, columns: "3" },
  chips: { ...searched, count: 6, filters: everyFacet, selectedFilters: [inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty] },

  // The sort sheet, which the sort button opens: Shopify's search sorts by relevance or price only.
  sortedHighToLow: { ...searched, count: 24, sortId: "price-descending" },
  sortRelabelled: { ...searched, count: 24, sortRelevanceLabel: "Best matches", sortApplyLabel: "Show" },
  sortUnknownOrder: { ...searched, count: 24, sortId: "best-selling" as unknown as "relevance" },

  // The filter sheet, which the filter button opens (the same file as CollectionHeader01's, whose tests cover it all).
  filterSheetNotOpenedYet: { ...withEveryFacet, selectedFilters: [inputs.inStock] },
  filterSheetNothingPicked: { ...withEveryFacet, selectedFilters: [] },
  // What a bad publish could send to every colour: a hex cut short or too long, words, a blank, a number,
  // a name cut short. A chip applied, so each colour is drawn.
  badColours: {
    ...withEveryFacet,
    selectedFilters: [inputs.dresses],
    titleColor: "#12",
    countColor: "grey-ish",
    toolbarButtonColor: "  ",
    toolbarButtonTextColor: 7 as unknown as string,
    toolbarButtonBorderColor: "colors.",
    appliedFilterColor: "#GGGGGG",
    appliedFilterTextColor: "paper",
    layoutSwitchColor: "ink",
    filterSheetBackgroundColor: "white-ish",
    filterSheetTextColor: "#1234567",
    filterSheetHintColor: "grey",
    filterSheetAccentColor: "brand",
    filterSheetAccentTextColor: "",
  },
  filterSheetSomePicked: { ...withEveryFacet, selectedFilters: [inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty] },
  // No results to head while the sheet is open: the filters applied left none.
  filterSheetOverHiddenHeader: { ...withEveryFacet, visible: false, count: 0 },

  // The second layouts (2026-10-14; the sheets' files are CollectionHeader01's, whose tests cover them all).
  // Outlined buttons beside the title: the order's words alone, a fuller name for screen readers.
  outlinedBesideTitle: {
    ...withEveryFacet,
    selectedFilters: [inputs.dresses],
    toolbarLayout: "outlined",
    buttonsBesideTitle: true,
    showLayoutSwitch: false,
    sortLabel: "{sort}",
    sortAccessibilityLabel: "Sort, now {sort}",
    toolbarButtonHeight: 44,
    toolbarButtonCornerRadius: 8,
  },
  // The orders the screen chose, in its order.
  sortChoicesReordered: { ...searched, count: 24, sortChoices: ["relevance", "price-descending", "price-ascending"] },
  sortTickList: { ...searched, count: 24, sortSheetLayout: "tickList", sortId: "price-ascending" },
  filterSheetChips: { ...withEveryFacet, filterSheetLayout: "chips", filterSheetButtonCornerRadius: 24, selectedFilters: [] },
  // The words on the sheets in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: {
    filterSheetTextColor: "#101010",
    filterSheetHintColor: "#202020",
    filterSheetAccentTextColor: "#303030",
  },

  // No heading over the results: the count alone, or nothing over the buttons.
  titleHidden: { ...searched, count: 24, showTitle: false },
  titleAndCountHidden: { ...searched, count: 24, showTitle: false, showCount: false },
  // What a bad publish could send: a word for the switch, which keeps the title.
  showTitleAsWord: { ...searched, count: 24, showTitle: "no" as unknown as boolean },
} satisfies Record<string, SearchResultsHeader01Props>;
