import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import AppSettings01 from "./index";

const { colors } = THEME;

/** A row's own style, every layer flattened into one. */
const styleOf = (row: HostElement) => StyleSheet.flatten(row.props.style);

describe("AppSettings01", () => {
  test("shows Notifications with its status, and Accessibility, each with its icon and arrow", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOn} />);
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toBeOnTheScreen();
    expect(screen.getByText("Enabled")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Accessibility" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:options-outline")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(2);
  });

  test("each row tells the screen which row was tapped", async () => {
    const onPressRow = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AppSettings01 {...fixtures.notificationsOn} onPressRow={onPressRow} />);
    await user.press(screen.getByRole("button", { name: "Notifications, Enabled" }));
    await user.press(screen.getByRole("button", { name: "Accessibility" }));
    expect(onPressRow).toHaveBeenNthCalledWith(1, "notifications");
    expect(onPressRow).toHaveBeenNthCalledWith(2, "accessibility");
  });

  test("the pill's words a PM cleared fall back to Enabled and Disabled", async () => {
    await renderTile(<AppSettings01 {...fixtures.pillWordsCleared} />);
    expect(screen.getByRole("button", { name: "Notifications, Disabled" })).toBeOnTheScreen();
  });

  test("says Disabled when notifications are off", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOff} />);
    expect(screen.getByRole("button", { name: "Notifications, Disabled" })).toBeOnTheScreen();
  });

  test("leaves the status out until it's known", async () => {
    await renderTile(<AppSettings01 {...fixtures.statusNotKnownYet} />);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeOnTheScreen();
    expect(screen.queryByText(/abled/)).not.toBeOnTheScreen();
  });

  test("the PM can hide the status", async () => {
    await renderTile(<AppSettings01 {...fixtures.statusHidden} />);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeOnTheScreen();
    expect(screen.queryByText("Enabled")).not.toBeOnTheScreen();
  });

  test("the PM can hide either row", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOnly} />);
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Accessibility" })).not.toBeOnTheScreen();

    await renderTile(<AppSettings01 {...fixtures.accessibilityOnly} />);
    expect(screen.getByRole("button", { name: "Accessibility" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeOnTheScreen();
  });

  test("renders nothing with both rows hidden", async () => {
    await renderTile(<AppSettings01 {...fixtures.bothRowsHidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a row whose label the PM cleared isn't drawn, so there's no blank row to tap", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsLabelCleared} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Accessibility" })).toBeOnTheScreen();
    expect(screen.queryByText("Enabled")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:notifications-outline")).not.toBeOnTheScreen();

    await renderTile(<AppSettings01 {...fixtures.accessibilityLabelCleared} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:options-outline")).not.toBeOnTheScreen();
  });

  test("renders nothing with both labels cleared", async () => {
    await renderTile(<AppSettings01 {...fixtures.bothLabelsCleared} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("rows have dividers and arrows until the PM turns them off", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOn} />);
    expect(screen.getByRole("button", { name: "Accessibility" })).toHaveStyle({ borderBottomWidth: 1 });

    await renderTile(<AppSettings01 {...fixtures.noDividersOrArrows} />);
    expect(screen.getByRole("button", { name: "Accessibility" })).toHaveStyle({ borderBottomWidth: 0 });
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
  });

  test("the Notification Center row is off by default, even with its label set", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOn} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.queryByText("Notification Center")).not.toBeOnTheScreen();
    await renderTile(<AppSettings01 {...fixtures.notificationHistoryLabelWithoutSwitch} />);
    expect(screen.queryByRole("button", { name: "Inbox" })).not.toBeOnTheScreen();
  });

  test("turned on, Notification Center comes first with its bell and arrow, and a tap tells the screen", async () => {
    const onPressRow = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AppSettings01 {...fixtures.withNotificationHistory} onPressRow={onPressRow} />);
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual([
      "Notification Center",
      "Notifications, Enabled",
      "Accessibility",
    ]);
    // The bell, as on the Notifications row.
    expect(screen.getAllByTestId("icon:notifications-outline")).toHaveLength(2);
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(3);
    await user.press(screen.getByRole("button", { name: "Notification Center" }));
    expect(onPressRow).toHaveBeenCalledWith("notificationHistory");
  });

  test("Notification Center takes the PM's words and icon; cleared words take the row out; alone, it still draws", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationHistoryInPmWords} />);
    expect(screen.getAllByRole("button")[0]).toHaveProp("accessibilityLabel", "Inbox");
    expect(screen.getByTestId("icon:mail-outline")).toBeOnTheScreen();

    await renderTile(<AppSettings01 {...fixtures.notificationHistoryLabelCleared} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);

    await renderTile(<AppSettings01 {...fixtures.notificationHistoryOnly} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Notification Center" })).toBeOnTheScreen();
  });

  test("an icon name that doesn't exist draws the bell", async () => {
    await renderTile(<AppSettings01 {...fixtures.badNotificationHistoryIcon} />);
    expect(screen.getAllByTestId("icon:notifications-outline")).toHaveLength(2);
  });

  test("by default the rows are divided: a line under each only, no fill, square corners, each with its icon", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOn} />);
    for (const name of ["Notifications, Enabled", "Accessibility"]) {
      const row = screen.getByRole("button", { name });
      expect(row).toHaveStyle({ borderBottomWidth: 1, borderBottomColor: "#E2E2E2", borderRadius: 0 });
      expect(styleOf(row).borderWidth).toBeUndefined();
      expect(styleOf(row).backgroundColor).toBeUndefined();
    }
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:options-outline")).toBeOnTheScreen();
  });

  test("outlined: a 1pt border round each row in the divider colour, the PM's fill and corners, and no icons; the arrows stay", async () => {
    const onPressRow = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AppSettings01 {...fixtures.outlinedRows} onPressRow={onPressRow} />);
    for (const name of ["Notifications, Enabled", "Accessibility"]) {
      const row = screen.getByRole("button", { name });
      expect(row).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2", backgroundColor: "#F1F1F1", borderRadius: 8 });
      expect(styleOf(row).borderBottomWidth).toBeUndefined();
    }
    expect(screen.queryByTestId("icon:notifications-outline")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:options-outline")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: "Notifications, Enabled" }));
    expect(onPressRow).toHaveBeenCalledWith("notifications");

    await renderTile(<AppSettings01 {...fixtures.outlinedRowsWithoutLines} />);
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toHaveStyle({ borderWidth: 0 });
  });

  test("by default the words and icons are in the theme's onBackground, the status pill in its primary", async () => {
    await renderTile(<AppSettings01 {...fixtures.notificationsOn} />);
    expect(screen.getByText("Accessibility")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:notifications-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("Enabled")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Enabled").parent).toHaveStyle({ borderColor: colors.primary.light });
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<AppSettings01 {...fixtures.ownColours} />);
    expect(screen.getByRole("button", { name: "Accessibility" })).toHaveStyle({ borderBottomColor: "rgba(0,0,0,0.3)", backgroundColor: colors.background.light });
    expect(screen.getByText("Accessibility")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:notifications-outline")).toHaveProp("color", "#6C5444");
    expect(screen.getByText("Enabled")).toHaveStyle({ color: colors.accent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<AppSettings01 {...fixtures.badColours} />);
    const row = screen.getByRole("button", { name: "Accessibility" });
    expect(row).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(styleOf(row).backgroundColor).toBeUndefined();
    expect(screen.getByText("Accessibility")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:notifications-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("Enabled")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Enabled").parent).toHaveStyle({ borderColor: colors.primary.light });
  });

  test("a bad publish of the rows' look: an unknown style is divided, a word keeps square corners, and corners past 16 are held to 16", async () => {
    await renderTile(<AppSettings01 {...fixtures.badRowLook} />);
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toHaveStyle({ borderBottomWidth: 1, borderRadius: 0 });
    await renderTile(<AppSettings01 {...fixtures.badRowCornersTooLarge} />);
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toHaveStyle({ borderWidth: 1, borderRadius: 16 });
  });

  test("shows the PM's own labels and icons", async () => {
    await renderTile(<AppSettings01 {...fixtures.pmWordsAndIcons} />);
    expect(screen.getByRole("button", { name: "Push Alerts, On" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Display & Text" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:megaphone-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:eye-outline")).toBeOnTheScreen();
  });

  test("a bad publish still draws both rows, with the default icons and its own spacing for sides it got wrong", async () => {
    await renderTile(<AppSettings01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:notifications-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:options-outline")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Notifications, Enabled" })).toHaveStyle({
      paddingTop: 18,
      paddingLeft: 16,
      marginBottom: 4,
    });
  });
});
