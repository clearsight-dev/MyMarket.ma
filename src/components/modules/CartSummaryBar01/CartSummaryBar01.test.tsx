import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { backdrop, drawnByTile, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CartSummaryBar01 from "./index";

const { colors } = THEME;
const EXPIRED_MESSAGE =
  "Some items are no longer reserved, so they cannot be checked out. Remove them from your cart and add them again to reserve them.";

/** The bar: the first view the tile draws (the dialog's window follows it while open). */
const bar = () => {
  const drawn = drawnByTile().find((element): element is HostElement => typeof element !== "string" && element.type !== "Modal");
  if (!drawn) throw new Error("the bar isn't drawn");
  return drawn;
};
/** The dialog's window; undefined while it's closed. */
const findDialog = () => drawnByTile().find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal");
const dialog = () => {
  const window = findDialog();
  if (!window) throw new Error("the dialog isn't open");
  return within(window);
};
const checkout = (name = "Checkout") => screen.getByRole("button", { name });

/** Every Text drawn. */
function textsDrawn(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Text" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : textsDrawn(child)))];
}

describe("CartSummaryBar01", () => {
  test("with no discount, production's bar: Subtotal and the amount, Checkout, and the shipping note", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    expect(bar()).toHaveStyle({ borderTopWidth: 1, borderTopColor: colors.border.light, backgroundColor: colors.background.light, paddingBottom: 16 });
    expect(screen.getByText("Subtotal")).toHaveStyle({ fontSize: 14, color: colors.muted.light });
    expect(screen.getByText("$6.99")).toHaveStyle({ fontSize: 17.5, fontWeight: "700", color: colors.text.light });
    expect(screen.getByLabelText("Subtotal, $6.99")).toHaveStyle({ paddingHorizontal: 16, paddingVertical: 16 });
    expect(checkout()).toHaveStyle({ height: 52, borderRadius: 26, backgroundColor: colors.primary.light });
    expect(checkout()).toBeEnabled();
    expect(screen.getByText("Checkout")).toHaveStyle({ fontSize: 14, fontWeight: "600", color: colors.onPrimary.light });
    const note = screen.getByText("Shipping and taxes calculated at checkout");
    expect(note).toHaveStyle({ fontSize: 10.5, color: colors.muted.light, textAlign: "center" });
    expect(screen.queryByText(/Discount|Total/)).not.toBeOnTheScreen();
    expect(findDialog()).toBeUndefined();
  });

  test("with a discount, the breakdown: Subtotal, the discount with its code in green, a hairline, and Total", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discounted} />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Discount (SAVE10)−$5.80Total$52.20CheckoutShipping and taxes calculated at checkout");
    expect(screen.getByText("Subtotal")).toHaveStyle({ fontSize: 12.25, color: colors.muted.light });
    expect(screen.getByText("$58.00")).toHaveStyle({ fontSize: 12.25, fontWeight: "600", color: colors.text.light });
    expect(screen.getByText("Discount (SAVE10)")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("−$5.80")).toHaveStyle({ fontSize: 12.25, fontWeight: "600", color: colors.success.light });
    const totalLine = screen.getByLabelText("Total, $52.20");
    expect(totalLine).toHaveStyle({ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border.light });
    expect(screen.getByText("Total")).toHaveStyle({ fontSize: 14, color: colors.muted.light });
    expect(screen.getByText("$52.20")).toHaveStyle({ fontSize: 17.5, fontWeight: "700" });
  });

  test("a screen reader reads each line as one element", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discounted} />);
    for (const name of ["Subtotal, $58.00", "Discount (SAVE10), −$5.80", "Total, $52.20"]) {
      expect(screen.getByLabelText(name)).toHaveProp("accessible", true);
    }
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    expect(screen.getByLabelText("Subtotal, $6.99")).toHaveProp("accessible", true);
  });

  test("a discount with no code says just Discount; several codes are listed", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discountedNoCode} />);
    expect(screen.getByText("Discount")).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.twoCodes} />);
    expect(screen.getByText("Discount (SAVE10, VIP)")).toBeOnTheScreen();
    expect(screen.getByText("−$11.60")).toBeOnTheScreen();
  });

  test("a discount without a total, or a total without a discount, shows the subtotal alone", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discountWithoutTotal} />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Checkout", { exact: false });
    expect(screen.queryByText(/Discount|Total/)).not.toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithoutDiscount} />);
    expect(screen.queryByText("$52.20")).not.toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toHaveStyle({ fontSize: 17.5 });
  });

  test("Checkout asks the screen to open checkout", async () => {
    const onCheckout = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} onCheckout={onCheckout} />);
    await user.press(checkout());
    expect(onCheckout).toHaveBeenCalledTimes(1);
  });

  test("while checkout opens, a named spinner in the button and no second tap", async () => {
    const onCheckout = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.checkingOut} onCheckout={onCheckout} />);
    const spinner = screen.getByRole("progressbar", { name: "Opening checkout" });
    expect(spinner).toHaveProp("color", colors.onPrimary.light);
    expect(checkout()).toContainElement(spinner);
    expect(checkout()).toBeDisabled();
    expect(checkout()).toBeBusy();
    expect(screen.queryByText("Checkout")).not.toBeOnTheScreen();
    await user.press(checkout());
    expect(onCheckout).not.toHaveBeenCalled();
  });

  test("when checkout can't open yet, the button is dimmed and off", async () => {
    const onCheckout = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.checkoutDisabled} onCheckout={onCheckout} />);
    expect(checkout()).toBeDisabled();
    expect(checkout()).toHaveStyle({ opacity: 0.6 });
    expect(spinners()).toHaveLength(0);
    await user.press(checkout());
    expect(onCheckout).not.toHaveBeenCalled();
  });

  test("the PM can hide the shipping note", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.footnoteHidden} />);
    expect(screen.queryByText("Shipping and taxes calculated at checkout")).not.toBeOnTheScreen();
  });

  test("leaves the screen's bottom inset under the bar, and 16 at least", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.withBottomInset} />);
    expect(bar()).toHaveStyle({ paddingBottom: 34 });
  });

  test("hidden, the bar goes; its dialog still opens", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CartSummaryBar01 {...fixtures.expiredWhileHidden} />);
    expect(screen.queryByRole("button", { name: "Checkout" })).not.toBeOnTheScreen();
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toBeOnTheScreen();
  });

  test("the expired-items dialog, as production's: a clock, the title, the message and one Got it", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.expired} />);
    const opened = dialog();
    const title = opened.getByRole("header", { name: "Expired items in your cart" });
    expect(title).toHaveStyle({ fontSize: 17.5, fontWeight: "700", color: colors.text.light });
    expect(opened.getByText(EXPIRED_MESSAGE)).toHaveStyle({ fontSize: 14, color: colors.muted.light, textAlign: "center" });
    const icon = opened.getByTestId("icon:time-outline");
    expect(icon).toHaveProp("size", 26);
    expect(icon).toHaveProp("color", colors.primary.light);
    expect(icon.parent).toHaveStyle({ backgroundColor: colors.brandSoft.light, width: 56, height: 56 });
    expect(opened.getByRole("button", { name: "Got it" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(opened.queryByRole("button", { name: "Cancel" })).not.toBeOnTheScreen();
    expect(title.parent).toHaveStyle({ backgroundColor: colors.elevated.light, borderRadius: 16 });
  });

  test("Got it, a tap on the backdrop and Android's back each ask the screen to close it; a tap on the panel doesn't", async () => {
    const onCloseExpired = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.expired} onCloseExpired={onCloseExpired} />);
    await user.press(dialog().getByText(EXPIRED_MESSAGE));
    expect(onCloseExpired).not.toHaveBeenCalled();
    await user.press(dialog().getByRole("button", { name: "Got it" }));
    expect(onCloseExpired).toHaveBeenCalledTimes(1);
    await user.press(backdrop("Got it"));
    expect(onCloseExpired).toHaveBeenCalledTimes(2);
    const window = findDialog();
    if (!window) throw new Error("the dialog isn't open");
    await fireEvent(window, "requestClose");
    expect(onCloseExpired).toHaveBeenCalledTimes(3);
  });

  test("the screen opens and closes the dialog", async () => {
    const { rerender } = await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    expect(findDialog()).toBeUndefined();
    await rerender(<CartSummaryBar01 {...fixtures.subtotalOnly} expiredVisible />);
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toBeOnTheScreen();
    await rerender(<CartSummaryBar01 {...fixtures.subtotalOnly} expiredVisible={false} />);
    expect(findDialog()).toBeUndefined();
    expect(checkout()).toBeOnTheScreen();
  });

  test("screen readers reach Got it on its own; the backdrop is a Got it button beside the panel", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.expired} />);
    expect(insideAnotherControl(dialog().getByRole("button", { name: "Got it" }))).toBe(false);
    expect(backdrop("Got it")).toBeEmptyElement();
  });

  test("Items You Won uses it with its own words, the sum of the bids as its subtotal", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.itemsYouWon} />);
    expect(screen.getByLabelText("Total Bids, $85.00")).toBeOnTheScreen();
    expect(checkout("Pay for My Wins")).toHaveTextContent("Pay for My Wins");
  });

  test("the PM's words replace every word, on screen and to screen readers", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.relabelled} checkingOut expiredVisible />);
    expect(screen.getByLabelText("Items, $58.00")).toBeOnTheScreen();
    expect(screen.getByLabelText("Codes used: SAVE10, minus $5.80")).toBeOnTheScreen();
    expect(screen.getByLabelText("To pay, $52.20")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pay now" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Getting checkout ready" })).toBeOnTheScreen();
    expect(screen.getByText("Delivery is added next")).toBeOnTheScreen();
    expect(dialog().getByRole("header", { name: "Some holds ran out" })).toBeOnTheScreen();
    expect(dialog().getByText("Add those items again to hold them.")).toBeOnTheScreen();
    expect(dialog().getByRole("button", { name: "OK" })).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.relabelledNoCode} />);
    expect(screen.getByText("Savings")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back: no blank line, button or dialog", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.wordsCleared} expiredVisible />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Discount (SAVE10)−$5.80Total$52.20CheckoutShipping and taxes calculated at checkout");
    expect(checkout()).toBeOnTheScreen();
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toBeOnTheScreen();
    expect(dialog().getByText(EXPIRED_MESSAGE)).toBeOnTheScreen();
    expect(dialog().getByRole("button", { name: "Got it" })).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.wordsCleared} discountCodes={[]} checkingOut />);
    expect(screen.getByText("Discount")).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Opening checkout" })).toBeOnTheScreen();
  });

  test("the PM can colour and size every part", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.pmLook} expiredVisible />);
    expect(bar()).toHaveStyle({ backgroundColor: "#111111", borderTopColor: "#222222" });
    expect(screen.getByLabelText("Total, $52.20")).toHaveStyle({ borderTopColor: "#222222" });
    expect(screen.getByText("Subtotal")).toHaveStyle({ color: "#333333" });
    expect(screen.getByText("$52.20")).toHaveStyle({ color: "#444444", fontSize: 20 });
    expect(screen.getByText("−$5.80")).toHaveStyle({ color: "#555555" });
    expect(screen.getByText("Shipping and taxes calculated at checkout")).toHaveStyle({ color: "#666666" });
    expect(checkout()).toHaveStyle({ backgroundColor: "#777777", borderRadius: 8, height: 48 });
    expect(screen.getByText("Checkout")).toHaveStyle({ color: "#888888", fontSize: 16 });
    const header = dialog().getByRole("header", { name: "Expired items in your cart" });
    expect(header.parent).toHaveStyle({ backgroundColor: "#999999" });
    expect(dialog().getByRole("button", { name: "Got it" })).toHaveStyle({ backgroundColor: "#AAAAAA" });
  });

  test("a bad publish still draws the bar, with its own sizes and words for what it got wrong", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.badLiveLayerValues} />);
    expect(checkout()).toHaveStyle({ height: 60, borderRadius: 26 });
    expect(checkout()).toHaveTextContent("Checkout");
    expect(bar()).toHaveStyle({ paddingBottom: 16 });
    expect(screen.getByText("Shipping and taxes calculated at checkout")).toBeOnTheScreen();
    expect(screen.getByText("$6.99")).toBeOnTheScreen();
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discounted} expiredVisible />);
    expect(textsDrawn().length).toBeGreaterThanOrEqual(11);
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderTile(<CartSummaryBar01 {...fixtures.discounted} expiredVisible />);
      for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});
