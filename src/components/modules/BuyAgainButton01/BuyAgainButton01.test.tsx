import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, renderTile, spinners } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import BuyAgainButton01 from "./index";

const button = (name = "Buy again") => screen.getByRole("button", { name });

describe("BuyAgainButton01", () => {
  test("a full-width button on a bar pinned under the page, in the theme's primary colour, with a line along the bar's top", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.ready} />);
    expect(button()).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 999, flex: 1, minHeight: 50, paddingVertical: 12 });
    expect(screen.getByText("Buy again")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 14, fontWeight: "600" });
    expect(button().parent).toHaveStyle({
      flexDirection: "row",
      backgroundColor: "#FFFFFF",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: "#E2E2E2",
      paddingTop: 12,
      paddingLeft: 16,
      paddingRight: 16,
      paddingBottom: 12,
    });
    expect(button()).toBeEnabled();
  });

  test("pinned under the page, it leaves the phone's bottom inset under the button (never more than a phone's)", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.pinned} />);
    expect(button().parent).toHaveStyle({ paddingBottom: 34 });
    await renderTile(<BuyAgainButton01 {...fixtures.tooTallInset} />);
    expect(button().parent).toHaveStyle({ paddingBottom: 200 });
  });

  test("a tap asks the screen to add the order's items", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BuyAgainButton01 {...fixtures.ready} onPress={onPress} />);
    await user.press(button());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("while the screen adds them: a spinner named for screen readers, a busy button, and no second tap", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BuyAgainButton01 {...fixtures.busy} onPress={onPress} />);
    expect(spinners()).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Adding to your cart" })).toHaveProp("color", THEME.colors.onPrimary.light);
    expect(screen.queryByText("Buy again")).not.toBeOnTheScreen();
    expect(button()).toBeBusy();
    expect(button()).toBeDisabled();
    await user.press(button());
    expect(onPress).not.toHaveBeenCalled();
  });

  test("disabled, it's dimmed and a tap does nothing", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BuyAgainButton01 {...fixtures.disabled} onPress={onPress} />);
    expect(button()).toBeDisabled();
    expect(button()).toHaveStyle({ opacity: 0.5 });
    await user.press(button());
    expect(onPress).not.toHaveBeenCalled();
  });

  test("renders nothing while hidden", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM's words replace the label and what the spinner says", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.relabelled} />);
    expect(button("Reorder")).toHaveTextContent("Reorder");
    await renderTile(<BuyAgainButton01 {...fixtures.relabelled} busy />);
    expect(screen.getByRole("progressbar", { name: "Putting it back in your bag" })).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back, so the button and spinner keep a name", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.wordsCleared} />);
    expect(button()).toHaveTextContent("Buy again");
    await renderTile(<BuyAgainButton01 {...fixtures.wordsCleared} busy />);
    expect(screen.getByRole("progressbar", { name: "Adding to your cart" })).toBeOnTheScreen();
  });

  test("with full width off, production's pill: right-aligned by default, or centred or on the left", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.pill} />);
    expect(button()).toHaveStyle({ minWidth: 110, paddingHorizontal: 20, paddingVertical: 9, borderRadius: 999 });
    expect(button()).not.toHaveStyle({ flex: 1 });
    expect(button().parent).toHaveStyle({ justifyContent: "flex-end" });
    await renderTile(<BuyAgainButton01 {...fixtures.centred} />);
    expect(button().parent).toHaveStyle({ justifyContent: "center" });
    await renderTile(<BuyAgainButton01 {...fixtures.leftAligned} />);
    expect(button().parent).toHaveStyle({ justifyContent: "flex-start" });
    await renderTile(<BuyAgainButton01 {...fixtures.alignedButFullWidth} />);
    expect(button()).toHaveStyle({ flex: 1 });
  });

  test("the PM can colour the bar and the button, size, round and space them", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.pmLook} />);
    expect(button()).toHaveStyle({ backgroundColor: "#111111", borderRadius: 6 });
    expect(screen.getByText("Buy again")).toHaveStyle({ color: "#222222", fontSize: 14 });
    expect(button().parent).toHaveStyle({
      backgroundColor: "#0a0a0a",
      borderTopColor: "#0b0b0b",
      marginTop: 8,
      paddingRight: 24,
      paddingLeft: 16,
      paddingBottom: 20,
    });
    await renderTile(<BuyAgainButton01 {...fixtures.tooRound} />);
    expect(button()).toHaveStyle({ borderRadius: 40 });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.themeColours} />);
    expect(button()).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("Buy again")).toHaveStyle({ color: THEME.colors.onAccent.light });
    expect(button().parent).toHaveStyle({ backgroundColor: THEME.colors.background.light, borderTopColor: THEME.colors.onBackground.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.badColours} />);
    expect(button()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Buy again")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(button().parent).toHaveStyle({ backgroundColor: "#FFFFFF", borderTopColor: "#E2E2E2" });
  });

  test("a bad publish still draws the button, with its own words, spacing and inset for what it got wrong", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.badLiveLayerValues} />);
    expect(button()).toHaveStyle({ borderRadius: 999 });
    expect(button().parent).toHaveStyle({ justifyContent: "flex-end", paddingBottom: 12, paddingLeft: 16, marginTop: 6 });
    await renderTile(<BuyAgainButton01 {...fixtures.badSwitch} />);
    expect(button()).toHaveStyle({ flex: 1 });
  });

  test("its Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    await renderTile(<BuyAgainButton01 {...fixtures.ready} />);
    expect(screen.getByText("Buy again")).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderTile(<BuyAgainButton01 {...fixtures.ready} />);
      expect(screen.getByText("Buy again")).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});
