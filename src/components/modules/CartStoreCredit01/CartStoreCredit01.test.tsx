import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, fakeKeyboard, hiddenFromScreenReaders, insideAnotherControl, keyboardRoomPadding, layOutKeyboardRoom, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { fixtures, usd } from "./fixtures";
import CartStoreCredit01, { type CartStoreCredit01Props } from "./index";

const { colors } = THEME;

/** The footer's first row: the first view the tile draws (the sheet's window comes after it). */
const row = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the row isn't drawn");
  return drawn;
};
/** The tinted strip a pre-order line shows: named by the balance and why. */
const strip = (why = "Can't be applied: your cart has a pre-order item") => screen.getByLabelText(`Store Credit, $50.00. ${why}`);

/** The amount sheet's window; undefined while it's closed. */
const findSheet = () =>
  drawnByTile().find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal" && drawn.props.visible !== false);
const sheet = () => {
  const window = findSheet();
  if (!window) throw new Error("the amount sheet isn't open");
  return window;
};

/** Every Text and TextInput drawn, the open sheet's included. */
function textsDrawn(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Text" || element.type === "TextInput" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : textsDrawn(child)))];
}

/** The tile with the screen's two callbacks, which the test watches. */
async function renderCredit(props: CartStoreCredit01Props) {
  const onApply = jest.fn<(amountCents: number) => void>();
  const onRemove = jest.fn<() => void>();
  const view = await renderTile(<CartStoreCredit01 onApply={onApply} onRemove={onRemove} {...props} />);
  const rerender = (next: CartStoreCredit01Props) => view.rerender(<CartStoreCredit01 onApply={onApply} onRemove={onRemove} {...next} />);
  return { onApply, onRemove, rerender };
}

/** Opens the sheet as a shopper does: a tap on Apply. */
async function openSheet(user: ReturnType<typeof userEvent.setup>, label = "Apply") {
  await user.press(screen.getByRole("button", { name: label }));
  return within(sheet());
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("CartStoreCredit01, the panel", () => {
  // Option A, decided 2026-10-08 by the Head of Engineering: the footer's first row, not a card.
  test("ready: the footer's first row, the wallet, \"Store Credit · $50.00 available\" on one line, and Apply ›", async () => {
    await renderCredit(fixtures.ready);
    expect(row()).toHaveStyle({
      backgroundColor: colors.background.light,
      borderTopColor: "#E2E2E2",
      borderTopWidth: 1,
      paddingTop: 4,
      paddingBottom: 4,
      paddingLeft: 16,
      paddingRight: 16,
    });
    expect(row()).not.toHaveStyle({ borderRadius: 12 });
    expect(screen.getByTestId("icon:wallet-outline")).toHaveProp("size", 20);
    const words = screen.getByText("Store Credit · $50.00 available");
    expect(words).toHaveStyle({ fontSize: 14, fontWeight: "600", color: colors.onBackground.light });
    expect(words).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("· $50.00 available")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("$50.00")).toHaveStyle({ fontWeight: "700", color: colors.onBackground.light });
    const apply = screen.getByRole("button", { name: "Apply" });
    expect(apply).toHaveStyle({ minHeight: 44 });
    expect(within(apply).getByText("Apply")).toHaveStyle({ color: colors.primary.light, fontWeight: "600" });
    expect(within(apply).getByTestId("icon:chevron-forward")).toHaveProp("color", colors.primary.light);
  });

  test("a screen reader reads the wallet, label and balance as one element, and Apply as a button of its own", async () => {
    await renderCredit(fixtures.ready);
    const summary = screen.getByLabelText("Store Credit, $50.00 available");
    expect(summary).toHaveProp("accessible", true);
    expect(insideAnotherControl(screen.getByRole("button", { name: "Apply" }))).toBe(false);
  });

  test("loading: a named spinner, and no balance yet", async () => {
    await renderCredit(fixtures.loading);
    const [spinner] = spinners();
    expect(spinner).toHaveProp("accessibilityLabel", "Loading your store credit");
    expect(spinner).toHaveProp("accessibilityRole", "progressbar");
    expect(screen.getByText("Store Credit")).toBeOnTheScreen();
    expect(screen.queryByText(/available/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("nothing to apply: a zero balance shows, with no Apply", async () => {
    await renderCredit(fixtures.nothingToApply);
    expect(screen.getByText("Store Credit · $0.00 available")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("applying: a named spinner in Apply's place", async () => {
    await renderCredit(fixtures.applying);
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    expect(spinners().map((s) => s.props.accessibilityLabel)).toEqual(["Applying your store credit"]);
  });

  test("applied: \"Store Credit · −$20.00 applied\" in the brand colour, and Remove calls the screen", async () => {
    const user = userEvent.setup();
    const { onRemove } = await renderCredit(fixtures.applied);
    expect(screen.getByText("· −$20.00 applied")).toHaveStyle({ fontWeight: "600", color: colors.primary.light });
    expect(screen.getByTestId("icon:wallet-outline")).toHaveProp("color", colors.primary.light);
    expect(screen.getByLabelText("Store Credit, −$20.00 applied")).toHaveProp("accessible", true);
    expect(screen.getByText("Remove")).toHaveStyle({ textDecorationLine: "underline" });
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    await user.press(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  test("removing: the amount stays, with a named spinner where Remove was", async () => {
    await renderCredit(fixtures.removing);
    expect(screen.getByText("· −$20.00 applied")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    expect(spinners().map((s) => s.props.accessibilityLabel)).toEqual(["Removing your store credit"]);
  });

  test("Shopify's store credit: the balance and “Use it at checkout”, nothing to press", async () => {
    await renderCredit(fixtures.useAtCheckout);
    expect(screen.getByText("Store Credit · $12.50 available")).toBeOnTheScreen();
    expect(screen.getByText("Use it at checkout")).toHaveStyle({ color: "#707070" });
    expect(screen.queryByRole("button")).toBeNull();
  });

  // "Tinted status strip works well" (2026-10-08, Head of Engineering): no Apply turned off.
  test("a pre-order on the cart: a tinted strip with a lock, the balance and why, and nothing to press", async () => {
    await renderCredit(fixtures.preOrder);
    expect(strip()).toHaveProp("accessible", true);
    expect(strip()).toHaveStyle({ backgroundColor: "#E2E2E2", borderRadius: 12 });
    expect(screen.getByTestId("icon:lock-closed-outline")).toHaveProp("color", colors.primary.light);
    expect(screen.getByText("Store Credit · $50.00")).toHaveStyle({ fontWeight: "600", color: colors.onBackground.light });
    expect(screen.getByText("Can't be applied: your cart has a pre-order item")).toHaveStyle({ color: colors.onBackground.light, fontSize: 12.25 });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByTestId("icon:wallet-outline")).toBeNull();
    expect(findSheet()).toBeUndefined();
  });

  test("the balance couldn't be read: the error in its place, as an alert, and nothing to press", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    await renderCredit(fixtures.couldNotLoad);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("No connection. Check your network and try again.");
    expect(alert).toHaveStyle({ color: "#B3261E" });
    expect(alert).toHaveProp("accessibilityLiveRegion", "polite");
    expect(screen.queryByRole("button")).toBeNull();
    expect(announce).toHaveBeenCalledWith("No connection. Check your network and try again.");
  });

  test("an Apply that failed: the error under the row while the sheet is closed", async () => {
    await renderCredit(fixtures.applyFailed);
    expect(screen.getByRole("alert")).toHaveTextContent("That is more than your available credit.");
    expect(screen.getByRole("button", { name: "Apply" })).toBeEnabled();
  });

  test("only a balance (no Apply wired): the balance, nothing to press", async () => {
    await renderTile(<CartStoreCredit01 {...fixtures.balanceOnly} />);
    expect(screen.getByText("Store Credit · $12.50 available")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("with no balance, or hidden, nothing renders", async () => {
    await renderCredit(fixtures.noBalance);
    expect(drawnByTile()).toHaveLength(0);
    await renderCredit(fixtures.emptyBalance);
    expect(drawnByTile()).toHaveLength(0);
    await renderCredit(fixtures.hidden);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("sdk-shopify's `hidden` status (signed out, or no store credit in this app) draws nothing, whatever the balance", async () => {
    await renderCredit({ ...fixtures.ready, status: "hidden" });
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("CartStoreCredit01, the amount sheet", () => {
  test("Apply opens it: the title, the balance, the amount prefilled, the note and Apply to Cart", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("header")).toHaveTextContent("Apply Store Credit");
    expect(amountSheet.getByText("Available: $50.00")).toBeOnTheScreen();
    expect(amountSheet.getByText("$")).toBeOnTheScreen();
    const field = amountSheet.getByLabelText("Amount to apply");
    expect(field).toHaveProp("value", "20.00");
    expect(field).toHaveProp("keyboardType", "decimal-pad");
    expect(amountSheet.getByText("Only what your order uses comes off your balance.")).toBeOnTheScreen();
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toBeEnabled();
  });

  test("Apply to Cart sends the prefilled amount, in cents", async () => {
    const user = userEvent.setup();
    const { onApply } = await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    await user.press(amountSheet.getByRole("button", { name: "Apply to Cart" }));
    expect(onApply).toHaveBeenCalledWith(2000);
  });

  test.each([
    ["1500", 150000],
    ["1,500", 150000],
    ["1500.5", 150050],
    ["$1,500.00", 150000],
    ["  25 ", 2500],
    ["12,50", 1250],
  ])("an amount however it's written (%j) turns Apply to Cart on and goes to the screen in cents", async (typed, sent) => {
    const user = userEvent.setup();
    const { onApply } = await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), typed);
    expect(amountSheet.queryByText("Enter an amount, like 25.00")).toBeNull();
    await user.press(amountSheet.getByRole("button", { name: "Apply to Cart" }));
    expect(onApply).toHaveBeenCalledWith(sent);
  });

  test.each(["abc", "12abc", "-5", "0", "0.00", "1.2.3", "$"])(
    "what isn't an amount (%j) turns Apply to Cart off and says what to type",
    async (typed) => {
      const user = userEvent.setup();
      const { onApply } = await renderCredit(fixtures.ready);
      const amountSheet = await openSheet(user);
      await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), typed);
      expect(amountSheet.getByText("Enter an amount, like 25.00")).toHaveStyle({ color: "#B3261E" });
      const button = amountSheet.getByRole("button", { name: "Apply to Cart" });
      expect(button).toBeDisabled();
      await user.press(button);
      expect(onApply).not.toHaveBeenCalled();
    },
  );

  test("there is no upper limit: more than the balance goes to the screen, which the service answers", async () => {
    const user = userEvent.setup();
    const { onApply } = await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "999");
    await user.press(amountSheet.getByRole("button", { name: "Apply to Cart" }));
    expect(onApply).toHaveBeenCalledWith(99900);
  });

  test("the field clears when tapped (ENG-598), and gets the prefilled amount back if left empty", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    const field = amountSheet.getByLabelText("Amount to apply");
    await fireEvent(field, "focus");
    expect(field).toHaveProp("value", "");
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toBeDisabled();
    await fireEvent(field, "blur");
    expect(field).toHaveProp("value", "20.00");
  });

  test("while applying: the button is a named spinner, the field is locked, and nothing closes the sheet", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderCredit(fixtures.ready);
    await openSheet(user);
    await rerender(fixtures.applying);
    const amountSheet = within(sheet());
    expect(amountSheet.queryByRole("button", { name: "Apply to Cart" })).toBeNull();
    expect(spinners().map((s) => s.props.accessibilityLabel)).toContain("Applying your store credit");
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("editable", false);
    await user.press(sheetBackdrop("store-credit-sheet-backdrop"));
    await fireEvent(sheet(), "requestClose");
    expect(findSheet()).toBeDefined();
  });

  test("once the credit is on the cart, the sheet closes", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderCredit(fixtures.ready);
    await openSheet(user);
    await rerender(fixtures.applying);
    await rerender(fixtures.applied);
    expect(findSheet()).toBeUndefined();
    expect(screen.getByText("· −$20.00 applied")).toBeOnTheScreen();
  });

  test("an Apply that failed: the sheet stays open with the error and the amount, for another try", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const { rerender } = await renderCredit(fixtures.ready);
    let amountSheet = await openSheet(user);
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "999");
    await user.press(amountSheet.getByRole("button", { name: "Apply to Cart" }));
    await rerender(fixtures.applying);
    await rerender(fixtures.applyFailed);
    amountSheet = within(sheet());
    expect(amountSheet.getByRole("alert")).toHaveTextContent("That is more than your available credit.");
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("value", "999");
    expect(announce).toHaveBeenCalledWith("That is more than your available credit.");
  });

  test("an error from before this opening isn't shown in the sheet; it stays under the row until then", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.applyFailed);
    expect(screen.getByRole("alert")).toBeOnTheScreen();
    const amountSheet = await openSheet(user);
    expect(amountSheet.queryByRole("alert")).toBeNull();
  });

  test("the close button, a tap on the backdrop and Android's back close it without applying", async () => {
    const user = userEvent.setup();
    const { onApply } = await renderCredit(fixtures.ready);
    await openSheet(user);
    await user.press(within(sheet()).getByRole("button", { name: "Close" }));
    expect(findSheet()).toBeUndefined();
    await openSheet(user);
    await user.press(sheetBackdrop("store-credit-sheet-backdrop"));
    expect(findSheet()).toBeUndefined();
    await openSheet(user);
    await fireEvent(sheet(), "requestClose");
    expect(findSheet()).toBeUndefined();
    expect(onApply).not.toHaveBeenCalled();
  });

  test("the sheet's Close is the only Close a screen reader finds: the backdrop is no button to it, and a tap on it still closes the sheet", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    await openSheet(user);
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("store-credit-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    await user.press(backdrop);
    expect(findSheet()).toBeUndefined();
  });

  test("every opening starts from the prefilled amount as it is then", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderCredit(fixtures.ready);
    let amountSheet = await openSheet(user);
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "7");
    await user.press(amountSheet.getByRole("button", { name: "Close" }));
    await rerender({ ...fixtures.ready, suggestedAmount: usd("35.00") });
    amountSheet = await openSheet(user);
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("value", "35.00");
  });
});

describe("CartStoreCredit01, the PM's fields", () => {
  test("shows the PM's words, with {balance} and {amount} filled in", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.pmWords);
    expect(screen.getByLabelText("Your Credit, You have $50.00")).toBeOnTheScreen();
    const amountSheet = await openSheet(user, "Use");
    expect(amountSheet.getByRole("header")).toHaveTextContent("Use Your Credit");
    expect(amountSheet.getByText("You have $50.00")).toBeOnTheScreen();
    expect(amountSheet.getByLabelText("How much?")).toBeOnTheScreen();
    expect(amountSheet.getByText("We only take what you spend.")).toBeOnTheScreen();
    expect(amountSheet.getByRole("button", { name: "Use Credit" })).toBeOnTheScreen();
    await renderCredit(fixtures.pmWordsApplied);
    expect(screen.getByText("· $20.00 off")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Take off" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default: no blank button, title or label", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.labelsCleared);
    expect(screen.getByLabelText("Store Credit, $50.00 available")).toBeOnTheScreen();
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("header")).toHaveTextContent("Apply Store Credit");
    expect(amountSheet.getByText("Available: $50.00")).toBeOnTheScreen();
    expect(amountSheet.getByLabelText("Amount to apply")).toBeOnTheScreen();
    expect(amountSheet.getByText("Only what your order uses comes off your balance.")).toBeOnTheScreen();
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toBeOnTheScreen();
    expect(amountSheet.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "abc");
    expect(amountSheet.getByText("Enter an amount, like 25.00")).toBeOnTheScreen();
    await renderCredit({ ...fixtures.labelsCleared, status: "applied", applied: usd("20.00") });
    expect(screen.getByText("· −$20.00 applied")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove" })).toBeOnTheScreen();
    await renderCredit({ ...fixtures.labelsCleared, status: "atCheckout" });
    expect(screen.getByText("Use it at checkout")).toBeOnTheScreen();
    await renderCredit({ ...fixtures.labelsCleared, status: "loading", balance: null });
    expect(spinners()[0]).toHaveProp("accessibilityLabel", "Loading your store credit");
  });

  test("the PM can pick the icon, colours, fonts, corners and spacing, the sheet's included", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.pmLook);
    expect(row()).toHaveStyle({ backgroundColor: "#111111", borderTopColor: "#222222", marginTop: 8, marginBottom: 0, paddingLeft: 16 });
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("color", "#333333");
    expect(screen.getByText("Store Credit · $50.00 available")).toHaveStyle({ color: "#333333", fontSize: 16 });
    expect(screen.getByText("$50.00")).toHaveStyle({ color: "#444444", fontSize: 14 });
    expect(screen.getByText("Apply")).toHaveStyle({ color: "#555555" });
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toHaveStyle({ backgroundColor: "#555555" });
    expect(amountSheet.getByText("Apply to Cart")).toHaveStyle({ color: "#666666" });
    expect(amountSheet.getByText("Only what your order uses comes off your balance.")).toHaveStyle({ color: "#777777" });
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "abc");
    expect(amountSheet.getByText("Enter an amount, like 25.00")).toHaveStyle({ color: "#888888" });
  });

  test("the pre-order strip takes the PM's corners and colours", async () => {
    await renderCredit(fixtures.preOrderLook);
    expect(strip("Not with a pre-order.")).toHaveStyle({ backgroundColor: "#BBBBBB", borderRadius: 20 });
    expect(screen.getByTestId("icon:lock-closed-outline")).toHaveProp("color", "#555555");
    expect(screen.getByText("Not with a pre-order.")).toHaveStyle({ color: "#333333" });
  });

  test("the PM's colours can be the theme's: the six names, the sheet's included", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.themeColours);
    expect(row()).toHaveStyle({ backgroundColor: colors.primary.light, borderTopColor: colors.accent.light });
    expect(screen.getByText("Store Credit · $50.00 available")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("$50.00")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Apply")).toHaveStyle({ color: colors.accent.light });
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("header")).toHaveStyle({ color: colors.onPrimary.light });
    expect(amountSheet.getByRole("header").parent?.parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("placeholderTextColor", colors.onPrimary.light);
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(amountSheet.getByText("Apply to Cart")).toHaveStyle({ color: colors.onAccent.light });
    expect(amountSheet.getByText("Only what your order uses comes off your balance.")).toHaveStyle({ color: colors.onPrimary.light });
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "abc");
    expect(amountSheet.getByText("Enter an amount, like 25.00")).toHaveStyle({ color: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.badColours);
    expect(row()).toHaveStyle({ backgroundColor: colors.background.light, borderTopColor: "#E2E2E2" });
    expect(screen.getByText("Store Credit · $50.00 available")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("· $50.00 available")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("$50.00")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Apply")).toHaveStyle({ color: colors.primary.light });
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("header")).toHaveStyle({ color: colors.onBackground.light });
    expect(amountSheet.getByRole("header").parent?.parent).toHaveStyle({ backgroundColor: colors.background.light });
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("placeholderTextColor", "#D4D4D4");
    expect(amountSheet.getByLabelText("Amount to apply").parent).toHaveStyle({ borderColor: "#E2E2E2" });
    expect(sheetBackdrop("store-credit-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
    expect(amountSheet.getByRole("button", { name: "Close" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(amountSheet.getByText("Apply to Cart")).toHaveStyle({ color: colors.onPrimary.light });
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "abc");
    expect(amountSheet.getByText("Enter an amount, like 25.00")).toHaveStyle({ color: "#B3261E" });
    expect(amountSheet.getByLabelText("Amount to apply").parent).toHaveStyle({ borderColor: "#B3261E" });
    await renderCredit(fixtures.preOrderInBadColours);
    expect(strip("Not with a pre-order.")).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByTestId("icon:lock-closed-outline")).toHaveProp("color", colors.primary.light);
    expect(screen.getByText("Not with a pre-order.")).toHaveStyle({ color: colors.onBackground.light });
  });

  test("a bad publish still draws the row: its own corners, icon, label, state and spacing for what it got wrong", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.badLiveLayerValues);
    expect(row()).toHaveStyle({ paddingTop: 4, paddingLeft: 16, marginTop: 6 });
    expect(row()).not.toHaveStyle({ marginLeft: -4 });
    expect(screen.getByTestId("icon:wallet-outline")).toBeOnTheScreen();
    expect(screen.getByText("Store Credit · $50.00 available")).toBeOnTheScreen();
    const amountSheet = await openSheet(user, "Apply");
    expect(amountSheet.getByRole("header")).toBeOnTheScreen();
    await renderCredit(fixtures.radiusTooLarge);
    expect(strip("Not with a pre-order.")).toHaveStyle({ borderRadius: 24 });
  });

  test("every Text follows the Accessibility screen's font-size switch, the sheet's too: off by default, on when it's on", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    await openSheet(user);
    expect(textsDrawn().length).toBeGreaterThan(8);
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);
    saveFontScaling(true);
    try {
      await renderCredit(fixtures.ready);
      await openSheet(user);
      for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});

describe("CartStoreCredit01, the words on the sheet have fields of their own (§6.2 rule 17)", () => {
  test("the title, the currency sign and the typed amount; the placeholder", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.sheetOwnTextColors);
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("header")).toHaveStyle({ color: "#101010" });
    expect(amountSheet.getByText("$")).toHaveStyle({ color: "#101010" });
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveStyle({ color: "#101010" });
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("placeholderTextColor", "#202020");
  });

  test("unset, they keep today's: the theme's onBackground, and grey for the placeholder", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("header")).toHaveStyle({ color: colors.onBackground.light });
    expect(amountSheet.getByText("$")).toHaveStyle({ color: colors.onBackground.light });
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveStyle({ color: colors.onBackground.light });
    expect(amountSheet.getByLabelText("Amount to apply")).toHaveProp("placeholderTextColor", "#D4D4D4");
  });
});

describe("CartStoreCredit01, its amount sheet over the keyboard (ENG-942)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on Android, the sheet's bottom padding follows the keyboard and is back to 0 once it closes", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    await openSheet(user);
    await layOutKeyboardRoom();
    expect(keyboardRoomPadding()).toBe(0);
    await keyboard.up(300);
    // React Native's height leaves out the navigation bar under the keyboard: the safe area's 34 goes back on.
    expect(keyboardRoomPadding()).toBe(300 + 34);
    // Android says it went with the visible area's height, which left KeyboardAvoidingView a gap: none now.
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });

  test("on iOS, KeyboardAvoidingView lifts it by what the keyboard covers, as before", async () => {
    const keyboard = fakeKeyboard();
    const user = userEvent.setup();
    await renderCredit(fixtures.ready);
    await openSheet(user);
    await layOutKeyboardRoom();
    await keyboard.up(336);
    expect(keyboardRoomPadding()).toBe(336);
    await keyboard.down();
    expect(keyboardRoomPadding()).toBe(0);
  });
});
