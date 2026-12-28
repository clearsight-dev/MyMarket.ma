import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo, StyleSheet, type RefreshControlProps } from "react-native";
import { APP_INFO, THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures, notifications, sentOverDays } from "./fixtures";
import NotificationList01 from "./index";

/** What a screen reader says for each row of the default list: title, text and how long ago. */
const SALE_START = "Thursday Sale, Our sale starts Thursday at 6pm CT, 18 hours ago";
const NEW_ARRIVALS = "New Arrivals, The fall sweaters are here. Tap to shop them before they're gone., 11 days ago";
const DISCOUNT_CODE = "Don't forget: 20% off, Code: FALL, 14 days ago";

/** Every host element of a type under `root` (the whole screen by default). */
function allOfType(type: string, root: HostElement = screen.container): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(root);
  return found;
}

/** The row a screen reader names `name`, whether it's a button or not. */
const row = (name: string) => screen.getByLabelText(name);
/** The part of a row inside its separator: the image and the words. */
const insideSeparator = (name: string) => {
  const inside = row(name).children[0];
  if (!inside || typeof inside === "string") throw new Error(`row "${name}" draws nothing`);
  return inside;
};
const imageIn = (name: string) => allOfType("Image", row(name))[0];
const scroller = () => allOfType("RCTScrollView")[0];
/** The pull-to-refresh the list's scroller carries (React Native's stand-in draws none of its props); undefined when it can't be pulled. */
const pullToRefresh = () => scroller().props.refreshControl as ReactElement<RefreshControlProps> | undefined;

describe("NotificationList01", () => {
  afterEach(() => {
    // React Native's own stand-in for AccessibilityInfo is a mock already, so a spy on it keeps its calls.
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  test("shows each notification's image, title, text and how long ago, in the order given", async () => {
    await renderTile(<NotificationList01 {...fixtures.sent} />);
    expect(screen.getByText("Thursday Sale")).toBeOnTheScreen();
    expect(screen.getByText("Our sale starts Thursday at 6pm CT")).toBeOnTheScreen();
    expect(screen.getByText("18 hours ago")).toBeOnTheScreen();
    expect(screen.getByText("11 days ago")).toBeOnTheScreen();
    expect(screen.getByText("14 days ago")).toBeOnTheScreen();
    expect(imageIn(SALE_START)).toHaveProp("source", { uri: "https://cdn.example.com/notifications/thursday-sale.jpg" });
    expect(imageIn(SALE_START)).toHaveStyle({ width: 56, height: 56, borderRadius: 8 });
    expect(imageIn(DISCOUNT_CODE)).toBeUndefined();
    expect(screen.getByText("Thursday Sale")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14, fontWeight: "600" });
    expect(screen.getByText("Code: FALL")).toHaveStyle({ color: "#707070", fontSize: 12.25 });
    expect(screen.getByText("Code: FALL")).toHaveProp("numberOfLines", 3);
    expect(screen.getByText("14 days ago")).toHaveStyle({ color: "#707070", fontSize: 10.5 });
    const order = [SALE_START, NEW_ARRIVALS, DISCOUNT_CODE].map((name) => allOfType("Text").indexOf(allOfType("Text", row(name))[0]));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test("a hairline separates the rows, inset by the rows' side padding, with none under the last", async () => {
    await renderTile(<NotificationList01 {...fixtures.sent} />);
    expect(row(SALE_START)).toHaveStyle({ paddingLeft: 16, paddingRight: 16 });
    expect(insideSeparator(SALE_START)).toHaveStyle({
      paddingTop: 12,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: "#ECECEC",
    });
    expect(insideSeparator(NEW_ARRIVALS)).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
    expect(insideSeparator(DISCOUNT_CODE)).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("a notification that can open is a button that hands the screen the notification tapped", async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NotificationList01 {...fixtures.sent} onOpen={onOpen} />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    await user.press(screen.getByRole("button", { name: SALE_START }));
    await user.press(screen.getByRole("button", { name: NEW_ARRIVALS }));
    expect(onOpen).toHaveBeenNthCalledWith(1, notifications.saleStart);
    expect(onOpen).toHaveBeenNthCalledWith(2, notifications.newArrival);
  });

  test("a notification that can't open isn't a button, and a tap does nothing; a screen reader still reads it as one", async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NotificationList01 {...fixtures.sent} onOpen={onOpen} />);
    expect(screen.queryByRole("button", { name: DISCOUNT_CODE })).not.toBeOnTheScreen();
    expect(row(DISCOUNT_CODE)).not.toHaveProp("accessibilityRole");
    expect(row(DISCOUNT_CODE)).toHaveProp("accessible", true);
    await user.press(screen.getByText("Code: FALL"));
    expect(onOpen).not.toHaveBeenCalled();
  });

  test("asks the screen which notifications open; without its answer, or with a bad one, none does", async () => {
    const canOpen = jest.fn((notification: { link: string | null }) => notification.link !== null);
    await renderTile(<NotificationList01 {...fixtures.sent} canOpen={canOpen} />);
    expect(canOpen).toHaveBeenCalledWith(notifications.discountCode);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    const onOpen = jest.fn();
    const user = userEvent.setup();
    for (const props of [fixtures.sentWithoutCanOpen, fixtures.badCanOpen]) {
      await renderTile(<NotificationList01 {...props} onOpen={onOpen} />);
      expect(screen.queryByRole("button")).not.toBeOnTheScreen();
      expect(row(SALE_START)).toHaveProp("accessible", true);
      await user.press(screen.getByText("Thursday Sale"));
    }
    expect(onOpen).not.toHaveBeenCalled();
  });

  test("a bad feed still draws: a notification that isn't one, or has no id or words, is skipped; an image or date that isn't words is left out", async () => {
    await renderTile(<NotificationList01 {...fixtures.badNotifications} />);
    expect(allOfType("Text").map((text) => text.props.children)).toEqual([
      "Don't forget: 20% off",
      "Code: FALL",
      "Thursday Sale",
      "Our sale starts Thursday at 6pm CT",
      "18 hours ago",
    ]);
    expect(imageIn("Don't forget: 20% off, Code: FALL")).toBeUndefined();
    expect(screen.getByRole("button", { name: SALE_START })).toBeOnTheScreen();
  });

  test("says how long ago each was sent, in production's words", async () => {
    await renderTile(<NotificationList01 {...fixtures.everyAge} />);
    for (const time of ["just now", "1 minute ago", "5 minutes ago", "1 hour ago", "3 hours ago", "1 day ago", "21 days ago"]) {
      expect(screen.getByText(time)).toBeOnTheScreen();
    }
    expect(row("Hours old, 3 hours ago")).toBeOnTheScreen();
  });

  test("the PM's words replace every time, in the rows and to screen readers", async () => {
    await renderTile(<NotificationList01 {...fixtures.everyAgeRelabelled} />);
    for (const time of ["moments ago", "a minute ago", "5 min ago", "an hour ago", "3 hr ago", "yesterday", "21d ago"]) {
      expect(screen.getByText(time)).toBeOnTheScreen();
    }
    expect(screen.queryByText(/^\d+ (minutes?|hours?|days?) ago$|^just now$/)).not.toBeOnTheScreen();
    expect(row("Days old, 21d ago")).toBeOnTheScreen();
  });

  test("a PM who empties the time words gets the defaults back, so no row loses its time", async () => {
    await renderTile(<NotificationList01 {...fixtures.wordsCleared} />);
    for (const time of ["just now", "1 minute ago", "5 minutes ago", "1 hour ago", "3 hours ago", "1 day ago", "21 days ago"]) {
      expect(screen.getByText(time)).toBeOnTheScreen();
    }
  });

  test("the PM can hide the times: none drawn or read out, in one list or under the day headings", async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NotificationList01 {...fixtures.timesHidden} onOpen={onOpen} />);
    expect(screen.queryByText(/ ago$/)).not.toBeOnTheScreen();
    const saleStart = screen.getByRole("button", { name: "Thursday Sale, Our sale starts Thursday at 6pm CT" });
    expect(allOfType("Text", saleStart)).toHaveLength(2);
    expect(row("Don't forget: 20% off, Code: FALL")).toBeOnTheScreen();
    await user.press(saleStart);
    expect(onOpen).toHaveBeenCalledWith(notifications.saleStart);

    await renderTile(<NotificationList01 {...fixtures.timesHiddenByDay} />);
    expect(screen.getAllByRole("header").map((heading) => heading.props.children)).toEqual(["Today", "Yesterday", "Past"]);
    expect(screen.queryByText(/ ago$|just now/)).not.toBeOnTheScreen();
  });

  test("the times show by default, and when a bad publish sends words for the switch", async () => {
    await renderTile(<NotificationList01 {...fixtures.timesSwitchNotABoolean} />);
    for (const time of ["18 hours ago", "11 days ago", "14 days ago"]) expect(screen.getByText(time)).toBeOnTheScreen();
    expect(row(SALE_START)).toBeOnTheScreen();
  });

  test("draws a row with only a title or only text, skips one with neither, and leaves out a date it can't read", async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NotificationList01 {...fixtures.partlyEmpty} onOpen={onOpen} />);
    expect(screen.getByRole("button", { name: "Only a title, 2 hours ago" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Only some text, 3 hours ago" })).toBeOnTheScreen();
    expect(screen.queryByText("4 hours ago")).not.toBeOnTheScreen();
    expect(row("A date that can't be read, Sent some time")).toBeOnTheScreen();
    expect(row("No link, Nothing to open, 5 hours ago")).toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(2);
    await user.press(screen.getByText("Nothing to open"));
    expect(onOpen).not.toHaveBeenCalled();
    expect(insideSeparator("No link, Nothing to open, 5 hours ago")).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("on the first load, a spinner in the middle, named for screen readers, and no rows", async () => {
    await renderTile(<NotificationList01 {...fixtures.loading} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    const spinner = screen.getByRole("progressbar", { name: "Loading notifications" });
    expect(spinner).toHaveProp("color", THEME.colors.primary.light);
    expect(spinner.parent).toHaveStyle({ flex: 1, alignItems: "center", justifyContent: "center" });
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's words replace what the spinner says, and an emptied one falls back", async () => {
    await renderTile(<NotificationList01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Checking for news" })).toBeOnTheScreen();
    await renderTile(<NotificationList01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading notifications" })).toBeOnTheScreen();
  });

  test("loading again with rows on screen keeps the rows, without a spinner", async () => {
    await renderTile(<NotificationList01 {...fixtures.reloadingWithRows} />);
    expect(spinners()).toHaveLength(0);
    expect(screen.getByRole("button", { name: SALE_START })).toBeOnTheScreen();
  });

  test("on an error, says so (and tells VoiceOver), and offers Retry", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NotificationList01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByRole("alert", { name: "Couldn't load your notifications" })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("Couldn't load your notifications");
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    await user.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's error words replace the defaults, and emptied ones fall back", async () => {
    await renderTile(<NotificationList01 {...fixtures.errorRelabelled} />);
    expect(screen.getByRole("alert", { name: "No news right now" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toHaveTextContent("Try Again");
    await renderTile(<NotificationList01 {...fixtures.errorWordsCleared} />);
    expect(screen.getByRole("alert", { name: "Couldn't load your notifications" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Retry" })).toHaveTextContent("Retry");
  });

  test("Retry's words take the PM's colour; unset, the words that read on the brand colour (§6.2 rule 17)", async () => {
    await renderTile(<NotificationList01 {...fixtures.error} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#101010" });
    await renderTile(<NotificationList01 {...fixtures.error} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("a failed refresh keeps the rows already shown, without an error", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await renderTile(<NotificationList01 {...fixtures.errorWithRows} />);
    expect(screen.getByRole("button", { name: SALE_START })).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  test("pulling down asks the screen to refresh, with the spinner in the theme's colour", async () => {
    const onRefresh = jest.fn();
    const { rerender } = await renderTile(<NotificationList01 {...fixtures.sent} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props).toEqual(expect.objectContaining({ refreshing: false, tintColor: THEME.colors.primary.light }));
    await act(async () => pullToRefresh()?.props.onRefresh?.());
    expect(onRefresh).toHaveBeenCalledTimes(1);

    await rerender(<NotificationList01 {...fixtures.refreshing} onRefresh={onRefresh} />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    expect(screen.getByRole("button", { name: SALE_START })).toBeOnTheScreen();
  });

  test("can't be pulled to refresh without onRefresh; an error with nothing shown can be", async () => {
    await renderTile(<NotificationList01 {...fixtures.sent} />);
    expect(pullToRefresh()).toBeUndefined();
    await renderTile(<NotificationList01 {...fixtures.error} onRefresh={() => undefined} />);
    expect(pullToRefresh()).toBeDefined();
  });

  test("renders nothing when hidden, even while loading", async () => {
    await renderTile(<NotificationList01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<NotificationList01 {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with no notifications and nothing wrong, draws no rows, spinner or error (the screen shows its empty state)", async () => {
    await renderTile(<NotificationList01 {...fixtures.empty} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("leaves the screen's bottom inset and 16 more under the last row", async () => {
    await renderTile(<NotificationList01 {...fixtures.sent} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 16 }));
    await renderTile(<NotificationList01 {...fixtures.withBottomInset} />);
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 50 }));
  });

  test("the PM can hide the images and separators, cut the text to a line, and pick colours", async () => {
    await renderTile(<NotificationList01 {...fixtures.pmLook} onRefresh={() => undefined} />);
    expect(allOfType("Image")).toHaveLength(0);
    for (const name of [SALE_START, NEW_ARRIVALS, DISCOUNT_CODE]) expect(insideSeparator(name)).toHaveStyle({ borderBottomWidth: 0 });
    expect(screen.getByText("Our sale starts Thursday at 6pm CT")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("Thursday Sale")).toHaveStyle({ color: "#111111" });
    expect(screen.getByText("Our sale starts Thursday at 6pm CT")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("18 hours ago")).toHaveStyle({ color: "#333333" });
    expect(pullToRefresh()?.props.tintColor).toBe("#444444");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<NotificationList01 {...fixtures.themeColours} onRefresh={() => undefined} />);
    expect(screen.getByText("Thursday Sale")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByText("Our sale starts Thursday at 6pm CT")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(screen.getByText("18 hours ago")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(insideSeparator(SALE_START)).toHaveStyle({ borderBottomColor: THEME.colors.onBackground.light });
    expect(screen.getAllByRole("header")[0]).toHaveStyle({ color: THEME.colors.primary.light });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.accent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<NotificationList01 {...fixtures.badColours} onRefresh={() => undefined} />);
    expect(screen.getByText("Thursday Sale")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Our sale starts Thursday at 6pm CT")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("18 hours ago")).toHaveStyle({ color: "#707070" });
    expect(insideSeparator(SALE_START)).toHaveStyle({ borderBottomColor: "#ECECEC" });
    expect(screen.getAllByRole("header")[0]).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.primary.light);
    await renderTile(<NotificationList01 {...fixtures.error} accentColor="#GGGGGG" retryTextColor="" />);
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Retry")).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("the PM can size and round the images and colour the separators", async () => {
    await renderTile(<NotificationList01 {...fixtures.pmImagesAndSeparators} />);
    expect(imageIn(SALE_START)).toHaveStyle({ width: 72, height: 72, borderRadius: 36 });
    expect(insideSeparator(SALE_START)).toHaveStyle({ borderBottomColor: "#555555" });
  });

  test("a bad publish still draws every row, with its own sizes and spacing for what it got wrong", async () => {
    await renderTile(<NotificationList01 {...fixtures.badLiveLayerValues} />);
    expect(imageIn(SALE_START)).toHaveStyle({ width: 56, height: 56, borderRadius: 0 });
    expect(screen.getByText("Our sale starts Thursday at 6pm CT")).toHaveProp("numberOfLines", 6);
    expect(row(SALE_START)).toHaveStyle({ paddingLeft: 16, paddingRight: 16, marginBottom: 6 });
    expect(insideSeparator(SALE_START)).toHaveStyle({ paddingTop: 12, paddingBottom: 12 });
    expect(scroller().props.contentContainerStyle).toEqual(expect.objectContaining({ paddingBottom: 16 }));
    expect(row(DISCOUNT_CODE)).toBeOnTheScreen();
  });
});

describe("NotificationList01, left on screen", () => {
  const MINUTE_MS = 60_000;
  /** Which `setInterval` calls started a minute timer, by their place among the calls. */
  const minuteTimerCalls = (setIntervalCalls: ReadonlyArray<ReadonlyArray<unknown>>) =>
    setIntervalCalls.flatMap((call, place) => (call[1] === MINUTE_MS ? [place] : []));

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("moves its times on every minute, in the rows and to screen readers", async () => {
    // The clock runs as usual (so the list still lays out) and the test moves it a minute on.
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<NotificationList01 {...fixtures.everyAge} />);
    expect(screen.getByText("just now")).toBeOnTheScreen();
    expect(screen.getByText("5 minutes ago")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(MINUTE_MS);
    });
    expect(screen.getByText("6 minutes ago")).toBeOnTheScreen();
    expect(screen.getAllByText("1 minute ago")).toHaveLength(1);
    expect(screen.getByText("2 minutes ago")).toBeOnTheScreen();
    expect(screen.queryByText("just now")).not.toBeOnTheScreen();
    expect(row("Minutes old, 6 minutes ago")).toBeOnTheScreen();
  });

  test("stops its minute timer when it leaves the screen", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    const clearIntervalSpy = jest.spyOn(globalThis, "clearInterval");
    const { unmount } = await renderTile(<NotificationList01 {...fixtures.sent} />);
    const started = minuteTimerCalls(setIntervalSpy.mock.calls);
    expect(started).toHaveLength(1);
    const timer = setIntervalSpy.mock.results[started[0]].value;
    await unmount();
    expect(clearIntervalSpy).toHaveBeenCalledWith(timer);
  });

  test("starts no timer while it shows no rows", async () => {
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    await renderTile(<NotificationList01 {...fixtures.loading} />);
    await renderTile(<NotificationList01 {...fixtures.hidden} />);
    await renderTile(<NotificationList01 {...fixtures.error} />);
    expect(minuteTimerCalls(setIntervalSpy.mock.calls)).toHaveLength(0);
  });
});

describe("NotificationList01, by day", () => {
  /** The day headings and the notifications' titles, in the order drawn. */
  const headingsAndTitles = (titles: string[]) =>
    allOfType("Text")
      .map((element) => element.props.children)
      .filter((words): words is string => typeof words === "string" && (["Today", "Yesterday", "Past"].includes(words) || titles.includes(words)));
  const TITLES = Object.values(sentOverDays).map((notification) => notification.title as string);
  const rowTitled = (title: string) => screen.getByText(title).parent?.parent as HostElement;

  test("puts each notification under its day: Today, Yesterday, Past, by the phone's calendar", async () => {
    await renderTile(<NotificationList01 {...fixtures.byDay} />);
    expect(headingsAndTitles(TITLES)).toEqual([
      "Today",
      "New dresses this morning",
      "Yesterday",
      "Last night's show",
      "Sizes are back",
      "Past",
      "Weekend sale",
      "Sent some time",
    ]);
    expect(screen.getAllByRole("header").map((heading) => heading.props.children)).toEqual(["Today", "Yesterday", "Past"]);
  });

  test("draws the headings in their default look: 18 above, 4 below, 16 at the sides, the theme's onBackground, bold", async () => {
    await renderTile(<NotificationList01 {...fixtures.byDay} />);
    expect(screen.getByRole("header", { name: "Yesterday" })).toHaveStyle({
      paddingTop: 18,
      paddingRight: 16,
      paddingBottom: 4,
      paddingLeft: 16,
      color: THEME.colors.onBackground.light,
      fontSize: 15,
      fontWeight: "700",
    });
  });

  test("a hairline runs between the rows of a day, but not under a day's last row", async () => {
    await renderTile(<NotificationList01 {...fixtures.byDay} />);
    expect(rowTitled("Last night's show")).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
    expect(rowTitled("New dresses this morning")).toHaveStyle({ borderBottomWidth: 0 });
    expect(rowTitled("Sizes are back")).toHaveStyle({ borderBottomWidth: 0 });
    expect(rowTitled("Weekend sale")).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
    expect(rowTitled("Sent some time")).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("rows still open, and keep their times and names, under the headings", async () => {
    const onOpen = jest.fn();
    const user = userEvent.setup();
    await renderTile(<NotificationList01 {...fixtures.byDay} onOpen={onOpen} />);
    const morning = screen.getAllByRole("button")[0];
    expect(morning.props.accessibilityLabel).toMatch(/^New dresses this morning, Just landed. Tap to shop them., /);
    await user.press(morning);
    expect(onOpen).toHaveBeenCalledWith(sentOverDays.thisMorning);
  });

  test("keeps the headings in order whatever order the notifications come in, and leaves out a day with none", async () => {
    await renderTile(<NotificationList01 {...fixtures.byDayOutOfOrderNoYesterday} />);
    expect(headingsAndTitles(TITLES)).toEqual(["Today", "New dresses this morning", "Past", "Weekend sale", "Sent some time"]);
    expect(screen.queryByText("Yesterday")).not.toBeOnTheScreen();
  });

  test("the PM's words, colour, font and spacing replace the headings' defaults", async () => {
    await renderTile(<NotificationList01 {...fixtures.byDayRelabelled} />);
    expect(screen.getAllByRole("header").map((heading) => heading.props.children)).toEqual(["Aujourd'hui", "Hier", "Plus tôt"]);
    expect(screen.getByRole("header", { name: "Hier" })).toHaveStyle({
      color: "#5D4037",
      fontSize: 18,
      fontWeight: "600",
      paddingTop: 24,
      paddingLeft: 20,
      paddingBottom: 4,
    });
  });

  test("cleared or bad heading words fall back to the defaults, and a bad spacing side keeps its own", async () => {
    await renderTile(<NotificationList01 {...fixtures.byDayWordsCleared} />);
    expect(screen.getAllByRole("header").map((heading) => heading.props.children)).toEqual(["Today", "Yesterday", "Past"]);
    expect(screen.getByRole("header", { name: "Today" })).toHaveStyle({ paddingTop: 18, paddingLeft: 16, marginTop: 6 });
  });

  test("off by default, and on a bad publish: one list with no headings", async () => {
    await renderTile(<NotificationList01 {...fixtures.sent} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    await renderTile(<NotificationList01 {...fixtures.byDayNotABoolean} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(rowTitled("New dresses this morning")).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
  });
});

describe("NotificationList01, image placeholder (ENG-949)", () => {
  const placeholders = () => screen.queryAllByTestId("notification-placeholder");

  test("on by default: a notification without an image shows the app's icon, filling the image's box with its corners", async () => {
    await renderTile(<NotificationList01 {...fixtures.withAppIcon} />);
    // In the image's place: first in the row, before the words.
    const picture = insideSeparator(DISCOUNT_CODE).children[0] as HostElement;
    expect(picture).toHaveProp("testID", "notification-placeholder");
    expect(picture).toHaveProp("source", APP_INFO.icon);
    expect(picture).toHaveProp("resizeMode", "cover");
    expect(picture).toHaveStyle({ width: 56, height: 56, borderRadius: 8, backgroundColor: "#F1F1F1" });
    // A notification with an image keeps it.
    expect(imageIn(SALE_START)).toHaveProp("source", { uri: "https://cdn.example.com/notifications/thursday-sale.jpg" });
    expect(placeholders()).toHaveLength(1);
  });

  test("the PM's picture in place of the app's icon, at the image's size and corners", async () => {
    await renderTile(<NotificationList01 {...fixtures.placeholderPicked} />);
    const [picture] = placeholders();
    expect(picture).toHaveProp("source", { uri: "https://cdn.example.com/notifications/store-mark.png" });
    expect(picture).toHaveStyle({ width: 72, height: 72, borderRadius: 36 });
  });

  test("a picture that can't be drawn keeps the app's icon", async () => {
    await renderTile(<NotificationList01 {...fixtures.placeholderNotHttps} />);
    expect(placeholders()[0]).toHaveProp("source", APP_INFO.icon);
    await renderTile(<NotificationList01 {...fixtures.placeholderNotWords} />);
    expect(placeholders()[0]).toHaveProp("source", APP_INFO.icon);
  });

  test("turned off, or with images hidden, nothing takes the image's place; a bad publish of the switch keeps it on", async () => {
    await renderTile(<NotificationList01 {...fixtures.placeholderOff} />);
    expect(placeholders()).toHaveLength(0);
    expect(imageIn(DISCOUNT_CODE)).toBeUndefined();
    await renderTile(<NotificationList01 {...fixtures.placeholderWithoutImages} />);
    expect(placeholders()).toHaveLength(0);
    expect(allOfType("Image")).toHaveLength(0);
    await renderTile(<NotificationList01 {...fixtures.placeholderNotABoolean} />);
    expect(placeholders()).toHaveLength(1);
  });

  test("with no app icon from the screen and no picture of the PM's, nothing takes the image's place", async () => {
    await renderTile(<NotificationList01 {...fixtures.sent} />);
    expect(placeholders()).toHaveLength(0);
  });
});

describe("NotificationList01, the arrow", () => {
  test("only on a notification that opens somewhere, in the PM's colour; hidden when they turn it off", async () => {
    const canOpen = (notification: { link: string | null }) => notification.link !== null;
    await renderTile(<NotificationList01 {...fixtures.sent} canOpen={canOpen} openArrowColor="#123456" />);
    // The sale and the new arrivals have a link, the discount code none.
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(2);
    expect(screen.getAllByTestId("icon:chevron-forward")[0]).toHaveProp("color", "#123456");
    await renderTile(<NotificationList01 {...fixtures.sent} canOpen={canOpen} showOpenArrow={false} />);
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
  });
});
