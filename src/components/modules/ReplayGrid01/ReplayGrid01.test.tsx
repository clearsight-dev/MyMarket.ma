import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text, type RefreshControlProps } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures, replays } from "./fixtures";
import ReplayGrid01 from "./index";

const MINUTE_MS = 60_000;

/** What a screen reader says for each card of the default grid: title, how long ago, views. */
const SWEATERS = "Replay: Cozy Sweater Try-On, 1 hour ago, 1200 views";
const HOLIDAY = "Replay: Holiday Dresses Preview, 3 days ago, 2000 views";
const JEWELRY = "Replay: Gold Jewelry Restock, just now, 1500000 views";
const FIRST_LOOK = "Replay: First Look: Winter Coats, 1 minute ago, 1 view";

/** Every host element of a type on screen. */
function allOfType(type: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

const cardNames = () => screen.getAllByRole("button").map((card) => card.props.accessibilityLabel);
const card = (name: string) => screen.getByRole("button", { name });
/** A card's poster: the box its photo, play button and views pill sit in. */
const posterOf = (name: string) => card(name).children[0] as HostElement;
/** The cell a card sits in: its padding makes the grid's edges and gaps. */
const cellOf = (name: string) => card(name).parent as HostElement;
const scroller = () => allOfType("RCTScrollView")[0];
/** The pull-to-refresh the grid carries (React Native's stand-in draws none of its props); undefined when it can't be pulled. */
const pullToRefresh = () => scroller().props.refreshControl as ReactElement<RefreshControlProps> | undefined;

/** Scrolls the grid as a shopper's finger does, to `y` points from the top. */
async function scrollTo(y: number) {
  await fireEvent.scroll(scroller(), {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 400, height: 3000 },
      layoutMeasurement: { width: 400, height: 900 },
    },
  });
  await waitForFrame();
}

describe("ReplayGrid01", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("draws a card per recording, newest first: poster, views, title and how long ago", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.shows} />);
    expect(cardNames()).toEqual([SWEATERS, HOLIDAY, JEWELRY, FIRST_LOOK]);
    for (const words of ["Cozy Sweater Try-On", "1 hour ago", "3 days ago", "just now", "1 minute ago"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
    for (const views of ["1.2k", "2k", "1.5M", "1"]) expect(screen.getByText(views)).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:play")).toHaveLength(4);
    expect(screen.getAllByTestId("icon:eye-outline")).toHaveLength(4);
    // The jewelry show has no poster: its card keeps its plain colour.
    expect(allOfType("Image").map((image) => image.props.source)).toEqual([
      { uri: replays.sweaters.thumbnailUrl },
      { uri: replays.holiday.thumbnailUrl },
      { uri: replays.firstLook.thumbnailUrl },
    ]);
  });

  test("lays the cards out two to a row: 16 from the screen's edges, 12 between the cards and under each row", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.shows} />);
    expect(cellOf(SWEATERS)).toHaveStyle({ paddingLeft: 16, paddingRight: 6, paddingBottom: 12 });
    expect(cellOf(HOLIDAY)).toHaveStyle({ paddingLeft: 6, paddingRight: 16, paddingBottom: 12 });
    expect(cellOf(JEWELRY)).toHaveStyle({ paddingLeft: 16, paddingRight: 6 });
    expect(posterOf(SWEATERS)).toHaveStyle({ aspectRatio: 1 / 1.43, borderRadius: 10, backgroundColor: "#F1F1F1" });
  });

  test("a card opens its recording", async () => {
    const onPressReplay = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayGrid01 {...fixtures.shows} onPressReplay={onPressReplay} />);
    await user.press(card(HOLIDAY));
    expect(onPressReplay).toHaveBeenCalledWith(replays.holiday);
    expect(onPressReplay).toHaveBeenCalledTimes(1);
  });

  test("its children scroll above the cards", async () => {
    await renderTile(
      <ReplayGrid01 {...fixtures.shows}>
        <Text accessibilityRole="header">Shop Past lives</Text>
      </ReplayGrid01>,
    );
    const order = allOfType("Text").map((text) => text.props.children);
    expect(order.indexOf("Shop Past lives")).toBeLessThan(order.indexOf("Cozy Sweater Try-On"));
    expect(screen.getByRole("header", { name: "Shop Past lives" })).toBeOnTheScreen();
  });

  test("on the first load, a spinner under its children, named for screen readers", async () => {
    await renderTile(
      <ReplayGrid01 {...fixtures.firstLoad}>
        <Text>Live now</Text>
      </ReplayGrid01>,
    );
    expect(screen.getByText("Live now")).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading shows" })).toHaveStyle({ paddingVertical: 48 });
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("loading again with cards on screen keeps the cards, without a spinner", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.reloadingWithShows} />);
    expect(spinners()).toHaveLength(0);
    expect(card(SWEATERS)).toBeOnTheScreen();
  });

  test("with nothing loading and nothing to show, draws only its children", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.nothingToShow} />);
    expect(spinners()).toHaveLength(0);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("while the next page loads, a spinner under the last row, named for screen readers", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.loadingMore} />);
    expect(card(FIRST_LOOK)).toBeOnTheScreen();
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Loading more shows" })).toHaveStyle({ paddingVertical: 16 });
  });

  test("asks the screen for the next page once the shopper scrolls near the end, and not before", async () => {
    const onEndReached = jest.fn();
    await renderTile(<ReplayGrid01 {...fixtures.many} onEndReached={onEndReached} />);
    expect(onEndReached).not.toHaveBeenCalled();
    await scrollTo(300);
    expect(onEndReached).not.toHaveBeenCalled();
    await scrollTo(1700);
    expect(onEndReached).toHaveBeenCalledTimes(1);
  });

  test("pulled, it asks the screen to refresh, and shows the spinner while the screen says it is refreshing", async () => {
    const onRefresh = jest.fn();
    await renderTile(<ReplayGrid01 {...fixtures.shows} onRefresh={onRefresh} refreshing />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.primary.light);
    await act(async () => pullToRefresh()?.props.onRefresh?.());
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test("can't be pulled when the screen offers no refresh", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.shows} />);
    expect(pullToRefresh()).toBeUndefined();
  });

  test("renders nothing while the screen shows its empty or error state, children included", async () => {
    await renderTile(
      <ReplayGrid01 {...fixtures.hidden}>
        <Text>Shop Past lives</Text>
      </ReplayGrid01>,
    );
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a recording without a date has no time line", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.withoutDate} />);
    expect(cardNames()).toEqual(["Replay: Boots and Booties, 87 views"]);
    expect(screen.getByText("87")).toBeOnTheScreen();
  });

  test("the PM can hide the views and how long ago", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.extrasHidden} />);
    expect(screen.queryByTestId("icon:eye-outline")).not.toBeOnTheScreen();
    expect(screen.queryByText("1 hour ago")).not.toBeOnTheScreen();
    expect(cardNames()[0]).toBe("Replay: Cozy Sweater Try-On");
  });

  test("moves its times on every minute, on the cards and in their names", async () => {
    // The clock runs as usual (so the list still lays out) and the test moves it a minute on.
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<ReplayGrid01 {...fixtures.shows} />);
    expect(screen.getByText("just now")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(MINUTE_MS);
    });
    await waitForFrame();
    expect(screen.queryByText("just now")).not.toBeOnTheScreen();
    expect(screen.getByText("2 minutes ago")).toBeOnTheScreen();
    expect(card("Replay: Gold Jewelry Restock, 1 minute ago, 1500000 views")).toBeOnTheScreen();
  });

  test("the PM's words replace the defaults, on the cards, in their names and on the spinner", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.relabelled} />);
    for (const words of ["an hour ago", "3d ago", "moments ago", "1.2K", "1.5m"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(cardNames()).toEqual([
      "Cozy Sweater Try-On (recorded), an hour ago, watched 1200 times",
      "Holiday Dresses Preview (recorded), 3d ago, watched 2000 times",
      "Gold Jewelry Restock (recorded), moments ago, watched 1500000 times",
      "First Look: Winter Coats (recorded), 1 minute ago, watched once",
    ]);
    expect(screen.getByRole("progressbar", { name: "Fetching older shows" })).toBeOnTheScreen();
  });

  test("every word the PM cleared falls back to its default: a card and a spinner always have a name", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.wordsCleared} />);
    expect(cardNames()).toEqual([SWEATERS, HOLIDAY, JEWELRY, FIRST_LOOK]);
    expect(screen.getByText("1.2k")).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading more shows" })).toBeOnTheScreen();
  });

  test("draws in its default look: ink titles, muted times, a washed views pill", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.shows} />);
    expect(screen.getByText("Cozy Sweater Try-On")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14 });
    expect(screen.getByText("1 hour ago")).toHaveStyle({ color: "#707070", fontSize: 12 });
    expect(screen.getByText("1.2k").parent).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("1.2k")).toHaveStyle({ color: "#FFFFFF" });
  });

  test("the PM's colours and corners replace the defaults", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.restyled} />);
    expect(posterOf(SWEATERS)).toHaveStyle({ borderRadius: 0 });
    expect(screen.getByText("Cozy Sweater Try-On")).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByText("1 hour ago")).toHaveStyle({ color: "#A94D62" });
    expect(screen.getByText("1.2k").parent).toHaveStyle({ backgroundColor: "#000000" });
    expect(screen.getByText("1.2k")).toHaveStyle({ color: "#FFF8E1" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.badColours} onRefresh={() => undefined} />);
    expect(screen.getByText("Cozy Sweater Try-On")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("1 hour ago")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("1.2k").parent).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("1.2k")).toHaveStyle({ color: "#FFFFFF" });
    expect(pullToRefresh()?.props.tintColor).toBe(THEME.colors.primary.light);
  });

  test("a bad publish still renders: the gap and spacing fall back side by side, the corners stay in range", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.badLiveLayerValues} />);
    expect(posterOf(SWEATERS)).toHaveStyle({ borderRadius: 16 });
    // The default 16 edges and 12 gap, and the good bottom of 20.
    expect(cellOf(SWEATERS)).toHaveStyle({ paddingLeft: 16, paddingRight: 6, paddingBottom: 20 });
    expect(cellOf(HOLIDAY)).toHaveStyle({ paddingLeft: 6, paddingRight: 16 });
  });

  test("a view count that isn't a count and a date that isn't a date are left out, not drawn as NaN", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.badFeedValues} />);
    expect(cardNames()).toEqual(["Replay: Cozy Sweater Try-On"]);
    expect(screen.queryByText(/NaN/)).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:eye-outline")).not.toBeOnTheScreen();
  });

  test("a recording that isn't one, or has no id, is skipped; a poster or date that isn't words is left out", async () => {
    const onPressReplay = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayGrid01 {...fixtures.badRecordings} onPressReplay={onPressReplay} />);
    expect(cardNames()).toEqual(["Replay: Boots and Booties, 87 views", SWEATERS]);
    expect(allOfType("Image").map((image) => image.props.source)).toEqual([{ uri: replays.sweaters.thumbnailUrl }]);
    // The tap still hands back the SDK's recording as it was given.
    await user.press(card(SWEATERS));
    expect(onPressReplay).toHaveBeenCalledWith(replays.sweaters);
  });
});

describe("ReplayGrid01, dates", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("writes the day and time each show was published instead of how long ago, on the card and in its name", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.dates} />);
    expect(screen.getByText("23 Sep 2026, 03:44 pm")).toBeOnTheScreen();
    expect(screen.getByText("05 Jan 2026, 09:07 am")).toBeOnTheScreen();
    expect(screen.getByText("31 Dec 2026, 12:30 am")).toBeOnTheScreen();
    expect(screen.getByText("23 Sep 2026, 03:44 pm")).toHaveStyle({ color: "#707070" });
    expect(cardNames()).toEqual([
      "Replay: Wednesday Live Show, 23 Sep 2026, 03:44 pm, 40 views",
      "Replay: New Year Restock, 05 Jan 2026, 09:07 am, 12 views",
      "Replay: Late Night Drop, 31 Dec 2026, 12:30 am, 3 views",
    ]);
  });

  test("with the views pill off, each name is the title and the date", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.datesWithoutViews} />);
    expect(screen.queryByTestId("icon:eye-outline")).not.toBeOnTheScreen();
    expect(cardNames()).toEqual([
      "Replay: Wednesday Live Show, 23 Sep 2026, 03:44 pm",
      "Replay: New Year Restock, 05 Jan 2026, 09:07 am",
      "Replay: Late Night Drop, 31 Dec 2026, 12:30 am",
    ]);
  });

  test("the PM's month and am/pm words replace the defaults", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.datesRelabelled} />);
    expect(screen.getByText("23 sept 2026, 03:44 PM")).toBeOnTheScreen();
    expect(screen.getByText("05 janv 2026, 09:07 AM")).toBeOnTheScreen();
  });

  test("fewer than twelve months, and am/pm words cleared or not words, keep the defaults", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.datesWordsCleared} />);
    expect(screen.getByText("23 Sep 2026, 03:44 pm")).toBeOnTheScreen();
    expect(screen.getByText("05 Jan 2026, 09:07 am")).toBeOnTheScreen();
  });

  test("the PM can hide the time, and a show without a usable date has none", async () => {
    await renderTile(<ReplayGrid01 {...fixtures.datesHidden} />);
    expect(screen.queryByText(/2026/)).not.toBeOnTheScreen();
    await renderTile(<ReplayGrid01 {...fixtures.datesMissing} />);
    expect(cardNames()).toEqual(["Replay: Boots and Booties, 87 views", "Replay: Cozy Sweater Try-On, 1200 views"]);
    expect(screen.queryByText(/ago|NaN|Invalid/)).not.toBeOnTheScreen();
  });

  test("a date never moves, so it starts no minute timer", async () => {
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    await renderTile(<ReplayGrid01 {...fixtures.dates} />);
    expect(setIntervalSpy.mock.calls.filter((call) => call[1] === MINUTE_MS)).toHaveLength(0);
  });
});

// 2026-10-23 (Head of Engineering: "Rail + Live tab grid"): LiveSalesRail01's Replay Picture, the same choice.
describe("ReplayGrid01: Replay Picture", () => {
  const covered = [
    { ...replays.sweaters, coverUrl: "https://cdn.example.com/covers/sweaters.png" },
    { ...replays.holiday, coverUrl: null },
  ];
  const pictures = () => allOfType("Image").map((image) => image.props.source?.uri);

  test("by default the recording's picture; Show's Cover: each show's cover, the recording's where it has none", async () => {
    await renderTile(<ReplayGrid01 replays={covered} />);
    expect(pictures()).toEqual([replays.sweaters.thumbnailUrl, replays.holiday.thumbnailUrl]);
    await renderTile(<ReplayGrid01 replays={covered} replayPicture="cover" />);
    expect(pictures()).toEqual(["https://cdn.example.com/covers/sweaters.png", replays.holiday.thumbnailUrl]);
  });
});
