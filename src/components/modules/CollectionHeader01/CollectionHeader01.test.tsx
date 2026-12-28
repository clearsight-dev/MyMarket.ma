import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { Platform, StyleSheet } from "react-native";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures, inputs } from "./fixtures";
import CollectionHeader01 from "./index";

const { colors } = THEME;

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

  test("the switch's chosen layout is drawn in its color, the others grey", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.switchColored} />);
    const squaresOf = (name: string) => screen.getByRole("radio", { name }).children[0] as HostElement;
    expect(squaresOf("One per row").children[0]).toHaveStyle({ backgroundColor: "#C2185B" });
    expect(squaresOf("Two per row").children[0]).not.toHaveStyle({ backgroundColor: "#C2185B" });
  });

  test("the filter button says how many filters are applied", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chips} />);
    expect(screen.getByRole("button", { name: "Filter, 4 applied" })).toBeOnTheScreen();
    // It stands out too: outlined, with how many in a badge. Sort beside it doesn't.
    expect(screen.getByRole("button", { name: "Filter, 4 applied" })).toHaveStyle({ borderWidth: 1.5, borderColor: colors.primary.light });
    expect(within(screen.getByTestId("filters-applied-count")).getByText("4")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sort" })).not.toHaveStyle({ borderWidth: 1.5 });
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
    expect(screen.getByRole("button", { name: "Reset" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeOnTheScreen();
  });

  test("leaves out Availability while it is the tick box above, and a facet with no values", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    expect(screen.queryByRole("button", { name: /^Availability/ })).not.toBeOnTheScreen();
    expect(screen.queryByText("Material")).not.toBeOnTheScreen();
  });

  test("Apply Filters waits for a pick; with a filter applied, taking it off can be applied", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    const apply = () => screen.getByRole("button", { name: "Apply Filters" });
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    expect(apply()).toBeDisabled();
    await user.press(apply());
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("checkbox", { name: "Show In Stock Only" }));
    expect(apply()).toBeEnabled();
    await user.press(screen.getByRole("checkbox", { name: "Show In Stock Only" }));
    expect(apply()).toBeDisabled();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNotOpenedYet} onApplyFilters={onApplyFilters} />, user);
    await user.press(screen.getByRole("checkbox", { name: "Show In Stock Only" }));
    await user.press(apply());
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("a value no product has is shown, but can't be picked", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />, user);
    await open(user, "Product type (3)");
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).toBeDisabled();
    await user.press(screen.getByRole("checkbox", { name: "Ornaments (0)" }));
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeDisabled();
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
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeDisabled();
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

  test("Reset takes off every filter at once, the applied ones too, and closes the sheet; opened again, nothing is picked", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetSomePicked} onApplyFilters={onApplyFilters} />, user);
    await user.press(screen.getByRole("button", { name: "Reset" }));
    expect(onApplyFilters).toHaveBeenCalledTimes(1);
    expect(onApplyFilters).toHaveBeenCalledWith([]);
    expect(screen.queryByRole("button", { name: "Apply Filters" })).not.toBeOnTheScreen();
    // The page now has none applied.
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetSomePicked} selectedFilters={[]} />, user);
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).not.toBeChecked();
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("");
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
      () => user.press(sheetBackdrop("filter-sheet-backdrop")),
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

  test("screen readers reach each of the sheet's controls on its own, and its Close is the only Close: the backdrop is no button to them, and a tap on it still closes the sheet", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />, user);
    for (const name of ["Close filters", "Reset", "Apply Filters", "Price", "Color (2)"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Close filters", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("filter-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    await user.press(backdrop);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("with no facets, says so, or shows nothing there when the PM cleared the message", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<CollectionHeader01 {...fixtures.filterSheetNoFilters} onApplyFilters={onApplyFilters} />, user);
    expect(screen.getByText("No filters for these products.")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeDisabled();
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
    // The PM's name is the close button's alone: the backdrop has none.
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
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
    expect(screen.getByRole("button", { name: "Reset" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Close filters", includeHiddenElements: true })).toHaveLength(1);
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

/** fleet-lift-2 lane-3 review LOW-5: a heading alignment other than left or centre is ignored, not forced left. */
describe("CollectionHeader01, the heading's alignment", () => {
  const align = () => StyleSheet.flatten(screen.getByRole("header", { name: "New Arrivals" }).props.style).textAlign;

  test("left or centre as set; unset or anything else, the heading's own", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titled} titleAlign="center" />);
    expect(align()).toBe("center");
    await renderTile(<CollectionHeader01 {...fixtures.titled} titleAlign="left" />);
    expect(align()).toBe("left");
    await renderTile(<CollectionHeader01 {...fixtures.titled} />);
    const own = align();
    await renderTile(<CollectionHeader01 {...fixtures.titled} titleAlign={"right" as "left"} />);
    expect(align()).toBe(own);
    expect(own).not.toBe("left");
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
    // The sheet's ✕ is the only Close sort a screen reader finds: the backdrop is no button to it.
    expect(screen.getAllByRole("button", { name: "Close sort", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("sort-sheet-backdrop"))).toBe(true);
    const closers = [
      () => user.press(screen.getByRole("button", { name: "Close sort" })),
      () => user.press(sheetBackdrop("sort-sheet-backdrop")),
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
    expect(screen.getAllByRole("button", { name: "Done", includeHiddenElements: true })).toHaveLength(1);
    await renderTile(<CollectionHeader01 {...fixtures.sortLabelsCleared} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Recommended" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Apply" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Close sort", includeHiddenElements: true })).toHaveLength(1);
  });

  test("an order the sheet doesn't have reads as Recommended", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortUnknownOrder} />);
    await openSortSheet(user);
    expect(screen.getByRole("radio", { name: "Recommended" })).toBeSelected();
  });
});

// The second layouts (2026-10-14, Head of Engineering: "Create Layout as an option in tiles itself").
describe("CollectionHeader01, the outlined bar", () => {
  test("Sort shows the order chosen beside its icon; Filter is a square icon named for screen readers; no arrows", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.outlined} />);
    const sort = screen.getByRole("button", { name: "Sort: Date, new to old" });
    expect(screen.getByText("Sort: Date, new to old")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:swap-vertical-outline")).toBeOnTheScreen();
    expect(sort).toHaveStyle({ height: 36, borderRadius: 6, borderWidth: 1, backgroundColor: "transparent" });
    const filter = screen.getByRole("button", { name: "Filter" });
    expect(filter).toHaveStyle({ width: 36, height: 36, borderRadius: 6, borderWidth: 1 });
    expect(screen.getByTestId("icon:options-outline")).toBeOnTheScreen();
    expect(screen.queryByText("Filter")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:chevron-down")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("filters-applied-dot")).not.toBeOnTheScreen();
    // Each still opens its sheet.
    await user.press(sort);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close sort" }));
    await user.press(filter);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
  });

  test("a dot on Filter while filters are applied, in the chips' color, and the count for screen readers", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.outlinedFiltered} />);
    expect(screen.getByRole("button", { name: "Filter, 2 applied" })).toBeOnTheScreen();
    expect(screen.getByTestId("filters-applied-dot")).toHaveStyle({ backgroundColor: "#C2185B" });
  });

  test("the PM's height and corners; the order's words alone, with a fuller name for screen readers", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.outlinedTall} />);
    expect(screen.getByText("Recommended")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sort, now Recommended" })).toHaveStyle({ height: 44, borderRadius: 8 });
    expect(screen.getByRole("button", { name: "Filter" })).toHaveStyle({ width: 44, height: 44, borderRadius: 8 });
  });

  test("the PM's fill and border colors", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.outlinedRecolored} />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "#FFF8E7", borderColor: "#C2185B" });
  });

  test("the switch still sits at the right when the PM shows it", async () => {
    const onChangeColumns = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.outlinedWithSwitch} onChangeColumns={onChangeColumns} />);
    expect(screen.getByRole("radio", { name: "One per row" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "Two per row" }));
    expect(onChangeColumns).toHaveBeenCalledWith("2");
  });

  test("still draws when a bad publish sends a word or too large a number for the buttons' size", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.toolbarBadSizes} />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ height: 36, borderRadius: 26 });
    await renderTile(<CollectionHeader01 {...fixtures.pillsTooSmall} />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ height: 28, borderRadius: 14 });
  });

  test("the default stays the rounded buttons, as before; a look the tile doesn't have reads as the default", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.titled} />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ height: 34, borderRadius: 17 });
    expect(screen.getByRole("button", { name: "Sort" })).not.toHaveStyle({ borderWidth: 1, backgroundColor: "transparent" });
    expect(screen.queryByTestId("icon:options-outline")).not.toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.unknownLayouts} />);
    expect(screen.getAllByTestId("icon:chevron-down")).toHaveLength(2);
  });
});

describe("CollectionHeader01, the orders offered", () => {
  const orders = () => screen.getAllByRole("radio", { name: /^(?!One|Two|Three)/ }).map((row) => row.props.accessibilityLabel);

  test("the screen's orders, in its order", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortChoicesReordered} />);
    await openSortSheet(user);
    expect(orders()).toEqual(["Recommended", "Best Selling", "Price: Low to High", "Price: High to Low", "What's New"]);
  });

  test("an order sdk-shopify doesn't have, and a repeat, are left out; none left offers all five", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortChoicesWithUnknown} />);
    await openSortSheet(user);
    expect(orders()).toEqual(["Price: High to Low"]);
    await renderTile(<CollectionHeader01 {...fixtures.sortChoicesEmpty} />);
    await openSortSheet(user);
    expect(orders()).toHaveLength(5);
  });
});

describe("CollectionHeader01, the sort sheet as a tick list", () => {
  test("the title at the left, no grabber or Apply; a ✓ on the order chosen", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortTickList} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort by" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apply" })).not.toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Price: Low to High" })).toBeSelected();
    expect(screen.getAllByTestId("icon:checkmark")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Price: Low to High" })).toContainElement(screen.getByTestId("icon:checkmark"));
    // A line under each row.
    expect(StyleSheet.flatten(screen.getByRole("radio", { name: "Best Selling" }).props.style).borderBottomWidth).toBeGreaterThan(0);
  });

  test("a tap on an order sorts and closes the sheet", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortTickList} onSelectSort={onSelectSort} />);
    await openSortSheet(user);
    await user.press(screen.getByRole("radio", { name: "What's New" }));
    expect(onSelectSort).toHaveBeenCalledWith("created-descending");
    expect(screen.queryByRole("header", { name: "Sort by" })).not.toBeOnTheScreen();
  });

  test("the close button and the backdrop close it, choosing nothing", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortTickList} onSelectSort={onSelectSort} />);
    for (const close of [() => user.press(screen.getByRole("button", { name: "Close sort" })), () => user.press(sheetBackdrop("sort-sheet-backdrop"))]) {
      await openSortSheet(user);
      await close();
      expect(screen.queryByRole("header", { name: "Sort by" })).not.toBeOnTheScreen();
    }
    expect(onSelectSort).not.toHaveBeenCalled();
    expect(insideAnotherControl(screen.getByRole("button", { name: "Sort" }))).toBe(false);
  });

  test("the radio buttons' Apply takes the buttons' corner radius", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortButtonRounded} />);
    await openSortSheet(user);
    expect(screen.getByRole("button", { name: "Apply" })).toHaveStyle({ borderRadius: 24 });
  });
});

describe("CollectionHeader01, the filter sheet in columns", () => {
  test("the facets at the left, the open one's values at the right; Apply Filters sends the picks and closes it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} filterSheetLayout="columns" onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    await user.press(screen.getByRole("tab", { name: "Color" }));
    expect(screen.getByRole("tab", { name: "Color" })).toBeSelected();
    expect(screen.queryByRole("checkbox", { name: "Dresses (12)" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("checkbox", { name: "Ivory (9)" }));
    await user.press(screen.getByRole("tab", { name: "Product type" }));
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await user.press(screen.getByRole("tab", { name: "Price" }));
    expect(screen.getByLabelText("Minimum price", { exact: true })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.ivory, inputs.dresses]);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });
});

describe("CollectionHeader01, the filter sheet as chips", () => {
  /** The scroller holding the sheet's facets. */
  function sheetScroller() {
    let element: HostElement | null = screen.getByRole("checkbox", { name: "Show In Stock Only" });
    while (element && element.type !== "RCTScrollView") element = element.parent;
    if (!element) throw new Error("the sheet isn't open");
    return element;
  }
  /** Lays the price track out 326 points wide: 300 for the thumbs to travel, $0.40 a point over $0–$120. */
  async function layOutTrack() {
    const track = screen.getByLabelText("Minimum price").parent as HostElement;
    await fireEvent(track, "layout", { nativeEvent: { layout: { width: 326, height: 26, x: 0, y: 0 } } });
  }
  /** Drags a thumb sideways by `points`, as a finger does. */
  async function drag(thumb: string, points: number) {
    await fireEvent(screen.getByLabelText(thumb), "responderGrant", { nativeEvent: { pageX: 200 } });
    await fireEvent(screen.getByLabelText(thumb), "responderMove", { nativeEvent: { pageX: 200 + points } });
    await fireEvent(screen.getByLabelText(thumb), "responderRelease", { nativeEvent: { pageX: 200 + points } });
  }
  const valueOf = (thumb: string) => screen.getByLabelText(thumb).props.accessibilityValue;

  test("no grabber, the title at the left, then every facet open as chips and the price a slider at the foot", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} />);
    await openFilterSheet(user);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).not.toBeChecked();
    // No section to open: each facet is a heading over its values.
    expect(screen.queryByRole("button", { name: "Product type (3)" })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("header").map((heading) => heading.props.children)).toEqual(["New Arrivals", "Filter", "Product type", "Color", "Handmade", "Price"]);
    for (const value of ["Dresses (12)", "Tops (8)", "Ivory (9)", "Sage (4)", "Yes (5)"]) {
      expect(screen.getByRole("checkbox", { name: value })).not.toBeChecked();
    }
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toHaveStyle({ borderRadius: 20 });
    expect(screen.getByRole("checkbox", { name: "Ornaments (0)" })).toBeDisabled();
    expect(screen.queryByLabelText("Minimum price", { exact: true })?.props.accessibilityRole).toBe("adjustable");
    expect(screen.getByRole("button", { name: "Reset" })).toHaveStyle({ borderRadius: 4 });
  });

  test("chips are a draft across groups: Apply Filters sends every pick and closes it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    await user.press(screen.getByRole("checkbox", { name: "Show In Stock Only" }));
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    await user.press(screen.getByRole("checkbox", { name: "Ivory (9)" }));
    await user.press(screen.getByRole("checkbox", { name: "Sage (4)" }));
    await user.press(screen.getByRole("checkbox", { name: "Sage (4)" }));
    expect(screen.getByRole("checkbox", { name: "Ivory (9)" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Ivory (9)" })).toHaveStyle({ backgroundColor: "#C2185B" });
    expect(screen.getByRole("checkbox", { name: "Tops (8)" })).toHaveStyle({ backgroundColor: "transparent" });
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.dresses, inputs.ivory]);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("the slider's ends are the facet's range, as amounts in the shop's money", async () => {
    const user = userEvent.setup();
    mockShopCurrency = "USD";
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} />);
    await openFilterSheet(user);
    expect(screen.getByText("$0.00")).toBeOnTheScreen();
    expect(screen.getByText("$120.00")).toBeOnTheScreen();
    expect(valueOf("Minimum price")).toEqual({ min: 0, max: 120, now: 0, text: "$0.00" });
    expect(valueOf("Maximum price")).toEqual({ min: 0, max: 120, now: 120, text: "$120.00" });
    mockShopCurrency = null;
  });

  test("dragging the thumbs picks a range, which joins the picks on Apply Filters", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    await layOutTrack();
    await drag("Minimum price", 50);
    await drag("Maximum price", -100);
    expect(valueOf("Minimum price").now).toBe(20);
    expect(valueOf("Maximum price").now).toBe(80);
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.tops, inputs.priceTwentyToEighty]);
  });

  test("the thumbs meet but never cross; on each other, the drag's direction picks which one moves", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    await layOutTrack();
    await drag("Minimum price", 400);
    expect(valueOf("Minimum price").now).toBe(120);
    expect(valueOf("Maximum price").now).toBe(120);
    await drag("Maximum price", -50);
    expect(valueOf("Minimum price").now).toBe(100);
    expect(valueOf("Maximum price").now).toBe(120);
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([JSON.stringify({ price: { min: 100 } })]);
  });

  test("the sheet doesn't scroll while a thumb is held, and a drag back to the ends adds no price", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    await layOutTrack();
    const thumb = () => screen.getByLabelText("Minimum price");
    expect(sheetScroller().props.scrollEnabled).toBe(true);
    await fireEvent(thumb(), "responderGrant", { nativeEvent: { pageX: 200 } });
    expect(sheetScroller().props.scrollEnabled).toBe(false);
    expect(thumb().props.onResponderTerminationRequest()).toBe(false);
    await fireEvent(thumb(), "responderMove", { nativeEvent: { pageX: 260 } });
    expect(valueOf("Minimum price").now).toBe(24);
    await fireEvent(thumb(), "responderMove", { nativeEvent: { pageX: 150 } });
    await fireEvent(thumb(), "responderRelease", { nativeEvent: { pageX: 150 } });
    expect(sheetScroller().props.scrollEnabled).toBe(true);
    expect(valueOf("Minimum price").now).toBe(0);
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeDisabled();
  });

  test("screen readers move a thumb a twentieth of the range at a time", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    expect(screen.getByLabelText("Maximum price").props.accessibilityActions).toEqual([{ name: "increment" }, { name: "decrement" }]);
    await fireEvent(screen.getByLabelText("Maximum price"), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    await fireEvent(screen.getByLabelText("Maximum price"), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    await fireEvent(screen.getByLabelText("Minimum price"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });
    expect(valueOf("Maximum price").now).toBe(108);
    expect(valueOf("Minimum price").now).toBe(6);
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([JSON.stringify({ price: { min: 6, max: 108 } })]);
  });

  test("opens on the picks already applied, the thumbs at the price range; Reset takes both off", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChipsSomePicked} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Dresses (12)" })).toBeChecked();
    expect(valueOf("Minimum price").now).toBe(20);
    expect(valueOf("Maximum price").now).toBe(80);
    await user.press(screen.getByRole("button", { name: "Reset" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("the counts and the price can be hidden; the buttons take the PM's corners", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChipsCountsHidden} />);
    await openFilterSheet(user);
    expect(screen.getByRole("checkbox", { name: "Dresses" })).toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChipsPriceHidden} />);
    await openFilterSheet(user);
    expect(screen.queryByLabelText("Minimum price")).not.toBeOnTheScreen();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChipsRounded} />);
    await openFilterSheet(user);
    expect(screen.getByRole("button", { name: "Reset" })).toHaveStyle({ borderRadius: 24 });
    expect(screen.getByRole("button", { name: "Apply Filters" })).toHaveStyle({ borderRadius: 24 });
  });

  test("the close button and the backdrop close it, applying nothing; screen readers reach each control on its own", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    for (const close of [() => user.press(screen.getByRole("button", { name: "Close filters" })), () => user.press(sheetBackdrop("filter-sheet-backdrop"))]) {
      await openFilterSheet(user);
      await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
      await close();
      expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    }
    expect(onApplyFilters).not.toHaveBeenCalled();
    await openFilterSheet(user);
    expect(screen.getByRole("checkbox", { name: "Tops (8)" })).not.toBeChecked();
    for (const control of [screen.getByRole("checkbox", { name: "Tops (8)" }), screen.getByLabelText("Minimum price"), screen.getByLabelText("Maximum price")]) {
      expect(insideAnotherControl(control)).toBe(false);
    }
  });

  test("the sections layout stays the default; the buttons' corners can't go past 0–24", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.unknownLayouts} />);
    await openFilterSheet(user);
    expect(screen.getByRole("button", { name: "Product type (3)" })).toBeCollapsed();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetButtonsBadRadius} />);
    await openFilterSheet(user);
    expect(screen.getByRole("button", { name: "Reset" })).toHaveStyle({ borderRadius: 4 });
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetButtonsRadiusTooLarge} />);
    await openFilterSheet(user);
    expect(screen.getByRole("button", { name: "Apply Filters" })).toHaveStyle({ borderRadius: 24 });
  });
});

describe("CollectionHeader01, the words on the sheets have fields of their own (§6.2 rule 17)", () => {
  /** The ring of a tick box or radio button: the view inside its row. */
  const markOf = (role: "checkbox" | "radio", name: string) => screen.getByRole(role, { name }).children[0] as HostElement;

  test("the filter sheet's words and icons, its counts and hints, and what is drawn on the accent", async () => {
    const user = userEvent.setup();
    mockShopCurrency = "USD";
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} {...fixtures.ownTextColors} />);
    await openFilterSheet(user);
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#101010");
    await user.press(screen.getByRole("button", { name: "Product type (3)" }));
    expect(screen.getByText("Product type (3)")).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("(3)")).toHaveStyle({ color: "#202020" });
    expect(screen.getByTestId("icon:chevron-up")).toHaveProp("color", "#101010");
    expect(screen.getByText("Tops (8)")).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("(8)")).toHaveStyle({ color: "#202020" });
    expect(markOf("checkbox", "Tops (8)")).toHaveStyle({ borderColor: "#101010" });
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", "#303030");
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: "#303030" });
    await user.press(screen.getByRole("button", { name: "Price" }));
    expect(screen.getByText("Min")).toHaveStyle({ color: "#202020" });
    expect(screen.getByLabelText("Minimum price")).toHaveStyle({ color: "#101010" });
    expect(screen.getByLabelText("Minimum price")).toHaveProp("placeholderTextColor", "#202020");
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNoFilters} {...fixtures.ownTextColors} />);
    await openFilterSheet(user);
    expect(screen.getByText("No filters for these products.")).toHaveStyle({ color: "#202020" });
    mockShopCurrency = null;
  });

  test("as chips: the groups' names, a chip's words, picked and not, and the slider's amounts", async () => {
    const user = userEvent.setup();
    mockShopCurrency = "USD";
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetChips} {...fixtures.ownTextColors} />);
    await openFilterSheet(user);
    expect(screen.getByRole("header", { name: "Product type" })).toHaveStyle({ color: "#101010" });
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    expect(screen.getByText("Dresses (12)")).toHaveStyle({ color: "#303030" });
    expect(screen.getByText("Tops (8)")).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("$120.00")).toHaveStyle({ color: "#101010" });
    mockShopCurrency = null;
  });

  test("the sort sheet's title, ✕, orders and radio buttons, and Apply's words; the tick list's too", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.sortedLowToHigh} {...fixtures.ownTextColors} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#101010");
    expect(screen.getByText("Recommended")).toHaveStyle({ color: "#101010" });
    expect(markOf("radio", "Price: Low to High")).toHaveStyle({ borderColor: "#101010" });
    expect(screen.getByText("Apply")).toHaveStyle({ color: "#303030" });
    await renderTile(<CollectionHeader01 {...fixtures.sortTickList} {...fixtures.ownTextColors} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort by" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("What's New")).toHaveStyle({ color: "#101010" });
  });

  test("unset, they keep today's: the theme's onBackground, grey, and its onPrimary on the accent", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    await openFilterSheet(user);
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: colors.onBackground.light });
    await user.press(screen.getByRole("button", { name: "Product type (3)" }));
    expect(screen.getByText("(8)")).toHaveStyle({ color: "#707070" });
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<CollectionHeader01 {...fixtures.sortedLowToHigh} />);
    await openSortSheet(user);
    expect(screen.getByText("Recommended")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Apply")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("CollectionHeader01's colours", () => {
  const squaresOf = (name: string) => screen.getByRole("radio", { name }).children[0] as HostElement;
  /** The sheet itself: the view a screen reader is kept inside. */
  function sheet(): HostElement {
    let found: HostElement | undefined;
    const visit = (element: HostElement) => {
      if (!found && element.props.accessibilityViewIsModal === true) found = element;
      for (const child of element.children) if (typeof child !== "string") visit(child);
    };
    visit(screen.container);
    if (!found) throw new Error("no sheet open");
    return found;
  }

  // The 8 Oct overnight look reverted to the brand look (decided 2026-10-22, Head of Engineering): a chip was a dark pill.
  test("the applied-filter chips are the brand's by default: a primary pill, onPrimary words and ✕ box with a primary ✕, and the outlined Filter's dot primary", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chips} title="New Arrivals" />);
    const chip = screen.getByRole("button", { name: "Remove filter: Ivory" });
    expect(chip).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Ivory")).toHaveStyle({ color: colors.onPrimary.light });
    const cross = within(chip).getByTestId("icon:close");
    expect(cross).toHaveProp("color", colors.primary.light);
    expect(cross.parent).toHaveStyle({ backgroundColor: colors.onPrimary.light });
    // The outlined bar's Filter button carries a dot in the chips' colour while a filter is applied.
    await renderTile(<CollectionHeader01 {...fixtures.chips} title="New Arrivals" toolbarLayout="outlined" />);
    expect(screen.getByTestId("filters-applied-dot")).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("by default: grey pills and the theme's onBackground words, the chips the theme's primary with onPrimary words, the switch's chosen side onBackground, the others grey", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.chips} title="New Arrivals" />);
    expect(screen.getByRole("header", { name: "New Arrivals" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Sort")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Remove filter: Ivory" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Ivory")).toHaveStyle({ color: colors.onPrimary.light });
    expect(squaresOf("Two per row").children[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(squaresOf("One per row").children[0]).toHaveStyle({ backgroundColor: "#D4D4D4" });
    await renderTile(<CollectionHeader01 {...fixtures.chips} toolbarLayout="outlined" />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "transparent", borderColor: "#D4D4D4" });
  });

  test("a bad publish of a colour draws the tile's own: on the bar", async () => {
    await renderTile(<CollectionHeader01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "New Arrivals" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Sort")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Remove filter: Ivory" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Ivory")).toHaveStyle({ color: colors.onPrimary.light });
    expect(squaresOf("Two per row").children[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    await renderTile(<CollectionHeader01 {...fixtures.badColours} toolbarLayout="outlined" />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "transparent", borderColor: "#D4D4D4" });
  });

  test("a bad publish of a colour draws the tile's own: on the sheets, white under the theme's onBackground, a grey wash behind", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.badColours} selectedFilters={[]} />);
    await openFilterSheet(user);
    expect(sheet()).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(sheetBackdrop("filter-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: colors.onBackground.light });
    await user.press(screen.getByRole("button", { name: "Product type (3)" }));
    expect(screen.getByText("(8)")).toHaveStyle({ color: "#707070" });
    await user.press(screen.getByRole("checkbox", { name: "Dresses (12)" }));
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByRole("button", { name: "Apply Filters" })).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<CollectionHeader01 {...fixtures.badColours} />);
    await openSortSheet(user);
    expect(sheet()).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(sheetBackdrop("sort-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(screen.getByText("Recommended")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Apply")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("CollectionHeader01, its filter sheet over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    await openFilterSheet(user);
    await layOutKeyboardRoom();
    expect(keyboardRoomPadding()).toBe(0);
    await keyboard.up(300);
    // React Native's height leaves out the navigation bar under the keyboard: the safe area's 34 goes back on.
    expect(keyboardRoomPadding()).toBe(300 + 34);
    // Android says it went with the visible area's height, which left KeyboardAvoidingView a gap: none now.
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });

  test("on iOS, KeyboardAvoidingView lifts it by what the keyboard covers, as before", async () => {
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderTile(<CollectionHeader01 {...fixtures.filterSheetNothingPicked} />);
    await openFilterSheet(user);
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
