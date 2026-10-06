import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { backdrop, drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures, inputs } from "./fixtures";
import CollectionHeader01, { type CollectionHeader01Props } from "./index";

/**
 * The shop's currency as the SDK reports it: null until the shop's settings load. (Jest only lets a
 * module stand-in read a variable whose name starts with "mock".)
 */
let mockShopCurrency: string | null = null;
/** How often the filter sheet asked for the currency: every time it draws, so never while unmounted. */
let mockCurrencyLookups = 0;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  __esModule: true,
  getCurrencyCode: () => {
    mockCurrencyLookups += 1;
    return mockShopCurrency;
  },
}));

describe("CollectionHeader01", () => {
  test("shows the collection's title as a heading, and the filter button opens the filters", async () => {
    const onPressFilter = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.titled} onPressFilter={onPressFilter} />);
    expect(screen.getByRole("header", { name: "New Arrivals" })).toBeOnTheScreen();
    const filter = screen.getByRole("button", { name: "Filter products" });
    expect(filter.children).toHaveLength(1); // the icon, no dot
    await user.press(filter);
    expect(onPressFilter).toHaveBeenCalledTimes(1);
  });

  test("with filters applied, the filter button shows a dot and says so", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filtersApplied} />);
    const filter = screen.getByRole("button", { name: "Filter products, filters applied" });
    expect(filter.children).toHaveLength(2); // the icon and the dot
  });

  test("the filter button sits on the right, beside the heading", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titled} />);
    const filter = screen.getByRole("button", { name: "Filter products" });
    expect(filter).toHaveStyle({ marginLeft: "auto" });
    expect(filter.parent?.children).toHaveLength(2); // the heading and the filter button
  });

  test("the PM can hide the title: no empty heading, and the filter button stays on the right", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titleHidden} />);
    expect(screen.queryByText("New Arrivals")).not.toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    const filter = screen.getByRole("button", { name: "Filter products" });
    expect(filter).toHaveStyle({ marginLeft: "auto" });
    expect(filter.parent?.children).toHaveLength(1);
  });

  test("with no title, the filter button stands alone on the right, with no empty heading", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.noTitle} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    const filter = screen.getByRole("button", { name: "Filter products" });
    expect(filter).toHaveStyle({ marginLeft: "auto" });
    expect(filter.parent?.children).toHaveLength(1);
  });

  test("the PM can hide the filter button", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterHidden} />);
    expect(screen.getByRole("header", { name: "Holiday Ornaments" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("renders nothing with neither a title nor a filter button", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.nothingToShow} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM's icon and screen-reader labels replace the defaults", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.storeWording} />);
    expect(screen.getByRole("button", { name: "Filter jewelry" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:funnel-outline")).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.storeWordingFiltersApplied} />);
    expect(screen.getByRole("button", { name: "Filter jewelry, some filters on" })).toBeOnTheScreen();
  });

  test("a cleared \"filters applied\" label falls back to the default", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filtersAppliedLabelCleared} />);
    expect(screen.getByRole("button", { name: "Filter products, filters applied" })).toBeOnTheScreen();
  });

  test("an icon name that doesn't exist falls back to the default", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.unknownIcon} />);
    expect(screen.getByTestId("icon:options-outline")).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends a number for the icon and words for the spacing", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:options-outline")).toBeOnTheScreen();
    const row = screen.getByRole("header", { name: "New Arrivals" }).parent;
    expect(row).toHaveStyle({ paddingTop: 10.5, paddingRight: 14, marginTop: 6 });
  });

  test("a filter button whose label a PM cleared keeps its default name", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterLabelCleared} />);
    expect(screen.getByRole("button", { name: "Filter products" })).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.filterLabelClearedFiltersApplied} />);
    expect(screen.getByRole("button", { name: "Filter products, filters applied" })).toBeOnTheScreen();
  });
});

describe("CollectionHeader01, the filter sheet", () => {
  /** The sheet itself: the panel that holds the title. */
  const sheetTitled = (title: string) => screen.getByRole("header", { name: title }).parent?.parent;
  /** The sheet's window, which Android's back button reaches: the Modal holding the title. */
  function sheetWindow() {
    let element: HostElement | null = screen.getByRole("header", { name: "Filters" });
    while (element && element.type !== "Modal") element = element.parent;
    if (!element) throw new Error("the sheet isn't open");
    return element;
  }

  /** A screen's part: the filter button opens the sheet, and Apply or a close shuts it. */
  function ScreenWithTheHeader({ onApplyFilters, ...props }: CollectionHeader01Props) {
    const [filterSheetVisible, setFilterSheetVisible] = useState(false);
    return (
      <CollectionHeader01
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

  test("isn't there until the screen opens it, then opens on the filters applied", async () => {
    mockCurrencyLookups = 0;
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNotOpenedYet} />);
    expect(screen.queryByRole("header", { name: "Filters" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Show In Stock Only")).not.toBeOnTheScreen();
    expect(drawnByTile()).toHaveLength(1); // the heading's row, and no sheet
    expect(mockCurrencyLookups).toBe(0); // the sheet isn't mounted: it costs the header's first frame nothing
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetNotOpenedYet} filterSheetVisible />);
    expect(screen.getByRole("header", { name: "Filters" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
  });

  test("the filter button opens it through the screen; Apply and the close button shut it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ScreenWithTheHeader {...fixtures.filterSheetNotOpenedYet} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("button", { name: "Filter products" }));
    expect(screen.getByRole("header", { name: "Filters" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    expect(screen.queryByRole("header", { name: "Filters" })).not.toBeOnTheScreen();
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Filter products" }));
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.tops]);
    expect(screen.queryByRole("header", { name: "Filters" })).not.toBeOnTheScreen();
  });

  test("stays up when the PM hid both the heading and the filter button", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetOverHiddenHeader} />);
    expect(screen.getByRole("header", { name: "Filters" })).toBeOnTheScreen();
    expect(screen.queryByText("New Arrivals")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Filter products" })).not.toBeOnTheScreen();
  });

  test("shows every facet the collection has: the in-stock toggle, the price range, and chips with counts", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    expect(screen.getByRole("header", { name: "Filters" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).not.toBeChecked();
    expect(screen.getByText("Price")).toBeOnTheScreen();
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("");
    expect(screen.getByText("Min")).toBeOnTheScreen();
    expect(screen.getByText("Max")).toBeOnTheScreen();
    for (const group of ["Product type", "Color", "Handmade"]) expect(screen.getByText(group)).toBeOnTheScreen();
    for (const chip of ["Dresses (12)", "Tops (8)", "Ivory (9)", "Sage (4)", "Yes (5)"]) {
      expect(screen.getByRole("checkbox", { name: chip })).not.toBeChecked();
    }
    expect(screen.getByRole("button", { name: "Clear All" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close filters" })).toBeOnTheScreen();
  });

  test("leaves out Availability while it is the toggle, and a facet with no values", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    expect(screen.queryByText("Availability")).not.toBeOnTheScreen();
    expect(screen.queryByRole("checkbox", { name: "In stock (24)" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Material")).not.toBeOnTheScreen();
  });

  test("a value no product has is shown, but can't be picked", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).toBeDisabled();
    await user.press(screen.getByRole("checkbox", { name: "Ornaments (0)" }));
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).not.toBeChecked();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("picks are a draft: nothing is applied until Apply, which sends every pick", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("checkbox", { name: "Show In Stock Only" }));
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await user.press(screen.getByRole("checkbox", { name: "Ivory (9)" }));
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Ivory (9)" })).toBeChecked();
    expect(screen.getByTestId("icon:checkmark")).toBeOnTheScreen();
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledTimes(1);
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.dresses, inputs.ivory]);
  });

  test("a second tap takes a pick off again", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("checkbox", { name: "Sage (4)" }));
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    expect(screen.getByRole("checkbox", { name: "Tops (8)" })).not.toBeChecked();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.sage]);
  });

  test("the typed price range joins the picks on Apply, symbols ignored", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("checkbox", { name: "Yes (5)" }));
    await user.type(screen.getByLabelText("Minimum price"), "25");
    await user.type(screen.getByLabelText("Maximum price"), "$80");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("$80");
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.handmade, JSON.stringify({ price: { min: 25, max: 80 } })]);
  });

  test("each price field's hint is that end of the range, once the shop's currency is known", async () => {
    mockShopCurrency = null;
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    expect(screen.getByLabelText("Minimum price")).not.toHaveProp("placeholder", expect.anything());
    expect(screen.getByLabelText("Maximum price")).not.toHaveProp("placeholder", expect.anything());
    mockShopCurrency = "USD";
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    expect(screen.getByLabelText("Minimum price")).toHaveProp("placeholder", "$0.00");
    expect(screen.getByLabelText("Maximum price")).toHaveProp("placeholder", "$120.00");
    mockShopCurrency = null;
  });

  test("a price range covering every price adds nothing", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    await user.type(screen.getByLabelText("Minimum price"), "0");
    await user.type(screen.getByLabelText("Maximum price"), "120");
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("opens on the picks already applied, the price range in its fields", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetSomePicked} onApplyFilters={onApplyFilters} />);
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Tops (8)" })).not.toBeChecked();
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("80");
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty]);
  });

  test("Clear All empties the draft and the price fields, and applies nothing until Apply", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetSomePicked} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("button", { name: "Clear All" }));
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).not.toBeChecked();
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("");
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("closing throws the draft away: the sheet reopens on the picks already applied", async () => {
    const onApplyFilters = jest.fn();
    const onCloseFilterSheet = jest.fn();
    const user = userEvent.setup();
    const handlers = { onApplyFilters, onCloseFilterSheet };
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetSomePicked} {...handlers} />);
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await user.clear(screen.getByLabelText("Minimum price"));
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    expect(onCloseFilterSheet).toHaveBeenCalledTimes(1);
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetSomePicked} {...handlers} filterSheetVisible={false} />);
    expect(screen.queryByRole("header", { name: "Filters" })).not.toBeOnTheScreen();
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetSomePicked} {...handlers} />);
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(onApplyFilters).not.toHaveBeenCalled();
  });

  test("a screen re-render while the sheet is open keeps the shopper's edits", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} selectedFilters={[]} />);
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
  });

  test("the close button, a tap on the backdrop and Android's back button all close the sheet", async () => {
    const onCloseFilterSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onCloseFilterSheet={onCloseFilterSheet} />);
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    await user.press(backdrop("Close filters"));
    await fireEvent(sheetWindow(), "requestClose");
    expect(onCloseFilterSheet).toHaveBeenCalledTimes(3);
  });

  test("screen readers reach each of the sheet's controls on its own; the backdrop is a close button beside the sheet", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    for (const name of ["Close filters", "Clear All", "Apply"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(backdrop("Close filters")).toBeEmptyElement();
  });

  test("with no facets, says so, or shows nothing there when the PM cleared the message", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNoFilters} onApplyFilters={onApplyFilters} />);
    expect(screen.getByText("No filters for these products.")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNoFiltersWithoutMessage} />);
    expect(screen.queryByText("No filters for these products.")).not.toBeOnTheScreen();
  });

  test("with the toggle hidden, Availability is chips like any other facet", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetInStockToggleHidden} onApplyFilters={onApplyFilters} />);
    expect(screen.queryByRole("checkbox", { name: "Show In Stock Only" })).not.toBeOnTheScreen();
    expect(screen.getByText("Availability")).toBeOnTheScreen();
    await user.press(screen.getByRole("checkbox", { name: "Out of stock (6)" }));
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.outOfStock]);
  });

  test("the PM can hide the chips, keeping the toggle and the price range", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetListFiltersHidden} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Minimum price")).toBeOnTheScreen();
    expect(screen.queryByText("Product type")).not.toBeOnTheScreen();
  });

  test("the price range can be hidden, keeping the toggle and the chips", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetPriceHidden} />);
    expect(screen.queryByLabelText("Minimum price")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Maximum price")).not.toBeOnTheScreen();
    expect(screen.queryByText("Price")).not.toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeOnTheScreen();
  });

  test("the counts can be hidden, leaving each chip's name", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetCountsHidden} />);
    expect(screen.getByRole("checkbox", { name: "Dresses" })).toBeOnTheScreen();
    expect(screen.queryByText("Dresses (12)")).not.toBeOnTheScreen();
  });

  test("shows the PM's words, and reads them to screen readers", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetRelabelled} />);
    expect(screen.getByRole("header", { name: "Refine" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Ready to Ship" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Reset" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show Results" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(backdrop("Close")).toBeOnTheScreen();
    expect(screen.getByText("From")).toBeOnTheScreen();
    expect(screen.getByText("To")).toBeOnTheScreen();
    expect(screen.getByLabelText("Lowest price")).toBeOnTheScreen();
    expect(screen.getByLabelText("Highest price")).toBeOnTheScreen();
  });

  test("a title, control word or screen-reader label the PM emptied keeps its default", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetLabelsCleared} />);
    expect(screen.getByRole("header", { name: "Filters" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Clear All" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close filters" })).toBeOnTheScreen();
    expect(backdrop("Close filters")).toBeOnTheScreen();
    expect(screen.getByLabelText("Minimum price")).toBeOnTheScreen();
    expect(screen.getByLabelText("Maximum price")).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends a word or too large a number for the corners", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetBadCornerRadius} />);
    expect(sheetTitled("Filters")).toHaveStyle({ borderTopLeftRadius: 16, borderTopRightRadius: 16 });
    expect(screen.getByRole("button", { name: "Apply" })).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetCornerRadiusTooLarge} />);
    expect(sheetTitled("Filters")).toHaveStyle({ borderTopLeftRadius: 24, borderTopRightRadius: 24 });
  });

  test("keeps clear of the home indicator", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    expect(sheetTitled("Filters")).toHaveStyle({ paddingBottom: 16 + 34 });
  });
});

describe("CollectionHeader01, the sort button and sheet", () => {
  test("is off unless the PM turns it on", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titled} />);
    expect(screen.queryByText(/^Sort:/)).not.toBeOnTheScreen();
  });

  test("names the current order, the collection's own by default, and opens the sheet", async () => {
    const onPressSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortShown} onPressSort={onPressSort} />);
    const sort = screen.getByRole("button", { name: "Sort products, currently Featured" });
    expect(screen.getByText("Sort: Featured")).toHaveStyle({ fontSize: 11.2 });
    expect(screen.getByTestId("icon:swap-vertical-outline")).toHaveProp("size", 15);
    expect(sort).toHaveStyle({ height: 36, borderRadius: 6, borderWidth: 1 });
    await user.press(sort);
    expect(onPressSort).toHaveBeenCalledTimes(1);
    await renderTile(<CollectionHeader01 {...fixtures.sortShownByNewest} />);
    expect(screen.getByText("Sort: Date, new to old")).toBeOnTheScreen();
  });

  test("sits beside the heading and the filter, or alone", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.sortWithTitle} />);
    expect(screen.getByRole("header", { name: "New Arrivals" })).toBeOnTheScreen();
    expect(screen.getByText("Sort: Featured")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Filter products" })).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.sortOnly} />);
    expect(screen.getByText("Sort: Featured")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Filter products" })).not.toBeOnTheScreen();
  });

  test("the sheet lists every order, ticks the current one, and a row reports its order", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortSheetOpen} onSelectSort={onSelectSort} />);
    expect(screen.getByRole("header", { name: "Sort by" })).toBeOnTheScreen();
    expect(screen.getAllByRole("radio").map((row) => row.props.accessibilityLabel)).toEqual([
      "Featured",
      "Best selling",
      "Alphabetically, A-Z",
      "Alphabetically, Z-A",
      "Price, low to high",
      "Price, high to low",
      "Date, old to new",
      "Date, new to old",
    ]);
    expect(screen.getByRole("radio", { name: "Price, low to high" })).toBeSelected();
    expect(screen.getByRole("radio", { name: "Featured" })).not.toBeSelected();
    expect(screen.getByText("Price, low to high")).toHaveStyle({ fontWeight: "600" });
    expect(screen.getAllByTestId("icon:checkmark")).toHaveLength(1);
    await user.press(screen.getByRole("radio", { name: "Best selling" }));
    expect(onSelectSort).toHaveBeenCalledWith("best-selling");
  });

  test("the sheet's close button and its backdrop close it", async () => {
    const onCloseSortSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortSheetOpen} onCloseSortSheet={onCloseSortSheet} />);
    const closers = screen.getAllByRole("button", { name: "Close sort", hidden: true });
    expect(closers).toHaveLength(2);
    for (const closer of closers) await user.press(closer);
    expect(onCloseSortSheet).toHaveBeenCalledTimes(2);
  });

  test("the PM's words, icon and colours replace the defaults", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.sortRelabelled} />);
    expect(screen.getByRole("button", { name: "Change order, now Top sellers" })).toHaveStyle({ borderColor: "#D4A373" });
    expect(screen.getByText("Order: Top sellers")).toHaveStyle({ color: "#C2185B" });
    expect(screen.getByTestId("icon:funnel-outline")).toHaveProp("color", "#C2185B");
    expect(screen.getByRole("header", { name: "Order by" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Top sellers" })).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Done", hidden: true })).toHaveLength(2);
  });

  test("words a PM emptied fall back to the defaults", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.sortLabelsCleared} />);
    expect(screen.getByRole("button", { name: "Sort products, currently Featured" })).toBeOnTheScreen();
    expect(screen.getByText("Sort: Featured")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Sort by" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Close sort", hidden: true })).toHaveLength(2);
  });

  test("an order the sheet doesn't have reads as the collection's own, and an unknown icon as the default", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.sortUnknownOrder} />);
    expect(screen.getByText("Sort: Featured")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:swap-vertical-outline")).toBeOnTheScreen();
  });
});
