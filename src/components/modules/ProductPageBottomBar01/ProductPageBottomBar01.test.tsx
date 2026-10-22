import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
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

  test("out of stock: the price goes and the waitlist takes its place", async () => {
    const onAddToWaitlist = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} onAddToWaitlist={onAddToWaitlist} />);
    expect(screen.getByText("Variant Out Of Stock")).toBeOnTheScreen();
    expect(screen.queryByText("$58.00")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Add to Waitlist" }));
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
  });

  test("signed out, the waitlist button says it signs in first", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStockSignedOut} />);
    expect(screen.getByRole("button", { name: "Login to Waitlist" })).toBeOnTheScreen();
  });

  test("fully reserved looks like out of stock", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.reserved} />);
    expect(screen.getByText("Variant Out Of Stock")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Waitlist" })).toBeOnTheScreen();
  });

  test("in an auction: one slim line and a ? that shows and hides the details; nothing to buy", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.auction} />);
    expect(screen.getByText("This item is being auctioned")).toHaveStyle({ fontSize: 14, fontWeight: "600" });
    expect(screen.queryByText(/currently unavailable/)).not.toBeOnTheScreen();
    const details = screen.getByRole("button", { name: "More about this auction" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(details).toHaveProp("accessibilityState", { expanded: false });
    await user.press(details);
    expect(screen.getByText("This product is currently unavailable as it is part of an active auction.")).toBeOnTheScreen();
    expect(details).toHaveProp("accessibilityState", { expanded: true });
    await user.press(details);
    expect(screen.queryByText(/currently unavailable/)).not.toBeOnTheScreen();
  });

  test("in an auction: the PM's words, and their defaults when cleared", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.auction} auctionTitle="On the block" auctionMessage="Bid in the show." auctionDetailsLabel="Why?" />);
    expect(screen.getByText("On the block")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Why?" }));
    expect(screen.getByText("Bid in the show.")).toBeOnTheScreen();
  });
});

describe("ProductPageBottomBar01, a sold-out size the store takes pre-orders for", () => {
  test("keeps the price, and Pre-order Now pre-orders it rather than adding or waitlisting", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const onAddToWaitlist = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorder} onPreorder={onPreorder} onAddToCart={onAddToCart} onAddToWaitlist={onAddToWaitlist} />);
    expect(screen.getByText("Your Selection: Ivory / L")).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.queryByText("Variant Out Of Stock")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to Waitlist" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Pre-order Now" }));
    expect(onPreorder).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
    expect(onAddToWaitlist).not.toHaveBeenCalled();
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

  test("two buttons, before the cart holds it: Notify Me on the left joins the waitlist, Pre-order Now on the right pre-orders", async () => {
    const onPreorder = jest.fn();
    const onAddToWaitlist = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <ProductPageBottomBar01 {...fixtures.twoButtonsPreorderNothingInCart} onPreorder={onPreorder} onAddToWaitlist={onAddToWaitlist} onAddToCart={onAddToCart} />,
    );
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    const notifyMe = screen.getByRole("button", { name: "Notify Me" });
    const preorder = screen.getByRole("button", { name: "Pre-order Now" });
    // Side by side, Notify Me first (on the left), each half the row.
    expect(notifyMe.parent).toBe(preorder.parent);
    expect(notifyMe.parent).toHaveStyle({ flexDirection: "row" });
    expect(notifyMe.parent?.children.indexOf(notifyMe)).toBeLessThan(notifyMe.parent?.children.indexOf(preorder) ?? -1);
    for (const button of [notifyMe, preorder]) expect(button).toHaveStyle({ flex: 1 });
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View Cart" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Out of Stock" })).not.toBeOnTheScreen();
    await user.press(notifyMe);
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
    expect(onPreorder).not.toHaveBeenCalled();
    await user.press(preorder);
    expect(onPreorder).toHaveBeenCalledTimes(1);
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("two buttons, signed out: Notify Me says it signs in first", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderSignedOut} />);
    expect(screen.getByRole("button", { name: "Login to Get Notified" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeEnabled();
  });

  test("two buttons: Pre-order Now spins and takes no second tap while the pre-order is in flight, and waits for the sizes", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderAdding} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeDisabled();
    expect(spinners()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Notify Me" })).toBeEnabled();
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderWaitingForVariants} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeBusy();
  });

  test("two buttons: an emptied pre-order field keeps the button's name", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderOwnLabel} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toHaveTextContent("Pre-order Now");
  });

  test("two buttons, filled: both buttons take the PM's fill and words colour", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledTwoButtonsPreorder} />);
    for (const name of ["Notify Me", "Pre-order Now"]) {
      expect(screen.getByRole("button", { name })).toHaveStyle({ backgroundColor: "#6C5444" });
      expect(screen.getByText(name)).toHaveStyle({ color: "#FFFFFF" });
    }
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

  test("out of stock: Notify Me joins the waitlist, beside a disabled Out of Stock", async () => {
    const onAddToWaitlist = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStock} onAddToWaitlist={onAddToWaitlist} />);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Out of Stock" })).toBeDisabled();
    await user.press(screen.getByRole("button", { name: "Notify Me" }));
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
  });

  test("signed out, Notify Me says it signs in first", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStockSignedOut} />);
    expect(screen.getByRole("button", { name: "Login to Get Notified" })).toBeOnTheScreen();
  });

  test("fully reserved: Add to Waitlist beside a disabled Fully Reserved", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsReserved} />);
    expect(screen.getByRole("button", { name: "Add to Waitlist" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Fully Reserved" })).toBeDisabled();
  });

  test("in an auction: the same slim line as with one button", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsAuction} />);
    expect(screen.getByText("This item is being auctioned")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "More about this auction" })).toBeOnTheScreen();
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
  test("the bar's words: the old price, sold out's title and message, the in-cart note", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} {...fixtures.ownWordsColors} />);
    expect(screen.getByText("$72.00")).toHaveStyle({ color: "#101010" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} {...fixtures.ownWordsColors} />);
    expect(screen.getByText("Variant Out Of Stock")).toHaveStyle({ color: "#202020" });
    expect(screen.getByText(/waitlist it/)).toHaveStyle({ color: "#303030" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} {...fixtures.ownWordsColors} />);
    expect(screen.getByText("You have the last one in your cart.")).toHaveStyle({ color: "#404040" });
  });

  test("by default they keep today's: muted, and ink for the title", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.buy} />);
    expect(screen.getByText("$72.00")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} />);
    expect(screen.getByText("Variant Out Of Stock")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText(/waitlist it/)).toHaveStyle({ color: "#707070" });
  });

  test("in an auction: the details and their ?", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.auction} {...fixtures.ownWordsColors} />);
    expect(screen.getByTestId("icon:help-circle-outline")).toHaveProp("color", "#505050");
    await user.press(screen.getByRole("button", { name: "More about this auction" }));
    expect(screen.getByText(/currently unavailable/)).toHaveStyle({ color: "#505050" });
  });

  test("the Success! sheet: its heading, the line's title and price, and Proceed to Checkout's words and spinner", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} {...fixtures.ownWordsColors} />);
    expect(screen.getByRole("header", { name: "Success!" })).toHaveStyle({ color: "#606060" });
    expect(screen.getByText("Linen Shirt Dress")).toHaveStyle({ color: "#606060" });
    expect(screen.getByText("Proceed to Checkout")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.checkingOut} {...fixtures.ownWordsColors} />);
    expect(spinners()[0]).toHaveProp("color", "#707070");
  });

  test("the Notify Me sheet: its heading and message, and the sign-in button's words", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedOut} {...fixtures.ownWordsColors} />);
    expect(screen.getByRole("header", { name: "Sign in to get notified" })).toHaveStyle({ color: "#808080" });
    expect(screen.getByText(/Sign in or create an account/)).toHaveStyle({ color: "#808080" });
    expect(screen.getByText("Sign in")).toHaveStyle({ color: "#909090" });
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

  test("the waitlist button and both of the two buttons follow it too", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledOutOfStock} />);
    expect(screen.getByTestId("icon:heart-outline")).toHaveProp("color", "#FFFFFF");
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

  test("out of stock: Notify Me's bell takes it too", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outlinedCompactOutOfStock} />);
    expect(screen.getByTestId("icon:notifications-outline")).toHaveProp("size", 18);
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

  test("one button, every unit in the cart: View Cart takes its own fill, ring and words", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledViewCartAllInCart} />);
    expect(screen.getByRole("button", { name: "View Cart" })).toHaveStyle({ backgroundColor: "#111111", borderColor: "#444444" });
    expect(screen.getByText("View Cart")).toHaveStyle({ color: "#FFFFFF" });
  });

  test("the waitlist button keeps the bar's own look", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledViewCartOutOfStock} />);
    expect(screen.getByRole("button", { name: "Notify Me" })).not.toHaveStyle({ backgroundColor: "#111111" });
    expect(screen.getByText("Notify Me")).not.toHaveStyle({ color: "#FFFFFF" });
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

  test("the two-button bar and the auction's line are lifted alike", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.homeIndicatorTwoButtons} />);
    expect(bar()).toHaveStyle({ paddingBottom: 46 });
    await renderTile(<ProductPageBottomBar01 {...fixtures.homeIndicatorAuction} />);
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

describe("ProductPageBottomBar01, sold out with the waitlist button alone", () => {
  test("no title or message and no heart; the button joins the waitlist, 16 under the bar's top", async () => {
    const onAddToWaitlist = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStockButtonOnly} onAddToWaitlist={onAddToWaitlist} />);
    expect(screen.queryByText("Variant Out Of Stock")).not.toBeOnTheScreen();
    expect(screen.queryByText(/waitlist it/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:heart-outline")).not.toBeOnTheScreen();
    const button = screen.getByRole("button", { name: "Notify Me" });
    expect(button).not.toHaveStyle({ marginTop: 16 });
    expect(button.parent).toHaveStyle({ paddingTop: 16 });
    await user.press(button);
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
  });

  test("without the price, it sits at the bar's own top, where Add to Cart does", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStockButtonOnlyNoPrice} />);
    expect(screen.getByRole("button", { name: "Add to Waitlist" }).parent).toHaveStyle({ paddingTop: 0 });
    expect(drawnByTile()[0]).toHaveStyle({ paddingTop: 12 });
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
  });

  test("by default: the title and message over the button, which has its heart", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} />);
    expect(screen.getByText("Variant Out Of Stock")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Waitlist" })).toHaveStyle({ marginTop: 16 });
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
  });

  test("a bad publish keeps the title, the heart and the price's place", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.badSoldOutOptions} />);
    expect(screen.getByText("Variant Out Of Stock")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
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

describe("ProductPageBottomBar01, the auction notice's layout and colours", () => {
  test("message only: the details alone, centred, on the notice's own band; nothing to tap", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.auctionMessageOnly} />);
    const message = screen.getByText("This product is currently unavailable as it is part of an active auction.");
    expect(message).toHaveStyle({ textAlign: "center", fontSize: 13, color: colors.accent.light });
    expect(message.parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.queryByText("This item is being auctioned")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:hammer-outline")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("message only, emptied: the default details", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.auctionMessageEmptied} />);
    expect(screen.getByText("This product is currently unavailable as it is part of an active auction.")).toBeOnTheScreen();
  });

  test("the title's line takes the notice's colours too: the band, the gavel and the title", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.auctionOwnColors} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("This item is being auctioned")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByTestId("icon:hammer-outline")).toHaveProp("color", colors.accent.light);
  });

  test("by default: the bar's background and the theme's onBackground; a bad layout is the title with its ?", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.auction} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("This item is being auctioned")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:hammer-outline")).toHaveProp("color", colors.onBackground.light);
    await renderTile(<ProductPageBottomBar01 {...fixtures.badBlockedLayout} />);
    expect(screen.getByRole("button", { name: "More about this auction" })).toBeOnTheScreen();
  });
});

describe("ProductPageBottomBar01, the Notify Me sheet", () => {
  /** The sheet itself: the view holding its heading's row. */
  const sheetOf = (heading: string) => screen.getByRole("header", { name: heading }).parent?.parent;

  test("isn't there until the screen opens it", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} />);
    expect(screen.queryByText("Sign in to get notified")).not.toBeOnTheScreen();
    expect(screen.queryByText("You're all set")).not.toBeOnTheScreen();
  });

  test("signed out: why to sign in, and a button that does; Close, the backdrop and Android's back button close it", async () => {
    const onSignIn = jest.fn();
    const onCloseWaitlistSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedOut} onSignIn={onSignIn} onCloseWaitlistSheet={onCloseWaitlistSheet} />);
    expect(screen.getByRole("header", { name: "Sign in to get notified" })).toBeOnTheScreen();
    expect(screen.getByText("Sign in or create an account to hear when this product is back.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Sign in" }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(onCloseWaitlistSheet).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Close" }));
    await user.press(sheetBackdrop("bar-sheet-backdrop"));
    await fireEvent(sheetWindow("Sign in to get notified"), "requestClose");
    expect(onCloseWaitlistSheet).toHaveBeenCalledTimes(3);
  });

  test("signed in: that the shopper is on the list, and no button but Close", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedIn} />);
    expect(screen.getByRole("header", { name: "You're all set" })).toBeOnTheScreen();
    expect(screen.getByText("We'll let you know as soon as this product is back in stock.")).toBeOnTheScreen();
    expect(within(sheetWindow("You're all set")).getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeOnTheScreen();
  });

  test("screen readers reach each of its buttons on its own, Close the only Close: the backdrop is no button to them", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedOut} />);
    for (const name of ["Close", "Sign in"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("bar-sheet-backdrop"))).toBe(true);
    expect(sheetBackdrop("bar-sheet-backdrop")).toBeEmptyElement();
  });

  test("by default the sheet is the raised colour and the sign-in button the brand colour with its words; the bar's ring colour doesn't reach it", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedOut} />);
    expect(sheetOf("Sign in to get notified")).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByRole("header", { name: "Sign in to get notified" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Sign in")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedOut} accentColor="colors.accent" />);
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("the PM's words and colours; the sheet's own signed-in flag wins over the bar's", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetOwnLook} />);
    expect(screen.getByRole("header", { name: "Log in to get notified" })).toBeOnTheScreen();
    expect(screen.getByText("Sign in to hear when it's back.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Log in" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeOnTheScreen();
    expect(sheetOf("Log in to get notified")).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("emptied words keep their defaults", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetEmptiedWords} />);
    expect(screen.getByRole("header", { name: "You're all set" })).toBeOnTheScreen();
    expect(screen.getByText("We'll let you know as soon as this product is back in stock.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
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

  test("sold out: beside the waitlist button, the row 16 under the message; the button alone, the row at the top", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsOutOfStock} onMoreDetails={jest.fn()} />);
    const waitlist = screen.getByRole("button", { name: "Add to Waitlist" });
    expect(waitlist.parent).toBe(screen.getByRole("button", { name: "More Details" }).parent);
    expect(waitlist.parent).toHaveStyle({ flexDirection: "row", marginTop: 16 });
    expect(waitlist).not.toHaveStyle({ marginTop: 16 });
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsOutOfStockButtonOnly} onMoreDetails={jest.fn()} />);
    const row = screen.getByRole("button", { name: "Add to Waitlist" }).parent;
    expect(row).toBe(screen.getByRole("button", { name: "More Details" }).parent);
    expect(row).not.toHaveStyle({ marginTop: 16 });
  });

  test("the PM's words and colours; emptied words keep the default", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsRestyled} onMoreDetails={jest.fn()} />);
    expect(screen.getByRole("button", { name: "View Product" })).toHaveStyle({ backgroundColor: "#111111", borderColor: "#333333" });
    expect(screen.getByText("View Product")).toHaveStyle({ color: "#FAFAFA" });
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetailsEmptiedLabel} onMoreDetails={jest.fn()} />);
    expect(screen.getByRole("button", { name: "More Details" })).toBeOnTheScreen();
  });

  test("never in the two-button layout or an auction, and words for the switch aren't on", async () => {
    for (const props of [fixtures.moreDetailsTwoButtons, fixtures.moreDetailsTwoButtonsInCart, fixtures.moreDetailsAuction, fixtures.moreDetailsBadSwitch]) {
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
    outOfStockTitle: string;
    outOfStockMessage: string;
    notice: string;
    noticeDetails: string;
    sheet: string;
    sheetWords: string;
    sheetBackdrop: string;
    checkout: string;
    checkoutWords: string;
    waitlistSheet: string;
    waitlistSheetWords: string;
    signIn: string;
    signInWords: string;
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
    // Two buttons, out of stock: the disabled button beside Notify Me, ringed in grey (no field).
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStock} {...colours} />);
    expect(screen.getByRole("button", { name: "Out of Stock" })).toHaveStyle({ backgroundColor: look.disabledFill, borderColor: "#D4D4D4" });
    expect(screen.getByText("Out of Stock")).toHaveStyle({ color: look.disabledWords });
    // Every unit in the cart: the note over View Cart, which looks like the bar's other buttons.
    await renderTile(<ProductPageBottomBar01 {...fixtures.lastOneInCart} {...colours} />);
    expect(screen.getByText("You have the last one in your cart.")).toHaveStyle({ color: look.inCartNote });
    expect(screen.getByRole("button", { name: "View Cart" })).toHaveStyle({ backgroundColor: look.buttonFill, borderColor: look.buttonRing });
    expect(screen.getByText("View Cart")).toHaveStyle({ color: look.buttonWords });
    // Sold out, one button: the title and the message over the waitlist button.
    await renderTile(<ProductPageBottomBar01 {...fixtures.outOfStock} {...colours} />);
    expect(screen.getByText("Variant Out Of Stock")).toHaveStyle({ color: look.outOfStockTitle });
    expect(screen.getByText(/waitlist it/)).toHaveStyle({ color: look.outOfStockMessage });
    // In an auction: the notice, on the bar's own fill.
    await renderTile(<ProductPageBottomBar01 {...fixtures.auction} {...colours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: look.bar });
    expect(screen.getByText("This item is being auctioned")).toHaveStyle({ color: look.notice });
    expect(screen.getByTestId("icon:help-circle-outline")).toHaveProp("color", look.noticeDetails);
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
    // The Notify Me sheet, signed out: its words and the sign-in button; its wash has no field.
    await renderTile(<ProductPageBottomBar01 {...fixtures.waitlistSheetSignedOut} {...colours} />);
    expect(sheetBackdrop("bar-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    const waitlistHeading = screen.getByRole("header", { name: "Sign in to get notified" });
    expect(waitlistHeading).toHaveStyle({ color: look.waitlistSheetWords });
    expect(waitlistHeading.parent?.parent).toHaveStyle({ backgroundColor: look.waitlistSheet });
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveStyle({ backgroundColor: look.signIn });
    expect(screen.getByText("Sign in")).toHaveStyle({ color: look.signInWords });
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
    outOfStockTitle: colors.onBackground.light,
    outOfStockMessage: "#707070",
    notice: colors.onBackground.light,
    noticeDetails: "#707070",
    sheet: "#FFFFFF",
    sheetWords: colors.onBackground.light,
    sheetBackdrop: "rgba(0,0,0,0.2)",
    checkout: colors.primary.light,
    checkoutWords: colors.onPrimary.light,
    waitlistSheet: "#FFFFFF",
    waitlistSheetWords: colors.onBackground.light,
    signIn: colors.primary.light,
    signInWords: colors.onPrimary.light,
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
      outOfStockTitle: colors.onPrimary.light,
      outOfStockMessage: colors.background.light,
      notice: colors.onPrimary.light,
      noticeDetails: colors.onAccent.light,
      sheet: colors.primary.light,
      sheetWords: colors.onPrimary.light,
      sheetBackdrop: colors.onBackground.light,
      checkout: colors.background.light,
      checkoutWords: colors.onBackground.light,
      waitlistSheet: colors.accent.light,
      waitlistSheetWords: colors.onAccent.light,
      signIn: colors.background.light,
      signInWords: colors.onBackground.light,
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

  test("two buttons, signed out and out of stock: Login to Get Notified keeps its words and its bell, beside Out of Stock", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStockSignedOut} />);
    expectShrinksToFit("Login to Get Notified");
    expectShrinksToFit("Out of Stock");
    // The bell stays, inside the button.
    const notify = screen.getByRole("button", { name: "Login to Get Notified" });
    expect(within(notify).getByTestId("icon:notifications-outline")).toBeOnTheScreen();
  });

  test("two buttons: View Cart, Pre-order Now and Fully Reserved", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsAllInCart} showCartIcon />);
    expectShrinksToFit("View Cart");
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderNothingInCart} />);
    expectShrinksToFit("Pre-order Now");
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsReserved} />);
    expectShrinksToFit("Fully Reserved");
  });

  test("one button: Add to Cart, Sold out, View Cart, Pre-order Now, the waitlist button and More Details", async () => {
    for (const [fixture, words] of [
      [fixtures.buy, "Add to Cart"],
      [fixtures.noSuchCombination, "Sold out"],
      [fixtures.lastOneInCart, "View Cart"],
      [fixtures.preorder, "Pre-order Now"],
      [fixtures.outOfStock, "Add to Waitlist"],
      [fixtures.outOfStockSignedOut, "Login to Waitlist"],
    ] as const) {
      await renderTile(<ProductPageBottomBar01 {...fixture} />);
      expectShrinksToFit(words);
    }
    await renderTile(<ProductPageBottomBar01 {...fixtures.moreDetails} onMoreDetails={jest.fn()} />);
    expectShrinksToFit("Add to Cart");
    expectShrinksToFit("More Details");
  });

  test("a PM's long words stay whole: no words are dropped, only shrunk", async () => {
    const words = "Sign in to hear when it's back";
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsOutOfStockSignedOut} loginToNotifyLabel={words} />);
    expectShrinksToFit(words);
  });
});
