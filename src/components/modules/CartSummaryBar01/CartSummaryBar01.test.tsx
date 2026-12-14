import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { amountsOf, figures, fixtures } from "./fixtures";
import CartSummaryBar01 from "./index";

const { colors } = THEME;
const NOTE = "Shipping and taxes calculated at checkout";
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
const checkout = (name: string | RegExp = /^Checkout/) => screen.getByRole("button", { name });
/** The ⓘ beside the amount to pay; it is named by its note. */
const info = (name: string = NOTE) => screen.getByRole("button", { name });
/** The amount to pay's row: its label (named "Subtotal, $6.99") sits in a label group inside it. */
const payRowOf = (label: string) => {
  const row = screen.getByLabelText(label).parent?.parent;
  if (!row) throw new Error(`no row for ${label}`);
  return row;
};

/** Text on screen, the amount to pay included: a screen reader hears it with its label, so it is hidden from it. */
const shown = (words: string) => screen.getByText(words, { includeHiddenElements: true });
const notShown = (words: string) => expect(screen.queryByText(words, { includeHiddenElements: true })).not.toBeOnTheScreen();

/** Every Text drawn. */
function textsDrawn(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Text" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : textsDrawn(child)))];
}

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// Option A, decided 2026-10-08 by the Head of Engineering: the amount to pay on Checkout, the shipping note
// behind an ⓘ, and store credit in the breakdown.
describe("CartSummaryBar01", () => {
  test("with nothing off: Subtotal with its ⓘ, the amount, and Checkout with the amount on it", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    expect(bar()).toHaveStyle({ borderTopWidth: 1, borderTopColor: "#E2E2E2", backgroundColor: colors.background.light, paddingBottom: 16 });
    expect(screen.getByText("Subtotal")).toHaveStyle({ fontSize: 14, color: "#707070" });
    expect(shown("$6.99")).toHaveStyle({ fontSize: 17.5, fontWeight: "700", color: colors.onBackground.light });
    expect(payRowOf("Subtotal, $6.99")).toHaveStyle({ paddingHorizontal: 16, paddingVertical: 14 });
    expect(checkout("Checkout · $6.99")).toHaveStyle({ height: 52, borderRadius: 26, backgroundColor: colors.primary.light });
    expect(checkout()).toBeEnabled();
    expect(screen.getByText("Checkout · $6.99")).toHaveStyle({ fontSize: 14, fontWeight: "600", color: colors.onPrimary.light });
    expect(screen.queryByText(NOTE)).not.toBeOnTheScreen();
    expect(screen.getByTestId("icon:information-circle-outline")).toHaveProp("color", "#707070");
    expect(screen.queryByText(/Discount|Total|Store Credit/)).not.toBeOnTheScreen();
    expect(findDialog()).toBeUndefined();
  });

  test("the ⓘ shows the shipping note in a bubble; a second tap, or a few seconds, hides it", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    jest.useFakeTimers();
    expect(info()).toBeCollapsed();
    await fireEvent.press(info());
    const note = screen.getByText(NOTE);
    expect(note).toHaveStyle({ fontSize: 12.25, color: colors.background.light });
    // It stands on a line with no height along the label's top, so it clears the row whatever its height
    // (a percentage left it over the row on an iPhone, 2026-10-08).
    const bubble = note.parent!;
    expect(bubble).toHaveStyle({ position: "absolute", bottom: 10, backgroundColor: colors.onBackground.light });
    expect(bubble.parent).toHaveStyle({ position: "absolute", top: 0, height: 0 });
    expect(info()).toBeExpanded();
    await fireEvent.press(info());
    expect(screen.queryByText(NOTE)).not.toBeOnTheScreen();
    await fireEvent.press(info());
    expect(screen.getByText(NOTE)).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(5000));
    expect(screen.queryByText(NOTE)).not.toBeOnTheScreen();
  });

  test("the bubble's tip points at the ⓘ, wherever the label's length puts it", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    await fireEvent(info(), "layout", { nativeEvent: { layout: { x: 60, y: 0, width: 21, height: 21 } } });
    await fireEvent.press(info());
    const tip = screen.getByText(NOTE).parent!.children[1];
    expect(tip).toHaveStyle({ left: 65.5, width: 10 });
  });

  test("with a discount, the breakdown: Subtotal, the discount with its code, a hairline, Total with its ⓘ", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discounted} />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Discount (SAVE10)−$5.80Total$52.20Checkout · $52.20");
    expect(screen.getByText("Subtotal")).toHaveStyle({ fontSize: 12.25, color: "#707070" });
    expect(shown("$58.00")).toHaveStyle({ fontSize: 12.25, fontWeight: "600", color: colors.onBackground.light });
    expect(screen.getByText("Discount (SAVE10)")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("−$5.80")).toHaveStyle({ fontSize: 12.25, fontWeight: "600", color: "#111111" });
    expect(payRowOf("Total, $52.20")).toHaveStyle({ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#E2E2E2" });
    expect(screen.getByText("Total")).toHaveStyle({ fontSize: 14, color: "#707070" });
    expect(shown("$52.20")).toHaveStyle({ fontSize: 17.5, fontWeight: "700" });
    expect(info()).toBeOnTheScreen();
  });

  test("store credit has its own row in the brand colour; with a discount too, both come off", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.credited} />);
    expect(bar()).toHaveTextContent("Subtotal$49.00Store Credit−$20.00Total$29.00Checkout · $29.00");
    expect(screen.getByText("−$20.00")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByLabelText("Store Credit, −$20.00")).toHaveProp("accessible", true);
    await renderTile(<CartSummaryBar01 {...fixtures.discountAndCredit} />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Discount (SAVE10)−$5.80Store Credit−$20.00Total$32.20Checkout · $32.20");
  });

  test("a screen reader reads each line as one element, and the ⓘ by its note", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discounted} />);
    for (const name of ["Subtotal, $58.00", "Discount (SAVE10), −$5.80"]) {
      expect(screen.getByLabelText(name)).toHaveProp("accessible", true);
    }
    expect(screen.getByLabelText("Total, $52.20")).toBeOnTheScreen();
    expect(shown("$52.20")).toHaveProp("accessibilityElementsHidden", true);
    expect(insideAnotherControl(info())).toBe(false);
    await renderTile(<CartSummaryBar01 {...fixtures.subtotalOnly} />);
    expect(screen.getByLabelText("Subtotal, $6.99")).toBeOnTheScreen();
  });

  test("a discount with no code says just Discount; several codes are listed", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discountedNoCode} />);
    expect(screen.getByText("Discount")).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.twoCodes} />);
    expect(screen.getByText("Discount (SAVE10, VIP)")).toBeOnTheScreen();
    expect(screen.getByText("−$11.60")).toBeOnTheScreen();
  });

  test("something off without a total, or a total with nothing off, shows the subtotal alone", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discountWithoutTotal} />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Checkout · $58.00");
    expect(screen.queryByText(/Discount|Total/)).not.toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.creditWithoutTotal} />);
    expect(screen.queryByText("Store Credit")).not.toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithoutDiscount} />);
    notShown("$52.20");
    expect(shown("$58.00")).toHaveStyle({ fontSize: 17.5 });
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
    expect(screen.queryByText(/^Checkout/)).not.toBeOnTheScreen();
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

  test("the PM can hide the ⓘ and its note, and the amount on the button", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.footnoteHidden} />);
    expect(screen.queryByRole("button", { name: NOTE })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:information-circle-outline")).not.toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.amountOffTheButton} />);
    expect(checkout("Checkout")).toHaveTextContent("Checkout");
  });

  test("leaves the screen's bottom inset under the bar, and 16 at least", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.withBottomInset} />);
    expect(bar()).toHaveStyle({ paddingBottom: 34 });
  });

  test("hidden, the bar goes; its dialog still opens", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CartSummaryBar01 {...fixtures.expiredWhileHidden} />);
    expect(screen.queryByRole("button", { name: /^Checkout/ })).not.toBeOnTheScreen();
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toBeOnTheScreen();
  });

  test("the expired-items dialog, as production's: a clock, the title, the message and one Got it", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.expired} />);
    const opened = dialog();
    const title = opened.getByRole("header", { name: "Expired items in your cart" });
    expect(title).toHaveStyle({ fontSize: 17.5, fontWeight: "700", color: colors.onBackground.light });
    expect(opened.getByText(EXPIRED_MESSAGE)).toHaveStyle({ fontSize: 14, color: "#707070", textAlign: "center" });
    const icon = opened.getByTestId("icon:time-outline");
    expect(icon).toHaveProp("size", 26);
    expect(icon).toHaveProp("color", colors.primary.light);
    expect(icon.parent).toHaveStyle({ backgroundColor: "#E2E2E2", width: 56, height: 56 });
    expect(opened.getByRole("button", { name: "Got it" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(opened.queryByRole("button", { name: "Cancel" })).not.toBeOnTheScreen();
    expect(title.parent).toHaveStyle({ backgroundColor: "#FFFFFF", borderRadius: 16 });
    expect(sheetBackdrop("expired-dialog-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
  });

  test("the dialog's title, message and Got it's words take the PM's colours; unset, the theme's onBackground, grey and the words that read on the button's fill (§6.2 rule 17)", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.ownTextColors} />);
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toHaveStyle({ color: "#101010" });
    expect(dialog().getByText(EXPIRED_MESSAGE)).toHaveStyle({ color: "#202020" });
    expect(dialog().getByText("Got it")).toHaveStyle({ color: "#303030" });
    await renderTile(<CartSummaryBar01 {...fixtures.expired} />);
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toHaveStyle({ color: colors.onBackground.light });
    expect(dialog().getByText(EXPIRED_MESSAGE)).toHaveStyle({ color: "#707070" });
    expect(dialog().getByText("Got it")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("Got it, a tap on the backdrop and Android's back each ask the screen to close it; a tap on the panel doesn't", async () => {
    const onCloseExpired = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.expired} onCloseExpired={onCloseExpired} />);
    await user.press(dialog().getByText(EXPIRED_MESSAGE));
    expect(onCloseExpired).not.toHaveBeenCalled();
    await user.press(dialog().getByRole("button", { name: "Got it" }));
    expect(onCloseExpired).toHaveBeenCalledTimes(1);
    await user.press(sheetBackdrop("expired-dialog-backdrop"));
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

  test("screen readers reach Got it on its own, the only Got it: the backdrop is no button to them, and a tap on it still closes the dialog", async () => {
    const onCloseExpired = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.expired} onCloseExpired={onCloseExpired} />);
    expect(insideAnotherControl(dialog().getByRole("button", { name: "Got it" }))).toBe(false);
    expect(screen.getAllByRole("button", { name: "Got it", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("expired-dialog-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    await user.press(backdrop);
    expect(onCloseExpired).toHaveBeenCalledTimes(1);
  });

  test("Items You Won uses it with its own words, the sum of the bids as its subtotal", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.itemsYouWon} />);
    expect(screen.getByLabelText("Total Bids, $85.00")).toBeOnTheScreen();
    expect(checkout("Pay for My Wins · $85.00")).toHaveTextContent("Pay for My Wins · $85.00");
  });

  test("the PM's words replace every word, on screen and to screen readers", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.relabelled} checkingOut expiredVisible />);
    expect(screen.getByLabelText("Items, $58.00")).toBeOnTheScreen();
    expect(screen.getByLabelText("Codes used: SAVE10, minus $5.80")).toBeOnTheScreen();
    expect(screen.getByLabelText("Wallet, minus $10.00")).toBeOnTheScreen();
    expect(screen.getByLabelText("To pay, $52.20")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pay now · $52.20" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Getting checkout ready" })).toBeOnTheScreen();
    expect(info("Delivery is added next")).toBeOnTheScreen();
    expect(dialog().getByRole("header", { name: "Some holds ran out" })).toBeOnTheScreen();
    expect(dialog().getByText("Add those items again to hold them.")).toBeOnTheScreen();
    expect(dialog().getByRole("button", { name: "OK" })).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.relabelledNoCode} />);
    expect(screen.getByText("Savings")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets the defaults back: no blank line, button, note or dialog", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.wordsCleared} expiredVisible />);
    expect(bar()).toHaveTextContent("Subtotal$58.00Discount (SAVE10)−$5.80Total$52.20Checkout · $52.20");
    expect(info()).toBeOnTheScreen();
    expect(dialog().getByRole("header", { name: "Expired items in your cart" })).toBeOnTheScreen();
    expect(dialog().getByText(EXPIRED_MESSAGE)).toBeOnTheScreen();
    expect(dialog().getByRole("button", { name: "Got it" })).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.wordsCleared} amounts={amountsOf({ ...figures.wordsCleared, credit: "$1.00", discountCodes: [] })} checkingOut />);
    expect(screen.getByText("Discount")).toBeOnTheScreen();
    expect(screen.getByText("Store Credit")).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Opening checkout" })).toBeOnTheScreen();
  });

  test("the PM can colour and size every part", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.pmLook} expiredVisible />);
    expect(bar()).toHaveStyle({ backgroundColor: "#111111", borderTopColor: "#222222" });
    expect(payRowOf("Total, $52.20")).toHaveStyle({ borderTopColor: "#222222" });
    expect(screen.getByText("Subtotal")).toHaveStyle({ color: "#333333" });
    expect(shown("$52.20")).toHaveStyle({ color: "#444444", fontSize: 20 });
    expect(screen.getByText("−$5.80")).toHaveStyle({ color: "#555555" });
    expect(screen.getByText("−$1.00")).toHaveStyle({ color: "#BBBBBB" });
    expect(screen.getByTestId("icon:information-circle-outline")).toHaveProp("color", "#666666");
    await fireEvent.press(info());
    expect(screen.getByText(NOTE)).toHaveStyle({ color: "#DDDDDD" });
    expect(screen.getByText(NOTE).parent).toHaveStyle({ backgroundColor: "#CCCCCC" });
    expect(checkout()).toHaveStyle({ backgroundColor: "#777777", borderRadius: 8, height: 48 });
    expect(screen.getByText("Checkout · $52.20")).toHaveStyle({ color: "#888888", fontSize: 16 });
    const header = dialog().getByRole("header", { name: "Expired items in your cart" });
    expect(header.parent).toHaveStyle({ backgroundColor: "#999999" });
    expect(dialog().getByRole("button", { name: "Got it" })).toHaveStyle({ backgroundColor: "#AAAAAA" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.themeColours} />);
    expect(bar()).toHaveStyle({ backgroundColor: colors.primary.light, borderTopColor: colors.accent.light });
    expect(screen.getByText("Subtotal")).toHaveStyle({ color: colors.onPrimary.light });
    expect(shown("$52.20")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("−$5.80")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText("−$1.00")).toHaveStyle({ color: colors.onAccent.light });
    expect(screen.getByTestId("icon:information-circle-outline")).toHaveProp("color", colors.onPrimary.light);
    await fireEvent.press(info());
    expect(screen.getByText(NOTE)).toHaveStyle({ color: colors.onAccent.light });
    expect(screen.getByText(NOTE).parent).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(checkout()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("Checkout · $52.20")).toHaveStyle({ color: colors.onBackground.light });
    const header = dialog().getByRole("header", { name: "Expired items in your cart" });
    expect(header).toHaveStyle({ color: colors.primary.light });
    expect(header.parent).toHaveStyle({ backgroundColor: colors.background.light });
    expect(dialog().getByText(EXPIRED_MESSAGE)).toHaveStyle({ color: colors.onBackground.light });
    expect(dialog().getByRole("button", { name: "Got it" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(dialog().getByText("Got it")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.badColours} />);
    expect(bar()).toHaveStyle({ backgroundColor: colors.background.light, borderTopColor: "#E2E2E2" });
    expect(payRowOf("Total, $52.20")).toHaveStyle({ borderTopColor: "#E2E2E2" });
    expect(screen.getByText("Subtotal")).toHaveStyle({ color: "#707070" });
    expect(shown("$52.20")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("−$5.80")).toHaveStyle({ color: "#111111" });
    expect(screen.getByText("−$1.00")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:information-circle-outline")).toHaveProp("color", "#707070");
    await fireEvent.press(info());
    expect(screen.getByText(NOTE)).toHaveStyle({ color: colors.background.light });
    expect(screen.getByText(NOTE).parent).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(checkout()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Checkout · $52.20")).toHaveStyle({ color: colors.onPrimary.light });
    const header = dialog().getByRole("header", { name: "Expired items in your cart" });
    expect(header).toHaveStyle({ color: colors.onBackground.light });
    expect(header.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(dialog().getByText(EXPIRED_MESSAGE)).toHaveStyle({ color: "#707070" });
    expect(dialog().getByTestId("icon:time-outline")).toHaveProp("color", colors.primary.light);
    expect(dialog().getByRole("button", { name: "Got it" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(dialog().getByText("Got it")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish still draws the bar, with its own sizes and words for what it got wrong", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.badLiveLayerValues} />);
    expect(checkout()).toHaveStyle({ height: 60, borderRadius: 26 });
    expect(checkout()).toHaveTextContent("Checkout · $6.99");
    expect(bar()).toHaveStyle({ paddingBottom: 16 });
    expect(info()).toBeOnTheScreen();
    expect(shown("$6.99")).toBeOnTheScreen();
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discounted} expiredVisible />);
    await fireEvent.press(info());
    expect(textsDrawn().length).toBeGreaterThanOrEqual(11);
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderTile(<CartSummaryBar01 {...fixtures.discounted} expiredVisible />);
      await fireEvent.press(info());
      for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});

/** The Bill Details sheet's window, while it's open (the expired dialog stays closed in these tests). */
const sheet = () => {
  const window = findDialog();
  if (!window) throw new Error("the sheet isn't open");
  return within(window);
};
const detailsLink = (name = "View details") => screen.getByRole("button", { name });

describe("CartSummaryBar01, the total with details", () => {
  test("Bill Details is white over a light wash, its lines light grey; a bad publish of the link's colour draws the theme's primary", async () => {
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithDetailsBadColour} />);
    expect(screen.getByText("View details")).toHaveStyle({ color: colors.primary.light });
    await user.press(detailsLink());
    const opened = sheet();
    const header = opened.getByRole("header", { name: "Bill Details" }).parent;
    expect(header).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(header?.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(sheetBackdrop("bill-details-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
  });

  test("the total over View details at the left; the amount to pay at the right, the subtotal struck under it", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithDetails} />);
    expect(screen.getByText("Total")).toHaveStyle({ fontSize: 14, fontWeight: "700", color: "#707070" });
    expect(screen.getByLabelText("Total, $32.20")).toBeOnTheScreen();
    expect(screen.getByText("View details")).toHaveStyle({ fontSize: 12.25, color: colors.primary.light });
    expect(detailsLink()).toContainElement(screen.getByText("View details"));
    expect(shown("$32.20")).toHaveStyle({ fontSize: 17.5, fontWeight: "700", color: colors.onBackground.light });
    const struck = shown("$58.00");
    expect(struck).toHaveStyle({ textDecorationLine: "line-through", fontSize: 11, color: "#707070" });
    expect(struck).toHaveProp("accessibilityElementsHidden", true);
    expect(struck.parent).toHaveStyle({ alignItems: "flex-end" });
    // The lines are in the sheet, not on the bar.
    expect(screen.queryByText(/Subtotal|Discount|Store Credit/)).not.toBeOnTheScreen();
    expect(info()).toBeOnTheScreen();
    expect(checkout("Checkout · $32.20")).toBeOnTheScreen();
    expect(findDialog()).toBeUndefined();
  });

  test("View details opens Bill Details: the bar's lines and Total Payable in bold; ✕, the backdrop and Android's back close it", async () => {
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithDetails} />);
    await user.press(detailsLink());
    const opened = sheet();
    expect(opened.getByRole("header", { name: "Bill Details" })).toHaveStyle({ fontWeight: "700", color: colors.onBackground.light });
    for (const line of ["Subtotal, $58.00", "Discount (SAVE10), −$5.80", "Store Credit, −$20.00", "Total Payable, $32.20"]) {
      expect(opened.getByLabelText(line)).toHaveProp("accessible", true);
    }
    expect(opened.getByText("−$5.80")).toHaveStyle({ color: "#111111" });
    expect(opened.getByText("Total Payable")).toHaveStyle({ fontSize: 14, fontWeight: "700", color: colors.onBackground.light });
    expect(opened.getByText("$32.20")).toHaveStyle({ fontWeight: "700" });
    expect(opened.queryByLabelText(/^Total, /)).not.toBeOnTheScreen();
    expect(insideAnotherControl(opened.getByRole("button", { name: "Close bill details" }))).toBe(false);
    await user.press(opened.getByRole("button", { name: "Close bill details" }));
    expect(findDialog()).toBeUndefined();
    await user.press(detailsLink());
    expect(screen.getAllByRole("button", { name: "Close bill details", includeHiddenElements: true })).toHaveLength(1);
    expect(hiddenFromScreenReaders(sheetBackdrop("bill-details-sheet-backdrop"))).toBe(true);
    await user.press(sheetBackdrop("bill-details-sheet-backdrop"));
    expect(findDialog()).toBeUndefined();
    await user.press(detailsLink());
    const window = findDialog();
    if (!window) throw new Error("the sheet isn't open");
    await fireEvent(window, "requestClose");
    expect(findDialog()).toBeUndefined();
  });

  test("with nothing off: the subtotal is the amount to pay, nothing struck; the sheet has the subtotal and Total Payable", async () => {
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithDetailsNothingOff} />);
    expect(screen.getByLabelText("Total, $6.99")).toBeOnTheScreen();
    expect(screen.getAllByText("$6.99", { includeHiddenElements: true })).toHaveLength(1);
    await user.press(detailsLink());
    expect(sheet().getByLabelText("Subtotal, $6.99")).toBeOnTheScreen();
    expect(sheet().getByLabelText("Total Payable, $6.99")).toBeOnTheScreen();
    expect(sheet().queryByText(/Discount|Store Credit/)).not.toBeOnTheScreen();
  });

  test("the PM's words and link colour; the struck subtotal can be turned off", async () => {
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.totalWithDetailsRestyled} />);
    expect(screen.getByText("See the bill")).toHaveStyle({ color: colors.accent.light });
    notShown("$58.00");
    await user.press(detailsLink("See the bill"));
    expect(sheet().getByRole("header", { name: "Your bill" })).toBeOnTheScreen();
    expect(sheet().getByLabelText("To pay now, $52.20")).toBeOnTheScreen();
    await user.press(sheet().getByRole("button", { name: "Close the bill" }));
    expect(findDialog()).toBeUndefined();
  });

  test("hidden, the bar takes its sheet with it; shown again, the sheet stays closed", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderTile(<CartSummaryBar01 {...fixtures.totalWithDetails} />);
    await user.press(detailsLink());
    expect(findDialog()).toBeDefined();
    await rerender(<CartSummaryBar01 {...fixtures.totalWithDetails} hidden />);
    expect(drawnByTile()).toHaveLength(0);
    await rerender(<CartSummaryBar01 {...fixtures.totalWithDetails} />);
    expect(findDialog()).toBeUndefined();
    expect(detailsLink()).toBeOnTheScreen();
  });

  test("off by default: the lines on the bar, no link, nothing struck", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.discountAndCredit} />);
    expect(screen.queryByRole("button", { name: "View details" })).not.toBeOnTheScreen();
    expect(shown("$58.00")).not.toHaveStyle({ textDecorationLine: "line-through" });
    expect(screen.getByLabelText("Subtotal, $58.00")).toBeOnTheScreen();
    expect(screen.getByLabelText("Total, $32.20")).toBeOnTheScreen();
  });
});

describe("CartSummaryBar01, checkout held back", () => {
  test("held back: the button is off and dimmed, and the PM's words say why under it, as an alert", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    const onCheckout = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CartSummaryBar01 {...fixtures.blocked} onCheckout={onCheckout} />);
    expect(checkout()).toBeDisabled();
    expect(checkout()).toHaveStyle({ opacity: 0.6, backgroundColor: colors.primary.light });
    await user.press(checkout());
    expect(onCheckout).not.toHaveBeenCalled();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Please customize your items to checkout");
    expect(alert).toHaveStyle({ color: "#B3261E", textAlign: "center", marginTop: 8, fontSize: 14 });
    expect(alert).toHaveProp("accessibilityLiveRegion", "polite");
    expect(alert.parent).toContainElement(checkout());
    expect(announce).toHaveBeenCalledWith("Please customize your items to checkout");
  });

  test("the PM's colours for the button while it's off, undimmed; with only the fill set, the words keep theirs", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.blockedPmColors} />);
    expect(checkout()).toHaveStyle({ backgroundColor: "#E0E0E0" });
    expect(checkout()).not.toHaveStyle({ opacity: 0.6 });
    expect(screen.getByText("Checkout · $6.99")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("alert")).toHaveStyle({ color: colors.accent.light });
    await renderTile(<CartSummaryBar01 {...fixtures.disabledPmFill} />);
    expect(checkout()).toBeDisabled();
    expect(checkout()).toHaveStyle({ backgroundColor: "#E0E0E0" });
    expect(checkout()).not.toHaveStyle({ opacity: 0.6 });
    expect(screen.getByText("Checkout · $6.99")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish of the button's colours while it's off counts as unset: its own colours, dimmed; the words red", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.blockedBadColours} />);
    expect(checkout()).toHaveStyle({ opacity: 0.6, backgroundColor: colors.primary.light });
    expect(screen.getByText("Checkout · $6.99")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("alert")).toHaveStyle({ color: "#B3261E" });
  });

  test("held back without words is just off; words while nothing is held back show nothing", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.blockedWithoutMessage} />);
    expect(checkout()).toBeDisabled();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.messageWithoutBlock} />);
    expect(checkout()).toBeEnabled();
    expect(checkout()).not.toHaveStyle({ opacity: 0.6 });
    expect(screen.queryByText("Please customize your items to checkout")).not.toBeOnTheScreen();
  });

  test("{count} in the subtotal's words is how many items; without a count, the default words", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.itemCount} />);
    expect(screen.getByLabelText("3 Items: Total (excluding delivery), $85.00")).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 {...fixtures.countUnknown} />);
    expect(screen.getByLabelText("Subtotal, $85.00")).toBeOnTheScreen();
    expect(screen.queryByText(/\{count\}/)).not.toBeOnTheScreen();
  });

  test("a bad publish: an unknown layout is the rows, words that aren't words are none, a count that isn't a number the default words", async () => {
    await renderTile(<CartSummaryBar01 {...fixtures.badLayoutValues} />);
    expect(screen.queryByRole("button", { name: "View details" })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Subtotal, $58.00")).toBeOnTheScreen();
    expect(screen.getByLabelText("Total, $52.20")).toBeOnTheScreen();
    expect(checkout()).toBeDisabled();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });
});

// Lifted from a fleet app's fork (WsCartSummaryBar01, whiskey-skies-app 54e1806). Behaviour only: every word below is
// the test's own, passed as a word prop, so no case asserts the tile's copy, an amount through a template, or a style.
describe("CartSummaryBar01, coverage slot", () => {
  const amounts = amountsOf({ subtotal: "$49.95" });
  const usd = (amount: string) => ({ amount, currencyCode: "USD" as const });
  const offer = { kind: "bundle" as const, price: usd("2.96") };
  const words = {
    coverageTitle: "Cover row",
    coverageCheckoutLabel: "Pay",
    continueWithoutLabel: "No thanks",
    coverageInfoLabel: "What is this",
    coverageInfoTitle: "Sheet title",
    coverageInfoBody: "Sheet body words",
    coverageInfoCloseLabel: "Done",
    coverageRefusedMessage: "Refused words",
  };
  const covered = () => screen.getByRole("button", { name: /^Pay/ });
  const withoutLink = () => screen.getByRole("button", { name: "No thanks" });

  test("each control runs its own handler, and plain Checkout's never runs under an offer", async () => {
    const onCheckout = jest.fn();
    const onCheckoutWithCoverage = jest.fn();
    const onContinueWithout = jest.fn();
    const onCoverageInfo = jest.fn();
    await renderTile(
      <CartSummaryBar01
        amounts={amounts}
        coverage={offer}
        {...words}
        onCheckout={onCheckout}
        onCheckoutWithCoverage={onCheckoutWithCoverage}
        onContinueWithout={onContinueWithout}
        onCoverageInfo={onCoverageInfo}
      />,
    );
    const user = userEvent.setup();
    await user.press(covered());
    expect(onCheckoutWithCoverage).toHaveBeenCalledTimes(1);
    expect(onContinueWithout).not.toHaveBeenCalled();
    await user.press(withoutLink());
    expect(onContinueWithout).toHaveBeenCalledTimes(1);
    expect(onCoverageInfo).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "What is this" }));
    expect(onCoverageInfo).toHaveBeenCalledTimes(1);
    expect(onCheckoutWithCoverage).toHaveBeenCalledTimes(1);
    expect(onCheckout).not.toHaveBeenCalled();
  });

  test("while checkout opens, both controls are off and the spinner is in the main button", async () => {
    const onCheckoutWithCoverage = jest.fn();
    const onContinueWithout = jest.fn();
    await renderTile(
      <CartSummaryBar01
        amounts={amounts}
        coverage={offer}
        {...words}
        checkingOut
        onCheckoutWithCoverage={onCheckoutWithCoverage}
        onContinueWithout={onContinueWithout}
      />,
    );
    const user = userEvent.setup();
    const main = screen.getByRole("button", { busy: true });
    expect(main).toBeDisabled();
    expect(spinners()).toHaveLength(1);
    expect(main).toContainElement(spinners()[0]);
    expect(withoutLink()).toBeDisabled();
    expect(withoutLink()).not.toContainElement(spinners()[0]);
    await user.press(main);
    await user.press(withoutLink());
    expect(onCheckoutWithCoverage).not.toHaveBeenCalled();
    expect(onContinueWithout).not.toHaveBeenCalled();
  });

  test("the ⓘ is drawn only when the screen gives a handler", async () => {
    await renderTile(<CartSummaryBar01 amounts={amounts} coverage={offer} {...words} />);
    expect(screen.queryByRole("button", { name: "What is this" })).not.toBeOnTheScreen();
    expect(covered()).toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 amounts={amounts} coverage={offer} {...words} onCoverageInfo={jest.fn()} />);
    expect(screen.getAllByRole("button", { name: "What is this" })).toHaveLength(1);
  });

  test("the info sheet opens with coverageInfoVisible; its ✕, its backdrop and Android's back run onCloseCoverageInfo", async () => {
    const onClose = jest.fn();
    await renderTile(<CartSummaryBar01 amounts={amounts} coverage={offer} {...words} />);
    expect(screen.queryByText("Sheet body words")).not.toBeOnTheScreen();
    await renderTile(<CartSummaryBar01 amounts={amounts} coverage={offer} {...words} coverageInfoVisible onCloseCoverageInfo={onClose} />);
    expect(screen.getByText("Sheet body words")).toBeOnTheScreen();
    expect(screen.getByText("Sheet title")).toBeOnTheScreen();
    const user = userEvent.setup();
    await user.press(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await user.press(sheetBackdrop("coverage-info-sheet-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);
    const window = findDialog();
    if (!window) throw new Error("the sheet isn't open");
    await fireEvent(window, "requestClose");
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  test("the info sheet goes with the offer", async () => {
    await renderTile(<CartSummaryBar01 amounts={amounts} coverage={null} {...words} coverageInfoVisible />);
    expect(screen.queryByText("Sheet body words")).not.toBeOnTheScreen();
    expect(findDialog()).toBeUndefined();
  });

  test("a line the store refused: an alert under the button, and both controls stay on", async () => {
    const onCheckoutWithCoverage = jest.fn();
    const onContinueWithout = jest.fn();
    await renderTile(
      <CartSummaryBar01
        amounts={amounts}
        coverage={offer}
        {...words}
        coverageRefused
        onCheckoutWithCoverage={onCheckoutWithCoverage}
        onContinueWithout={onContinueWithout}
      />,
    );
    expect(screen.getByRole("alert")).toBeOnTheScreen();
    expect(covered()).toBeEnabled();
    expect(withoutLink()).toBeEnabled();
    const user = userEvent.setup();
    await user.press(covered());
    await user.press(withoutLink());
    expect(onCheckoutWithCoverage).toHaveBeenCalledTimes(1);
    expect(onContinueWithout).toHaveBeenCalledTimes(1);
  });

  test("without a refusal there is no alert", async () => {
    await renderTile(<CartSummaryBar01 amounts={amounts} coverage={offer} {...words} />);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test.each([
    ["no offer", null],
    ["an offer left out", undefined],
    ["a price that isn't a number", { kind: "bundle" as const, price: usd("NaN") }],
    ["a price that is missing", { kind: "bundle" as const } as unknown as typeof offer],
  ])("%s: the bar is the base's (plain Checkout runs onCheckout; no row, no link, no refusal)", async (_name, coverage) => {
    const onCheckout = jest.fn();
    const onCheckoutWithCoverage = jest.fn();
    await renderTile(
      <CartSummaryBar01
        amounts={amounts}
        coverage={coverage}
        {...words}
        coverageRefused
        coverageInfoVisible
        onCoverageInfo={jest.fn()}
        onCheckout={onCheckout}
        onCheckoutWithCoverage={onCheckoutWithCoverage}
      />,
    );
    expect(screen.queryByRole("button", { name: "No thanks" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "What is this" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Pay/ })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/Cover row/)).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(findDialog()).toBeUndefined();
    await userEvent.setup().press(checkout());
    expect(onCheckout).toHaveBeenCalledTimes(1);
    expect(onCheckoutWithCoverage).not.toHaveBeenCalled();
  });
});
