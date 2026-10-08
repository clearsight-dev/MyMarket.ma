import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { backdrop, drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, inputs } from "./fixtures";
import WaitlistHeader01, { type WaitlistHeader01Props } from "./index";

/** The shop's currency as the SDK reports it (Jest only lets a stand-in read a name starting "mock"). */
let mockShopCurrency: string | null = "USD";
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  __esModule: true,
  getCurrencyCode: () => mockShopCurrency,
}));

/** Opens a section of the sheet, as a shopper taps its row. */
const open = async (user: ReturnType<typeof userEvent.setup>, section: string) => {
  await user.press(screen.getByRole("button", { name: section }));
};

/** A screen's part: the filter button opens the sheet, and Apply or a close shuts it. */
function ScreenWithTheHeader({ onApplyFilters, ...props }: WaitlistHeader01Props) {
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  return (
    <WaitlistHeader01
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

// The C6 layout (decided 2026-10-08, Head of Engineering): the collection pages' Filter button and sheet,
// with Status and Price, filtering on the phone.
describe("WaitlistHeader01, the bar over the Waitlist", () => {
  test("the Filter button and how many sizes there are; no Sort and no products-per-row switch", async () => {
    const onPressFilter = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.fiveSizes} onPressFilter={onPressFilter} />);
    expect(screen.getByText("5 items")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Filter" }));
    expect(onPressFilter).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Sort" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("one size reads 1 item", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.oneSize} />);
    expect(screen.getByText("1 item")).toBeOnTheScreen();
  });

  test("while filtered: how many show of how many, a chip per filter, and the button says how many apply", async () => {
    const onRemoveFilter = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.filtered} onRemoveFilter={onRemoveFilter} />);
    expect(screen.getByText("2 of 5")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Filter, 2 applied" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove filter: Ready for you" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Remove filter: $20.00 – $60.00" }));
    expect(onRemoveFilter).toHaveBeenCalledWith(inputs.priceTwentyToSixty);
  });

  test("a price with one end reads from", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.filteredFrom} />);
    expect(screen.getByRole("button", { name: "Remove filter: $30.00 and up" })).toBeOnTheScreen();
    expect(screen.getByText("3 of 5")).toBeOnTheScreen();
  });

  test("the PM can hide the button and the count; with nothing left it draws nothing", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.everythingHidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM's words replace the count's, and colors the bar", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.countRelabelled} />);
    expect(screen.getByText("5 sizes saved")).toBeOnTheScreen();
    await renderTile(<WaitlistHeader01 {...fixtures.colored} />);
    expect(screen.getByText("3 of 5")).toHaveStyle({ color: "#C2185B" });
    expect(screen.getByRole("button", { name: "Remove filter: Ready for you" })).toHaveStyle({ backgroundColor: "#123456" });
    expect(screen.getByRole("button", { name: "Filter, 1 applied" })).toHaveStyle({ backgroundColor: "#ABCDEF" });
  });
});

describe("WaitlistHeader01, the filter sheet", () => {
  test("isn't there until the screen opens it; Apply Filters and the close button shut it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ScreenWithTheHeader {...fixtures.fiveSizes} onApplyFilters={onApplyFilters} />);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Filter" }));
    await open(user, "Status (2)");
    await user.press(screen.getByRole("checkbox", { name: "Ready for you (3)" }));
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.ready]);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("two sections, Status and Price, closed; Status ticks Ready for you and Waiting with their counts", async () => {
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpen} />);
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeCollapsed();
    expect(screen.getByRole("button", { name: "Price" })).toBeCollapsed();
    // Nothing about stock: the waitlist has its own Status.
    expect(screen.queryByText("Show In Stock Only")).not.toBeOnTheScreen();
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (3)" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Waiting (2)" })).not.toBeChecked();
  });

  test("the typed price range joins Status on Apply Filters", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpen} onApplyFilters={onApplyFilters} />);
    await open(user, "Status (2)");
    await user.press(screen.getByRole("checkbox", { name: "Waiting (2)" }));
    await open(user, "Price");
    // Each field's hint is that end of the waitlist's prices.
    expect(screen.getByLabelText("Minimum price")).toHaveProp("placeholder", "$20.00");
    expect(screen.getByLabelText("Maximum price")).toHaveProp("placeholder", "$175.00");
    await user.type(screen.getByLabelText("Minimum price"), "20");
    await user.type(screen.getByLabelText("Maximum price"), "$60");
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([inputs.waiting, JSON.stringify({ price: { max: 60 } })]);
  });

  test("opens on the filters applied, the price range in its fields", async () => {
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpenFiltered} />);
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (3)" })).toBeChecked();
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("60");
  });

  test("an option no size has is shown, but can't be picked", async () => {
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.nothingReady} filterSheetVisible />);
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (0)" })).toBeDisabled();
  });

  test("with one price on the whole waitlist there's no price section: it has nothing to narrow", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpenOnePrice} />);
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
  });

  test("Clear empties the picks, and applies nothing until Apply Filters", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpenFiltered} onApplyFilters={onApplyFilters} />);
    await user.press(screen.getByRole("button", { name: "Clear" }));
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("the close button, a tap on the backdrop and Android's back button all close it", async () => {
    const onCloseFilterSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpen} onCloseFilterSheet={onCloseFilterSheet} />);
    await user.press(screen.getByRole("button", { name: "Close filters" }));
    await user.press(backdrop("Close filters"));
    let element = screen.getByRole("header", { name: "Filter" }).parent;
    while (element && element.type !== "Modal") element = element.parent;
    if (element) await fireEvent(element, "requestClose");
    expect(onCloseFilterSheet).toHaveBeenCalledTimes(3);
  });

  test("screen readers reach each of the sheet's controls on its own", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOpen} />);
    for (const name of ["Close filters", "Status (2)", "Price", "Clear", "Apply Filters"]) {
      expect(insideAnotherControl(screen.getAllByRole("button", { name })[0])).toBe(false);
    }
  });

  test("stays up when the PM hid the button and the count", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.sheetOverHiddenBar} />);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.queryByText("5 items")).not.toBeOnTheScreen();
  });

  test("the PM can hide Status, Price or the counts", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.statusOnly} />);
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
    await renderTile(<WaitlistHeader01 {...fixtures.priceOnly} />);
    expect(screen.queryByRole("button", { name: "Status (2)" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Price" })).toBeOnTheScreen();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.countsHidden} />);
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you" })).toBeOnTheScreen();
  });

  test("shows the PM's words: the button, the count, the sheet, its sections, its options and the chips", async () => {
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.relabelled} />);
    expect(screen.getByRole("button", { name: "Narrow, 1 applied" })).toBeOnTheScreen();
    expect(screen.getByText("Showing 2 / 5")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove filter: Buy now" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Narrow your list" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "What it costs" })).toBeOnTheScreen();
    await open(user, "Where it stands (2)");
    expect(screen.getByRole("checkbox", { name: "Buy now (3)" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Still sold out (2)" })).toBeOnTheScreen();
  });

  test("words a PM emptied keep their defaults, so every control keeps a name", async () => {
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("button", { name: "Filter, 1 applied" })).toBeOnTheScreen();
    expect(screen.getByText("5 of 5")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove filter: Waiting" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeOnTheScreen();
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (3)" })).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends words for the spacing, corners and counts", async () => {
    mockShopCurrency = "USD";
    await renderTile(<WaitlistHeader01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByText("0 items")).toBeOnTheScreen();
    // A price range with an end that isn't a number offers no price section.
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeOnTheScreen();
  });
});
