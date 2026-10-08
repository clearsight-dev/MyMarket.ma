import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures, inputs } from "./fixtures";
import SearchResultsHeader01, { type SearchResultsHeader01Props } from "./index";

/**
 * The shop's currency as the SDK reports it: null until the shop's settings load. (Jest only lets a
 * module stand-in read a variable whose name starts with "mock".)
 */
let mockShopCurrency: string | null = null;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  __esModule: true,
  getCurrencyCode: () => mockShopCurrency,
}));

describe("SearchResultsHeader01", () => {
  test("heads the results with the term searched, as a heading, and how many were found", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.results} />);
    expect(screen.getByRole("header", { name: 'Showing Results for "linen"' })).toBeOnTheScreen();
    expect(screen.getByText("found 24 items")).toBeOnTheScreen();
  });

  test("shows a count of zero, says one item when one matched, and leaves the count out while it isn't known", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.countOfZero} />);
    expect(screen.getByText("found 0 items")).toBeOnTheScreen();
    await renderTile(<SearchResultsHeader01 {...fixtures.countOfOne} />);
    expect(screen.getByText("found 1 item")).toBeOnTheScreen();
    await renderTile(<SearchResultsHeader01 {...fixtures.countNotKnownYet} />);
    expect(screen.queryByText(/found/)).not.toBeOnTheScreen();
  });

  test("under them, the bar the collections have: Sort, Filter and the products-per-row switch", async () => {
    const onPressSort = jest.fn();
    const onPressFilter = jest.fn();
    const onChangeColumns = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <SearchResultsHeader01 {...fixtures.results} onPressSort={onPressSort} onPressFilter={onPressFilter} onChangeColumns={onChangeColumns} />,
    );
    await user.press(screen.getByRole("button", { name: "Sort" }));
    await user.press(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("radio", { name: "Two per row" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "One per row" }));
    expect(onPressSort).toHaveBeenCalledTimes(1);
    expect(onPressFilter).toHaveBeenCalledTimes(1);
    expect(onChangeColumns).toHaveBeenCalledWith("1");
    await renderTile(<SearchResultsHeader01 {...fixtures.threePerRow} />);
    expect(screen.getByRole("radio", { name: "Three per row" })).toBeSelected();
  });

  test("a chip per filter applied, whose tap takes it off; the filter button says how many", async () => {
    const onRemoveFilter = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.chips} onRemoveFilter={onRemoveFilter} />);
    expect(screen.getByRole("button", { name: "Filter, 3 applied" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /^Remove filter: / }).map((chip) => chip.props.accessibilityLabel)).toEqual([
      "Remove filter: In stock",
      "Remove filter: Dresses",
      "Remove filter: $20.00 – $80.00",
    ]);
    await user.press(screen.getByRole("button", { name: "Remove filter: Dresses" }));
    expect(onRemoveFilter).toHaveBeenCalledWith(inputs.dresses);
  });

  test("the PM can hide the count and the buttons", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.countHidden} />);
    expect(screen.queryByText("found 24 items")).not.toBeOnTheScreen();
    await renderTile(<SearchResultsHeader01 {...fixtures.buttonsHidden} />);
    expect(screen.getByRole("header")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
  });

  test("renders nothing when there are no results to head", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.noResults} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM's wording replaces the defaults", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.storeWording} />);
    expect(screen.getByRole("header", { name: "Results for linen" })).toBeOnTheScreen();
    expect(screen.getByText("24 pieces found")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Order" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Refine" })).toBeOnTheScreen();
    await renderTile(<SearchResultsHeader01 {...fixtures.storeWordingOneFound} />);
    expect(screen.getByText("1 piece found")).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends words for the spacing", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.badLiveLayerValues} />);
    const tile = screen.getByRole("header").parent?.parent;
    expect(tile).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 12 });
  });
});

describe("SearchResultsHeader01, the sort sheet", () => {
  test("offers what Shopify's search can sort by, the current order chosen; Apply reports the order", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortSheetOpen} onSelectSort={onSelectSort} />);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    const orders = screen.getAllByRole("radio").map((row) => row.props.accessibilityLabel).filter((label) => !/per row$/.test(label));
    expect(orders).toEqual(["Recommended", "Price: Low to High", "Price: High to Low"]);
    expect(screen.getByRole("radio", { name: "Price: High to Low" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "Recommended" }));
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onSelectSort).toHaveBeenCalledWith("relevance");
  });

  test("the PM's words replace the defaults; an order search doesn't have reads as Recommended", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.sortRelabelled} />);
    expect(screen.getByRole("radio", { name: "Best matches" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Show" })).toBeOnTheScreen();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortUnknownOrder} />);
    expect(screen.getByRole("radio", { name: "Recommended" })).toBeSelected();
  });
});

// The sheet is the same file as CollectionHeader01's (byte for byte), whose tests cover every case.
describe("SearchResultsHeader01, the filter sheet", () => {
  /** A screen's part: the filter button opens the sheet, and Apply or a close shuts it. */
  function ScreenWithTheHeader({ onApplyFilters, ...props }: SearchResultsHeader01Props) {
    const [filterSheetVisible, setFilterSheetVisible] = useState(false);
    return (
      <SearchResultsHeader01
        {...props}
        filterSheetVisible={filterSheetVisible}
        onPressFilter={() => setFilterSheetVisible(true)}
        onApplyFilters={(selected) => {
          onApplyFilters?.(selected);
          setFilterSheetVisible(false);
        }}
        onCloseFilterSheet={() => setFilterSheetVisible(false)}
      />
    );
  }

  test("the filter button opens it through the screen on the filters applied; a section's pick and Apply Filters apply", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ScreenWithTheHeader {...fixtures.filterSheetNotOpenedYet} onApplyFilters={onApplyFilters} />);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Filter, 1 applied" }));
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    await user.press(screen.getByRole("button", { name: "Product type (3)" }));
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.tops]);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("opens on the price range applied, in its section's fields", async () => {
    const user = userEvent.setup();
    mockShopCurrency = "USD";
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetSomePicked} />);
    await user.press(screen.getByRole("button", { name: "Price" }));
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(screen.getByLabelText("Maximum price")).toHaveProp("placeholder", "$120.00");
    mockShopCurrency = null;
  });

  test("stays up when the results it heads are gone, as the filters applied can leave none", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetOverHiddenHeader} />);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.queryByText(/Showing Results/)).not.toBeOnTheScreen();
  });
});
