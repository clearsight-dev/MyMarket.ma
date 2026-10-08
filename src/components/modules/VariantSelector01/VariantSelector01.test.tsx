import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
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
