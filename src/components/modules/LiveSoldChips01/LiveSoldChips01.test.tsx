import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveSoldChips01 from "./index";

const stack = () => drawnByTile()[0] as HostElement;

describe("LiveSoldChips01", () => {
  test("a sale with a lot number reads Sold and the number; one without, the count and the product", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.sales} />);
    expect(screen.getByText("Sold 104")).toBeOnTheScreen();
    expect(screen.getByText("2 SOLD")).toBeOnTheScreen();
    expect(screen.getByText("Everyday Crew Tee")).toBeOnTheScreen();
    // The lot's chip doesn't repeat the product's name.
    expect(screen.queryByText("Brushed Knit Cardigan")).not.toBeOnTheScreen();
  });

  test("the look: dark pills, the count bold in the light colour, the product's name at 75%", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.sales} />);
    expect(screen.getByText("2 SOLD").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 9999, maxWidth: "75%", paddingHorizontal: 12, paddingVertical: 6 });
    expect(screen.getByText("2 SOLD")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 13, fontWeight: "700" });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: `${THEME.colors.background.light}bf`, fontSize: 13, fontWeight: "600" });
    expect(screen.getByText("Sold 104")).toHaveStyle({ color: THEME.colors.background.light, fontWeight: "700" });
    expect(stack()).toHaveStyle({ gap: 6, paddingLeft: 12, paddingRight: 12 });
  });

  test("they are words, not buttons", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.sales} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  test("nothing sold, or hidden by the screen: nothing drawn", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.nothingSold} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveSoldChips01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.relabelled} />);
    expect(screen.getByText("Lot 104 is gone")).toBeOnTheScreen();
    expect(screen.getByText("2× sold")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Sold 104")).toBeOnTheScreen();
    expect(screen.getByText("2 SOLD")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.restyled} />);
    expect(screen.getByText("Sold 104").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Sold 104")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("2 SOLD")).toHaveStyle({ color: "#F599B3" });
    expect(stack()).toHaveStyle({ paddingLeft: 20, paddingRight: 12, marginBottom: 4 });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("Sold 104").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(stack()).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank", async () => {
    await renderTile(<LiveSoldChips01 {...fixtures.badColours} />);
    expect(screen.getByText("Sold 104").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("Sold 104")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByText("2 SOLD")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: `${THEME.colors.background.light}bf` });
  });
});
