import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import VariantSelector01 from "./index";

/**
 * The note under a chip ("6 Left", "Waitlist") is drawn but hidden from screen readers, which hear it
 * as part of the chip: a query for the note itself includes what screen readers skip.
 */
const includingHiddenFromScreenReaders = { includeHiddenElements: true };

describe("VariantSelector01", () => {
  test("shows each option with its chosen value, and a chip per value", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} />);
    expect(screen.getByText("Color: Ivory")).toBeOnTheScreen();
    expect(screen.getByText("Size: M")).toBeOnTheScreen();
    for (const name of ["Color Ivory, 6 Left", "Color Sage, 3 Left", "Size S, 4 Left", "Size M, 6 Left", "Size XL"]) {
      expect(screen.getByRole("button", { name })).toBeOnTheScreen();
    }
  });

  test("tells a screen reader which values are chosen", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} />);
    expect(screen.getByRole("button", { name: "Color Ivory, 6 Left" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Color Sage, 3 Left" })).not.toBeSelected();
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).not.toBeSelected();
  });

  test("shows how many are left of each value, and no count where the store doesn't track it", async () => {
    await renderTile(<VariantSelector01 {...fixtures.sizeOnly} />);
    expect(screen.getByText("4 Left", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    expect(screen.getByText("6 Left", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    // S, M and the sold-out L have a note under them; the untracked XL has none.
    expect(screen.getAllByText(/Left$/, includingHiddenFromScreenReaders)).toHaveLength(2);
    expect(screen.getAllByText("Waitlist", includingHiddenFromScreenReaders)).toHaveLength(1);
  });

  test("a screen reader hears how many are left as part of the chip, and not again under it", async () => {
    await renderTile(<VariantSelector01 {...fixtures.sizeOnly} />);
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Size XL" })).toBeOnTheScreen();
    expect(screen.queryByText(/Left$/)).not.toBeOnTheScreen();
    expect(screen.queryByText("Waitlist")).not.toBeOnTheScreen();
  });

  test("a tap on a chip chooses that value", async () => {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    await renderTile(<VariantSelector01 {...fixtures.chosen} onSelect={onSelect} />);
    await user.press(screen.getByRole("button", { name: "Color Sage, 3 Left" }));
    expect(onSelect).toHaveBeenLastCalledWith("Color", "Sage");
    await user.press(screen.getByRole("button", { name: "Size XL" }));
    expect(onSelect).toHaveBeenLastCalledWith("Size", "XL");
  });

  test("a sold-out value says Waitlist, under the chip and to a screen reader, and can still be chosen", async () => {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    await renderTile(<VariantSelector01 {...fixtures.chosen} onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "Color Wine, Waitlist" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Size L, Waitlist" })).toBeEnabled();
    expect(screen.getAllByText("Waitlist", includingHiddenFromScreenReaders)).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: "Size L, Waitlist" }));
    expect(onSelect).toHaveBeenCalledWith("Size", "L");
  });

  test("a chosen sold-out value is selected and still says Waitlist", async () => {
    await renderTile(<VariantSelector01 {...fixtures.soldOutValueChosen} />);
    expect(screen.getByText("Size: L")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size L, Waitlist" })).toBeSelected();
  });

  // The 2026-10-08 Add to Bag sheet's look (decided by the Head of Engineering, from a recording of another store's app).
  test("can draw the chosen value outlined, and a sold-out one crossed out with no note, still choosable and still read as Waitlist", async () => {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    await renderTile(<VariantSelector01 {...fixtures.boxes} onSelect={onSelect} />);
    const chosen = screen.getByRole("button", { name: "Size L, Waitlist" });
    expect(chosen).toBeSelected();
    expect(chosen).toHaveStyle({ borderWidth: 2, borderColor: "#1C1714", backgroundColor: "transparent", borderRadius: 0 });
    expect(screen.getByText("L")).toHaveStyle({ textDecorationLine: "line-through" });
    expect(screen.getByText("S")).not.toHaveStyle({ textDecorationLine: "line-through" });
    expect(screen.queryByText("Waitlist", includingHiddenFromScreenReaders)).toBeNull();
    await user.press(chosen);
    expect(onSelect).toHaveBeenCalledWith("Size", "L");
  });

  test("asks for a choice, by the option's name in lower case, before one is made", async () => {
    await renderTile(<VariantSelector01 {...fixtures.nothingChosenYet} />);
    expect(screen.getByText("Select a color")).toBeOnTheScreen();
    expect(screen.getByText("Select a size")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).not.toBeSelected();
  });

  test("the PM can hide the stock counts, for a screen reader too; a sold-out chip still says Waitlist to it", async () => {
    await renderTile(<VariantSelector01 {...fixtures.countsHidden} />);
    expect(screen.queryByText(/Left$/, includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
    expect(screen.queryByText("Waitlist", includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size M" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Size L, Waitlist" })).toBeOnTheScreen();
  });

  test("shows the PM's own wording for the prompt, the sold-out note and the count", async () => {
    await renderTile(<VariantSelector01 {...fixtures.ownWording} />);
    expect(screen.getByText("Pick your color")).toBeOnTheScreen();
    expect(screen.getByText("Join waitlist", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Color Wine, Join waitlist" })).toBeOnTheScreen();
    expect(screen.getByText("4 to go", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size S, 4 to go" })).toBeOnTheScreen();
  });

  test("renders nothing for a product with no options to choose", async () => {
    await renderTile(<VariantSelector01 {...fixtures.noOptions} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("still draws every chip when a bad publish sends words and out-of-range numbers", async () => {
    await renderTile(<VariantSelector01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("button")).toHaveLength(7);
    // A word for the height keeps the default; a negative radius is held at square.
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ height: 44, borderRadius: 0 });
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 8 });
  });
});

// ENG-607 (decided 2026-10-19, Head of Engineering): a sold-out size the bar offers Preauthorize Now for
// says the pre-order word, is never crossed out, and a count shows only while units are left.
describe("VariantSelector01, sizes that can be pre-ordered", () => {
  test("a sold-out size that can be pre-ordered says Pre-order, under the chip and to a screen reader; one that can't still says Waitlist", async () => {
    const onSelect = jest.fn();
    const user = userEvent.setup();
    await renderTile(<VariantSelector01 {...fixtures.preorder} onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "Size L, Pre-order" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Size XL, Pre-order" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Size XXL, Waitlist" })).toBeEnabled();
    expect(screen.getAllByText("Pre-order", includingHiddenFromScreenReaders)).toHaveLength(2);
    // Under the sold-out Wine and XXL.
    expect(screen.getAllByText("Waitlist", includingHiddenFromScreenReaders)).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: "Size L, Pre-order" }));
    expect(onSelect).toHaveBeenCalledWith("Size", "L");
  });

  test("an oversold size shows no count below 0, and the others' counts stay", async () => {
    await renderTile(<VariantSelector01 {...fixtures.preorder} />);
    expect(screen.queryByText(/-10/, includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
    expect(screen.getByText("4 Left", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toBeSelected();
  });

  test("on the Add to Bag sheet's look a size that can be pre-ordered is neither crossed out nor dimmed, and keeps its word", async () => {
    await renderTile(<VariantSelector01 {...fixtures.preorderBoxes} />);
    for (const size of ["L", "XL"]) {
      expect(screen.getByText(size)).not.toHaveStyle({ textDecorationLine: "line-through" });
      expect(screen.getByText(size)).not.toHaveStyle({ opacity: 0.45 });
    }
    expect(screen.getAllByText("Pre-order", includingHiddenFromScreenReaders)).toHaveLength(2);
    // Only the size that can't be pre-ordered is crossed out, with no word under it.
    expect(screen.getByText("XXL")).toHaveStyle({ textDecorationLine: "line-through", opacity: 0.45 });
    expect(screen.queryByText("Waitlist", includingHiddenFromScreenReaders)).toBeNull();
    expect(screen.getByRole("button", { name: "Size XXL, Waitlist" })).toBeOnTheScreen();
  });

  test("the PM's own pre-order word", async () => {
    await renderTile(<VariantSelector01 {...fixtures.preorderOwnWording} />);
    expect(screen.getAllByText("Pre-order now", includingHiddenFromScreenReaders)).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Size L, Pre-order now" })).toBeOnTheScreen();
  });

  test("with the stock counts hidden, a screen reader still hears the pre-order word", async () => {
    await renderTile(<VariantSelector01 {...fixtures.preorder} showStockCounts={false} />);
    expect(screen.queryByText("Pre-order", includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size L, Pre-order" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size S" })).toBeOnTheScreen();
  });

  test("from an SDK without `preorder`: sold-out sizes say Waitlist as before, and an oversold one shows no count", async () => {
    await renderTile(<VariantSelector01 {...fixtures.preorderFromOlderSdk} />);
    expect(screen.getByRole("button", { name: "Size L, Waitlist" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size XXL, Waitlist" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Size XL" })).toBeOnTheScreen();
    expect(screen.queryByText(/-10/, includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
    expect(screen.queryByText("Pre-order", includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
  });
});

/** A view's styles, flattened. */
const styleOf = (element: HostElement | null | undefined) => StyleSheet.flatten(element?.props.style as StyleProp<ViewStyle>) ?? {};

/** The tile's outermost view. */
function tileRoot(): HostElement {
  const [root] = drawnByTile();
  if (!root || typeof root === "string") throw new Error("The tile drew nothing");
  return root;
}

describe("VariantSelector01, a bar at the foot of the page", () => {
  test("white on black: the prompt at the start of the row, in the PM's words after a choice", async () => {
    await renderTile(<VariantSelector01 {...fixtures.footerBar} />);
    expect(tileRoot()).toHaveStyle({ backgroundColor: "#030303" });
    const prompt = screen.getByText("Size :");
    expect(prompt).toHaveStyle({ color: "#FFFFFF" });
    // Beside the chips, not above them.
    const row = prompt.parent?.parent;
    expect(row).toHaveStyle({ flexDirection: "row" });
    expect(row).toContainElement(screen.getByRole("button", { name: "Size M" }));
  });

  test("chips sized by their padding, with no fixed height; the inline prompt as tall as one", async () => {
    await renderTile(<VariantSelector01 {...fixtures.footerBar} />);
    const chip = screen.getByRole("button", { name: "Size S" });
    expect(chip).toHaveStyle({ paddingVertical: 3, paddingHorizontal: 6, borderRadius: 8, borderWidth: 1 });
    expect(styleOf(chip).height).toBeUndefined();
    expect(styleOf(chip).minWidth).toBeUndefined();
    // The chip's padding and its 1pt border.
    expect(screen.getByText("Size :").parent).toHaveStyle({ paddingVertical: 4 });
  });

  test("the chosen value's words in the PM's colour on its filled chip", async () => {
    await renderTile(<VariantSelector01 {...fixtures.footerBar} />);
    expect(screen.getByRole("button", { name: "Size M" })).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("M")).toHaveStyle({ color: "#030303" });
    expect(screen.getByText("S")).toHaveStyle({ color: "#FFFFFF" });
  });
});

describe("VariantSelector01, the new options one at a time", () => {
  test("inline beside fixed-height chips: the prompt as tall as a chip; {option} and {value} in the words after a choice", async () => {
    await renderTile(<VariantSelector01 {...fixtures.inlinePrompt} />);
    expect(screen.getByText("M chosen (Size)").parent).toHaveStyle({ height: 44, justifyContent: "center" });
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ height: 44, paddingHorizontal: 14 });
  });

  test("an outlined chosen chip sized by its padding is no taller: its thicker outline comes off the padding", async () => {
    await renderTile(<VariantSelector01 {...fixtures.paddedOutlined} />);
    expect(screen.getByRole("button", { name: "Size L, Waitlist" })).toHaveStyle({ borderWidth: 2, paddingVertical: 3 });
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).toHaveStyle({ borderWidth: 1, paddingVertical: 4 });
  });

  test("only the room at the sides keeps the fixed height", async () => {
    await renderTile(<VariantSelector01 {...fixtures.sidePaddingOnly} />);
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).toHaveStyle({ height: 44, minWidth: 44, paddingHorizontal: 6 });
  });

  test("hidden by the screen: nothing drawn", async () => {
    await renderTile(<VariantSelector01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("off by default: the prompt above, 44-high chips with 14 at the sides, the chosen words in onPrimary, no background", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} />);
    expect(styleOf(tileRoot()).backgroundColor).toBeUndefined();
    const prompt = screen.getByText("Size: M");
    expect(prompt.parent).not.toHaveStyle({ flexDirection: "row" });
    expect(prompt.parent).toHaveStyle({ gap: 10 });
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ height: 44, minWidth: 44, paddingHorizontal: 14 });
    expect(screen.getByText("M")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("its colours by default: words in the theme's onBackground, the chosen chip in primary with onPrimary words, grey outlines and counts", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} />);
    expect(screen.getByText("Size: M")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ borderColor: THEME.colors.primary.light, backgroundColor: THEME.colors.primary.light });
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).toHaveStyle({ borderColor: "#D4D4D4", backgroundColor: "transparent" });
    expect(screen.getByText("S")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getAllByText("4 Left", { includeHiddenElements: true })[0]).toHaveStyle({ color: "#707070" });
  });

  test("the PM's colours can be the theme's six", async () => {
    await renderTile(<VariantSelector01 {...fixtures.themeColours} />);
    expect(tileRoot()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Size: M")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("M")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).toHaveStyle({ borderColor: THEME.colors.onPrimary.light });
    expect(screen.getByText("S")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getAllByText("4 Left", { includeHiddenElements: true })[0]).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<VariantSelector01 {...fixtures.badColours} />);
    expect(styleOf(tileRoot()).backgroundColor).toBeUndefined();
    expect(screen.getByText("Size: M")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("M")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Size S, 4 Left" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("S")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getAllByText("4 Left", { includeHiddenElements: true })[0]).toHaveStyle({ color: "#707070" });
  });

  test("a bad publish: an unknown placement is above, an emptied template the default, words for a padding the fixed height", async () => {
    await renderTile(<VariantSelector01 {...fixtures.badNewOptions} />);
    expect(screen.getByText("Size: M").parent).not.toHaveStyle({ flexDirection: "row" });
    expect(styleOf(tileRoot()).backgroundColor).toBeUndefined();
    // A padding past the slider's end is held at 16.
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ height: 44, paddingHorizontal: 16 });
    await renderTile(<VariantSelector01 {...fixtures.paddingBelowZero} />);
    expect(screen.getByRole("button", { name: "Size M, 6 Left" })).toHaveStyle({ paddingVertical: 0 });
  });
});

/**
 * fleet-lift-2 story 16 (WS `84af86b`): `lowStockBelow` turns on a stock line under the chips, for the chosen variant.
 * Found by its dot, never by its words or colours (rules 12, 14). Unset, the tile draws none, as at `8dc60ff`.
 */
describe("VariantSelector01's stock line (fleet-lift-2 story 16)", () => {
  const stockLine = () => screen.queryByTestId("stockDot", includingHiddenFromScreenReaders);

  test("with lowStockBelow set, a line for the chosen variant (6 left, under 10)", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} lowStockBelow={10} />);
    expect(stockLine()).toBeOnTheScreen();
  });

  test("the tier follows the threshold: 6 left reads few-left under 10 and in-stock under 3, by the test's own labels", async () => {
    const labels = { inStockLabel: "STOCK-IN", fewLeftLabel: "STOCK-FEW {n}", lastOneLabel: "STOCK-ONE" };
    await renderTile(<VariantSelector01 {...fixtures.chosen} {...labels} lowStockBelow={10} />);
    expect(screen.getByLabelText("STOCK-FEW 6", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    expect(screen.queryByLabelText("STOCK-IN", includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
    await renderTile(<VariantSelector01 {...fixtures.chosen} {...labels} lowStockBelow={3} />);
    expect(screen.getByLabelText("STOCK-IN", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    expect(screen.queryByLabelText("STOCK-FEW 6", includingHiddenFromScreenReaders)).not.toBeOnTheScreen();
  });

  test("a bad publish of a stock word (null, a number) doesn't throw: the chosen tier's own word still shows", async () => {
    const bad = { fewLeftLabel: null as unknown as string, lastOneLabel: 7 as unknown as string };
    await renderTile(<VariantSelector01 {...fixtures.chosen} {...bad} inStockLabel="STOCK-IN" lowStockBelow={3} />);
    expect(screen.getByLabelText("STOCK-IN", includingHiddenFromScreenReaders)).toBeOnTheScreen();
    await renderTile(<VariantSelector01 {...fixtures.chosen} {...bad} inStockLabel={12 as unknown as string} lowStockBelow={10} />);
    expect(stockLine()).toBeOnTheScreen();
  });

  test("unset, no line, as before", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} />);
    expect(stockLine()).not.toBeOnTheScreen();
    // 0 (or less) is off, as in the grid, not the smallest threshold.
    await renderTile(<VariantSelector01 {...fixtures.chosen} lowStockBelow={0} />);
    expect(stockLine()).not.toBeOnTheScreen();
    await renderTile(<VariantSelector01 {...fixtures.chosen} lowStockBelow={-5} />);
    expect(stockLine()).not.toBeOnTheScreen();
  });

  test("no line until every option is chosen, nor when the PM turns it off", async () => {
    await renderTile(<VariantSelector01 {...fixtures.nothingChosenYet} lowStockBelow={10} />);
    expect(stockLine()).not.toBeOnTheScreen();
    await renderTile(<VariantSelector01 {...fixtures.chosen} lowStockBelow={10} showStockLine={false} />);
    expect(stockLine()).not.toBeOnTheScreen();
  });

  test("only a real false turns the line off: a null publish keeps it (lane-3 review LOW-6)", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} lowStockBelow={10} showStockLine={null as unknown as boolean} />);
    expect(stockLine()).toBeOnTheScreen();
  });

  test("a bad publish of the threshold (words, not a number) is no line, not a default", async () => {
    await renderTile(<VariantSelector01 {...fixtures.chosen} lowStockBelow={"ten" as unknown as number} />);
    expect(stockLine()).not.toBeOnTheScreen();
  });
});
