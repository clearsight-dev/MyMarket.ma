import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LivePinnedComment01 from "./index";

const banner = () => screen.getByLabelText(/^(Pinned comment|From the host): /);
/** The chat's look over the video (LiveComments01's): see-through black, white on it. */
const SEE_THROUGH = "#00000073";
const ON_SEE_THROUGH = "#FFFFFF";

describe("LivePinnedComment01", () => {
  test("shows what the host pinned, with a pin, read as \"Pinned comment: …\"; nothing to tap without the screen's onPress", async () => {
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

  test("drawn as the chat's lines are: see-through black with white words at 14 on 19 (ENG-969)", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.pinned} />);
    expect(banner()).toHaveStyle({ backgroundColor: SEE_THROUGH, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginLeft: 12, marginRight: 12 });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: ON_SEE_THROUGH, fontSize: 14, lineHeight: 19 });
    expect(screen.getByTestId("icon:pin")).toHaveProp("color", ON_SEE_THROUGH);
  });

  test("with the screen's onPress, a tap shows it in the chat: a button, its hint read out (ENG-969)", async () => {
    const onPress = jest.fn();
    await renderTile(<LivePinnedComment01 {...fixtures.pinned} onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Pinned comment: Use code LIVE10 for 10% off everything tonight" });
    expect(button).toHaveProp("accessibilityHint", "Shows it in the chat");
    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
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
    expect(banner()).toHaveStyle({ backgroundColor: SEE_THROUGH, marginLeft: 12, marginRight: 12 });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: ON_SEE_THROUGH });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank", async () => {
    await renderTile(<LivePinnedComment01 {...fixtures.badColours} />);
    expect(banner()).toHaveStyle({ backgroundColor: SEE_THROUGH });
    expect(screen.getByText(/^Use code/)).toHaveStyle({ color: ON_SEE_THROUGH });
    expect(screen.getByTestId("icon:pin")).toHaveProp("color", ON_SEE_THROUGH);
  });
});
