import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { saveFontScaling } from "@/core/providers/ThemeProvider/fontScaling";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import StoreCreditBalance01 from "./index";

const LABEL = "Available store credit";
const ERROR = "Couldn't load your store credit";

/** The card: the one view the tile draws. */
const card = () => {
  const [drawn] = drawnByTile();
  if (!drawn || typeof drawn === "string") throw new Error("the card isn't drawn");
  return drawn;
};

/** Every Text drawn. */
function textsDrawn(element: HostElement = screen.container): HostElement[] {
  const own = element.type === "Text" || element.type === "TextInput" ? [element] : [];
  return [...own, ...element.children.flatMap((child) => (typeof child === "string" ? [] : textsDrawn(child)))];
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("StoreCreditBalance01", () => {
  test("shows the balance under its label, on a centred card as production's", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.balance} />);
    const { colors } = THEME;
    expect(card()).toHaveTextContent(`${LABEL}$12.50`);
    expect(screen.getByText(LABEL)).toHaveStyle({ fontSize: 12.25, color: "#707070" });
    expect(screen.getByText("$12.50")).toHaveStyle({ fontSize: 35, fontWeight: "700", color: colors.onBackground.light });
    expect(card()).toHaveStyle({
      backgroundColor: "#F1F1F1",
      borderColor: "#E2E2E2",
      borderWidth: 1,
      borderRadius: 16,
      alignItems: "center",
      marginTop: 16,
      marginLeft: 16,
      paddingTop: 20,
      paddingLeft: 20,
    });
    expect(spinners()).toHaveLength(0);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("zero is a balance: the card shows $0.00", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.zeroBalance} />);
    expect(screen.getByText("$0.00")).toBeOnTheScreen();
  });

  test("on the first load, a spinner screen readers name sits in place of the amount, at the amount's height", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.firstLoad} />);
    expect(screen.getByText(LABEL)).toBeOnTheScreen();
    const spinner = screen.getByRole("progressbar", { name: "Loading your store credit" });
    expect(spinner).toHaveStyle({ height: 42 });
    expect(spinners()).toHaveLength(1);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("the spinner takes the PM's colour; unset, the brand colour (§6.2 rule 17)", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.firstLoad} {...fixtures.ownTextColors} />);
    expect(screen.getByRole("progressbar", { name: "Loading your store credit" })).toHaveProp("color", "#101010");
    await renderTile(<StoreCreditBalance01 {...fixtures.firstLoad} />);
    expect(screen.getByRole("progressbar", { name: "Loading your store credit" })).toHaveProp("color", THEME.colors.primary.light);
  });

  test("when it couldn't load, the card says so in a muted line, and tells the screen reader (VoiceOver too)", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<StoreCreditBalance01 {...fixtures.loadFailed} />);
    const error = screen.getByRole("alert", { name: ERROR });
    expect(error).toHaveProp("accessibilityLiveRegion", "polite");
    expect(error).toHaveStyle({ fontSize: 12.25, color: "#707070" });
    expect(announce).toHaveBeenCalledWith(ERROR);
    expect(card()).toHaveTextContent(`${LABEL}${ERROR}`);
    expect(spinners()).toHaveLength(0);
  });

  test("a failed refresh keeps the balance on screen, with the message under it", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.loadFailedWithBalance} />);
    expect(card()).toHaveTextContent(`${LABEL}$12.50${ERROR}`);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
  });

  test("hidden (signed out), nothing renders and nothing is announced", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<StoreCreditBalance01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();
  });

  test("with no balance, no load and no error, nothing renders", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.nothingYet} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the balance is written the shop's way, grouped as it groups it", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.bigBalance} />);
    expect(screen.getByText("$1,500.00")).toHaveStyle({ fontSize: 35, fontWeight: "700" });
  });

  test("a balance that isn't money is no balance: nothing renders, or only the message when it failed", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.notMoney} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<StoreCreditBalance01 {...fixtures.notMoneyWhileFailed} />);
    expect(card()).toHaveTextContent(`${LABEL}${ERROR}`);
    expect(screen.queryByText(/lots|NaN/)).not.toBeOnTheScreen();
  });

  test("shows the PM's own words", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.pmWords} />);
    expect(screen.getByText("Your credit")).toBeOnTheScreen();
    expect(screen.getByRole("alert", { name: "We couldn't check your credit just now." })).toBeOnTheScreen();
    await renderTile(<StoreCreditBalance01 {...fixtures.pmLoadingLabel} />);
    expect(screen.getByRole("progressbar", { name: "Checking your credit" })).toBeOnTheScreen();
  });

  test("words a PM cleared fall back to the defaults: no blank label, message or spinner name", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.wordsCleared} />);
    expect(card()).toHaveTextContent(`${LABEL}$12.50${ERROR}`);
    expect(screen.getByRole("alert", { name: ERROR })).toBeOnTheScreen();
    await renderTile(<StoreCreditBalance01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading your store credit" })).toBeOnTheScreen();
  });

  test("a bad publish still draws the card: its own corners and spacing for the sides it got wrong, the designed size, the default label", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 16, paddingTop: 20, marginLeft: 16, marginTop: 8 });
    expect(screen.getByText("$12.50")).toHaveStyle({ fontSize: 35 });
    expect(screen.getByText(LABEL)).toBeOnTheScreen();
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    const { colors } = THEME;
    await renderTile(<StoreCreditBalance01 {...fixtures.themeColours} />);
    expect(card()).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.accent.light });
    expect(screen.getByText(LABEL)).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("$12.50")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    const { colors } = THEME;
    await renderTile(<StoreCreditBalance01 {...fixtures.badColours} />);
    expect(card()).toHaveStyle({ backgroundColor: "#F1F1F1", borderColor: "#E2E2E2" });
    expect(screen.getByText(LABEL)).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("$12.50")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("alert", { name: ERROR })).toHaveStyle({ color: "#707070" });
    await renderTile(<StoreCreditBalance01 {...fixtures.badSpinnerColour} />);
    expect(screen.getByRole("progressbar", { name: "Loading your store credit" })).toHaveProp("color", colors.primary.light);
  });

  test("a corner radius outside 0–24 is held inside it", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.badRadiusTooLarge} />);
    expect(card()).toHaveStyle({ borderRadius: 24 });
    await renderTile(<StoreCreditBalance01 {...fixtures.badRadiusBelowZero} />);
    expect(card()).toHaveStyle({ borderRadius: 0 });
  });

  test("every Text follows the Accessibility screen's font-size switch: off by default, on when it's on", async () => {
    await renderTile(<StoreCreditBalance01 {...fixtures.loadFailedWithBalance} />);
    expect(textsDrawn()).toHaveLength(3);
    for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", false);

    saveFontScaling(true);
    try {
      await renderTile(<StoreCreditBalance01 {...fixtures.loadFailedWithBalance} />);
      expect(textsDrawn()).toHaveLength(3);
      for (const drawn of textsDrawn()) expect(drawn).toHaveProp("allowFontScaling", true);
    } finally {
      saveFontScaling(false);
    }
  });
});
