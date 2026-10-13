import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { backdrop, drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures, inputs } from "./fixtures";
import CollectionHeader01 from "./index";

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

type Shopper = ReturnType<typeof userEvent.setup>;
/** The filter button opens the filter sheet: "Filter", or "Filter, 2 applied". */
const openFilterSheet = (user: Shopper) => user.press(screen.getByRole("button", { name: /^Filter(,|$)/ }));
/** The sort button opens the sort sheet. */
const openSortSheet = (user: Shopper) => user.press(screen.getByRole("button", { name: "Sort" }));

// The 2026-10-08 listing (decided by the Head of Engineering, from a recording of another store's app).
describe("CollectionHeader01, the bar over the grid", () => {
  test("Sort and Filter buttons and the products-per-row switch; the heading when it has one", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.titled} />);
    expect(screen.getByRole("header", { name: "New Arrivals" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:chevron-down")).toHaveLength(2);
    expect(screen.getByLabelText("Products per row")).toBeOnTheScreen();
    // Each button opens its own sheet.
    await user.press(screen.getByRole("button", { name: "Sort" }));
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close sort" }));
    await user.press(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
  });

  test("the switch shows the layout chosen and reports the shopper's pick", async () => {
    const onChangeColumns = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 onChangeColumns={onChangeColumns} />);
    expect(screen.getAllByRole("radio").map((choice) => choice.props.accessibilityLabel)).toEqual(["One per row", "Two per row", "Three per row"]);
    expect(screen.getByRole("radio", { name: "Two per row" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "Three per row" }));
    expect(onChangeColumns).toHaveBeenCalledWith("3");
    await renderTile(<CollectionHeader01 {...fixtures.threePerRow} />);
    expect(screen.getByRole("radio", { name: "Three per row" })).toBeSelected();
    expect(screen.getByRole("radio", { name: "Two per row" })).not.toBeSelected();
  });

  test("the switch's chosen layout is drawn in its color, the others in the control color", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.switchColored} />);
    const squaresOf = (name: string) => screen.getByRole("radio", { name }).children[0] as HostElement;
    expect(squaresOf("One per row").children[0]).toHaveStyle({ backgroundColor: "#C2185B" });
    expect(squaresOf("Two per row").children[0]).not.toHaveStyle({ backgroundColor: "#C2185B" });
  });

  test("the filter button says how many filters are applied", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chips} />);
    expect(screen.getByRole("button", { name: "Filter, 4 applied" })).toBeOnTheScreen();
  });

  test("the PM can hide the heading, each button and the switch; with nothing left it draws nothing", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titleHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Filter" })).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.noTitle} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.buttonsHidden} />);
    expect(screen.getByRole("header", { name: "Holiday Ornaments" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Products per row")).not.toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.nothingToShow} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM's words replace the buttons' and the switch's", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.storeWording} />);
    expect(screen.getByRole("button", { name: "Order" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Refine, 1 on" })).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.switchRelabelled} />);
    expect(screen.getByLabelText("Layout")).toBeOnTheScreen();
    expect(screen.getAllByRole("radio").map((choice) => choice.props.accessibilityLabel)).toEqual(["Big", "Medium", "Small"]);
  });

  test("words a PM emptied fall back to the defaults, so every control keeps a name", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.toolbarLabelsCleared} />);
    expect(screen.getByRole("button", { name: "Sort" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Filter, 1 applied" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Products per row")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "One per row" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove filter: Ivory" })).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends words for the spacing and a layout the switch doesn't have", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.badLiveLayerValues} />);
    const tile = screen.getByRole("header", { name: "New Arrivals" }).parent;
    expect(tile).toHaveStyle({ paddingTop: 12, paddingRight: 16, marginTop: 6 });
    expect(screen.getByRole("radio", { name: "Two per row" })).toBeSelected();
  });
});

describe("CollectionHeader01, a chip per filter applied", () => {
  test("names each filter: its value's label, a price range by its amounts, one the facets no longer list by its own words", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chips} />);
    expect(screen.getAllByRole("button", { name: /^Remove filter: / }).map((chip) => chip.props.accessibilityLabel)).toEqual([
      "Remove filter: In stock",
      "Remove filter: Ivory",
      "Remove filter: $20.00 – $80.00",
      "Remove filter: Yellow",
    ]);
    expect(screen.getAllByTestId("icon:close")).toHaveLength(4);
  });

  test("a price with one end reads from or up to", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chipsOpenEndedPrices} />);
    expect(screen.getByText("$20.00 and up")).toBeOnTheScreen();
    expect(screen.getByText("Up to $80.00")).toBeOnTheScreen();
  });

  test("a chip's tap takes that filter off, through the screen", async () => {
    const onRemoveFilter = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.chips} onRemoveFilter={onRemoveFilter} />);
    await user.press(screen.getByRole("button", { name: "Remove filter: Ivory" }));
    expect(onRemoveFilter).toHaveBeenCalledWith(inputs.ivory);
    for (const chip of screen.getAllByRole("button", { name: /^Remove filter: / })) expect(insideAnotherControl(chip)).toBe(false);
  });

  test("none without filters; the PM can hide them, word them and color them", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titled} />);
    expect(screen.queryByRole("button", { name: /^Remove filter/ })).not.toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.chipsHidden} />);
    expect(screen.queryByRole("button", { name: /^Remove filter/ })).not.toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.chipsRelabelled} />);
    expect(screen.getByRole("button", { name: "Take off Ivory" })).toHaveStyle({ backgroundColor: "#C2185B" });
    expect(screen.getByText("$20.00 to $80.00")).toHaveStyle({ color: "#FFF8E7" });
  });

  test("the chips show even with every button hidden", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chipsOnly} />);
    expect(screen.getByRole("button", { name: "Remove filter: Ivory" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Filter" })).not.toBeOnTheScreen();
  });
});

describe("CollectionHeader01, with a keyboard up", () => {
  test("a chip, a filter or an order takes the first tap, not the keyboard (the search box's or the price fields')", async () => {
    const scrollers: HostElement[] = [];
    const visit = (element: HostElement) => {
      if (element.type === "RCTScrollView") scrollers.push(element);
      for (const child of element.children) if (typeof child !== "string") visit(child);
    };
    const user = userEvent.setup();
    const shownStates = [
      { props: fixtures.chips, open: async () => undefined },
      { props: fixtures.filterSheetSomePicked, open: openFilterSheet },
      { props: fixtures.sortedLowToHigh, open: openSortSheet },
    ];
    for (const shown of shownStates) {
      await renderTile(<CollectionHeader01 {...shown.props} />);
      await shown.open(user);
      scrollers.length = 0;
      visit(screen.container);
      expect(scrollers.length).toBeGreaterThan(0);
      for (const scroller of scrollers) expect(scroller.props.keyboardShouldPersistTaps).toBe("handled");
    }
  });
});

describe("CollectionHeader01, the filter sheet", () => {
  /** The sheet itself: the panel that holds the title's row. */
  const sheetTitled = (title: string) => screen.getByRole("header", { name: title }).parent?.parent;
  /** The sheet's window, which Android's back button reaches: the Modal holding the title. */
  function sheetWindow() {
    let element: HostElement | null = screen.getByRole("header", { name: "Filter" });
    while (element && element.type !== "Modal") element = element.parent;
    if (!element) throw new Error("the sheet isn't open");
    return element;
  }
  /** Opens a facet's section, as a shopper taps its row. */
  const open = async (user: Shopper, section: string) => {
    await user.press(screen.getByRole("button", { name: section }));
  };
  /** Renders the header and opens its filter sheet, as a shopper taps the filter button. */
  async function renderWithSheetOpen(tile: Parameters<typeof renderTile>[0], user: Shopper) {
    await renderTile(tile);
    await openFilterSheet(user);
  }

  test("isn't there until the filter button opens it, then opens on the filters applied", async () => {
    const user = userEvent.setup();
    mockCurrencyLookups = 0;
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNotOpenedYet} />);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Show In Stock Only")).not.toBeOnTheScreen();
    expect(drawnByTile()).toHaveLength(1); // the bar, and no sheet
    const lookupsWithoutSheet = mockCurrencyLookups;
    await user.press(screen.getByRole("button", { name: "Filter, 1 applied" }));
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    expect(mockCurrencyLookups).toBeGreaterThan(lookupsWithoutSheet);
  });

  test("the filter button opens it; Apply Filters and the close button shut it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNotOpenedYet} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("button", { name: "Filter, 1 applied" }));
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Filter, 1 applied" }));
    await open(user, "Product type (3)");
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.tops]);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("stays up when the PM hid the heading and every button", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetOverHiddenHeader} />);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.queryByText("New Arrivals")).not.toBeOnTheScreen();
  });

  test("a section per facet, named with its count of values, all closed; one opens at a time to tick boxes with product counts", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).not.toBeChecked();
    for (const section of ["Price", "Product type (3)", "Color (2)", "Handmade (1)"]) {
      expect(screen.getByRole("button", { name: section })).toBeCollapsed();
    }
    expect(screen.queryByRole("checkbox", { name: "Dresses (12)" })).not.toBeOnTheScreen();
    await open(user, "Product type (3)");
    expect(screen.getByRole("button", { name: "Product type (3)" })).toBeExpanded();
    for (const value of ["Dresses (12)", "Tops (8)"]) expect(screen.getByRole("checkbox", { name: value })).not.toBeChecked();
    await open(user, "Color (2)");
    expect(screen.queryByRole("checkbox", { name: "Dresses (12)" })).not.toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Ivory (9)" })).toBeOnTheScreen();
    await open(user, "Color (2)");
    expect(screen.queryByRole("checkbox", { name: "Ivory (9)" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Clear" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeOnTheScreen();
  });

  test("leaves out Availability while it is the tick box above, and a facet with no values", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    expect(screen.queryByRole("button", { name: /^Availability/ })).not.toBeOnTheScreen();
    expect(screen.queryByText("Material")).not.toBeOnTheScreen();
  });

  test("a value no product has is shown, but can't be picked", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).toBeDisabled();
    await user.press(screen.getByRole("checkbox", { name: "Ornaments (0)" }));
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).not.toBeChecked();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("picks are a draft across sections: nothing is applied until Apply Filters, which sends every pick", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    await user.press(screen.getByRole("checkbox", { name: "Show In Stock Only" }));
    await open(user, "Product type (3)");
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await open(user, "Color (2)");
    await user.press(screen.getByRole("checkbox", { name: "Ivory (9)" }));
    expect(screen.getByRole("checkbox", { name: "Ivory (9)" })).toBeChecked();
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledTimes(1);
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.dresses, inputs.ivory]);
  });

  test("a second tap takes a pick off again", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    await open(user, "Product type (3)");
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    expect(screen.getByRole("checkbox", { name: "Tops (8)" })).not.toBeChecked();
    await open(user, "Color (2)");
    await user.press(screen.getByRole("checkbox", { name: "Sage (4)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.sage]);
  });

  test("the price section's typed range joins the picks on Apply Filters, symbols ignored", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    await open(user, "Handmade (1)");
    await user.press(screen.getByRole("checkbox", { name: "Yes (5)" }));
    await open(user, "Price");
    expect(screen.getByText("Min")).toBeOnTheScreen();
    expect(screen.getByText("Max")).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Minimum price"), "25");
    await user.type(screen.getByLabelText("Maximum price"), "$80");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("$80");
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.handmade, JSON.stringify({ price: { min: 25, max: 80 } })]);
  });

  test("each price field's hint is that end of the range, once the shop's currency is known", async () => {
    const user = userEvent.setup();
    mockShopCurrency = null;
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).not.toHaveProp("placeholder", expect.anything());
    mockShopCurrency = "USD";
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    expect(screen.getByLabelText("Minimum price")).toHaveProp("placeholder", "$0.00");
    expect(screen.getByLabelText("Maximum price")).toHaveProp("placeholder", "$120.00");
    mockShopCurrency = null;
  });

  test("a price range covering every price adds nothing", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    await open(user, "Price");
    await user.type(screen.getByLabelText("Minimum price"), "0");
    await user.type(screen.getByLabelText("Maximum price"), "120");
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("opens on the picks already applied, the price range in its fields", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetSomePicked} onApplyFilters={onApplyFilters} />, user);
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Tops (8)" })).not.toBeChecked();
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("80");
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.dresses, inputs.priceTwentyToEighty]);
  });

  test("Clear empties the draft and the price fields, and applies nothing until Apply Filters", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetSomePicked} onApplyFilters={onApplyFilters} />, user);
    await user.press(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).not.toBeChecked();
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).not.toBeChecked();
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("");
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("closing throws the draft away: the sheet reopens on the picks already applied, every section closed", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetSomePicked} onApplyFilters={onApplyFilters} />, user);
    await open(user, "Product type (3)");
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    await openFilterSheet(user);
    expect(screen.getByRole("button", { name: "Product type (3)" })).toBeCollapsed();
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(onApplyFilters).not.toHaveBeenCalled();
  });

  test("a screen re-render while the sheet is open keeps the shopper's edits", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    await open(user, "Product type (3)");
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await screen.rerender(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} selectedFilters={[]} />);
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
  });

  test("the close button, a tap on the backdrop and Android's back button all close the sheet, applying nothing", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    const closers = [
      () => user.press(screen.getByRole("button", { name: "Close filters" })),
      () => user.press(backdrop("Close filters")),
      () => fireEvent(sheetWindow(), "requestClose"),
    ];
    for (const close of closers) {
      await openFilterSheet(user);
      expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
      await close();
      expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    }
    expect(onApplyFilters).not.toHaveBeenCalled();
  });

  test("screen readers reach each of the sheet's controls on its own; the backdrop is a close button beside the sheet", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    for (const name of ["Close filters", "Clear", "Apply Filters", "Price", "Color (2)"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(backdrop("Close filters")).toBeEmptyElement();
  });

  test("with no facets, says so, or shows nothing there when the PM cleared the message", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNoFilters} onApplyFilters={onApplyFilters} />, user);
    expect(screen.getByText("No filters for these products.")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNoFiltersWithoutMessage} />, user);
    expect(screen.queryByText("No filters for these products.")).not.toBeOnTheScreen();
  });

  test("with the tick box hidden, Availability is a section like any other facet", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetInStockToggleHidden} onApplyFilters={onApplyFilters} />, user);
    expect(screen.queryByRole("checkbox", { name: "Show In Stock Only" })).not.toBeOnTheScreen();
    await open(user, "Availability (2)");
    await user.press(screen.getByRole("checkbox", { name: "Out of stock (6)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.outOfStock]);
  });

  test("the PM can hide the other facets, keeping the in-stock tick box and the price", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetListFiltersHidden} />, user);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Price" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Product type (3)" })).not.toBeOnTheScreen();
  });

  test("the price can be hidden, keeping the tick box and the other facets", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetPriceHidden} />, user);
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Product type (3)" })).toBeOnTheScreen();
  });

  test("the products' counts can be hidden, leaving each value's name", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetCountsHidden} />, user);
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Dresses" })).toBeOnTheScreen();
    expect(screen.queryByText("(12)", { exact: false })).not.toBeOnTheScreen();
  });

  test("shows the PM's words, and reads them to screen readers", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetRelabelled} />, user);
    expect(screen.getByRole("header", { name: "Refine" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Ready to Ship" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Reset" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show Results" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(backdrop("Close")).toBeOnTheScreen();
    await open(user, "Price");
    expect(screen.getByText("From")).toBeOnTheScreen();
    expect(screen.getByText("To")).toBeOnTheScreen();
    expect(screen.getByLabelText("Lowest price")).toBeOnTheScreen();
    expect(screen.getByLabelText("Highest price")).toBeOnTheScreen();
  });

  test("a title, control word or screen-reader label the PM emptied keeps its default", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetLabelsCleared} />, user);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Clear" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close filters" })).toBeOnTheScreen();
    expect(backdrop("Close filters")).toBeOnTheScreen();
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).toBeOnTheScreen();
    expect(screen.getByLabelText("Maximum price")).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends a word or too large a number for the corners", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetBadCornerRadius} />, user);
    expect(sheetTitled("Filter")).toHaveStyle({ borderTopLeftRadius: 16, borderTopRightRadius: 16 });
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetCornerRadiusTooLarge} />, user);
    expect(sheetTitled("Filter")).toHaveStyle({ borderTopLeftRadius: 24, borderTopRightRadius: 24 });
  });

  test("keeps clear of the home indicator", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    expect(sheetTitled("Filter")).toHaveStyle({ paddingBottom: 12 + 34 });
  });
});

describe("CollectionHeader01, the sort sheet", () => {
  /** The sheet's window, which Android's back button reaches: the Modal holding the title. */
  function sortSheetWindow() {
    let element: HostElement | null = screen.getByRole("header", { name: "Sort" });
    while (element && element.type !== "Modal") element = element.parent;
    if (!element) throw new Error("the sheet isn't open");
    return element;
  }

  test("isn't there until the sort button opens it", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortedLowToHigh} />);
    expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
    expect(drawnByTile()).toHaveLength(1); // the bar, and no sheet
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
  });

  test("lists the five orders with the current one chosen; a row only chooses, Apply reports the order and closes it", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortedLowToHigh} onSelectSort={onSelectSort} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    expect(screen.getAllByRole("radio", { name: /^(?!One|Two|Three)/ }).map((row) => row.props.accessibilityLabel)).toEqual([
      "Recommended",
      "What's New",
      "Best Selling",
      "Price: Low to High",
      "Price: High to Low",
    ]);
    expect(screen.getByRole("radio", { name: "Price: Low to High" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "Best Selling" }));
    expect(screen.getByRole("radio", { name: "Best Selling" })).toBeSelected();
    expect(screen.getByRole("radio", { name: "Price: Low to High" })).not.toBeSelected();
    expect(onSelectSort).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onSelectSort).toHaveBeenCalledWith("best-selling");
    expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
  });

  test("the close button, the backdrop and Android's back button close it, choosing nothing", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortedLowToHigh} onSelectSort={onSelectSort} />);
    await openSortSheet(user);
    expect(screen.getAllByRole("button", { name: "Close sort", includeHiddenElements: true })).toHaveLength(2);
    const closers = [
      () => user.press(screen.getByRole("button", { name: "Close sort" })),
      () => user.press(backdrop("Close sort")),
      () => fireEvent(sortSheetWindow(), "requestClose"),
    ];
    for (const close of closers) {
      await openSortSheet(user);
      expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
      await close();
      expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
    }
    expect(onSelectSort).not.toHaveBeenCalled();
  });

  test("the PM's words replace the defaults; words a PM emptied fall back to them", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortRelabelled} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Order by" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Top sellers" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Show" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Done", includeHiddenElements: true })).toHaveLength(2);
    await renderTile(<CollectionHeader01 {...fixtures.sortLabelsCleared} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Recommended" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Apply" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Close sort", includeHiddenElements: true })).toHaveLength(2);
  });

  test("an order the sheet doesn't have reads as Recommended", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortUnknownOrder} />);
    await openSortSheet(user);
    expect(screen.getByRole("radio", { name: "Recommended" })).toBeSelected();
  });
});
