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
  priceFromTwenty: JSON.stringify({ price: { min: 20 } }),
  priceUpToEighty: JSON.stringify({ price: { max: 80 } }),
  // A colour applied earlier that the collection's facets no longer list.
  yellow: JSON.stringify({ variantOption: { name: "Color", value: "Yellow" } }),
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

/** The heading over every facet: its filter button opens them in the sheet. */
const withEveryFacet = { title: "New Arrivals", filters: everyFacet };

/** Props for each state the tile can be in: what its tests render. */
export const fixtures = {
  titled: { title: "New Arrivals" },
  titleHidden: { title: "New Arrivals", showTitle: false },
  noTitle: { title: "" },
  buttonsHidden: { title: "Holiday Ornaments", showFilter: false, showSort: false, showLayoutSwitch: false },
  nothingToShow: { title: "New Arrivals", showTitle: false, showFilter: false, showSort: false, showLayoutSwitch: false },
  storeWording: {
    title: "Jewelry",
    sortLabel: "Order",
    filterLabel: "Refine",
    filtersAppliedLabel: "{count} on",
    filters: everyFacet,
    showAppliedFilters: true, selectedFilters: [inputs.ivory],
  },
  // Every word a control or a screen reader needs, emptied by the PM.
  toolbarLabelsCleared: {
    sortLabel: "",
    filterLabel: "",
    filtersAppliedLabel: "",
    layoutSwitchLabel: "",
    oneColumnLabel: "",
    twoColumnsLabel: "",
    threeColumnsLabel: "",
    removeFilterLabel: "",
    filters: everyFacet,
    showAppliedFilters: true, selectedFilters: [inputs.ivory],
  },
  // What a bad publish could send: words and negatives in the spacing, and a layout the switch doesn't have.
  badLiveLayerValues: {
    title: "New Arrivals",
    columns: "4" as "2",
    spacing: { paddingTop: "abc", paddingRight: -2, marginTop: "6" } as unknown as TSpacing,
  },

  // The products-per-row switch.
  threePerRow: { columns: "3" },
  switchRelabelled: { layoutSwitchLabel: "Layout", oneColumnLabel: "Big", twoColumnsLabel: "Medium", threeColumnsLabel: "Small" },
  switchColored: { columns: "1", layoutSwitchColor: "#C2185B" },

  // A chip per filter applied.
  chips: {
    filters: everyFacet,
    showAppliedFilters: true, selectedFilters: [inputs.inStock, inputs.ivory, inputs.priceTwentyToEighty, inputs.yellow],
  },
  chipsOpenEndedPrices: { filters: everyFacet, showAppliedFilters: true, selectedFilters: [inputs.priceFromTwenty, inputs.priceUpToEighty] },
  chipsHidden: { filters: everyFacet, selectedFilters: [inputs.ivory] },
  chipsRelabelled: {
    filters: everyFacet,
    showAppliedFilters: true, selectedFilters: [inputs.ivory, inputs.priceTwentyToEighty],
    removeFilterLabel: "Take off {filter}",
    priceChipBetweenLabel: "{min} to {max}",
    appliedFilterColor: "#C2185B",
    appliedFilterTextColor: "#FFF8E7",
  },
  chipsOnly: { showSort: false, showFilter: false, showLayoutSwitch: false, filters: everyFacet, showAppliedFilters: true, selectedFilters: [inputs.ivory] },

  // The filter sheet, which the filter button opens.
  filterSheetNotOpenedYet: { ...withEveryFacet, showAppliedFilters: true, selectedFilters: [inputs.inStock] },
  filterSheetNothingPicked: { ...withEveryFacet, selectedFilters: [] },
  // What a bad publish could send to every colour: a hex cut short or too long, words, a blank, a number,
  // a name cut short. A chip applied, so each colour is drawn.
  badColours: {
    ...withEveryFacet,
    showAppliedFilters: true, selectedFilters: [inputs.ivory],
    titleColor: "#12",
    toolbarButtonColor: "grey-ish",
    toolbarButtonTextColor: "  ",
    toolbarButtonBorderColor: 7 as unknown as string,
    appliedFilterColor: "colors.",
    appliedFilterTextColor: "#GGGGGG",
    layoutSwitchColor: "ink",
    filterSheetBackgroundColor: "paper",
    filterSheetTextColor: "#1234567",
    filterSheetHintColor: "grey",
    filterSheetAccentColor: "brand",
    filterSheetAccentTextColor: "",
  },
  filterSheetSomePicked: { ...withEveryFacet, showAppliedFilters: true, selectedFilters: [inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty] },
  // The PM hid the heading and every button while the sheet was open.
  filterSheetOverHiddenHeader: { ...withEveryFacet, showTitle: false, showFilter: false, showSort: false, showLayoutSwitch: false },
  filterSheetNoFilters: { ...withEveryFacet, filters: [] },
  filterSheetNoFiltersWithoutMessage: { ...withEveryFacet, filters: [], emptyLabel: "" },
  filterSheetInStockToggleHidden: { ...withEveryFacet, showInStock: false },
  filterSheetListFiltersHidden: { ...withEveryFacet, showListFilters: false },
  filterSheetPriceHidden: { ...withEveryFacet, showPriceFilter: false },
  filterSheetCountsHidden: { ...withEveryFacet, showFilterCounts: false },
  filterSheetRelabelled: {
    ...withEveryFacet,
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
    ...withEveryFacet,
    filterSheetTitle: "",
    inStockLabel: "",
    clearLabel: "",
    applyLabel: "",
    closeLabel: "",
    priceMinAccessibilityLabel: "",
    priceMaxAccessibilityLabel: "",
  },
  // What a bad publish could send: a word, or a number past the 0–24 range, for the corner radius.
  filterSheetBadCornerRadius: { ...withEveryFacet, filterSheetCornerRadius: "round" as unknown as number },
  filterSheetCornerRadiusTooLarge: { ...withEveryFacet, filterSheetCornerRadius: 99 },
  // The words on the sheets in the PM's own colours (§6.2 rule 17), spread over another state's props.
  ownTextColors: {
    filterSheetTextColor: "#101010",
    filterSheetHintColor: "#202020",
    filterSheetAccentTextColor: "#303030",
  },

  // The sort sheet, which the sort button opens.
  sortedLowToHigh: { sortId: "price-ascending" },
  sortRelabelled: {
    sortId: "best-selling",
    sortSheetTitle: "Order by",
    sortCloseLabel: "Done",
    sortApplyLabel: "Show",
    sortBestSellingLabel: "Top sellers",
  },
  sortLabelsCleared: { sortSheetTitle: "", sortCloseLabel: "", sortApplyLabel: "", sortFeaturedLabel: "" },
  // What a bad publish could send: an order the sheet doesn't have.
  sortUnknownOrder: { sortId: "random" as unknown as "featured" },

  // The second layouts (2026-10-14). The outlined bar: Sort with the order chosen, Filter as an icon.
  outlined: {
    toolbarLayout: "outlined",
    showLayoutSwitch: false,
    sortId: "created-descending",
    sortLabel: "Sort: {sort}",
    sortCreatedDescendingLabel: "Date, new to old",
    filters: everyFacet,
    selectedFilters: [],
  },
  outlinedFiltered: {
    toolbarLayout: "outlined",
    showLayoutSwitch: false,
    filters: everyFacet,
    showAppliedFilters: true, selectedFilters: [inputs.ivory, inputs.inStock],
    appliedFilterColor: "#C2185B",
  },
  // The search results' look: taller buttons, the order's words alone, and a fuller name for screen readers.
  outlinedTall: {
    toolbarLayout: "outlined",
    toolbarButtonHeight: 44,
    toolbarButtonCornerRadius: 8,
    sortLabel: "{sort}",
    sortAccessibilityLabel: "Sort, now {sort}",
  },
  outlinedRecolored: { toolbarLayout: "outlined", toolbarButtonColor: "#FFF8E7", toolbarButtonBorderColor: "#C2185B" },
  outlinedWithSwitch: { toolbarLayout: "outlined", columns: "1" },
  // What a bad publish could send: words and numbers past the bounds for the buttons' size, and looks the tile doesn't have.
  toolbarBadSizes: {
    toolbarLayout: "outlined",
    toolbarButtonHeight: "tall" as unknown as number,
    toolbarButtonCornerRadius: 99,
  },
  pillsTooSmall: { toolbarButtonHeight: 10 },
  unknownLayouts: {
    ...withEveryFacet,
    toolbarLayout: "grid" as unknown as "pills",
    sortSheetLayout: "wheel" as unknown as "tickList",
    filterSheetLayout: "cards" as unknown as "chips",
  },

  // The tick list: a tap sorts and closes.
  sortTickList: { sortSheetLayout: "tickList", sortId: "price-ascending", sortSheetTitle: "Sort by" },
  // The orders the screen chose, in its order; ones sdk-shopify doesn't have, and repeats, are left out.
  sortChoicesReordered: {
    sortChoices: ["featured", "best-selling", "price-ascending", "price-descending", "created-descending"],
  },
  sortChoicesWithUnknown: { sortChoices: ["random" as unknown as "featured", "price-descending", "price-descending"] },
  sortChoicesEmpty: { sortChoices: [] },
  sortButtonRounded: { filterSheetButtonCornerRadius: 24 },

  // The chips layout of the filter sheet: every facet open as chips, the price a slider.
  filterSheetChips: { ...withEveryFacet, filterSheetLayout: "chips", selectedFilters: [], filterSheetAccentColor: "#C2185B" },
  filterSheetChipsSomePicked: {
    ...withEveryFacet,
    filterSheetLayout: "chips",
    showAppliedFilters: true, selectedFilters: [inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty],
  },
  filterSheetChipsCountsHidden: { ...withEveryFacet, filterSheetLayout: "chips", showFilterCounts: false },
  filterSheetChipsPriceHidden: { ...withEveryFacet, filterSheetLayout: "chips", showPriceFilter: false },
  filterSheetChipsRounded: { ...withEveryFacet, filterSheetLayout: "chips", filterSheetButtonCornerRadius: 24 },
  // What a bad publish could send for the buttons' corners: a word, or past 24.
  filterSheetButtonsBadRadius: { ...withEveryFacet, filterSheetButtonCornerRadius: "round" as unknown as number },
  filterSheetButtonsRadiusTooLarge: { ...withEveryFacet, filterSheetButtonCornerRadius: 99 },
} satisfies Record<string, CollectionHeader01Props>;
