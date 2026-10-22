import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures, inputs } from "./fixtures";
import WaitlistHeader01 from "./index";
import { Platform } from "react-native";

const { colors } = THEME;

/** The shop's currency as the SDK reports it (Jest only lets a stand-in read a name starting "mock"). */
let mockShopCurrency: string | null = "USD";
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  __esModule: true,
  getCurrencyCode: () => mockShopCurrency,
}));

type Shopper = ReturnType<typeof userEvent.setup>;

/** Opens a section of the sheet, as a shopper taps its row. */
const open = async (user: Shopper, section: string) => {
  await user.press(screen.getByRole("button", { name: section }));
};

/** The filter button opens the sheet: "Filter", or "Filter, 2 applied" (or the PM's word for it). */
const openFilterSheet = (user: Shopper, filterLabel = "Filter") =>
  user.press(screen.getByRole("button", { name: new RegExp(`^${filterLabel}(,|$)`) }));

/** Renders the header and opens its filter sheet, as a shopper taps the filter button. */
async function renderWithSheetOpen(tile: Parameters<typeof renderTile>[0], user: Shopper, filterLabel?: string) {
  await renderTile(tile);
  await openFilterSheet(user, filterLabel);
}

// The C6 layout (decided 2026-10-08, Head of Engineering): the collection pages' Filter button and sheet,
// with Status and Price, filtering on the phone.
describe("WaitlistHeader01, the bar over the Waitlist", () => {
  test("the Filter button and how many sizes there are; no Sort and no products-per-row switch", async () => {
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.fiveSizes} />);
    expect(screen.getByText("5 items")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Sort" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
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
  test("isn't there until the filter button opens it; Apply Filters and the close button shut it", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.fiveSizes} onApplyFilters={onApplyFilters} />);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
    expect(drawnByTile()).toHaveLength(1); // the bar, and no sheet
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
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} />, user);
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
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} onApplyFilters={onApplyFilters} />, user);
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
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.filtered} />, user);
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (3)" })).toBeChecked();
    await open(user, "Price");
    expect(screen.getByLabelText("Minimum price")).toHaveDisplayValue("20");
    expect(screen.getByLabelText("Maximum price")).toHaveDisplayValue("60");
  });

  test("an option no size has is shown, but can't be picked", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.nothingReady} />, user);
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (0)" })).toBeDisabled();
  });

  test("with one price on the whole waitlist there's no price section: it has nothing to narrow", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.onePrice} />, user);
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
  });

  test("Clear empties the picks, and applies nothing until Apply Filters", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.filtered} onApplyFilters={onApplyFilters} />, user);
    await user.press(screen.getByRole("button", { name: "Clear" }));
    expect(onApplyFilters).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Apply Filters" }));
    expect(onApplyFilters).toHaveBeenCalledWith([]);
  });

  test("the close button, a tap on the backdrop and Android's back button all close it, applying nothing", async () => {
    const onApplyFilters = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistHeader01 {...fixtures.fiveSizes} onApplyFilters={onApplyFilters} />);
    /** The sheet's window, which Android's back button reaches: the Modal holding the title. */
    const sheetWindow = () => {
      let element: HostElement | null = screen.getByRole("header", { name: "Filter" });
      while (element && element.type !== "Modal") element = element.parent;
      if (!element) throw new Error("the sheet isn't open");
      return element;
    };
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
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} />, user);
    for (const name of ["Close filters", "Status (2)", "Price", "Clear", "Apply Filters"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Close filters", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("filter-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    await user.press(backdrop);
    expect(screen.queryByRole("header", { name: "Filter" })).not.toBeOnTheScreen();
  });

  test("stays up when the PM hid the button and the count", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} />, user);
    await screen.rerender(<WaitlistHeader01 {...fixtures.everythingHidden} />);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.queryByText("5 items")).not.toBeOnTheScreen();
  });

  test("the PM can hide Status, Price or the counts", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.statusOnly} />, user);
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.priceOnly} />, user);
    expect(screen.queryByRole("button", { name: "Status (2)" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Price" })).toBeOnTheScreen();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.countsHidden} />, user);
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you" })).toBeOnTheScreen();
  });

  test("shows the PM's words: the button, the count, the sheet, its sections, its options and the chips", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.relabelled} />, user, "Narrow");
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
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.wordsCleared} />, user);
    expect(screen.getByRole("button", { name: "Filter, 1 applied" })).toBeOnTheScreen();
    expect(screen.getByText("5 of 5")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove filter: Waiting" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apply Filters" })).toBeOnTheScreen();
    await open(user, "Status (2)");
    expect(screen.getByRole("checkbox", { name: "Ready for you (3)" })).toBeOnTheScreen();
  });

  test("still draws when a bad publish sends words for the spacing, corners and counts", async () => {
    const user = userEvent.setup();
    mockShopCurrency = "USD";
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.badLiveLayerValues} />, user);
    expect(screen.getByRole("header", { name: "Filter" })).toBeOnTheScreen();
    expect(screen.getByText("0 items")).toBeOnTheScreen();
    // A price range with an end that isn't a number offers no price section.
    expect(screen.queryByRole("button", { name: "Price" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Status (2)" })).toBeOnTheScreen();
  });
});

// The sheet's file is CollectionHeader01's, whose tests cover every word and icon; here, that the tile passes the fields on.
describe("WaitlistHeader01, the words on the sheet have fields of their own (§6.2 rule 17)", () => {
  test("the sheet's words and icons, its counts and hints, and what is drawn on the accent", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.sheetOwnTextColors} />, user);
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: "#101010" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#101010");
    expect(screen.getByText("(2)")).toHaveStyle({ color: "#202020" });
    await open(user, "Status (2)");
    expect(screen.getByText("Waiting (2)")).toHaveStyle({ color: "#101010" });
    await user.press(screen.getByRole("checkbox", { name: "Ready for you (3)" }));
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", "#303030");
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: "#303030" });
    await open(user, "Price");
    expect(screen.getByText("Min")).toHaveStyle({ color: "#202020" });
    expect(screen.getByLabelText("Minimum price")).toHaveStyle({ color: "#101010" });
  });

  test("unset, they keep today's: ink, grey, and onPrimary on the accent", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} />, user);
    expect(screen.getByRole("header", { name: "Filter" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("(2)")).toHaveStyle({ color: "#707070" });
    await open(user, "Status (2)");
    await user.press(screen.getByRole("checkbox", { name: "Ready for you (3)" }));
    expect(screen.getByTestId("icon:checkmark")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("WaitlistHeader01, a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", () => {
  // The 8 Oct overnight look reverted to the brand look (decided 2026-10-22, Head of Engineering): a chip was a dark pill.
  test("the applied-filter chips are the brand's by default: a primary pill, onPrimary words and ✕ box with a primary ✕", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.filtered} />);
    const chip = screen.getByRole("button", { name: "Remove filter: Ready for you" });
    expect(chip).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Ready for you")).toHaveStyle({ color: colors.onPrimary.light });
    const cross = within(chip).getByTestId("icon:close");
    expect(cross).toHaveProp("color", colors.primary.light);
    expect(cross.parent).toHaveStyle({ backgroundColor: colors.onPrimary.light });
  });

  test("the bar: the button soft grey with words in the theme's onBackground, the chips the theme's primary with onPrimary words, the count grey", async () => {
    await renderTile(<WaitlistHeader01 {...fixtures.badColours} />);
    expect(screen.getByRole("button", { name: "Filter, 1 applied" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("3 of 5")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Remove filter: Ready for you" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Ready for you")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("the sheet: white, its words onBackground, its counts grey, its ticks onBackground with onPrimary on them", async () => {
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.badColours} />, user, "Filter");
    const title = screen.getByRole("header", { name: "Filter" });
    expect(title).toHaveStyle({ color: colors.onBackground.light });
    expect(title.parent?.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("(2)")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Apply Filters" })).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByText("Apply Filters")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("WaitlistHeader01, its filter sheet over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} />, user);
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
    await renderWithSheetOpen(<WaitlistHeader01 {...fixtures.fiveSizes} />, user);
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
