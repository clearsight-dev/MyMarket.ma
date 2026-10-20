import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { FIXTURES_MADE_AT, fixtures } from "./fixtures";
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

  test("with no message published, its own words: Shop the latest arrivals", async () => {
    await renderTile(<AnnouncementBar01 />);
    expect(screen.getByText("Shop the latest arrivals")).toBeOnTheScreen();
  });

  test("renders nothing when the PM empties the message, or leaves only spaces", async () => {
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

describe("AnnouncementBar01, a countdown after the words", () => {
  // The clock at the fixtures' making, so "01:02:03" is the fixtures' 1 h 2 min 3 s.
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true, now: FIXTURES_MADE_AT });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  const passTime = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });

  test("off unless the screen passes a time: the message alone, as before", async () => {
    for (const props of [fixtures.announcement, fixtures.countdownNone, fixtures.countdownBadTime, fixtures.countdownNotANumber]) {
      await renderTile(<AnnouncementBar01 {...props} />);
      expect(screen.getByText(message).children).toEqual([message]);
    }
  });

  test("ticks after the words, in the message's colour, once a second", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.countdown} />);
    const words = screen.getByText("NEW AUCTION DROPS IN 01:02:03");
    const clock = screen.getByText("01:02:03");
    expect(clock.parent).toBe(words);
    expect(clock).toHaveStyle({ color: THEME.colors.onPrimary.light, fontVariant: ["tabular-nums"] });
    // The bar's own look is unchanged.
    expect(words).toHaveStyle({ color: THEME.colors.onPrimary.light, textAlign: "center", fontSize: 14 });
    expect(words.parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light, paddingTop: 10.5, paddingLeft: 14 });
    await passTime(1000);
    expect(screen.getByText("01:02:02")).toBeOnTheScreen();
  });

  test("the hours keep counting past a day", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.countdownDaysAway} />);
    expect(screen.getByText("72:00:00")).toBeOnTheScreen();
  });

  test("at zero the bar hides, and the screen hears it once", async () => {
    const onCountdownOver = jest.fn();
    await renderTile(<AnnouncementBar01 {...fixtures.countdownEnding} onCountdownOver={onCountdownOver} />);
    expect(screen.getByText("00:00:02")).toBeOnTheScreen();
    await passTime(1000);
    expect(screen.getByText("00:00:01")).toBeOnTheScreen();
    await passTime(1100);
    expect(drawnByTile()).toHaveLength(0);
    expect(onCountdownOver).toHaveBeenCalledTimes(1);
    await passTime(3000);
    expect(onCountdownOver).toHaveBeenCalledTimes(1);
  });

  test("a time already past hides the bar and asks for nothing; so does a bar the PM hides", async () => {
    const onCountdownOver = jest.fn();
    await renderTile(<AnnouncementBar01 {...fixtures.countdownOver} onCountdownOver={onCountdownOver} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<AnnouncementBar01 {...fixtures.countdownHidden} onCountdownOver={onCountdownOver} />);
    expect(drawnByTile()).toHaveLength(0);
    await passTime(3000);
    expect(onCountdownOver).not.toHaveBeenCalled();
  });

  test("with somewhere to go the bar stays one button, named for its words and the time", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await renderTile(<AnnouncementBar01 {...fixtures.countdown} onPress={onPress} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await user.press(screen.getByRole("button", { name: "NEW AUCTION DROPS IN 01:02:03" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("the PM's countdown colour and separator; a cleared or bad separator is the default", async () => {
    await renderTile(<AnnouncementBar01 {...fixtures.countdownRestyled} />);
    expect(screen.getByText("01 : 02 : 03")).toHaveStyle({ color: "#FFD700" });
    expect(screen.getByText("NEW AUCTION DROPS IN 01 : 02 : 03")).toHaveStyle({ color: "#FFFFFF" });
    await renderTile(<AnnouncementBar01 {...fixtures.countdownSeparatorCleared} />);
    expect(screen.getByText("01:02:03")).toBeOnTheScreen();
    await renderTile(<AnnouncementBar01 {...fixtures.countdownBadSeparator} />);
    expect(screen.getByText("01:02:03")).toBeOnTheScreen();
  });

  test("runs no clock without a time, and stops its clock when it leaves the screen", async () => {
    const setTimeoutSpy = jest.spyOn(globalThis, "setTimeout");
    const clearTimeoutSpy = jest.spyOn(globalThis, "clearTimeout");
    // The bar's clock waits about a second; the test's own frame waits 20 ms.
    const clockTimers = () =>
      setTimeoutSpy.mock.calls.flatMap((call, place) => (Number(call[1]) > 100 ? [setTimeoutSpy.mock.results[place].value] : []));
    await renderTile(<AnnouncementBar01 {...fixtures.countdownNone} />);
    expect(clockTimers()).toHaveLength(0);
    const { unmount } = await renderTile(<AnnouncementBar01 {...fixtures.countdown} />);
    expect(clockTimers()).toHaveLength(1);
    await unmount();
    expect(clearTimeoutSpy).toHaveBeenCalledWith(clockTimers()[0]);
  });
});
