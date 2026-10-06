import type { Filter, FilterValue } from "@tiledev/sdk-shopify";
import type { TSpacing } from "@tiledev/types";
import type { CollectionHeader01Props } from "./index";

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

// Shopify's price facet has one value: the whole range the collection's prices span.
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
    // No product in the collection is one: shown, but it can't be picked.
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

/** The heading with its filter sheet open on every facet. */
const sheetOpen = { title: "New Arrivals", filterSheetVisible: true, filters: everyFacet };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  titled: { title: "New Arrivals" },
  filtersApplied: { title: "New Arrivals", filterActive: true },
  titleHidden: { title: "New Arrivals", showTitle: false },
  noTitle: { title: "" },
  filterHidden: { title: "Holiday Ornaments", showFilter: false },
  nothingToShow: { title: "New Arrivals", showTitle: false, showFilter: false },
  storeWording: { title: "Jewelry", filterIcon: "funnel-outline", filterLabel: "Filter jewelry" },
  storeWordingFiltersApplied: { title: "Jewelry", filterActive: true, filterLabel: "Filter jewelry", filtersAppliedLabel: "some filters on" },
  filtersAppliedLabelCleared: { title: "New Arrivals", filterActive: true, filtersAppliedLabel: "" },
  filterLabelCleared: { title: "New Arrivals", filterLabel: "" },
  filterLabelClearedFiltersApplied: { title: "New Arrivals", filterActive: true, filterLabel: "" },
  unknownIcon: { title: "Jewelry", filterIcon: "not-an-icon" },

  // What a bad publish could send: a number for the icon name, and words and negatives in the spacing.
  badLiveLayerValues: {
    title: "New Arrivals",
    filterIcon: 7 as unknown as string,
    spacing: { paddingTop: "abc", paddingRight: -2, marginTop: "6" } as unknown as TSpacing,
  },

  // The filter sheet.
  filterSheetNotOpenedYet: { title: "New Arrivals", filters: everyFacet, selectedFilters: [inputs.inStock] },
  filterSheetNothingPicked: { ...sheetOpen, selectedFilters: [] },
  filterSheetSomePicked: { ...sheetOpen, selectedFilters: [inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty] },
  // Open while the PM hid both the heading and the filter button.
  filterSheetOverHiddenHeader: { ...sheetOpen, showTitle: false, showFilter: false },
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

  // The sort button beside the filter, and its sheet.
  sortShown: { showSort: true },
  sortShownByNewest: { showSort: true, sortId: "created-descending" },
  sortWithTitle: { title: "New Arrivals", showSort: true },
  sortOnly: { showSort: true, showFilter: false },
  sortSheetOpen: { showSort: true, sortId: "price-ascending", sortSheetVisible: true },
  sortRelabelled: {
    showSort: true,
    sortId: "best-selling",
    sortSheetVisible: true,
    sortButtonLabel: "Order: {sort}",
    sortAccessibilityLabel: "Change order, now {sort}",
    sortSheetTitle: "Order by",
    sortCloseLabel: "Done",
    sortBestSellingLabel: "Top sellers",
    sortIcon: "funnel-outline",
    sortColor: "#C2185B",
    sortBorderColor: "#D4A373",
  },
  sortLabelsCleared: { showSort: true, sortSheetVisible: true, sortButtonLabel: "", sortAccessibilityLabel: "", sortSheetTitle: "", sortCloseLabel: "", sortFeaturedLabel: "" },
  // What a bad publish could send: an order the sheet doesn't have, and an icon that isn't one.
  sortUnknownOrder: { showSort: true, sortId: "random" as unknown as "featured", sortIcon: "not-an-icon" },
} satisfies Record<string, CollectionHeader01Props>;
