import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveCartChips01 from "./index";

const stack = () => drawnByTile()[0] as HostElement;

describe("LiveCartChips01", () => {
  test("each add is a chip with a cart icon: Sold and the lot number, or who added what", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.adds} />);
    expect(screen.getAllByTestId("icon:cart")).toHaveLength(3);
    expect(screen.getByText("Sold 104")).toBeOnTheScreen();
    expect(screen.getByText("Jane added")).toBeOnTheScreen();
    expect(screen.getByText("Everyday Crew Tee")).toBeOnTheScreen();
    expect(screen.getByText("Added to cart")).toBeOnTheScreen();
    expect(screen.getByText("Ribbed Midi Skirt")).toBeOnTheScreen();
    // The lot's chip names neither the shopper nor the product.
    expect(screen.queryByText("Brushed Knit Cardigan")).not.toBeOnTheScreen();
  });

  test("the look: dark pills, who added it at 75% of the light colour, the product bold in full", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.adds} />);
    expect(screen.getByText("Jane added").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 9999, maxWidth: "75%", paddingHorizontal: 12, paddingVertical: 6 });
    expect(screen.getByText("Jane added")).toHaveStyle({ color: `${THEME.colors.background.light}bf`, fontSize: 13, fontWeight: "600" });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: THEME.colors.background.light, fontWeight: "700" });
    expect(screen.getByText("Sold 104")).toHaveStyle({ color: THEME.colors.background.light, fontWeight: "700" });
    expect(screen.getAllByTestId("icon:cart")[0]).toHaveProp("color", THEME.colors.background.light);
    expect(screen.getAllByTestId("icon:cart")[0]).toHaveProp("size", 12);
  });

  test("they are words, not buttons", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.adds} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  test("nothing added, or hidden by the screen: nothing drawn", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.nothingAdded} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveCartChips01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words and icon from the Live Layer", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.relabelled} />);
    expect(screen.getByText("Lot 104 in a cart")).toBeOnTheScreen();
    expect(screen.getByText("Jane grabbed")).toBeOnTheScreen();
    expect(screen.getByText("Someone grabbed")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:bag-handle")).toHaveLength(3);
  });

  test("every cleared word falls back to its default", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Sold 104")).toBeOnTheScreen();
    expect(screen.getByText("Jane added")).toBeOnTheScreen();
    expect(screen.getByText("Added to cart")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:cart")).toHaveLength(3);
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.restyled} />);
    expect(screen.getByText("Jane added").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    // Who added it: the text colour (the fixture's colors.onPrimary) at 75%.
    expect(screen.getByText("Jane added")).toHaveStyle({ color: `${THEME.colors.onPrimary.light}bf` });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: "#F5C451" });
    expect(stack()).toHaveStyle({ paddingLeft: 20, paddingRight: 12, marginBottom: 4 });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("Jane added").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByTestId("icon:cart")).toBeOnTheScreen();
    expect(stack()).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank", async () => {
    await renderTile(<LiveCartChips01 {...fixtures.badColours} />);
    expect(screen.getByText("Jane added").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("Jane added")).toHaveStyle({ color: `${THEME.colors.background.light}bf` });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByTestId("icon:cart")).toHaveProp("color", THEME.colors.background.light);
  });
});
