import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import OrderConfirmation01 from "./index";

const TITLE = "Thank you for your order!";
const WITH_EMAIL = "We've sent your confirmation to shopper@example.com. It's on its way!";
const WITHOUT_EMAIL = "We've emailed your confirmation. It's on its way!";

/** The column: the first thing the tile draws. */
const column = () => drawnByTile()[0];
/** The tinted circle the icon sits in. */
const circleAround = (iconName: string) => screen.getByTestId(`icon:${iconName}`).parent;

describe("OrderConfirmation01", () => {
  test("a signed-in shopper's order: production's tick, thank-you, number, message and button", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.signedIn} />);
    expect(circleAround("checkmark-circle")).toHaveStyle({ width: 134, height: 134, borderRadius: 67, backgroundColor: "#E2E2E2" });
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("size", 82);
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByRole("header", { name: TITLE })).toHaveStyle({ fontSize: 17.5, fontWeight: "700", marginTop: 24, textAlign: "center", color: THEME.colors.onBackground.light });
    expect(screen.getByText("Order #1042")).toHaveStyle({ fontSize: 14, fontWeight: "600", marginTop: 6, color: "#707070" });
    expect(screen.getByText(WITH_EMAIL)).toHaveStyle({ fontSize: 14, lineHeight: 22, marginTop: 10, textAlign: "center", color: "#707070" });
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
    expect(screen.getByText("Your receipt went to shopper@example.com. Not there? Check the spam folder of shopper@example.com.")).toBeOnTheScreen();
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

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.badColours} />);
    expect(column()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(circleAround("checkmark-circle")).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByTestId("icon:checkmark-circle")).toHaveProp("color", THEME.colors.primary.light);
    expect(screen.getByRole("header", { name: TITLE })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Order #1042")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText(WITH_EMAIL)).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("View Orders")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Continue Shopping")).toHaveStyle({ color: THEME.colors.onPrimary.light });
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

/** The confetti: hidden from screen readers, so found among the hidden elements. */
const confetti = () => screen.queryByTestId("order-confetti", { includeHiddenElements: true });

/** What the column draws, in its order. */
function drawnInColumn(): (HostElement | string)[] {
  const drawn = column();
  if (!drawn || typeof drawn === "string") throw new Error("the column isn't drawn");
  return drawn.children;
}

/** The pictures drawn (the illustration's image view). */
function pictures(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

describe("OrderConfirmation01, a celebration", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("a picture in place of the icon and its circle, as wide as the column and half as tall, shown whole", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.celebration} />);
    const [picture] = pictures();
    expect(picture).toHaveProp("source", { uri: "https://cdn.example.com/order-placed.gif" });
    expect(picture).toHaveProp("resizeMode", "contain");
    expect(picture).toHaveStyle({ width: "100%", aspectRatio: 2 });
    expect(screen.queryByTestId("icon:checkmark-circle")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: TITLE })).toBeOnTheScreen();
  });

  test("one burst of confetti over the column, once the phone says it allows motion", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderTile(<OrderConfirmation01 {...fixtures.celebration} />);
    expect(confetti()?.children).toHaveLength(80);
    expect(confetti()).toHaveProp("pointerEvents", "none");
    expect(drawnInColumn().at(-1)).toBe(confetti());
  });

  test("no confetti with reduce motion on", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<OrderConfirmation01 {...fixtures.celebration} />);
    expect(confetti()).toBeNull();
  });

  test("the button at 80%, with the PM's corners", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.celebration} />);
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({ width: "80%", maxWidth: 340, borderRadius: 2, height: 46 });
  });

  test("View Orders: an underlined link above the button that asks the page to open the orders", async () => {
    const onViewOrders = jest.fn();
    const onContinue = jest.fn();
    const user = userEvent.setup();
    await renderTile(<OrderConfirmation01 {...fixtures.celebration} onViewOrders={onViewOrders} onContinue={onContinue} />);
    const link = screen.getByRole("link", { name: "View Orders" });
    expect(screen.getByText("View Orders")).toHaveStyle({ textDecorationLine: "underline", fontSize: 14, color: THEME.colors.onBackground.light });
    const drawn = drawnInColumn();
    expect(drawn.indexOf(link)).toBe(drawn.indexOf(screen.getByRole("button", { name: "Continue Shopping" })) - 1);
    await user.press(link);
    expect(onViewOrders).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
    await renderTile(<OrderConfirmation01 {...fixtures.celebrationRelabelled} />);
    expect(screen.getByText("My orders")).toHaveStyle({ color: THEME.colors.accent.light });
  });

  test("no View Orders for a guest: the page passes no way to the orders", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.viewOrdersForGuest} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });

  test("off by default: the icon in its circle, no confetti, no link, the full-width button with 8 corners", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderTile(<OrderConfirmation01 {...fixtures.signedIn} onViewOrders={() => undefined} />);
    expect(pictures()).toHaveLength(0);
    expect(circleAround("checkmark-circle")).toHaveStyle({ width: 134 });
    expect(confetti()).toBeNull();
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({ width: "100%", borderRadius: 8 });
  });

  test("a bad publish: a picture that isn't https is the icon, switches that aren't on are off, the corners held at 24", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderTile(<OrderConfirmation01 {...fixtures.badCelebrationValues} />);
    expect(pictures()).toHaveLength(0);
    expect(screen.getByTestId("icon:checkmark-circle")).toBeOnTheScreen();
    expect(confetti()).toBeNull();
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toHaveStyle({ width: "100%", borderRadius: 24 });
  });

  test("a PM who empties the link's words gets View Orders back", async () => {
    await renderTile(<OrderConfirmation01 {...fixtures.badCelebrationValues} showViewOrders />);
    expect(screen.getByRole("link", { name: "View Orders" })).toHaveTextContent("View Orders");
  });
});
