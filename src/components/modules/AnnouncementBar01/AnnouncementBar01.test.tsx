import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import AnnouncementBar01 from "./index";

const message = fixtures.announcement.message;

describe("AnnouncementBar01", () => {
  test("shows the message, with nothing to tap when there's no link", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} />);
    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("without a link, the bar is a plain strip that screen readers never call dimmed", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} />);
    const text = screen.getByText(message);
    expect(text).toBeEnabled(); // no disabled state on the message or the bar around it
    expect(text.parent).not.toHaveProp("accessibilityRole");
    expect(text.parent).not.toHaveProp("accessibilityState");
  });

  test("with somewhere to go, the whole bar is one button that goes there", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} onPress={onPress} />);
    const bar = screen.getByRole("button", { name: message });
    expect(bar).toBeEnabled();
    await user.press(bar);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("looks the same with or without a link", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} />);
    const plainStyle = screen.getByText(message).parent?.props.style;
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} onPress={jest.fn()} />);
    expect(screen.getByRole("button", { name: message })).toHaveStyle(StyleSheet.flatten(plainStyle));
  });

  test("renders nothing when the PM hides it", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing without a message, or with only spaces", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.noMessage} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<AnnouncementBar01 {...fixtures.blankMessage} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("shows every line unless the PM sets a limit", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} />);
    expect(screen.getByText(message)).not.toHaveProp("numberOfLines");
    await renderTile(<AnnouncementBar01 {...fixtures.oneLine} />);
    expect(screen.getByText(message)).toHaveProp("numberOfLines", 1);
  });

  test("takes the line limit as the PM's list sends it, in words", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.twoLines} />);
    expect(screen.getByText(fixtures.twoLines.message)).toHaveProp("numberOfLines", 2);
  });

  test("centres the message unless the PM aligns it left", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.announcement} />);
    expect(screen.getByText(message)).toHaveStyle({ textAlign: "center" });
    await renderTile(<AnnouncementBar01 {...fixtures.leftAligned} />);
    expect(screen.getByText(message)).toHaveStyle({ textAlign: "left" });
  });
});

describe("AnnouncementBar01, a bad publish", () => {
  test("keeps at most 3 lines, centres an unknown alignment, and keeps its own spacing for bad sides", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.badLiveLayerValues} />);
    const text = screen.getByText(message);
    expect(text).toHaveProp("numberOfLines", 3);
    expect(text).toHaveStyle({ textAlign: "center" });
    expect(text.parent).toHaveStyle({ paddingTop: 10.5, paddingLeft: 14, marginBottom: 3 });
  });

  test("a line limit in words means no limit", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.badLineCountInWords} />);
    expect(screen.getByText(message)).not.toHaveProp("numberOfLines");
  });

  test("a line limit sent as a number still works", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.lineCountAsNumber} />);
    expect(screen.getByText(message)).toHaveProp("numberOfLines", 2);
  });
});
