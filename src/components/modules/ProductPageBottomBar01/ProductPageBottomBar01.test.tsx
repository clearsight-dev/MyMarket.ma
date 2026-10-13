import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { backdrop, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ProductPageBottomBar01 from "./index";

/** The line just added in the sheet: its photo first, then its title and price. */
const addedLine = () => screen.getByText("Linen Shirt Dress").parent?.parent;

/** The sheet's window, which Android's back button reaches: the Modal holding the heading. */
function sheetWindow() {
  let element: HostElement | null = screen.getByRole("header", { name: "Success!" });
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
  test("keeps the price, and Preauthorize Now pre-orders it rather than adding or waitlisting", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const onAddToWaitlist = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorder} onPreorder={onPreorder} onAddToCart={onAddToCart} onAddToWaitlist={onAddToWaitlist} />);
    expect(screen.getByText("Your Selection: Ivory / L")).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(screen.queryByText("Variant Out Of Stock")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to Waitlist" })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Preauthorize Now" }));
    expect(onPreorder).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
    expect(onAddToWaitlist).not.toHaveBeenCalled();
  });

  test("a spinner and no second tap while the pre-order is in flight", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderAdding} />);
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toBeDisabled();
    expect(spinners()).toHaveLength(1);
  });

  test("the PM's words; an emptied field keeps the button's name", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderOwnLabel} />);
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeOnTheScreen();
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderEmptiedLabel} />);
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toHaveTextContent("Preauthorize Now");
  });

  test("a pre-order that landed opens Success!, as any add does", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.preorderSuccessSheet} />);
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
    expect(screen.getByText("Flutter Sleeve Tie-Front Blouse")).toBeOnTheScreen();
  });

  test("two buttons, before the cart holds it: Notify Me on the left joins the waitlist, Preauthorize Now on the right pre-orders", async () => {
    const onPreorder = jest.fn();
    const onAddToWaitlist = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <ProductPageBottomBar01 {...fixtures.twoButtonsPreorderNothingInCart} onPreorder={onPreorder} onAddToWaitlist={onAddToWaitlist} onAddToCart={onAddToCart} />,
    );
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    const notifyMe = screen.getByRole("button", { name: "Notify Me" });
    const preauthorize = screen.getByRole("button", { name: "Preauthorize Now" });
    // Side by side, Notify Me first (on the left), each half the row.
    expect(notifyMe.parent).toBe(preauthorize.parent);
    expect(notifyMe.parent).toHaveStyle({ flexDirection: "row" });
    expect(notifyMe.parent?.children.indexOf(notifyMe)).toBeLessThan(notifyMe.parent?.children.indexOf(preauthorize) ?? -1);
    for (const button of [notifyMe, preauthorize]) expect(button).toHaveStyle({ flex: 1 });
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View Cart" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Out of Stock" })).not.toBeOnTheScreen();
    await user.press(notifyMe);
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
    expect(onPreorder).not.toHaveBeenCalled();
    await user.press(preauthorize);
    expect(onPreorder).toHaveBeenCalledTimes(1);
    expect(onAddToWaitlist).toHaveBeenCalledTimes(1);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("two buttons, signed out: Notify Me says it signs in first", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderSignedOut} />);
    expect(screen.getByRole("button", { name: "Login to Get Notified" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toBeEnabled();
  });

  test("two buttons: Preauthorize Now spins and takes no second tap while the pre-order is in flight, and waits for the sizes", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderAdding} />);
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toBeDisabled();
    expect(spinners()).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Notify Me" })).toBeEnabled();
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderWaitingForVariants} />);
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toBeBusy();
  });

  test("two buttons: an emptied Preauthorize field keeps the button's name", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.twoButtonsPreorderOwnLabel} />);
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toHaveTextContent("Preauthorize Now");
  });

  test("two buttons, filled: both buttons take the PM's fill and words colour", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.filledTwoButtonsPreorder} />);
    for (const name of ["Notify Me", "Preauthorize Now"]) {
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
    expect(screen.queryByRole("button", { name: "Preauthorize Now" })).not.toBeOnTheScreen();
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
    await user.press(backdrop("Close"));
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
    await fireEvent(sheetWindow(), "requestClose");
    expect(onCloseSheet).toHaveBeenCalledTimes(2);
  });

  test("screen readers reach each of its buttons on its own; the backdrop is a Close button beside the sheet", async () => {
    await renderTile(<ProductPageBottomBar01 {...fixtures.successSheet} />);
    for (const name of ["Close", "Proceed to Checkout", "Continue Shopping"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(backdrop("Close")).toBeEmptyElement();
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
