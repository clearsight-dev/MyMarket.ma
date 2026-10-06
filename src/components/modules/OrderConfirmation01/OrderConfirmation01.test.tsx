import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import OrderConfirmation01 from "./index";

const TITLE = "Thank you for your order!";
const WITH_EMAIL = "We've sent your confirmation to shopper@ambermarie.com. It's on its way!";
const WITHOUT_EMAIL = "We've emailed your confirmation. It's on its way!";

/** The column: the first thing the tile draws. */
const column = () => drawnByTile()[0];
/** The tinted circle the icon sits in. */
const circleAround = (iconName: string) => screen.getByTestId(`icon:${iconName}`).parent;

describe("OrderConfirmation01", () => {
  test("a signed-in shopper's order: production's tick, thank-you, number, message and button", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.signedIn} />);
    expect(circleAround("checkmark-circle")).toHaveStyle({ width: 134, height: 134, borderRadius: 67, backgroundColor: THEME.colors.brandSoft.light });
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("size", 82);
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByRole("header", { name: TITLE })).toHaveStyle({ fontSize: 17.5, fontWeight: "700", marginTop: 24, textAlign: "center", color: THEME.colors.text.light });
    expect(screen.getByText("Order #1042")).toHaveStyle({ fontSize: 14, fontWeight: "600", marginTop: 6, color: THEME.colors.muted.light });
    expect(screen.getByText(WITH_EMAIL)).toHaveStyle({ fontSize: 14, lineHeight: 22, marginTop: 10, textAlign: "center", color: THEME.colors.muted.light });
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({
      marginTop: 28,
      height: 46,
      width: "100%",
      maxWidth: 340,
      borderRadius: 8,
      backgroundColor: THEME.colors.primary.light,
    });
    expect(screen.getByText("Continue Shopping")).toHaveStyle({ fontSize: 14, fontWeight: "600", color: THEME.colors.onPrimary.light });
  });

  test("a centred column, clear of the status bar and the home indicator, 24 from the sides", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.signedIn} />);
    expect(column()).toHaveStyle({
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 47,
      paddingBottom: 34,
      paddingLeft: 24,
      paddingRight: 24,
      backgroundColor: THEME.colors.background.light,
    });
  });

  test("Continue Shopping calls the page", async () => {
    const onContinue = jest.fn();
    const user = userEvent.setup();
    await renderTile(<OrderConfirmation01 {...fixtures.signedIn} onContinue={onContinue} />);
    await user.press(screen.getByRole("button", { name: "Continue Shopping" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  test("a guest: no order number, and the message that doesn't name an email", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.guest} />);
    expect(screen.getByRole("header", { name: TITLE })).toBeOnTheScreen();
    expect(screen.queryByText(/Order #/)).not.toBeOnTheScreen();
    expect(screen.getByText(WITHOUT_EMAIL)).toBeOnTheScreen();
  });

  test("an email but no number yet: the email's message, and no number line", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.numberNotFound} />);
    expect(screen.queryByText(/Order #/)).not.toBeOnTheScreen();
    expect(screen.getByText(WITH_EMAIL)).toBeOnTheScreen();
  });

  test("a number but no email: the number, and the message that doesn't name an email", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.withoutEmail} />);
    expect(screen.getByText("Order #1042")).toBeOnTheScreen();
    expect(screen.getByText(WITHOUT_EMAIL)).toBeOnTheScreen();
  });

  test("a blank number or email counts as none", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.blankWords} />);
    expect(screen.queryByText(/Order #/)).not.toBeOnTheScreen();
    expect(screen.getByText(WITHOUT_EMAIL)).toBeOnTheScreen();
  });

  test("the PM can hide the order number", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.orderNumberHidden} />);
    expect(screen.queryByText("Order #1042")).not.toBeOnTheScreen();
    expect(screen.getByText(WITH_EMAIL)).toBeOnTheScreen();
  });

  test("the PM's words replace every default, the email filled in wherever it's named", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "Order received!" })).toBeOnTheScreen();
    expect(screen.getByText("No. 1042")).toBeOnTheScreen();
    expect(screen.getByText("Your receipt went to shopper@ambermarie.com. Not there? Check the spam folder of shopper@ambermarie.com.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to the Shop" })).toHaveTextContent("Back to the Shop");
    await renderTile(<OrderConfirmation01 {...fixtures.relabelled} email={null} />);
    expect(screen.getByText("A receipt is on its way.")).toBeOnTheScreen();
  });

  test("a PM who empties the words gets production's back, so the button keeps its name", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: TITLE })).toBeOnTheScreen();
    expect(screen.getByText("Order #1042")).toBeOnTheScreen();
    expect(screen.getByText(WITH_EMAIL)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveTextContent("Continue Shopping");
    await renderTile(<OrderConfirmation01 {...fixtures.wordsCleared} email={null} />);
    expect(screen.getByText(WITHOUT_EMAIL)).toBeOnTheScreen();
  });

  test("an icon name that doesn't exist falls back to the tick", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.unknownIcon} />);
    expect(screen.getByTestId("icon:checkmark-circle")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:not-an-icon")).not.toBeOnTheScreen();
  });

  test("the PM's icon, its size, every colour, the fonts and the spacing", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.pmLook} />);
    expect(column()).toHaveStyle({ backgroundColor: "#101010", paddingTop: 47 + 16, paddingBottom: 34, paddingLeft: 32, paddingRight: 24, marginBottom: 8 });
    expect(circleAround("bag-check-outline")).toHaveStyle({ backgroundColor: "#202020" });
    expect(screen.getByTestId("icon:bag-check-outline")).toHaveProp("size", 60);
    expect(screen.getByTestId("icon:bag-check-outline")).toHaveProp("color", "#303030");
    expect(screen.getByRole("header", { name: TITLE })).toHaveStyle({ color: "#404040", fontSize: 20 });
    expect(screen.getByText("Order #1042")).toHaveStyle({ color: "#505050" });
    expect(screen.getByText(WITH_EMAIL)).toHaveStyle({ color: "#606060", fontSize: 16 });
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({ backgroundColor: "#707070" });
    expect(screen.getByText("Continue Shopping")).toHaveStyle({ color: "#808080" });
  });
});

describe("OrderConfirmation01, a bad publish", () => {
  test("words where numbers, switches and words belong keep the defaults, and bad spacing sides keep theirs", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("size", 82);
    expect(screen.getByRole("header", { name: TITLE })).toBeOnTheScreen();
    expect(screen.getByText("Order #1042")).toBeOnTheScreen();
    expect(screen.getByText(WITH_EMAIL)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveTextContent("Continue Shopping");
    expect(column()).toHaveStyle({ paddingLeft: 24, paddingRight: 24, paddingTop: 47 + 12 });
  });

  test("keeps the icon between 32 and 120", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.iconTooBig} />);
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("size", 120);
    await renderTile(<OrderConfirmation01 {...fixtures.iconTooSmall} />);
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("size", 32);
  });
});
