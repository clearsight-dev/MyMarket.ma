import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LivePinnedComment01 from "./index";

const banner = () => screen.getByLabelText(/^(Pinned comment|From the host): /);

describe("LivePinnedComment01", () => {
  test("shows what the host pinned, with a pin, read as \"Pinned comment: …\"; nothing to tap", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.pinned} />);
    expect(screen.getByText("Use code LIVE10 for 10% off everything tonight")).toBeOnTheScreen();
    expect(screen.getByLabelText("Pinned comment: Use code LIVE10 for 10% off everything tonight")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:pin")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("a long pin takes two lines on screen, and is read whole", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.long} />);
    expect(screen.getByText(/^Free shipping/)).toHaveProp("numberOfLines", 2);
    expect(banner().props.accessibilityLabel).toMatch(/Ends at midnight\.$/);
  });

  test("nothing pinned, a blank pin, or hidden by the screen (the show isn't on air): nothing renders", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.nothingPinned} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LivePinnedComment01 {...fixtures.blank} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LivePinnedComment01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("drawn as the chat's lines are: a dark bubble with light words at 14 on 19", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.pinned} />);
    expect(banner()).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginLeft: 12, marginRight: 12 });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: THEME.colors.background.light, fontSize: 14, lineHeight: 19 });
    expect(screen.getByTestId("icon:pin")).toHaveProp("color", THEME.colors.background.light);
  });

  test("the pin can be turned off", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.noIcon} />);
    expect(screen.queryByTestId("icon:pin")).not.toBeOnTheScreen();
  });

  test("takes its screen-reader words from the Live Layer; cleared, they fall back", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.relabelled} />);
    expect(screen.getByLabelText("From the host: Use code LIVE10 for 10% off everything tonight")).toBeOnTheScreen();
    await renderTile(<LivePinnedComment01 {...fixtures.wordsCleared} />);
    expect(screen.getByLabelText("Pinned comment: Use code LIVE10 for 10% off everything tonight")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.restyled} />);
    expect(banner()).toHaveStyle({ backgroundColor: THEME.colors.primary.light, marginLeft: 20, marginRight: 12, marginBottom: 6 });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByTestId("icon:pin")).toHaveProp("color", THEME.colors.accent.light);
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.badLiveLayerValues} />);
    expect(banner()).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, marginLeft: 12, marginRight: 12 });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: THEME.colors.background.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.badColours} />);
    expect(banner()).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByTestId("icon:pin")).toHaveProp("color", THEME.colors.background.light);
  });
});
