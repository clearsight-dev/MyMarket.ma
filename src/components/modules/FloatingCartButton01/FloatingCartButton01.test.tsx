import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import FloatingCartButton01 from "./index";

const { colors } = THEME;

describe("FloatingCartButton01", () => {
  test("with an empty cart: the cart icon and no badge, read as Cart", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.emptyCart} />);
    expect(screen.getByRole("button", { name: "Cart" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("with items: the count in a badge, and in what screen readers hear", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.someItems} />);
    expect(screen.getByRole("button", { name: "Cart, 3 items" })).toHaveTextContent("3");
  });

  test("with one item: 1 in the badge, and screen readers hear one item, not one items", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.oneItem} />);
    expect(screen.getByRole("button", { name: "Cart, 1 item" })).toHaveTextContent("1");
  });

  test("shows 99+ past 99, and the real count to screen readers", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.overNinetyNine} />);
    expect(screen.getByRole("button", { name: "Cart, 120 items" })).toHaveTextContent("99+");
  });

  test("a tap opens the cart", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<FloatingCartButton01 {...fixtures.someItems} onPress={onPress} />);
    await user.press(screen.getByRole("button", { name: "Cart, 3 items" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("renders nothing when hidden", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("uses the PM's icon and screen-reader labels", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.relabelled} />);
    expect(screen.getByRole("button", { name: "Bag, 2 pieces" })).toHaveTextContent("2");
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    await renderTile(<FloatingCartButton01 {...fixtures.relabelledEmpty} />);
    expect(screen.getByRole("button", { name: "Bag" })).toBeOnTheScreen();
    await renderTile(<FloatingCartButton01 {...fixtures.relabelledOneItem} />);
    expect(screen.getByRole("button", { name: "Bag, one piece" })).toHaveTextContent("1");
  });

  test("keeps the cart icon when a bad publish names an icon that doesn't exist", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.badIcon} />);
    expect(screen.getByTestId("icon:cart-outline")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:shopping-trolley")).not.toBeOnTheScreen();
  });

  test("reads a count that isn't a number, or is below zero, as an empty cart", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.badCountWords} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
    await renderTile(<FloatingCartButton01 {...fixtures.badCountNegative} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("rounds a fractional count to the nearest item", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.badCountFraction} />);
    expect(screen.getByRole("button", { name: "Cart, 3 items" })).toHaveTextContent("3");
  });

  test("labels a PM cleared fall back to the defaults, so the button always has a name", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.labelsCleared} />);
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toBeOnTheScreen();
    await renderTile(<FloatingCartButton01 {...fixtures.labelsClearedOneItem} />);
    expect(screen.getByRole("button", { name: "Cart, 1 item" })).toBeOnTheScreen();
    await renderTile(<FloatingCartButton01 {...fixtures.labelsClearedEmpty} />);
    expect(screen.getByRole("button", { name: "Cart" })).toBeOnTheScreen();
  });

  test("its colours by default: a white circle, the icon in the theme's onBackground, the count white on the theme's primary", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.someItems} />);
    expect(screen.getByRole("button", { name: "Cart, 3 items" })).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("3")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("3").parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.ownColours} />);
    expect(screen.getByRole("button", { name: "Cart, 3 items" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByText("3")).toHaveStyle({ color: "#6C5444" });
    expect(screen.getByText("3").parent).toHaveStyle({ backgroundColor: colors.background.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<FloatingCartButton01 {...fixtures.badColours} />);
    expect(screen.getByRole("button", { name: "Cart, 3 items" })).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("3")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("3").parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });
});
