import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures, inputs } from "./fixtures";
import SearchResultsHeader01 from "./index";
import { Platform } from "react-native";

const { colors } = THEME;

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

type Shopper = ReturnType<typeof userEvent.setup>;
/** The filter button opens the filter sheet: "Filter", or "Filter, 2 applied". */
const openFilterSheet = (user: Shopper) => user.press(screen.getByRole("button", { name: /^Filter(,|$)/ }));
/** The sort button opens the sort sheet. */
const openSortSheet = (user: Shopper) => user.press(screen.getByRole("button", { name: "Sort" }));
/** A sheet's window, which Android's back button reaches: the Modal holding its title. */
function sheetWindow(title: string) {
  let element: HostElement | null = screen.getByRole("header", { name: title });
  while (element && element.type !== "Modal") element = element.parent;
  if (!element) throw new Error("the sheet isn't open");
  return element;
}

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
    const onChangeColumns = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.results} onChangeColumns={onChangeColumns} />);
    expect(screen.getByRole("radio", { name: "Two per row" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "One per row" }));
    expect(onChangeColumns).toHaveBeenCalledWith("1");
    // Each button opens its own sheet.
    await user.press(screen.getByRole("button", { name: "Sort" }));
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close sort" }));
    await user.press(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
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
  test("offers what Shopify's search can sort by, the current order chosen; Apply reports the order and closes it", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortedHighToLow} onSelectSort={onSelectSort} />);
    expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
    const orders = screen.getAllByRole("radio").map((row) => row.props.accessibilityLabel).filter((label) => !/per row$/.test(label));
    expect(orders).toEqual(["Recommended", "Price: Low to High", "Price: High to Low"]);
    expect(screen.getByRole("radio", { name: "Price: High to Low" })).toBeSelected();
    await user.press(screen.getByRole("radio", { name: "Recommended" }));
    await user.press(screen.getByRole("button", { name: "Apply" }));
    expect(onSelectSort).toHaveBeenCalledWith("relevance");
    expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
  });

  test("the close button, the backdrop and Android's back button close it, choosing nothing", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortedHighToLow} onSelectSort={onSelectSort} />);
    await openSortSheet(user);
    // The sheet's ✕ is the only Close sort a screen reader finds: the backdrop is no button to it.
    expect(screen.getAllByRole("button", { name: "Close sort", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("sort-sheet-backdrop"))).toBe(true);
    await user.press(screen.getByRole("button", { name: "Close sort" }));
    const closers = [
      () => user.press(screen.getByRole("button", { name: "Close sort" })),
      () => user.press(sheetBackdrop("sort-sheet-backdrop")),
      () => fireEvent(sheetWindow("Sort"), "requestClose"),
    ];
    for (const close of closers) {
      await openSortSheet(user);
      expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
      await close();
      expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
    }
    expect(onSelectSort).not.toHaveBeenCalled();
  });

  test("the PM's words replace the defaults; an order search doesn't have reads as Recommended", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortRelabelled} />);
    await openSortSheet(user);
    expect(screen.getByRole("radio", { name: "Best matches" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Show" })).toBeOnTheScreen();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortUnknownOrder} />);
    await openSortSheet(user);
    expect(screen.getByRole("radio", { name: "Recommended" })).toBeSelected();
  });
});

// The sheet is the same file as CollectionHeader01's (byte for byte), whose tests cover every case.
describe("SearchResultsHeader01, the filter sheet", () => {
  test("the filter button opens it on the filters applied; a section's pick and Apply Filters apply and close it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNotOpenedYet} onApplyFilters={onApplyFilters} />);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Filter, 1 applied" }));
    expect(screen.getByRole("checkbox", { name: "Show In Stock Only" })).toBeChecked();
    await user.press(screen.getByRole("button", { name: "Product type (3)" }));
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.inStock, inputs.tops]);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("the close button, the backdrop and Android's back button close it, applying nothing", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNothingPicked} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    // The sheet's ✕ is the only Close filters a screen reader finds: the backdrop is no button to it.
    expect(screen.getAllByRole("button", { name: "Close filters", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("filter-sheet-backdrop"))).toBe(true);
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    const closers = [
      () => user.press(screen.getByRole("button", { name: "Close filters" })),
      () => user.press(sheetBackdrop("filter-sheet-backdrop")),
      () => fireEvent(sheetWindow("Filter"), "requestClose"),
    ];
    for (const close of closers) {
      await openFilterSheet(user);
      expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
      await close();
      expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    }
    expect(onApplyFilters).not.toHaveBeenCalled();
  });

  test("opens on the price range applied, in its section's fields", async () => {
    const user = userEvent.setup();
    mockShopCurrency = "USD";
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetSomePicked} />);
    await openFilterSheet(user);
    await user.press(screen.getByRole("button", { name: "Price" }));
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(screen.getByLabelText("Maximum price")).toHaveProp("placeholder", "$120.00");
    mockShopCurrency = null;
  });

  test("stays up when the results it heads are gone, as the filters applied can leave none", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNothingPicked} />);
    await openFilterSheet(user);
    await screen.rerender(<SearchResultsHeader01 {...fixtures.filterSheetOverHiddenHeader} />);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.queryByText(/Showing Results/)).not.toBeOnTheScreen();
  });
});

// The second layouts (2026-10-14). The sheets are the same files as CollectionHeader01's (byte for
// byte), whose tests cover every case.
describe("SearchResultsHeader01, the second layouts", () => {
  test("outlined buttons beside the title, the count under it; the order's words alone", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.outlinedBesideTitle} />);
    const title = screen.getByRole("header", { name: 'Showing Results for "linen"' });
    const sort = screen.getByRole("button", { name: "Sort, now Recommended" });
    const filter = screen.getByRole("button", { name: "Filter, 1 applied" });
    expect(screen.getByText("Recommended")).toBeOnTheScreen();
    expect(screen.getByText("found 24 items")).toBeOnTheScreen();
    expect(sort).toHaveStyle({ height: 44, borderRadius: 8, borderWidth: 1 });
    expect(filter).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByTestId("filters-applied-dot")).toBeOnTheScreen();
    // One row: the title's block, then the buttons.
    const row = sort.parent as HostElement;
    expect(row).toContainElement(title);
    expect(row).toHaveStyle({ flexDirection: "row", alignItems: "flex-start" });
    expect(screen.getByRole("button", { name: "Remove filter: Dresses" })).toBeOnTheScreen();
    await user.press(sort);
    expect(screen.getByRole("header", { name: "Sort" })).toBeOnTheScreen();
  });

  test("the screen's orders, in its order", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortChoicesReordered} />);
    await openSortSheet(user);
    const orders = screen.getAllByRole("radio").map((row) => row.props.accessibilityLabel).filter((label) => !/per row$/.test(label));
    expect(orders).toEqual(["Recommended", "Price: High to Low", "Price: Low to High"]);
  });

  test("the tick list sorts and closes on a tap", async () => {
    const onSelectSort = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.sortTickList} onSelectSort={onSelectSort} />);
    await openSortSheet(user);
    expect(screen.queryByRole("button", { name: "Apply" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("radio", { name: "Price: High to Low" }));
    expect(onSelectSort).toHaveBeenCalledWith("price-descending");
    expect(screen.queryByRole("header", { name: "Sort" })).not.toBeOnTheScreen();
  });

  test("the chips sheet: every facet open as chips, the price a slider, round buttons", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetChips} onApplyFilters={onApplyFilters} />);
    await openFilterSheet(user);
    await user.press(screen.getByRole("checkbox", { name: "Tops (8)" }));
    expect(screen.getByLabelText("Minimum price").props.accessibilityRole).toBe("adjustable");
    expect(screen.getByRole("button", { name: "Apply Filters" })).toHaveStyle({ borderRadius: 24 });
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.tops]);
  });
});

describe("SearchResultsHeader01, without the title", () => {
  /** The tile's own block: the title and count (when either shows), then the buttons. */
  const tileBlock = () => drawnByTile()[0] as HostElement;

  test("on by default, the count 4 under it", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.results} />);
    expect(screen.getByRole("header", { name: 'Showing Results for "linen"' })).toBeOnTheScreen();
    expect(screen.getByText("found 24 items")).toHaveStyle({ paddingTop: 4 });
    expect(tileBlock().children).toHaveLength(2);
  });

  test("off: no heading at all, the count alone with nothing above it, the buttons as they were", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.titleHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByText(/Showing Results/)).not.toBeOnTheScreen();
    expect(screen.getByText("found 24 items")).not.toHaveStyle({ paddingTop: 4 });
    expect(screen.getByRole("button", { name: "Sort" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Filter" })).toBeOnTheScreen();
  });

  test("off with the count off too: nothing over the buttons, so no gap above them", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.titleAndCountHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByText("found 24 items")).not.toBeOnTheScreen();
    expect(tileBlock().children).toHaveLength(1);
    expect(tileBlock()).toContainElement(screen.getByRole("button", { name: "Sort" }));
  });

  test("a word from a bad publish keeps the title", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.showTitleAsWord} />);
    expect(screen.getByRole("header", { name: 'Showing Results for "linen"' })).toBeOnTheScreen();
  });
});

// The sheets' files are CollectionHeader01's, whose tests cover every word and icon; here, that the tile passes the fields on.
describe("SearchResultsHeader01, the words on the sheets have fields of their own (§6.2 rule 17)", () => {
  test("the filter sheet's words, its counts and Apply's words; the sort sheet's words and Apply's", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNothingPicked} {...fixtures.ownTextColors} />);
    await openFilterSheet(user);
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("(3)")).toHaveStyle({ color: "#202020" });
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: "#303030" });
    await renderTile(<SearchResultsHeader01 {...fixtures.sortedHighToLow} {...fixtures.ownTextColors} />);
    await openSortSheet(user);
    expect(screen.getByRole("header", { name: "Sort" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("Recommended")).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("Apply")).toHaveStyle({ color: "#303030" });
  });

  test("unset, they keep today's: the theme's onBackground, grey, and its onPrimary on the accent", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNothingPicked} />);
    await openFilterSheet(user);
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("(3)")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<SearchResultsHeader01 {...fixtures.sortedHighToLow} />);
    await openSortSheet(user);
    expect(screen.getByText("Recommended")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Apply")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("SearchResultsHeader01's colours", () => {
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
    await renderTile(<SearchResultsHeader01 {...fixtures.chips} />);
    const chip = screen.getByRole("button", { name: "Remove filter: Dresses" });
    expect(chip).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.onPrimary.light });
    const cross = within(chip).getByTestId("icon:close");
    expect(cross).toHaveProp("color", colors.primary.light);
    expect(cross.parent).toHaveStyle({ backgroundColor: colors.onPrimary.light });
    // The outlined bar's Filter button carries a dot in the chips' colour while a filter is applied.
    await renderTile(<SearchResultsHeader01 {...fixtures.chips} toolbarLayout="outlined" />);
    expect(screen.getByTestId("filters-applied-dot")).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("by default: the heading in the theme's onBackground, the count grey, grey pills, the chips the theme's primary with onPrimary words, the switch's chosen side onBackground", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.chips} />);
    expect(screen.getByRole("header", { name: 'Showing Results for "linen"' })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("found 6 items")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Sort")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Remove filter: Dresses" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.onPrimary.light });
    expect(squaresOf("Two per row").children[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(squaresOf("One per row").children[0]).toHaveStyle({ backgroundColor: "#D4D4D4" });
  });

  test("a bad publish of a colour draws the tile's own: on the bar", async () => {
    await renderTile(<SearchResultsHeader01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: 'Showing Results for "linen"' })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("found 24 items")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Sort")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Remove filter: Dresses" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.onPrimary.light });
    expect(squaresOf("Two per row").children[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    await renderTile(<SearchResultsHeader01 {...fixtures.badColours} toolbarLayout="outlined" />);
    expect(screen.getByRole("button", { name: "Sort" })).toHaveStyle({ backgroundColor: "transparent", borderColor: "#D4D4D4" });
  });

  test("a bad publish of a colour draws the tile's own: on the sheets, white under the theme's onBackground, a grey wash behind", async () => {
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.badColours} selectedFilters={[]} />);
    await openFilterSheet(user);
    expect(sheet()).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(sheetBackdrop("filter-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("(3)")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Apply Filters" })).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<SearchResultsHeader01 {...fixtures.badColours} />);
    await openSortSheet(user);
    expect(sheet()).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(sheetBackdrop("sort-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(screen.getByText("Recommended")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Apply")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("SearchResultsHeader01, its filter sheet over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNothingPicked} />);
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
    await renderTile(<SearchResultsHeader01 {...fixtures.filterSheetNothingPicked} />);
    await openFilterSheet(user);
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
