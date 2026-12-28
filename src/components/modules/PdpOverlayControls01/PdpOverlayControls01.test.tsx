import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { I18nManager } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import PdpOverlayControls01 from "./index";

const { colors } = THEME;

describe("PdpOverlayControls01", () => {
  test("Go back goes back", async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} onBack={onBack} />);
    expect(screen.getByTestId("icon:chevron-back")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("an empty star adds the product to favorites", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} onToggleFavorite={onToggleFavorite} />);
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to wishlist" })).not.toBeSelected();
    await user.press(screen.getByRole("button", { name: "Add to wishlist" }));
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  test("a filled star removes a favourite", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PdpOverlayControls01 {...fixtures.favorite} onToggleFavorite={onToggleFavorite} />);
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toBeSelected();
    expect(screen.queryByRole("button", { name: "Add to wishlist" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Remove from wishlist" }));
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  test("the star draws the PM's own icons, saved and not saved", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.ownFavoriteIcons} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toContainElement(screen.getByTestId("icon:bookmark-outline"));
    expect(screen.queryByTestId("icon:heart-outline")).not.toBeOnTheScreen();
    await renderTile(<PdpOverlayControls01 {...fixtures.ownFavoriteIcons} isFavorite onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toContainElement(screen.getByTestId("icon:bookmark"));
    expect(screen.queryByTestId("icon:heart")).not.toBeOnTheScreen();
  });

  test("a favourite icon Ionicons doesn't have, or one cleared, draws the star", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.badFavoriteIcons} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toContainElement(screen.getByTestId("icon:heart-outline"));
    expect(screen.queryByTestId("icon:love-heart-outline")).not.toBeOnTheScreen();
    await renderTile(<PdpOverlayControls01 {...fixtures.badFavoriteIcons} isFavorite onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toContainElement(screen.getByTestId("icon:heart"));
    expect(screen.queryByTestId("icon:love-heart")).not.toBeOnTheScreen();

    await renderTile(<PdpOverlayControls01 {...fixtures.favoriteIconsCleared} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toContainElement(screen.getByTestId("icon:heart-outline"));
    await renderTile(<PdpOverlayControls01 {...fixtures.favoriteIconsCleared} isFavorite onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toContainElement(screen.getByTestId("icon:heart"));
  });

  test("has no star while there is nothing to favourite", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toBeOnTheScreen();
  });

  test("the cart button shows the cart's count, says it to a screen reader, and opens the cart", async () => {
    const onCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} onCart={onCart} />);
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toHaveTextContent("2");
    await user.press(screen.getByRole("button", { name: "Cart, 2 items" }));
    expect(onCart).toHaveBeenCalledTimes(1);
  });

  test("says one item in the singular", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.oneInCart} />);
    expect(screen.getByRole("button", { name: "Cart, 1 item" })).toHaveTextContent("1", { exact: true });
  });

  test("shows no count on an empty cart, and a screen reader hears just Cart", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.emptyCart} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("", { exact: true });
  });

  test("shows 99 as it is, and anything over as 99+; a screen reader hears the real count", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.ninetyNineInCart} />);
    expect(screen.getByRole("button", { name: "Cart, 99 items" })).toHaveTextContent("99", { exact: true });
    await renderTile(<PdpOverlayControls01 {...fixtures.overNinetyNineInCart} />);
    expect(screen.getByRole("button", { name: "Cart, 140 items" })).toHaveTextContent("99+", { exact: true });
  });

  test("starts where the screen says the photo starts, the buttons 8 below it and 12 in from each side (ENG-944)", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} />);
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ position: "absolute", top: 47, left: 0, right: 0, paddingTop: 8, paddingLeft: 12, paddingRight: 12 });
  });

  test("the PM's spacing moves the buttons; 0 above sets them on the photo's top", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.ownSpacing} />);
    expect(drawnByTile()[0]).toHaveStyle({ top: 47, paddingTop: 20, paddingLeft: 16, paddingRight: 16 });
    await renderTile(<PdpOverlayControls01 {...fixtures.flushSpacing} />);
    expect(drawnByTile()[0]).toHaveStyle({ top: 47, paddingTop: 0, paddingLeft: 12, paddingRight: 12 });
  });

  test("a bad publish of the spacing keeps the tile's own on the sides it got wrong", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.badSpacing} />);
    expect(drawnByTile()[0]).toHaveStyle({ top: 47, paddingTop: 8, paddingLeft: 12, paddingRight: 12 });
  });

  test("the PM can hide the star and the cart; Go back stays", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.favoriteHidden} onToggleFavorite={jest.fn()} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toBeOnTheScreen();
    await renderTile(<PdpOverlayControls01 {...fixtures.cartHidden} onToggleFavorite={jest.fn()} />);
    expect(screen.queryByRole("button", { name: /^Cart/ })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
  });

  test("uses the PM's own icons and screen-reader labels", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.ownIconsAndLabels} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Back to the shop" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save to wishlist" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Shopping bag, 1 piece" })).toHaveTextContent("1");
    expect(screen.getByTestId("icon:arrow-back")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    await renderTile(<PdpOverlayControls01 {...fixtures.ownIconsAndLabels} isFavorite cartCount={3} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Shopping bag, 3 pieces" })).toHaveTextContent("3");
    await renderTile(<PdpOverlayControls01 {...fixtures.ownIconsAndLabels} cartCount={0} />);
    expect(screen.getByRole("button", { name: "Shopping bag" })).toHaveTextContent("", { exact: true });
  });

  test("still draws every button, at its own size and with its own icons, when a bad publish sends a word for the size and icon names Ionicons doesn't have", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.badLiveLayerValues} onToggleFavorite={jest.fn()} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Go back" })).toHaveStyle({ width: 40, height: 40 });
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toHaveTextContent("2");
    expect(screen.getByTestId("icon:chevron-back")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
  });

  test("holds a button size past the slider's end at the largest", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.badButtonTooBig} />);
    expect(screen.getByRole("button", { name: "Go back" })).toHaveStyle({ width: 56, height: 56 });
  });

  test("its colours by default: see-through dark circles, icons in the theme's onPrimary, the saved star and the count's badge in its primary", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.favorite} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Go back" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.primary.light);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.ownColours} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Go back" })).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", "#C2185B");
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: "#6C5444" });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("the cart's count is the badge's words, a field of its own (§6.2 rule 17): the icons' colour doesn't reach it", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.ownIconColour} />);
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.badColours} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Go back" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", colors.primary.light);
    expect(screen.getByText("2").parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("PdpOverlayControls01, in a bar", () => {
  test("a bar of its own under the notch, with a line; its buttons white, outlined and 38 across", async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} placement="bar" top={47} onBack={onBack} />);
    expect(drawnByTile()[0]).toHaveStyle({ marginTop: 47, height: 58, paddingLeft: 16, borderBottomColor: "#E5E5E5" });
    const back = screen.getByRole("button", { name: "Go back" });
    expect(back).toHaveStyle({ width: 38, height: 38, backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#232323" });
    await user.press(back);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("over the photo, no outline", async () => {
    await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} />);
    expect(screen.getByRole("button", { name: "Go back" })).not.toHaveStyle({ borderWidth: 1.5 });
  });
});

test("read right to left, back points right", async () => {
  const rtl = jest.replaceProperty(I18nManager, "isRTL", true);
  await renderTile(<PdpOverlayControls01 {...fixtures.notFavorite} />);
  expect(screen.getByTestId("icon:chevron-forward")).toBeOnTheScreen();
  expect(screen.queryByTestId("icon:chevron-back")).not.toBeOnTheScreen();
  rtl.restore();
});
