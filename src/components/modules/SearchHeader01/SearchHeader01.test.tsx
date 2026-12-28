import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import SearchHeader01, { type SearchHeader01Props } from "./index";

/** As the search screen uses it: the screen keeps what's typed and passes it back in. */
function SearchScreenHeader({ onChangeText, ...props }: SearchHeader01Props) {
  const [value, setValue] = useState(props.value ?? "");
  const change = (next: string) => {
    setValue(next);
    onChangeText?.(next);
  };
  return <SearchHeader01 {...props} value={value} onChangeText={change} />;
}

const searchField = () => screen.getByLabelText("Search products");

describe("SearchHeader01, the field", () => {
  test("with nothing typed, shows the placeholder and no clear button", async () => {
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} />);
    expect(screen.getByPlaceholderText("Search")).toBe(searchField());
    expect(searchField()).toHaveDisplayValue("");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeOnTheScreen();
  });

  test("shows what the shopper typed", async () => {
    await renderTile(<SearchHeader01 {...fixtures.typed} />);
    expect(searchField()).toHaveDisplayValue("linen dress");
  });

  test("typing reports each change, and the clear button appears", async () => {
    const onChangeText = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchScreenHeader {...fixtures.nothingTyped} onChangeText={onChangeText} />);
    await user.type(searchField(), "lace");
    expect(onChangeText).toHaveBeenLastCalledWith("lace");
    expect(searchField()).toHaveDisplayValue("lace");
    expect(screen.getByRole("button", { name: "Clear search" })).toBeOnTheScreen();
  });

  test("the clear button empties the field", async () => {
    const onChangeText = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchScreenHeader {...fixtures.typed} onChangeText={onChangeText} />);
    await user.press(screen.getByRole("button", { name: "Clear search" }));
    expect(onChangeText).toHaveBeenCalledWith("");
    expect(searchField()).toHaveDisplayValue("");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeOnTheScreen();
  });

  test("the keyboard's search key submits", async () => {
    const onSubmit = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchScreenHeader {...fixtures.nothingTyped} onSubmit={onSubmit} />);
    await user.type(searchField(), "candles", { submitEditing: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("a Search button beside the field searches, once the PM turns it on, as tall as the field", async () => {
    const onSubmit = jest.fn();
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} onSubmit={onSubmit} />);
    expect(screen.queryByRole("button", { name: "Search" })).not.toBeOnTheScreen();
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} onSubmit={onSubmit} showSearchButton fieldHeight={48} />);
    const button = screen.getByRole("button", { name: "Search" });
    expect(button).toHaveStyle({ width: 48, height: 48, backgroundColor: THEME.colors.primary.light });
    await userEvent.press(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("opens with the keyboard up, unless the PM turns that off", async () => {
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} />);
    expect(searchField()).toHaveProp("autoFocus", true);
    await renderTile(<SearchHeader01 {...fixtures.keyboardDown} />);
    expect(searchField()).toHaveProp("autoFocus", false);
  });

  test("the field is 40 tall unless the PM sets a height", async () => {
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} />);
    expect(searchField().parent).toHaveStyle({ height: 40 });
    await renderTile(<SearchHeader01 {...fixtures.tallerField} />);
    expect(searchField().parent).toHaveStyle({ height: 48 });
    expect(searchField().parent?.parent).toHaveStyle({ paddingTop: 4, paddingLeft: 20, paddingRight: 12, paddingBottom: 8 });
  });
});

// The Search tab (the D2C base, 2026-10-26): nowhere to go back to, so neither the arrow nor the Cancel word.
describe("SearchHeader01 on a tab", () => {
  test("without onBack there is no back arrow, and no Cancel word even when the PM chose it", async () => {
    const { onBack: _goesBack, ...asATab } = fixtures.nothingTyped;
    await renderTile(<SearchHeader01 {...asATab} />);
    expect(screen.queryByRole("button", { name: "Go back" })).not.toBeOnTheScreen();
    await renderTile(<SearchHeader01 {...asATab} closeButton="cancelWord" />);
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeOnTheScreen();
  });
});

describe("SearchHeader01, back and the cart", () => {
  test("Back goes back, and the cart opens the cart", async () => {
    const onBack = jest.fn();
    const onPressCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} onBack={onBack} onPressCart={onPressCart} />);
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Cart" }));
    expect(onPressCart).toHaveBeenCalledTimes(1);
  });

  test("an empty cart has no badge", async () => {
    await renderTile(<SearchHeader01 {...fixtures.nothingTyped} />);
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("the cart's badge shows how many are in it, and screen readers hear it", async () => {
    await renderTile(<SearchHeader01 {...fixtures.withCart} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toHaveTextContent("2");
  });

  test("a cart over 99 shows 99+, while screen readers hear the number", async () => {
    await renderTile(<SearchHeader01 {...fixtures.fullCart} />);
    expect(screen.getByRole("button", { name: "Cart, 150" })).toHaveTextContent("99+");
  });

  test("the cart button draws the cart icon unless the PM picks another", async () => {
    await renderTile(<SearchHeader01 {...fixtures.withCart} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toContainElement(screen.getByTestId("icon:cart-outline"));
    await renderTile(<SearchHeader01 {...fixtures.ownCartIcon} />);
    expect(screen.getByRole("button", { name: "Cart, 2" })).toContainElement(screen.getByTestId("icon:bag-handle-outline"));
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
  });

  test("the PM can hide the cart", async () => {
    await renderTile(<SearchHeader01 {...fixtures.cartHidden} />);
    expect(screen.queryByRole("button", { name: /Cart/ })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
  });
});

describe("SearchHeader01, the PM's words", () => {
  test("the PM's placeholder and screen-reader labels replace the defaults", async () => {
    await renderTile(<SearchHeader01 {...fixtures.renamed} />);
    expect(screen.getByLabelText("Search the store")).toHaveProp("placeholder", "Search Example Store");
    expect(screen.getByRole("button", { name: "Back to the shop" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Start over" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Shopping bag, 1" })).toBeOnTheScreen();
  });
});

describe("SearchHeader01, a bad publish", () => {
  test("keeps the field at most 56 tall, its own spacing for bad sides, and no badge for a count in words", async () => {
    await renderTile(<SearchHeader01 {...fixtures.badLiveLayerValues} />);
    expect(searchField().parent).toHaveStyle({ height: 56 });
    expect(searchField().parent?.parent).toHaveStyle({ paddingLeft: 12, paddingBottom: 8, marginTop: 4 });
    expect(screen.getByRole("button", { name: "Cart" })).toHaveTextContent("");
  });

  test("a height in words falls back to 40, and one too short goes up to 32", async () => {
    await renderTile(<SearchHeader01 {...fixtures.badFieldHeightInWords} />);
    expect(searchField().parent).toHaveStyle({ height: 40 });
    await renderTile(<SearchHeader01 {...fixtures.badFieldHeightTooShort} />);
    expect(searchField().parent).toHaveStyle({ height: 32 });
  });

  test("a cart icon Ionicons doesn't have, or one cleared, draws the cart icon", async () => {
    await renderTile(<SearchHeader01 {...fixtures.badCartIcon} />);
    expect(screen.getByRole("button", { name: "Cart" })).toContainElement(screen.getByTestId("icon:cart-outline"));
    expect(screen.queryByTestId("icon:shopping-trolley")).not.toBeOnTheScreen();
    await renderTile(<SearchHeader01 {...fixtures.cartIconCleared} />);
    expect(screen.getByRole("button", { name: "Cart" })).toContainElement(screen.getByTestId("icon:cart-outline"));
  });
});

describe("SearchHeader01, a Cancel word and the magnifier", () => {
  /** The screen-reader names along the row, left to right; the field has none of its own. */
  const rowNames = () =>
    searchField().parent?.parent?.children.map((child) => (typeof child === "string" ? child : child.props.accessibilityLabel ?? "field"));

  test("off by default: the back arrow at the left, no Cancel word, the magnifier in the field", async () => {
    await renderTile(<SearchHeader01 {...fixtures.withCart} />);
    expect(rowNames()).toEqual(["Go back", "field", "Cart, 2"]);
    expect(screen.getByTestId("icon:chevron-back")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeOnTheScreen();
    expect(searchField().parent).toContainElement(screen.getByTestId("icon:search-outline"));
    expect(searchField().parent?.children[0]).toBe(screen.getByTestId("icon:search-outline"));
  });

  test("the Cancel word sits after the field, before the cart, in the field's colour and font, and goes back", async () => {
    const onBack = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SearchHeader01 {...fixtures.cancelWord} onBack={onBack} />);
    expect(rowNames()).toEqual(["field", "Cancel", "Cart, 2"]);
    expect(screen.queryByRole("button", { name: "Go back" })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:chevron-back")).not.toBeOnTheScreen();
    expect(screen.getByText("Cancel")).toHaveStyle({ color: "#37474F", fontSize: 13 });
    expect(screen.getByText("Cancel")).toHaveProp("numberOfLines", 1);
    await user.press(screen.getByRole("button", { name: "Cancel" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test("the PM can take the magnifier out of the field", async () => {
    await renderTile(<SearchHeader01 {...fixtures.cancelWord} />);
    expect(screen.queryByTestId("icon:search-outline")).not.toBeOnTheScreen();
    expect(searchField().parent?.children[0]).toBe(searchField());
  });

  test("the PM's own words, last in the row without the cart", async () => {
    await renderTile(<SearchHeader01 {...fixtures.cancelWordOwnWords} />);
    expect(rowNames()).toEqual(["field", "Done"]);
    expect(screen.getByText("Done")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 15 });
  });

  test("cleared words say Cancel, and a choice that doesn't exist is the back arrow", async () => {
    await renderTile(<SearchHeader01 {...fixtures.cancelWordCleared} />);
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveTextContent("Cancel");
    await renderTile(<SearchHeader01 {...fixtures.badCloseButton} />);
    expect(screen.getByRole("button", { name: "Go back" })).toContainElement(screen.getByTestId("icon:chevron-back"));
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeOnTheScreen();
  });
});

describe("SearchHeader01, the placeholder's colour (§6.2 rule 17)", () => {
  test("the PM's colour for the placeholder and the clear ✕; the typed words keep the text colour", async () => {
    await renderTile(<SearchHeader01 {...fixtures.ownPlaceholderColor} />);
    expect(searchField()).toHaveProp("placeholderTextColor", "#101010");
    expect(screen.getByTestId("icon:close-circle")).toHaveProp("color", "#101010");
    expect(searchField()).toHaveStyle({ color: THEME.colors.onBackground.light });
  });

  test("unset, both are grey", async () => {
    await renderTile(<SearchHeader01 {...fixtures.typed} />);
    expect(searchField()).toHaveProp("placeholderTextColor", "#707070");
    expect(screen.getByTestId("icon:close-circle")).toHaveProp("color", "#707070");
  });
});

describe("SearchHeader01's colours", () => {
  const { colors } = THEME;
  const header = () => searchField().parent?.parent?.parent;
  const cart = () => screen.getByRole("button", { name: "Cart, 2" });
  const badge = () => screen.getByText("2").parent;

  test("by default: the theme's background, grey outlines, no fill, words and icons in the theme's onBackground, the badge the theme's primary", async () => {
    await renderTile(<SearchHeader01 {...fixtures.withCart} value="linen dress" />);
    expect(header()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(searchField().parent).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(StyleSheet.flatten(searchField().parent?.props.style).backgroundColor).toBeUndefined();
    expect(searchField()).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByTestId("icon:search-outline")).toHaveProp("color", colors.onBackground.light);
    expect(cart()).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", colors.onBackground.light);
    expect(badge()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<SearchHeader01 {...fixtures.ownColours} />);
    expect(header()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(searchField().parent).toHaveStyle({ borderColor: colors.onPrimary.light, backgroundColor: "#FFF8E1" });
    expect(searchField()).toHaveStyle({ color: "#37474F" });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onPrimary.light);
    expect(cart()).toHaveStyle({ borderColor: "rgba(255,255,255,0.5)" });
    expect(badge()).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex of no colour, words, a blank, a number", async () => {
    await renderTile(<SearchHeader01 {...fixtures.badColours} />);
    expect(header()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(searchField().parent).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(StyleSheet.flatten(searchField().parent?.props.style).backgroundColor).toBeUndefined();
    expect(searchField()).toHaveStyle({ color: colors.onBackground.light });
    expect(searchField()).toHaveProp("placeholderTextColor", "#707070");
    expect(screen.getByTestId("icon:close-circle")).toHaveProp("color", "#707070");
    expect(screen.getByTestId("icon:search-outline")).toHaveProp("color", colors.onBackground.light);
    expect(cart()).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(badge()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
  });
});
