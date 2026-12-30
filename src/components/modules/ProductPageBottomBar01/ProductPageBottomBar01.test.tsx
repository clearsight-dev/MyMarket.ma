import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import ProductPageBottomBar01 from "./index";

const { colors } = THEME;

/** The line just added in the sheet: its photo first, then its title and price. */
const addedLine = () => screen.getByText("Linen Shirt Dress").parent?.parent;

/** A sheet's window, which Android's back button reaches: the Modal holding its heading. */
function sheetWindow(heading = "Success!") {
  let element: HostElement | null = screen.getByRole("header", { name: heading });
  while (element && element.type !== "Modal") element = element.parent;
  if (!element) throw new Error("the sheet isn't open");
  return element;
}

describe("ProductPageBottomBar01, one button", () => {
  test("shows the chosen size and its price, and Add to Cart adds it", async () => {
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} onAddToCart={onAddToCart} />);
    expect(screen.getByText("Your Selection: Ivory / L")).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.getByText("$72.00")).toHaveStyle({ textDecorationLine: "line-through" });
    await user.press(screen.getByRole("button", { name: "Add to Cart" }));
    expect(onAddToCart).toHaveBeenCalledTimes(1);
  });

  test("Add to Cart waits, busy, while the product's sizes are still loading", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitingForVariants} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeBusy();
  });

  test("shows a spinner and takes no second tap while an add is in flight", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.adding} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeDisabled();
    expect(spinners()).toHaveLength(1);
  });

  test("says Sold out, disabled, for a combination the store doesn't sell", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.noSuchCombination} />);
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });

  test("when the cart holds every unit, says so and offers View Cart", async () => {
    const onViewCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} onViewCart={onViewCart} />);
    expect(screen.getByText("You have the last one in your cart.")).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "View Cart" }));
    expect(onViewCart).toHaveBeenCalledTimes(1);
  });

  test("puts the count in the note when the cart holds several", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastFewInCart} />);
    expect(screen.getByText("You have the last 3 in your cart.")).toBeOnTheScreen();
  });

  test("out of stock: the price stays and the button says Sold out, disabled: a sold-out size can't be added", async () => {
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} onAddToCart={onAddToCart} />);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    const soldOut = screen.getByRole("button", { name: "Sold out" });
    expect(soldOut).toBeDisabled();
    await user.press(soldOut);
    expect(onAddToCart).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  test("sdk-shopify's other modes that can't be bought, held in other carts and blocked, say Sold out alike", async () => {
    for (const state of [fixtures.heldInOtherCarts, fixtures.blocked]) {
      await renderTile(<ProductPageBottomBar01 {...state} />);
      expect(screen.getByText("$58.00")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
      expect(screen.getAllByRole("button")).toHaveLength(1);
    }
  });

});

describe("ProductPageBottomBar01, a sold-out size the store takes pre-orders for", () => {
  test("keeps the price, and Pre-order Now pre-orders it rather than adding it", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorder} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    expect(screen.getByText("Your Selection: Ivory / L")).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Sold out" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pre-order Now" }));
    expect(onPreorder).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("a spinner and no second tap while the pre-order is in flight", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderAdding} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeDisabled();
    expect(spinners()).toHaveLength(1);
  });

  test("the PM's words; an emptied field keeps the button's name", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderOwnLabel} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeOnTheScreen();
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderEmptiedLabel} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toHaveTextContent("Pre-order Now");
  });

  test("a pre-order that landed opens Success!, as any add does", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderSuccessSheet} />);
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
    expect(screen.getByText("Flutter Sleeve Tie-Front Blouse")).toBeOnTheScreen();
  });

  test("two buttons, before the cart holds it: Pre-order Now alone across the row pre-orders it", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderNothingInCart} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "View Cart" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Out of Stock" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pre-order Now" }));
    expect(onPreorder).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("two buttons: Pre-order Now spins and takes no second tap while the pre-order is in flight, and waits for the sizes", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderAdding} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeDisabled();
    expect(spinners()).toHaveLength(1);
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderWaitingForVariants} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeBusy();
  });

  test("two buttons: an emptied pre-order field keeps the button's name", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderOwnLabel} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toHaveTextContent("Pre-order Now");
  });

  test("two buttons, filled: Pre-order Now takes the PM's fill and words colour", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledTwoButtonsPreorder} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toHaveStyle({ backgroundColor: "#6C5444" });
    expect(screen.getByText("Pre-order Now")).toHaveStyle({ color: "#FFFFFF" });
  });

  test("two buttons, once the cart holds the pre-order: View Cart beside the stepper, + never runs out", async () => {
    const onIncrease = jest.fn();
    const onDecrease = jest.fn();
    const onViewCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <ProductPageBottomBar01 {...fixtures.twoButtonsPreorderInCart} onIncrease={onIncrease} onDecrease={onDecrease} onViewCart={onViewCart} />,
    );
    expect(screen.getByLabelText("3 in your cart")).toHaveTextContent("3");
    expect(screen.getByRole("button", { name: "Add one more" })).toBeEnabled();
    await user.press(screen.getByRole("button", { name: "Add one more" }));
    await user.press(screen.getByRole("button", { name: "Remove one" }));
    await user.press(screen.getByRole("button", { name: "View Cart" }));
    expect(onIncrease).toHaveBeenCalledTimes(1);
    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onViewCart).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Pre-order Now" })).not.toBeOnTheScreen();
  });
});

describe("ProductPageBottomBar01, the Success! sheet", () => {
  test("isn't there until it first opens", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.queryByText("Success!")).not.toBeOnTheScreen();
  });

  test("shows the line just added; checkout and continue do their jobs", async () => {
    const onCheckout = jest.fn();
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} onCheckout={onCheckout} onCloseSheet={onCloseSheet} />);
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
    expect(screen.getByText("Linen Shirt Dress")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Proceed to Checkout" }));
    expect(onCheckout).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Continue Shopping" }));
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(onCloseSheet).toHaveBeenCalledTimes(2);
  });

  test("a tap on the dimmed backdrop or Android's back button closes it; a tap on the sheet doesn't", async () => {
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} onCloseSheet={onCloseSheet} />);
    await user.press(screen.getByText("Linen Shirt Dress"));
    await user.press(screen.getByRole("header", { name: "Success!" }));
    expect(onCloseSheet).not.toHaveBeenCalled();
    await user.press(sheetBackdrop("bar-sheet-backdrop"));
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
    await fireEvent(sheetWindow(), "requestClose");
    expect(onCloseSheet).toHaveBeenCalledTimes(2);
  });

  test("screen readers reach each of its buttons on its own, Close the only Close: the backdrop is no button to them, and a tap on it still closes the sheet", async () => {
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} onCloseSheet={onCloseSheet} />);
    for (const name of ["Close", "Proceed to Checkout", "Continue Shopping"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("bar-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    await user.press(backdrop);
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  test("shows the bar's price for the line just added", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} />);
    expect(within(sheetWindow()).getByText("$58.00")).toBeOnTheScreen();
  });

  test("asks Shopify for the photo at the thumbnail's size, 288 px", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} />);
    expect(addedLine()?.children[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/dress_288x.jpg" });
    // A file without a size in its name is asked for by width.
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheetPlainPhoto} />);
    expect(addedLine()?.children[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/dress.jpg?v=1712345678&width=288" });
  });

  test("without a photo, a plain box holds its place", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheetWithoutPhoto} />);
    expect(addedLine()?.children[0]).not.toHaveProp("source");
    expect(addedLine()?.children[0]).toHaveStyle({ width: 96, height: 96 });
  });

  test("while checkout opens, both buttons wait", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.checkingOut} />);
    expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeBusy();
    expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toBeDisabled();
  });
});

describe("ProductPageBottomBar01, two buttons", () => {
  test("with nothing in the cart, Add to Cart alone", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsNothingInCart} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View Cart" })).not.toBeOnTheScreen();
  });

  test("once the cart holds the size: View Cart beside the stepper", async () => {
    const onViewCart = jest.fn();
    const onIncrease = jest.fn();
    const onDecrease = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <ProductPageBottomBar01 {...fixtures.twoButtonsSomeInCart} onViewCart={onViewCart} onIncrease={onIncrease} onDecrease={onDecrease} />,
    );
    expect(screen.getByLabelText("2 in your cart")).toHaveTextContent("2");
    await user.press(screen.getByRole("button", { name: "Add one more" }));
    await user.press(screen.getByRole("button", { name: "Remove one" }));
    await user.press(screen.getByRole("button", { name: "View Cart" }));
    expect(onIncrease).toHaveBeenCalledTimes(1);
    expect(onDecrease).toHaveBeenCalledTimes(1);
    expect(onViewCart).toHaveBeenCalledTimes(1);
  });

  test("+ is off once the cart holds every unit; − still works", async () => {
    const onIncrease = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsAllInCart} onIncrease={onIncrease} />);
    expect(screen.getByRole("button", { name: "Add one more" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove one" })).toBeEnabled();
    await user.press(screen.getByRole("button", { name: "Add one more" }));
    expect(onIncrease).not.toHaveBeenCalled();
  });

  test("while a change is in flight: a spinner for the number, and neither button", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsUpdating} />);
    expect(spinners()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Add one more" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove one" })).toBeDisabled();
  });

  test("out of stock: the price, then a disabled Out of Stock alone across the row", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStock} />);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    const outOfStock = screen.getByRole("button", { name: "Out of Stock" });
    expect(outOfStock).toBeDisabled();
    expect(outOfStock).not.toHaveStyle({ flex: 1 });
    expect(outOfStock).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Out of Stock")).toHaveStyle({ color: "#707070" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  test("sdk-shopify's other modes that can't be bought, held in other carts and blocked: Out of Stock alike", async () => {
    for (const state of [fixtures.twoButtonsHeldInOtherCarts, fixtures.twoButtonsBlocked]) {
      await renderTile(<ProductPageBottomBar01 {...state} />);
      expect(screen.getByRole("button", { name: "Out of Stock" })).toBeDisabled();
      expect(screen.getAllByRole("button")).toHaveLength(1);
    }
  });

});

test("ProductPageBottomBar01 still draws when a bad publish sends words and out-of-range numbers", async () => {
  await renderTile(<ProductPageBottomBar01 {...fixtures.badLiveLayerValues} />);
  expect(screen.getByRole("button", { name: "Add to Cart" })).toBeOnTheScreen();
  expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
});

test("ProductPageBottomBar01: a price that can't be read shows nothing, and a photo that isn't an address a plain box", async () => {
  await renderTile(<ProductPageBottomBar01 {...fixtures.unreadableValues} />);
  expect(screen.queryByText(/\$|free|72/)).not.toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Add to Cart" })).toBeOnTheScreen();
  expect(addedLine()?.children[0]).not.toHaveProp("source");
});

describe("ProductPageBottomBar01, its own colours (ENG-690)", () => {
  test("unset, Add to Cart is filled: the brand colour, its words and icon in the colour that reads on it", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.primary.light });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", colors.onPrimary.light);
    await renderTile(<ProductPageBottomBar01 {...fixtures.adding} />);
    expect(spinners()[0]).toHaveProp("color", colors.onPrimary.light);
  });

  test("the accent is the ring alone: the fill and its words keep their own fields (§6.2 rule 17)", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} accentColor="colors.accent" />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.accent.light });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("unset, the stepper is filled too, and its number takes the words' colour, not ink", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsSomeInCart} />);
    expect(screen.getByRole("button", { name: "Add one more" }).parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByTestId("icon:add")).toHaveProp("color", colors.onPrimary.light);
  });

  test("an outlined bar: the number takes the words' colour the PM set, as − and + do", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outlinedCompactTwoButtons} />);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:add")).toHaveProp("color", colors.primary.light);
  });

  test("the stepper's − and + while off: the words' colour, faint, never a grey that may vanish on the fill", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsAllInCart} />);
    expect(screen.getByTestId("icon:add")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByRole("button", { name: "Add one more" })).toHaveStyle({ opacity: 0.35 });
    expect(screen.getByRole("button", { name: "Remove one" })).not.toHaveStyle({ opacity: 0.35 });
  });
});

describe("ProductPageBottomBar01, every fill's words have a field of their own (§6.2 rule 17)", () => {
  test("the bar's words: the old price and the in-cart note", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} {...fixtures.ownWordsColors} />);
    expect(screen.getByText("$72.00")).toHaveStyle({ color: "#101010" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} {...fixtures.ownWordsColors} />);
    expect(screen.getByText("You have the last one in your cart.")).toHaveStyle({ color: "#404040" });
  });

  test("by default they keep today's: muted", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.getByText("$72.00")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} />);
    expect(screen.getByText("You have the last one in your cart.")).toHaveStyle({ color: "#707070" });
  });

  test("the Success! sheet: its heading, the line's title and price, and Proceed to Checkout's words and spinner", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} {...fixtures.ownWordsColors} />);
    expect(screen.getByRole("header", { name: "Success!" })).toHaveStyle({ color: "#606060" });
    expect(screen.getByText("Linen Shirt Dress")).toHaveStyle({ color: "#606060" });
    expect(screen.getByText("Proceed to Checkout")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.checkingOut} {...fixtures.ownWordsColors} />);
    expect(spinners()[0]).toHaveProp("color", "#707070");
  });

});

describe("ProductPageBottomBar01, a filled button", () => {
  test("the PM can fill the button and colour its words and icon to suit", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filled} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toHaveStyle({ backgroundColor: "#6C5444" });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", "#FFFFFF");
  });

  test("its spinner takes the same colour while an add is in flight", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledAdding} />);
    expect(spinners()[0]).toHaveProp("color", "#FFFFFF");
  });

  test("both of the two buttons follow it too; Sold out stays neutral, never the PM's fill", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledOutOfStock} />);
    expect(screen.getByRole("button", { name: "Sold out" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledTwoButtons} />);
    expect(screen.getByText("View Cart")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByTestId("icon:add")).toHaveProp("color", "#FFFFFF");
    expect(screen.getByText("2")).toHaveStyle({ color: "#FFFFFF" });
  });
});

describe("ProductPageBottomBar01, the selection words' colour", () => {
  test("ink by default; the PM's colour when set, so they read on a dark bar", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.getByText("Your Selection: Ivory / L")).toHaveStyle({ color: THEME.colors.onBackground.light });
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} backgroundColor="#030303" selectionColor="#FFFFFF" />);
    expect(screen.getByText("Your Selection: Ivory / L")).toHaveStyle({ color: "#FFFFFF" });
  });
});

describe("ProductPageBottomBar01, the line under the price", () => {
  /** The row holding the chosen size and its price. */
  const priceRow = () => screen.getByText("Your Selection: Ivory / L").parent;
  /** What holds the button under the price row. */
  const buttonWrap = (name: string) => screen.getByRole("button", { name }).parent;

  test("draws a line between the price and the button, as the product page does", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(priceRow()).toHaveStyle({ borderBottomWidth: 1 });
    expect(buttonWrap("Add to Cart")).toHaveStyle({ paddingTop: 16 });
  });

  test("the PM can take the line away, and the button moves up under the price", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.noPriceDivider} />);
    expect(priceRow()).not.toHaveStyle({ borderBottomWidth: 1 });
    expect(buttonWrap("Add to Cart")).toHaveStyle({ paddingTop: 0 });
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
  });

  test("the two-button bar follows it too", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.noPriceDividerTwoButtons} />);
    expect(priceRow()).not.toHaveStyle({ borderBottomWidth: 1 });
    expect(buttonWrap("View Cart")).toHaveStyle({ paddingTop: 0 });
  });

  test("a bad publish keeps the line", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.badPriceDivider} />);
    expect(priceRow()).toHaveStyle({ borderBottomWidth: 1 });
  });
});

describe("ProductPageBottomBar01, an outlined compact bar", () => {
  /** The row holding the chosen size and its price. */
  const priceRow = () => screen.getByText("Your Selection: Ivory / L").parent;
  /** A button's border and fill, as drawn. */
  const buttonColors = (name: string) => StyleSheet.flatten(screen.getByRole("button", { name }).props.style);

  test("by default the icons are 20 and the price row has 16 on every side", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("size", 20);
    expect(priceRow()).toHaveStyle({ paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 });
  });

  test("outlined Add to Cart: words in the border's colour on a different fill, the PM's icon size, a compact price row", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outlinedCompact} />);
    const { backgroundColor, borderColor, borderWidth } = buttonColors("Add to Cart");
    expect(borderWidth).toBe(1);
    expect(backgroundColor).not.toBe(borderColor);
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: borderColor });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("size", 18);
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", borderColor);
    expect(priceRow()).toHaveStyle({ paddingTop: 14, paddingBottom: 12, paddingLeft: 16, paddingRight: 16 });
    expect(priceRow()).not.toHaveStyle({ borderBottomWidth: 1 });
  });

  test("two buttons: View Cart's icon and the stepper's − and + take the PM's size", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outlinedCompactTwoButtons} />);
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("size", 18);
    expect(screen.getByTestId("icon:remove")).toHaveProp("size", 18);
    expect(screen.getByTestId("icon:add")).toHaveProp("size", 18);
    expect(priceRow()).toHaveStyle({ paddingTop: 14, paddingBottom: 12 });
  });

  test("a bad publish keeps the tile's icon size and its spacing on the sides it got wrong, and takes the good ones", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.badIconSizeAndSpacing} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("size", 20);
    expect(priceRow()).toHaveStyle({ paddingTop: 16, paddingLeft: 16, paddingBottom: 8 });
  });

  test("keeps the icons inside the slider's ends", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.iconTooBig} />);
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("size", 28);
    await renderTile(<ProductPageBottomBar01 {...fixtures.iconTooSmall} />);
    expect(screen.getByTestId("icon:add")).toHaveProp("size", 14);
  });
});

describe("ProductPageBottomBar01, View Cart's own look", () => {
  /** A button's fill and ring, as drawn. */
  const drawn = (element: HostElement) => StyleSheet.flatten(element.props.style);

  test("by default View Cart looks like the bar's other buttons", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsSomeInCart} />);
    const viewCart = drawn(screen.getByRole("button", { name: "View Cart" }));
    const stepper = drawn(screen.getByRole("button", { name: "Add one more" }).parent as HostElement);
    expect(viewCart.backgroundColor).toBe(stepper.backgroundColor);
    expect(viewCart.borderColor).toBe(stepper.borderColor);
  });

  test("two buttons: View Cart takes its own fill and words; the stepper beside it keeps the bar's", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledViewCartTwoButtons} />);
    expect(screen.getByRole("button", { name: "View Cart" })).toHaveStyle({ backgroundColor: "#111111" });
    expect(screen.getByText("View Cart")).toHaveStyle({ color: "#FFFFFF" });
    expect(within(screen.getByRole("button", { name: "View Cart" })).getByTestId("icon:cart-outline")).toHaveProp("color", "#FFFFFF");
    const stepper = drawn(screen.getByRole("button", { name: "Add one more" }).parent as HostElement);
    expect(stepper.backgroundColor).not.toBe("#111111");
    expect(screen.getByTestId("icon:add")).not.toHaveProp("color", "#FFFFFF");
  });

  test("the − 2 + box takes its own fill and ink, as the product cards' box; Add to Cart and View Cart keep theirs", async () => {
    const box = { quantityBoxColor: "#D4E4FC", quantityBoxTextColor: "#2B5A9E", buttonColor: "#111111", buttonTextColor: "#FFFFFF" };
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsSomeInCart} {...box} />);
    const stepper = drawn(screen.getByRole("button", { name: "Add one more" }).parent as HostElement);
    expect(stepper).toMatchObject({ backgroundColor: "#D4E4FC", borderColor: "#D4E4FC" });
    expect(screen.getByTestId("icon:add")).toHaveProp("color", "#2B5A9E");
    expect(screen.getByTestId("icon:remove")).toHaveProp("color", "#2B5A9E");
    expect(screen.getByRole("button", { name: "View Cart" })).toHaveStyle({ backgroundColor: "#111111" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsSomeInCart} {...box} inCartCount={0} />);
    expect(screen.getByRole("button", { name: "Add to Cart" })).toHaveStyle({ backgroundColor: "#111111" });
  });

  test("one button, every unit in the cart: View Cart takes its own fill, ring and words", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledViewCartAllInCart} />);
    expect(screen.getByRole("button", { name: "View Cart" })).toHaveStyle({ backgroundColor: "#111111", borderColor: "#444444" });
    expect(screen.getByText("View Cart")).toHaveStyle({ color: "#FFFFFF" });
  });

});

describe("ProductPageBottomBar01, the line along its top and the room under it", () => {
  const bar = () => drawnByTile()[0] as HostElement;

  test("by default a 1pt line, and 16 under the buttons on a phone without a home bar", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} bottomInset={0} />);
    expect(bar()).toHaveStyle({ borderTopWidth: 1, paddingBottom: 16 });
  });

  test("the PM can make the line a hairline, or take it away", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.hairlineTop} />);
    expect(bar()).toHaveStyle({ borderTopWidth: StyleSheet.hairlineWidth });
    await renderTile(<ProductPageBottomBar01 {...fixtures.noTopLine} />);
    expect(bar()).toHaveStyle({ borderTopWidth: 0 });
  });

  test("the PM's spacing: less room under the buttons, and some above the price", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.compactBottom} />);
    expect(bar()).toHaveStyle({ paddingBottom: 12, paddingTop: 4 });
  });

  test("12 above the safe area, so the buttons clear the home indicator or Android's buttons, not sit on them (ENG-572)", async () => {
    // No home bar: today's 16, the least in all.
    await renderTile(<ProductPageBottomBar01 {...fixtures.noHomeBar} />);
    expect(bar()).toHaveStyle({ paddingBottom: 16 });
    // An iPhone's home indicator: 34 + 12.
    await renderTile(<ProductPageBottomBar01 {...fixtures.homeIndicator} />);
    expect(bar()).toHaveStyle({ paddingBottom: 46 });
    // Android's three-button navigation bar: 48 + 12.
    await renderTile(<ProductPageBottomBar01 {...fixtures.androidButtons} />);
    expect(bar()).toHaveStyle({ paddingBottom: 60 });
  });

  test("the two-button bar is lifted alike, sold out too", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.homeIndicatorTwoButtons} />);
    expect(bar()).toHaveStyle({ paddingBottom: 46 });
    await renderTile(<ProductPageBottomBar01 {...fixtures.homeIndicatorTwoButtonsOutOfStock} />);
    expect(bar()).toHaveStyle({ paddingBottom: 46 });
  });

  test("the PM's bottom replaces the 12, still on top of the safe area; 0 is flush on purpose", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.compactBottomOnAPhoneWithAHomeBar} />);
    expect(bar()).toHaveStyle({ paddingBottom: 42 });
    await renderTile(<ProductPageBottomBar01 {...fixtures.compactBottomOnAnAndroidWithButtons} />);
    expect(bar()).toHaveStyle({ paddingBottom: 56 });
    await renderTile(<ProductPageBottomBar01 {...fixtures.flushOnPurpose} />);
    expect(bar()).toHaveStyle({ paddingBottom: 34 });
  });

  test("the sheets keep the safe area alone under their buttons", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.homeIndicator} sheetVisible sheetTitle="Linen Shirt Dress" />);
    expect(screen.getByRole("header", { name: "Success!" }).parent?.parent).toHaveStyle({ paddingBottom: 34 });
  });

  test("a bad publish keeps the 1pt line and the tile's own room", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.badTopLineAndSpacing} />);
    expect(bar()).toHaveStyle({ borderTopWidth: 1, paddingBottom: 16 });
    expect(bar()).not.toHaveStyle({ paddingTop: -3 });
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeOnTheScreen();
  });
});

describe("ProductPageBottomBar01, without the price, the in-cart note or the bar", () => {
  const bar = () => drawnByTile()[0] as HostElement;

  test("without the price: no selection or price, and the button at the bar's own top", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.noPrice} />);
    expect(screen.queryByText("$58.00")).not.toBeOnTheScreen();
    expect(screen.queryByText(/Your Selection/)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart" }).parent).toHaveStyle({ paddingTop: 0, paddingHorizontal: 16 });
    expect(bar()).toHaveStyle({ paddingTop: 12, paddingBottom: 12 });
    await renderTile(<ProductPageBottomBar01 {...fixtures.noPriceTwoButtons} />);
    expect(screen.queryByText("$58.00")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View Cart" }).parent).toHaveStyle({ paddingTop: 0 });
  });

  test("by default the price shows, with the button 16 under its line", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart" }).parent).toHaveStyle({ paddingTop: 16 });
  });

  test("every unit in the cart: no note when the PM turns it off, and View Cart's longer words", async () => {
    const onViewCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.allInCartWithoutNote} onViewCart={onViewCart} />);
    expect(screen.queryByText("You have the last one in your cart.")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "That's all we have - go to your cart" }));
    expect(onViewCart).toHaveBeenCalledTimes(1);
    // By default the note shows.
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} />);
    expect(screen.getByText("You have the last one in your cart.")).toBeOnTheScreen();
  });

  test("hidden, the bar draws nothing; a sheet already open stays", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ProductPageBottomBar01 {...fixtures.hiddenWithSheetOpen} />);
    expect(screen.queryByRole("button", { name: "Add to Cart" })).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
  });
});

describe("ProductPageBottomBar01, sold out", () => {
  test("Sold out sits where Add to Cart does: 16 under the price's line", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} />);
    expect(screen.getByRole("button", { name: "Sold out" }).parent).toHaveStyle({ paddingTop: 16 });
  });

  test("without the price, it sits at the bar's own top, where Add to Cart does", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStockNoPrice} />);
    expect(screen.queryByText("$58.00")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out" }).parent).toHaveStyle({ paddingTop: 0 });
    expect(drawnByTile()[0]).toHaveStyle({ paddingTop: 12 });
  });

  test("a bad publish keeps the price", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.badSoldOutOptions} />);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });
});

describe("ProductPageBottomBar01, one button's Sold out colours", () => {
  test("the PM's fill and ring, and words and icon", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.noSuchCombinationOwnColors} />);
    const button = screen.getByRole("button", { name: "Sold out" });
    expect(button).toBeDisabled();
    expect(button).toHaveStyle({ backgroundColor: "#D8D8D8", borderColor: "#D8D8D8" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#9B9B9B" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", "#9B9B9B");
  });

  test("by default it stays neutral, never the filled Add to Cart: grey, ringed in the control colour, muted words", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.noSuchCombination} />);
    const button = screen.getByRole("button", { name: "Sold out" });
    expect(button).toBeDisabled();
    expect(button).toHaveStyle({ backgroundColor: "#F1F1F1", borderColor: "#D4D4D4" });
    expect(button).not.toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#707070" });
    expect(screen.getByTestId("icon:cart-outline")).toHaveProp("color", "#707070");
  });
});

describe("ProductPageBottomBar01, More Details beside the one button", () => {
  test("off by default: the one button alone, even when the screen can open the page", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} onMoreDetails={jest.fn()} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByText("More Details")).not.toBeOnTheScreen();
  });

  test("on: Add to Cart and More Details share the row, alike, each doing its own job", async () => {
    const onAddToCart = jest.fn();
    const onMoreDetails = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetails} onAddToCart={onAddToCart} onMoreDetails={onMoreDetails} />);
    const add = screen.getByRole("button", { name: "Add to Cart" });
    const more = screen.getByRole("button", { name: "More Details" });
    expect(add.parent).toBe(more.parent);
    expect(add.parent).toHaveStyle({ flexDirection: "row", gap: 12 });
    expect(add).toHaveStyle({ flex: 1 });
    expect(more).toHaveStyle({ flex: 1, height: 52, backgroundColor: colors.primary.light, borderColor: colors.primary.light, borderRadius: 26 });
    expect(screen.getByText("More Details")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("More Details")).toHaveProp("numberOfLines", 1);
    await user.press(more);
    expect(onMoreDetails).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
    await user.press(add);
    expect(onAddToCart).toHaveBeenCalledTimes(1);
  });

  test("not without a way to open the page: no button that does nothing", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetails} />);
    expect(screen.queryByRole("button", { name: "More Details" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart" })).not.toHaveStyle({ flex: 1 });
  });

  test("beside View Cart, under the in-cart note", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsInCart} onMoreDetails={jest.fn()} />);
    expect(screen.getByText("You have the last one in your cart.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View Cart" }).parent).toBe(screen.getByRole("button", { name: "More Details" }).parent);
  });

  test("sold out: beside Sold out, which stays disabled", async () => {
    const onMoreDetails = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsOutOfStock} onMoreDetails={onMoreDetails} />);
    const soldOut = screen.getByRole("button", { name: "Sold out" });
    expect(soldOut).toBeDisabled();
    expect(soldOut.parent).toBe(screen.getByRole("button", { name: "More Details" }).parent);
    expect(soldOut.parent).toHaveStyle({ flexDirection: "row" });
    await user.press(screen.getByRole("button", { name: "More Details" }));
    expect(onMoreDetails).toHaveBeenCalledTimes(1);
  });

  test("the PM's words and colours; emptied words keep the default", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsRestyled} onMoreDetails={jest.fn()} />);
    expect(screen.getByRole("button", { name: "View Product" })).toHaveStyle({ backgroundColor: "#111111", borderColor: "#333333" });
    expect(screen.getByText("View Product")).toHaveStyle({ color: "#FAFAFA" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsEmptiedLabel} onMoreDetails={jest.fn()} />);
    expect(screen.getByRole("button", { name: "More Details" })).toBeOnTheScreen();
  });

  test("never in the two-button layout, and words for the switch aren't on", async () => {
    for (const props of [fixtures.moreDetailsTwoButtons, fixtures.moreDetailsTwoButtonsInCart, fixtures.moreDetailsBadSwitch]) {
      await renderTile(<ProductPageBottomBar01 {...props} onMoreDetails={jest.fn()} />);
      expect(screen.queryByRole("button", { name: "More Details" })).not.toBeOnTheScreen();
    }
  });
});

describe("ProductPageBottomBar01's colours", () => {
  /** The colour each part of the bar and its sheets is drawn in. */
  interface Look {
    bar: string;
    topLine: string;
    selection: string;
    price: string;
    oldPrice: string;
    buttonFill: string;
    buttonRing: string;
    buttonWords: string;
    soldOutFill: string;
    soldOutRing: string;
    soldOutWords: string;
    disabledFill: string;
    disabledWords: string;
    inCartNote: string;
    sheet: string;
    sheetWords: string;
    sheetBackdrop: string;
    checkout: string;
    checkoutWords: string;
  }

  /** `colours` spread over each state's props, as a PM's published values are. */
  async function expectEveryPart(colours: Partial<ComponentProps<typeof ProductPageBottomBar01>>, look: Look) {
    // One button: the price's row and Add to Cart.
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} {...colours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: look.bar, borderTopColor: look.topLine });
    expect(screen.getByText("Your Selection: Ivory / L")).toHaveStyle({ color: look.selection });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: look.price });
    expect(screen.getByText("$72.00")).toHaveStyle({ color: look.oldPrice });
    expect(screen.getByRole("button", { name: "Add to Cart" })).toHaveStyle({ backgroundColor: look.buttonFill, borderColor: look.buttonRing });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: look.buttonWords });
    // A combination the store doesn't sell.
    await renderTile(<ProductPageBottomBar01 {...fixtures.noSuchCombination} {...colours} />);
    expect(screen.getByRole("button", { name: "Sold out" })).toHaveStyle({ backgroundColor: look.soldOutFill, borderColor: look.soldOutRing });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: look.soldOutWords });
    // Two buttons, out of stock: the disabled button across the row, ringed in grey (no field).
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStock} {...colours} />);
    expect(screen.getByRole("button", { name: "Out of Stock" })).toHaveStyle({ backgroundColor: look.disabledFill, borderColor: "#D4D4D4" });
    expect(screen.getByText("Out of Stock")).toHaveStyle({ color: look.disabledWords });
    // Every unit in the cart: the note over View Cart, which looks like the bar's other buttons.
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} {...colours} />);
    expect(screen.getByText("You have the last one in your cart.")).toHaveStyle({ color: look.inCartNote });
    expect(screen.getByRole("button", { name: "View Cart" })).toHaveStyle({ backgroundColor: look.buttonFill, borderColor: look.buttonRing });
    expect(screen.getByText("View Cart")).toHaveStyle({ color: look.buttonWords });
    // Sold out, one button: the same disabled look as a combination the store doesn't sell.
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} {...colours} />);
    expect(screen.getByRole("button", { name: "Sold out" })).toHaveStyle({ backgroundColor: look.soldOutFill, borderColor: look.soldOutRing });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: look.soldOutWords });
    // The "Success!" sheet; its close button's circle and icon have no field (soft grey and grey).
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} {...colours} />);
    expect(sheetBackdrop("bar-sheet-backdrop")).toHaveStyle({ backgroundColor: look.sheetBackdrop });
    const heading = screen.getByRole("header", { name: "Success!" });
    expect(heading).toHaveStyle({ color: look.sheetWords });
    expect(heading.parent?.parent).toHaveStyle({ backgroundColor: look.sheet });
    expect(screen.getByRole("button", { name: "Close" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:close")).toHaveProp("color", "#707070");
    expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toHaveStyle({ backgroundColor: look.checkout });
    expect(screen.getByText("Proceed to Checkout")).toHaveStyle({ color: look.checkoutWords });
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({ backgroundColor: look.sheet, borderColor: look.checkout });
  }

  /** The tile's own colours: one of the six where that is the role, else the base's colour written out. */
  const tileOwn: Look = {
    bar: colors.background.light,
    topLine: "#E2E2E2",
    selection: colors.onBackground.light,
    price: colors.onBackground.light,
    oldPrice: "#707070",
    buttonFill: colors.primary.light,
    buttonRing: colors.primary.light,
    buttonWords: colors.onPrimary.light,
    soldOutFill: "#F1F1F1",
    soldOutRing: "#D4D4D4",
    soldOutWords: "#707070",
    disabledFill: "#F1F1F1",
    disabledWords: "#707070",
    inCartNote: "#707070",
    sheet: "#FFFFFF",
    sheetWords: colors.onBackground.light,
    sheetBackdrop: "rgba(0,0,0,0.2)",
    checkout: colors.primary.light,
    checkoutWords: colors.onPrimary.light,
  };

  test("by default every part is drawn in the tile's own colours", async () => {
    await expectEveryPart({}, tileOwn);
  });

  test("the PM's colours can be the theme's six", async () => {
    await expectEveryPart(fixtures.themeColours, {
      bar: colors.primary.light,
      topLine: colors.onPrimary.light,
      selection: colors.onPrimary.light,
      price: colors.onAccent.light,
      oldPrice: colors.background.light,
      buttonFill: colors.onPrimary.light,
      buttonRing: colors.background.light,
      buttonWords: colors.onBackground.light,
      soldOutFill: colors.accent.light,
      soldOutRing: colors.accent.light,
      soldOutWords: colors.onAccent.light,
      disabledFill: colors.primary.light,
      disabledWords: colors.onPrimary.light,
      inCartNote: colors.onPrimary.light,
      sheet: colors.primary.light,
      sheetWords: colors.onPrimary.light,
      sheetBackdrop: colors.onBackground.light,
      checkout: colors.background.light,
      checkoutWords: colors.onBackground.light,
    });
  });

  test("a bad publish of a colour draws the tile's own: hexes cut short or of no colour, words, blanks, a number, a name cut short", async () => {
    await expectEveryPart(fixtures.badColours, tileOwn);
    // More Details, with its own colours bad, looks like the bar's button beside it.
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} {...fixtures.badColours} showMoreDetails onMoreDetails={jest.fn()} />);
    expect(screen.getByRole("button", { name: "More Details" })).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.primary.light });
    expect(screen.getByText("More Details")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("ProductPageBottomBar01, every button's words shrink to fit (ENG-944, 2026-10-22)", () => {
  /** A button's words: one line, shrunk to fit down to 70% of their size, then cut; never clipped. */
  function expectShrinksToFit(words: string) {
    const label = screen.getByText(words);
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.minimumFontScale).toBe(0.7);
    // It takes the room beside its icon, so the shrinking has a width to fit.
    expect(label).toHaveStyle({ flexShrink: 1 });
  }

  test("two buttons, out of stock: Out of Stock across the row", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStock} />);
    expectShrinksToFit("Out of Stock");
  });

  test("two buttons: View Cart and Pre-order Now", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsAllInCart} showCartIcon />);
    expectShrinksToFit("View Cart");
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderNothingInCart} />);
    expectShrinksToFit("Pre-order Now");
  });

  test("one button: Add to Cart, Sold out, View Cart, Pre-order Now and More Details", async () => {
    for (const [fixture, words] of [
      [fixtures.buy, "Add to Cart"],
      [fixtures.noSuchCombination, "Sold out"],
      [fixtures.outOfStock, "Sold out"],
      [fixtures.lastOneInCart, "View Cart"],
      [fixtures.preorder, "Pre-order Now"],
    ] as const) {
      await renderTile(<ProductPageBottomBar01 {...fixture} />);
      expectShrinksToFit(words);
    }
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetails} onMoreDetails={jest.fn()} />);
    expectShrinksToFit("Add to Cart");
    expectShrinksToFit("More Details");
  });

  test("a PM's long words stay whole: no words are dropped, only shrunk", async () => {
    const words = "Sorry, this size is gone for now";
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStock} outOfStockLabel={words} />);
    expectShrinksToFit(words);
  });
});

describe("Notify Me, on a size that is out of stock", () => {
  test("in place of Sold out; a tap asks", async () => {
    const onNotifyMe = jest.fn();
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} onNotifyMe={onNotifyMe} />);
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Notify Me" }));
    expect(onNotifyMe).toHaveBeenCalledTimes(1);
  });

  test("signed out: a sheet says why to log in, and its button asks", async () => {
    const onNotifyMe = jest.fn();
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} onNotifyMe={onNotifyMe} notifyNeedsSignIn />);
    await userEvent.press(screen.getByRole("button", { name: "Notify Me" }));
    expect(onNotifyMe).not.toHaveBeenCalled();
    expect(screen.getByRole("header", { name: "Log in to get notified" })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(onNotifyMe).toHaveBeenCalledTimes(1));
  });

  test("once asked, it says so and is off", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} onNotifyMe={jest.fn()} notifyRequested />);
    expect(screen.getByRole("button", { name: "We'll notify you" })).toBeDisabled();
  });

  test("Sold out when the PM turns it off, or for a combination the store doesn't sell", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} onNotifyMe={jest.fn()} showNotifyMe={false} />);
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
    await renderTile(<ProductPageBottomBar01 {...fixtures.noSuchCombination} mode="soldOut" onNotifyMe={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });
});
