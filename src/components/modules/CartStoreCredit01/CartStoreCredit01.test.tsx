import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { backdrop, drawnByTile, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CartStoreCredit01, { type CartStoreCredit01Props } from "./index";

const { colors } = THEME;

/** The card: the first view the tile draws (the sheet's window comes after it). */
const card = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the card isn't drawn");
  return drawn;
};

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
  const onApply = jest.fn<(amountText: string) => void>();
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
  test("ready: the wallet, Store Credit and the balance on the left, Apply on the right, in the cart's card", async () => {
    await renderCredit(fixtures.ready);
    expect(card()).toHaveStyle({
      backgroundColor: colors.surface.light,
      borderColor: colors.border.light,
      borderWidth: 1,
      borderRadius: 12,
      paddingTop: 14,
      paddingLeft: 14,
      marginLeft: 16,
      marginRight: 16,
      marginBottom: 12,
    });
    expect(screen.getByTestId("icon:wallet-outline")).toHaveProp("size", 20);
    expect(screen.getByText("Store Credit")).toHaveStyle({ fontSize: 14, fontWeight: "600", color: colors.text.light });
    expect(screen.getByText("$50.00")).toHaveStyle({ fontWeight: "700", color: colors.text.light });
    expect(screen.getByText("$50.00 available")).toHaveProp("numberOfLines", 1);
    const apply = screen.getByRole("button", { name: "Apply" });
    expect(apply).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 18 });
    expect(within(apply).getByText("Apply")).toHaveStyle({ color: colors.onPrimary.light });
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
    expect(screen.getByText("$0.00 available")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("applying: a named spinner in Apply's place", async () => {
    await renderCredit(fixtures.applying);
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    expect(spinners().map((s) => s.props.accessibilityLabel)).toEqual(["Applying your store credit"]);
  });

  test("applied: −$20.00 applied, and Remove calls the screen", async () => {
    const user = userEvent.setup();
    const { onRemove } = await renderCredit(fixtures.applied);
    expect(screen.getByText("−$20.00 applied")).toHaveStyle({ fontWeight: "700", color: colors.text.light });
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    await user.press(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  test("removing: the amount stays, with a named spinner where Remove was", async () => {
    await renderCredit(fixtures.removing);
    expect(screen.getByText("−$20.00 applied")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
    expect(spinners().map((s) => s.props.accessibilityLabel)).toEqual(["Removing your store credit"]);
  });

  test("Shopify's store credit: the balance and “Use it at checkout”, nothing to press", async () => {
    await renderCredit(fixtures.useAtCheckout);
    expect(screen.getByText("$12.50 available")).toBeOnTheScreen();
    expect(screen.getByText("Use it at checkout")).toHaveStyle({ color: colors.muted.light });
    expect(screen.queryByRole("button")).toBeNull();
  });

  test("a pre-order on the cart: Apply stays, turned off, and the note says why", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.preOrder);
    const apply = screen.getByRole("button", { name: "Apply" });
    expect(apply).toBeDisabled();
    expect(screen.getByText("Store credit isn't applicable for pre-order items.")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:information-circle-outline")).toBeOnTheScreen();
    await user.press(apply);
    expect(findSheet()).toBeUndefined();
  });

  test("the balance couldn't be read: the error in its place, as an alert, and nothing to press", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => undefined);
    await renderCredit(fixtures.couldNotLoad);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("No connection. Check your network and try again.");
    expect(alert).toHaveStyle({ color: colors.destructive.light });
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
    expect(screen.getByText("$12.50 available")).toBeOnTheScreen();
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

  test("Apply to Cart sends the prefilled amount as typed", async () => {
    const user = userEvent.setup();
    const { onApply } = await renderCredit(fixtures.ready);
    const amountSheet = await openSheet(user);
    await user.press(amountSheet.getByRole("button", { name: "Apply to Cart" }));
    expect(onApply).toHaveBeenCalledWith("20.00");
  });

  test.each([
    ["1500", "1500"],
    ["1,500", "1,500"],
    ["1500.5", "1500.5"],
    ["$1,500.00", "$1,500.00"],
    ["  25 ", "25"],
    ["12,50", "12,50"],
  ])("an amount however it's written (%j) turns Apply to Cart on and goes to the screen as typed", async (typed, sent) => {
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
      expect(amountSheet.getByText("Enter an amount, like 25.00")).toHaveStyle({ color: colors.destructive.light });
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
    expect(onApply).toHaveBeenCalledWith("999");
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
    await user.press(backdrop("Close"));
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
    expect(screen.getByText("−$20.00 applied")).toBeOnTheScreen();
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
    await user.press(backdrop("Close"));
    expect(findSheet()).toBeUndefined();
    await openSheet(user);
    await fireEvent(sheet(), "requestClose");
    expect(findSheet()).toBeUndefined();
    expect(onApply).not.toHaveBeenCalled();
  });

  test("every opening starts from the prefilled amount as it is then", async () => {
    const user = userEvent.setup();
    const { rerender } = await renderCredit(fixtures.ready);
    let amountSheet = await openSheet(user);
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "7");
    await user.press(amountSheet.getByRole("button", { name: "Close" }));
    await rerender({ ...fixtures.ready, prefillAmount: "35.00" });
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
    expect(screen.getByText("$20.00 off")).toBeOnTheScreen();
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
    await renderCredit({ ...fixtures.labelsCleared, state: "applied", applied: "$20.00" });
    expect(screen.getByText("−$20.00 applied")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove" })).toBeOnTheScreen();
    await renderCredit({ ...fixtures.labelsCleared, state: "useAtCheckout" });
    expect(screen.getByText("Use it at checkout")).toBeOnTheScreen();
    await renderCredit({ ...fixtures.labelsCleared, state: "loading", balance: null });
    expect(spinners()[0]).toHaveProp("accessibilityLabel", "Loading your store credit");
  });

  test("the PM can pick the icon, colours, fonts, corners and spacing, the sheet's included", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.pmLook);
    expect(card()).toHaveStyle({ backgroundColor: "#111111", borderColor: "#222222", borderRadius: 20, marginTop: 8, marginBottom: 0, marginLeft: 16 });
    expect(screen.getByTestId("icon:gift-outline")).toHaveProp("color", "#333333");
    expect(screen.getByText("Store Credit")).toHaveStyle({ color: "#333333", fontSize: 16 });
    expect(screen.getByText("$50.00")).toHaveStyle({ color: "#444444", fontSize: 14 });
    expect(screen.getByRole("button", { name: "Apply" })).toHaveStyle({ backgroundColor: "#555555" });
    expect(screen.getByText("Apply")).toHaveStyle({ color: "#666666" });
    const amountSheet = await openSheet(user);
    expect(amountSheet.getByRole("button", { name: "Apply to Cart" })).toHaveStyle({ backgroundColor: "#555555" });
    expect(amountSheet.getByText("Only what your order uses comes off your balance.")).toHaveStyle({ color: "#777777" });
    await fireEvent.changeText(amountSheet.getByLabelText("Amount to apply"), "abc");
    expect(amountSheet.getByText("Enter an amount, like 25.00")).toHaveStyle({ color: "#888888" });
  });

  test("a bad publish still draws the panel: its own corners, icon, label, state and spacing for what it got wrong", async () => {
    const user = userEvent.setup();
    await renderCredit(fixtures.badLiveLayerValues);
    expect(card()).toHaveStyle({ borderRadius: 12, paddingTop: 14, marginLeft: 16, marginTop: 6 });
    expect(screen.getByTestId("icon:wallet-outline")).toBeOnTheScreen();
    expect(screen.getByText("Store Credit")).toBeOnTheScreen();
    const amountSheet = await openSheet(user, "Apply");
    expect(amountSheet.getByRole("header")).toBeOnTheScreen();
    await renderCredit(fixtures.radiusTooLarge);
    expect(card()).toHaveStyle({ borderRadius: 24 });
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
