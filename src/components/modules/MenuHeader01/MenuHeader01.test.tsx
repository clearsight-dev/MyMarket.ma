import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import MenuHeader01 from "./index";

const { colors } = THEME;

describe("MenuHeader01", () => {
  test("shows the title as a heading, on the left", async () => {
    await renderTile(<MenuHeader01 {...fixtures.heading} />);
    expect(screen.getByRole("header", { name: "Account" })).toHaveStyle({ textAlign: "left" });
  });

  test("by default the title is in the theme's onBackground", async () => {
    await renderTile(<MenuHeader01 {...fixtures.heading} />);
    expect(screen.getByRole("header", { name: "Account" })).toHaveStyle({ color: colors.onBackground.light });
  });

  test("the PM's colour: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<MenuHeader01 {...fixtures.themeColour} />);
    expect(screen.getByRole("header", { name: "Account" })).toHaveStyle({ color: colors.primary.light });
    await renderTile(<MenuHeader01 {...fixtures.ownColour} />);
    expect(screen.getByRole("header", { name: "Settings" })).toHaveStyle({ color: "#6C5444" });
  });

  test("a bad publish of the colour draws the tile's own: the theme's onBackground", async () => {
    await renderTile(<MenuHeader01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "Account" })).toHaveStyle({ color: colors.onBackground.light });
  });

  test("the PM can centre it", async () => {
    await renderTile(<MenuHeader01 {...fixtures.centred} />);
    expect(screen.getByRole("header", { name: "Settings" })).toHaveStyle({ textAlign: "center" });
  });

  test("renders nothing without a title", async () => {
    await renderTile(<MenuHeader01 {...fixtures.noTitle} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a bad publish still draws a heading on the left, with its own spacing for sides it got wrong", async () => {
    await renderTile(<MenuHeader01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByRole("header", { name: "Links" })).toHaveStyle({
      textAlign: "left",
      paddingTop: 24,
      paddingLeft: 16,
      marginTop: 12,
    });
  });
});

// fleet-lift-2 story 24: the slide-out menu's top row (Resort to Style's RtsMenuHeader01, folded in). It shows only
// when the screen gives the tile somewhere to close to; the names pressed here are the test's own sentinels.
describe("MenuHeader01, as a slide-out menu's top row", () => {
  test("given onClose, the × calls it", async () => {
    const onClose = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuHeader01 {...fixtures.closeRow} onClose={onClose} />);
    await user.press(screen.getByRole("button", { name: "sentinel-close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("an empty close name still gives the × a name", async () => {
    await renderTile(<MenuHeader01 {...fixtures.emptyCloseLabel} onClose={() => undefined} />);
    expect(screen.getByRole("button").props.accessibilityLabel).toEqual(expect.stringMatching(/\S/));
  });

  test("the logo draws when given, and goes with showLogo off or no logo", async () => {
    await renderTile(<MenuHeader01 {...fixtures.withLogo} onClose={() => undefined} />);
    expect(screen.getByTestId("menu-header-logo")).toBeOnTheScreen();
    await renderTile(<MenuHeader01 {...fixtures.logoHidden} onClose={() => undefined} />);
    expect(screen.queryByTestId("menu-header-logo")).not.toBeOnTheScreen();
    await renderTile(<MenuHeader01 {...fixtures.closeRow} onClose={() => undefined} />);
    expect(screen.queryByTestId("menu-header-logo")).not.toBeOnTheScreen();
  });

  test("bad Live Layer numbers still draw the logo", async () => {
    await renderTile(<MenuHeader01 {...fixtures.badLogoValues} onClose={() => undefined} />);
    expect(screen.getByTestId("menu-header-logo")).toBeOnTheScreen();
  });

  test("without onClose it stays a heading: no ×, no logo", async () => {
    await renderTile(<MenuHeader01 {...fixtures.withLogo} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("menu-header-logo")).not.toBeOnTheScreen();
    expect(screen.getByRole("header")).toBeOnTheScreen();
  });
});
