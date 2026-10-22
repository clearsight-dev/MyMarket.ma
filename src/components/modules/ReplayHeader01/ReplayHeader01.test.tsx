import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ReplayHeader01 from "./index";

const closeButton = (name = "Close") => screen.getByRole("button", { name });
const pipButton = (name = "Shrink to mini player") => screen.getByRole("button", { name });
const cartButton = (name = "Cart") => screen.getByRole("button", { name });
/** The tile's row. */
const row = () => drawnByTile()[0] as HostElement;
/** The cart count's badge: the view holding the count's text. */
const badgeOf = (button: HostElement) => within(button).getByText(/^\d+\+?$/).parent as HostElement;

describe("ReplayHeader01", () => {
  test("shows close, the show's title as a heading, the sound, picture-in-picture and cart buttons", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.playing} />);
    expect(screen.getByRole("header", { name: "09/10 - Thursday, Live Show" })).toBeOnTheScreen();
    expect(closeButton()).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mute recording" })).toBeOnTheScreen();
    expect(pipButton()).toBeOnTheScreen();
    expect(cartButton()).toBeOnTheScreen();
    expect(screen.getByTestId("icon:close")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:volume-high")).toBeOnTheScreen();
    // The default marks: Material's picture-in-picture, Ionicons' cart.
    expect(screen.getByTestId("icon:picture-in-picture-alt")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
  });

  test("the cart keeps the right edge, after the sound and picture-in-picture buttons", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.playing} />);
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual([
      "Close",
      "Mute recording",
      "Shrink to mini player",
      "Cart",
    ]);
  });

  test("every button calls the screen", async () => {
    const onClose = jest.fn();
    const onToggleMute = jest.fn();
    const onPip = jest.fn();
    const onCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayHeader01 {...fixtures.playing} onClose={onClose} onToggleMute={onToggleMute} onPip={onPip} onCart={onCart} />);
    await user.press(closeButton());
    await user.press(screen.getByRole("button", { name: "Mute recording" }));
    await user.press(pipButton());
    await user.press(cartButton());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
    expect(onPip).toHaveBeenCalledTimes(1);
    expect(onCart).toHaveBeenCalledTimes(1);
  });

  test("an empty cart has no badge", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.playing} />);
    expect(cartButton()).toHaveTextContent("");
  });

  test("the cart's count is on its badge, and read with the button", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.withCart} />);
    expect(cartButton("Cart, 3")).toHaveTextContent("3");
    expect(badgeOf(cartButton("Cart, 3"))).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
  });

  test("over 99 the badge says 99+, and the button the real count", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.fullCart} />);
    expect(cartButton("Cart, 150")).toHaveTextContent("99+");
  });

  test("a count that isn't a number draws no badge", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.badCount} />);
    expect(cartButton()).toHaveTextContent("");
  });

  test("muted: the button offers the sound back, with the muted speaker", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.muted} />);
    expect(screen.getByRole("button", { name: "Unmute recording" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:volume-mute")).toBeOnTheScreen();
  });

  test("with no recording: close and the cart only, and no empty heading", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.noRecording} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(closeButton()).toBeOnTheScreen();
    expect(cartButton()).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("a show without a title draws no heading", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.untitled} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("the title and the sound button can be turned off", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.extrasHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Mute recording" })).not.toBeOnTheScreen();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("picture-in-picture and the cart can be turned off", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.pipAndCartHidden} />);
    expect(screen.queryByRole("button", { name: "Shrink to mini player" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Cart, 3" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mute recording" })).toBeOnTheScreen();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("renders nothing when the screen hides it", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words and icons from the Live Layer", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.relabelled} />);
    expect(closeButton("Leave the show")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sound off" })).toBeOnTheScreen();
    expect(pipButton("Keep watching small")).toBeOnTheScreen();
    expect(cartButton("Bag, 2")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-down")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:albums-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:bag-outline")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:picture-in-picture-alt")).not.toBeOnTheScreen();
    await renderTile(<ReplayHeader01 {...fixtures.relabelled} muted />);
    expect(screen.getByRole("button", { name: "Sound on" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every button keeps a name", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.wordsCleared} />);
    expect(closeButton()).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mute recording" })).toBeOnTheScreen();
    expect(pipButton()).toBeOnTheScreen();
    expect(cartButton("Cart, 2")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:close")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:picture-in-picture-alt")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
    await renderTile(<ReplayHeader01 {...fixtures.wordsCleared} muted />);
    expect(screen.getByRole("button", { name: "Unmute recording" })).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.restyled} />);
    expect(closeButton()).toHaveStyle({ width: 44, height: 44, backgroundColor: THEME.colors.primary.light });
    expect(cartButton("Cart, 4")).toHaveStyle({ width: 44, height: 44, backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("09/10 - Thursday, Live Show")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#FFF8E1");
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", "#FFF8E1");
    expect(badgeOf(cartButton("Cart, 4"))).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(screen.getByText("4")).toHaveStyle({ color: THEME.colors.background.light });
    expect(row()).toHaveStyle({ paddingTop: 16, paddingLeft: 20, paddingRight: 12 });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.badLiveLayerValues} />);
    expect(closeButton()).toHaveStyle({ width: 36, height: 36, backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:close")).toBeOnTheScreen();
    // Not a switch's value: the button stays.
    expect(pipButton()).toBeOnTheScreen();
    expect(screen.getByTestId("icon:picture-in-picture-alt")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
    expect(badgeOf(cartButton("Cart, 5"))).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("5")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(row()).toHaveStyle({ paddingTop: 8, paddingLeft: 12, marginBottom: 6 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.badColours} />);
    expect(closeButton()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#FFFFFF");
    expect(screen.getByText("09/10 - Thursday, Live Show")).toHaveStyle({ color: "#FFFFFF" });
    expect(badgeOf(cartButton("Cart, 5"))).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("5")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a button size out of range is held to the largest", async () => {
    await renderTile(<ReplayHeader01 {...fixtures.buttonTooBig} />);
    expect(closeButton()).toHaveStyle({ width: 48, height: 48 });
  });
});
