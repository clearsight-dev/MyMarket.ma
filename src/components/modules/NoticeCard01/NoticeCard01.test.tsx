import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import NoticeCard01 from "./index";

const { colors } = THEME;
const card = () => drawnByTile()[0] as HostElement;

describe("NoticeCard01", () => {
  test("shows its icon, title, message and link on a soft rounded panel", async () => {
    await renderTile(<NoticeCard01 {...fixtures.pushOff} />);
    expect(card()).toHaveStyle({ backgroundColor: "#F1F1F1", borderRadius: 12, padding: 16, marginTop: 20, marginLeft: 16, marginRight: 16 });
    expect(screen.getByTestId("icon:notifications-off-outline")).toHaveProp("size", 22);
    expect(screen.getByText("Notifications are off for this app")).toHaveStyle({ fontSize: 16, fontWeight: "600", color: colors.onBackground.light });
    expect(screen.getByText("You turned them off in your device settings, so we can't switch them back on from here.")).toHaveStyle({
      fontSize: 15,
      lineHeight: 23,
      color: "#707070",
    });
    expect(screen.getByText("Open Settings →")).toHaveStyle({ fontSize: 15, fontWeight: "600", color: colors.primary.light });
  });

  test("the link reports a tap, for the screen to act on", async () => {
    const onPressAction = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NoticeCard01 {...fixtures.pushOff} onPressAction={onPressAction} />);
    await user.press(screen.getByRole("button", { name: "Open Settings" }));
    expect(onPressAction).toHaveBeenCalledTimes(1);
  });

  test("draws nothing until the screen shows it, or with nothing to say", async () => {
    await renderTile(<NoticeCard01 {...fixtures.notShowing} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<NoticeCard01 {...fixtures.nothingToSay} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM can drop the link or its arrow, and show a title or a message alone", async () => {
    await renderTile(<NoticeCard01 {...fixtures.noLink} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await renderTile(<NoticeCard01 {...fixtures.noArrow} />);
    expect(screen.getByText("Open Settings")).toBeOnTheScreen();
    await renderTile(<NoticeCard01 {...fixtures.titleOnly} />);
    expect(screen.getByText("Notifications are off for this app")).toBeOnTheScreen();
    await renderTile(<NoticeCard01 {...fixtures.messageOnly} />);
    expect(screen.getByText("Turn them on in your device settings.")).toBeOnTheScreen();
  });

  test("the PM can pick the icon; one Ionicons doesn't have draws the default", async () => {
    await renderTile(<NoticeCard01 {...fixtures.otherIcon} />);
    expect(screen.getByTestId("icon:alert-circle-outline")).toBeOnTheScreen();
    await renderTile(<NoticeCard01 {...fixtures.unknownIcon} />);
    expect(screen.getByTestId("icon:notifications-off-outline")).toBeOnTheScreen();
  });

  test("the PM can recolour it, change the title's font, the corners and the spacing", async () => {
    await renderTile(<NoticeCard01 {...fixtures.restyled} />);
    expect(card()).toHaveStyle({ backgroundColor: "#FFF8E1", borderRadius: 4, marginTop: 0, marginLeft: 24, marginRight: 16 });
    expect(screen.getByTestId("icon:notifications-off-outline")).toHaveProp("color", "#C2185B");
    expect(screen.getByText("Notifications are off for this app")).toHaveStyle({ color: "#1B5E20", fontSize: 18, fontWeight: "700" });
    expect(screen.getByText("You turned them off in your device settings, so we can't switch them back on from here.")).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByText("Open Settings →")).toHaveStyle({ color: "#A94D62" });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<NoticeCard01 {...fixtures.themeColours} />);
    expect(card()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:notifications-off-outline")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByText("Notifications are off for this app")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("You turned them off in your device settings, so we can't switch them back on from here.")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Open Settings →")).toHaveStyle({ color: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<NoticeCard01 {...fixtures.badColours} />);
    expect(card()).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:notifications-off-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("Notifications are off for this app")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("You turned them off in your device settings, so we can't switch them back on from here.")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Open Settings →")).toHaveStyle({ color: colors.primary.light });
  });

  test("still draws when a bad publish sends words and out-of-range numbers", async () => {
    await renderTile(<NoticeCard01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 12, marginTop: 20, marginLeft: 16 });
    expect(screen.getByText("Notifications are off for this app")).toHaveStyle({ fontSize: 16 });
    await renderTile(<NoticeCard01 {...fixtures.cornerRadiusTooLarge} />);
    expect(card()).toHaveStyle({ borderRadius: 24 });
  });
});
