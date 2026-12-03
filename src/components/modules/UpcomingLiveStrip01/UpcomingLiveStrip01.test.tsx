import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, AppState, Dimensions, FlatList, type AppStateStatus, type FlatListProps } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { FIXTURES_NOW, fixtures } from "./fixtures";
import UpcomingLiveStrip01 from "./index";

// The tests' stand-in for the package (src/test/setup.ts), with its upcoming shows' plain helpers
// (0.17.0, `dist/upcomingShows`) until the stand-in carries them itself.

/** A show's strip: the button named for its title and time (after STARTING SOON when it is). */
const stripButton = (title: string) => screen.getByRole("button", { name: new RegExp(`(^|, )${title}, `) });
/** Each show's Remind me. */
const remindButtons = () => screen.getAllByRole("button", { name: /^Remind me: / });
/** The strip's box: the strip button's parent, which also holds the reminder button. */
const stripBox = (title: string) => stripButton(title).parent as HostElement;
/** The props the tile last gave its row's list, or none when it drew no list. */
function listProps(render: ReturnType<typeof jest.spyOn>): FlatListProps<unknown> | undefined {
  return (render.mock.contexts.at(-1) as FlatList<unknown> | undefined)?.props;
}
/** The open window (the sheet), drawn by the tile; none while it is closed. */
const windows = () => drawnByTile().filter((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal");
/** The open window holding `title`, as a shopper sees it. */
function windowWith(title: string) {
  const window = windows().find((open) => within(open).queryByRole("header", { name: title }));
  if (!window) throw new Error(`no open window titled "${title}"`);
  return window;
}
const ASK = "Want a ping when Host goes live?";

/** The countdown on the first picture. */
const pictureClock = () => (within(screen.getAllByTestId("show-picture")[0]).getByText(/^\d\d:\d\d/).children[0] as string);

describe("UpcomingLiveStrip01", () => {
  // Tuesday noon, the fixtures' clock, so each show's time left reads the same however long the tests take.
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true, now: FIXTURES_NOW });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  test("with no show coming, or hidden, it draws nothing and takes no room", async () => {
    for (const props of [fixtures.none, fixtures.noData, fixtures.hidden, fixtures.notAList]) {
      await renderTile(<UpcomingLiveStrip01 {...props} />);
      expect(drawnByTile()).toHaveLength(0);
    }
  });

  test("one show: the tile's heading, then a single strip the whole width, with a tear-off date, title, time left and Remind me", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingLiveStrip01 {...fixtures.one} />);
    expect(listProps(render)).toBeUndefined();
    const box = stripBox("Christmas jewelry part 2");
    expect(box).toHaveStyle({ alignSelf: "stretch", height: 88, borderRadius: 14, borderWidth: 1, borderColor: "#E6E3DE", padding: 10, gap: 12 });
    expect(box).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(box.parent).toHaveStyle({ paddingLeft: 16, paddingRight: 16 });
    expect(stripButton("Christmas jewelry part 2")).toHaveProp("accessibilityLabel", "Christmas jewelry part 2, Tue 7:00 PM");
    expect(stripButton("Christmas jewelry part 2")).toHaveProp("accessibilityValue", { text: "Starts in 7h 0m" });
    const tearOff = screen.getByTestId("tear-off-date");
    expect(tearOff).toHaveStyle({ width: 62, height: 66, borderRadius: 10 });
    expect(within(tearOff).getByText("TODAY")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 11, fontWeight: "700", textTransform: "uppercase" });
    expect(within(tearOff).getByText("7:00")).toHaveStyle({ fontSize: 19, fontWeight: "700", color: THEME.colors.onBackground.light });
    expect(within(tearOff).getByText("PM")).toHaveStyle({ fontSize: 11, fontWeight: "600", color: "#707070" });
    const heading = screen.getByRole("header", { name: "Upcoming Live" });
    expect(heading).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 17.5, fontWeight: "600" });
    expect(heading.parent).toHaveStyle({ paddingTop: 10.5, paddingRight: 16, paddingBottom: 10.5, paddingLeft: 14 });
    expect(screen.queryByText("UPCOMING LIVE")).toBeNull();
    expect(screen.getByText("Christmas jewelry part 2")).toHaveStyle({ fontSize: 14, fontWeight: "700" });
    expect(screen.getByText("Christmas jewelry part 2")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("in 7h 0m")).toHaveStyle({ fontSize: 12, color: "#707070" });
    const remind = screen.getByRole("button", { name: "Remind me: Christmas jewelry part 2" });
    expect(remind).toHaveStyle({ height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: THEME.colors.primary.light });
    expect(within(remind).getByText("Remind me")).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 13, fontWeight: "700" });
    expect(within(remind).getByTestId("icon:notifications-outline")).toHaveProp("size", 15);
    expect(screen.queryByTestId("starting-soon-dot")).toBeNull();
  });

  test("several shows: a row that scrolls sideways, each strip the screen less the inset and a peek of the next (300–380), 10 apart, TODAY, TMRW or the day", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} />);
    expect(listProps(render)?.horizontal).toBe(true);
    expect(listProps(render)?.contentContainerStyle).toMatchObject({ paddingLeft: 16, paddingRight: 16, gap: 10 });
    for (const title of ["Christmas jewelry part 2", "Morning drops", "Thursday night auction"]) {
      expect(stripBox(title)).toHaveStyle({ width: Math.min(380, Math.max(300, Dimensions.get("window").width - 16 - 48)) });
    }
    expect(screen.getByText("TODAY")).toBeOnTheScreen();
    expect(screen.getByText("TMRW")).toBeOnTheScreen();
    expect(screen.getByText("Thu")).toBeOnTheScreen();
    expect(screen.getByText("10:30")).toBeOnTheScreen();
    expect(screen.getByText("AM")).toBeOnTheScreen();
    expect(screen.getByText("in 22h 30m")).toBeOnTheScreen();
    expect(screen.getByText("in 2 days")).toBeOnTheScreen();
  });

  test("Show Heading off: no heading, the strips as they are", async () => {
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} showTitle={false} />);
    expect(screen.queryByRole("header")).toBeNull();
    expect(remindButtons()).toHaveLength(3);
  });

  test("the row holds 5 shows, or the PM's number", async () => {
    await renderTile(<UpcomingLiveStrip01 {...fixtures.eight} />);
    expect(remindButtons()).toHaveLength(5);
    await renderTile(<UpcomingLiveStrip01 {...fixtures.eight} maxShows={2} />);
    expect(remindButtons()).toHaveLength(2);
  });

  test("a tap on the strip opens the show; Remind me opens the sheet and doesn't open the show", async () => {
    const onPressShow = jest.fn();
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} onPressShow={onPressShow} />);
    await user().press(stripButton("Morning drops"));
    expect(onPressShow).toHaveBeenCalledWith(fixtures.several.shows[1]);
    const remind = screen.getByRole("button", { name: "Remind me: Morning drops" });
    expect(insideAnotherControl(remind)).toBe(false);
    expect(windows()).toHaveLength(0);
    await user().press(remind);
    const sheet = within(windowWith(ASK));
    expect(sheet.getByText("Turn on notifications and we'll ping you when the show starts.")).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Turn on notifications" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(sheet.getByRole("button", { name: "Add to calendar instead" })).toBeOnTheScreen();
    expect(sheet.getByRole("button", { name: "Not now" })).toBeOnTheScreen();
    expect(onPressShow).toHaveBeenCalledTimes(1);
  });

  test("Remind me reads the same whatever notifications are: a bell and its words, never a calendar", async () => {
    for (const props of [fixtures.several, fixtures.reminded]) {
      await renderTile(<UpcomingLiveStrip01 {...props} />);
      const remind = screen.getByRole("button", { name: "Remind me: Christmas jewelry part 2" });
      expect(within(remind).getByText("Remind me")).toHaveStyle({ color: THEME.colors.primary.light });
      expect(within(remind).getByTestId("icon:notifications-outline")).toBeOnTheScreen();
      expect(screen.queryByTestId("icon:calendar-outline")).toBeNull();
    }
  });

  test("Turn on that the phone allows turns the question into You're on the list, for the show tapped", async () => {
    const onTurnOnPush = jest.fn(async () => "on" as const);
    const onAddToCalendar = jest.fn();
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} onTurnOnPush={onTurnOnPush} onAddToCalendar={onAddToCalendar} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Turn on notifications" }));
    expect(onTurnOnPush).toHaveBeenCalledTimes(1);
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.getByText("We'll let you know the moment Host goes live.")).toBeOnTheScreen();
    expect(sheet.getByText("Morning drops")).toBeOnTheScreen();
    await user().press(sheet.getByRole("button", { name: "Add to calendar" }));
    expect(onAddToCalendar).toHaveBeenCalledWith(fixtures.several.shows[1]);
    await user().press(sheet.getByRole("button", { name: "Done" }));
    expect(windows()).toHaveLength(0);
  });

  test("notifications on: Remind me opens You're on the list with Add to calendar for that show, nothing to turn on", async () => {
    const onTurnOnPush = jest.fn(async () => "on" as const);
    const onAddToCalendar = jest.fn();
    await renderTile(<UpcomingLiveStrip01 {...fixtures.reminded} onTurnOnPush={onTurnOnPush} onAddToCalendar={onAddToCalendar} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    const sheet = within(windowWith("You're on the list"));
    expect(sheet.queryByRole("button", { name: "Turn on notifications" })).toBeNull();
    await user().press(sheet.getByRole("button", { name: "Add to calendar" }));
    expect(onAddToCalendar).toHaveBeenCalledWith(fixtures.reminded.shows[1]);
    expect(onTurnOnPush).not.toHaveBeenCalled();
  });

  test("Remind me reads the phone afresh: its answer decides the sheet, and a failed read falls back to notificationsOn", async () => {
    const { rerender } = await renderTile(<UpcomingLiveStrip01 {...fixtures.several} checkNotificationsOn={async () => true} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    expect(windowWith("You're on the list")).toBeTruthy();
    await user().press(screen.getByRole("button", { name: "Done" }));
    await rerender(<UpcomingLiveStrip01 {...fixtures.reminded} checkNotificationsOn={async () => false} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    expect(windowWith(ASK)).toBeTruthy();
    await user().press(screen.getByRole("button", { name: "Not now" }));
    await rerender(<UpcomingLiveStrip01 {...fixtures.reminded} checkNotificationsOn={async () => Promise.reject(new Error("no push"))} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    expect(windowWith("You're on the list")).toBeTruthy();
  });

  test("a Remind me that ends with notifications on counts, and the answered count shows above the title at once", async () => {
    const onReminded = jest.fn(async (): Promise<number | null> => 42);
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} checkNotificationsOn={async () => true} onReminded={onReminded} />);
    expect(screen.queryByText(/waiting/)).toBeNull();
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    expect(onReminded).toHaveBeenCalledWith(fixtures.several.shows[1]);
    expect(screen.getByText("42 waiting")).toBeOnTheScreen();
    expect(screen.getByText("in 22h 30m")).toBeOnTheScreen();
  });

  test("off, then Turn on that the phone allows counts; Not now and a refusal don't", async () => {
    const onReminded = jest.fn(async (): Promise<number | null> => 3);
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} onTurnOnPush={async () => "denied" as const} onReminded={onReminded} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Not now" }));
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Turn on notifications" }));
    expect(onReminded).not.toHaveBeenCalled();

    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} onTurnOnPush={async () => "on" as const} onReminded={onReminded} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Turn on notifications" }));
    expect(onReminded).toHaveBeenCalledTimes(1);
    // Two sheets in, the clock has moved on: the count is what's checked.
    expect(screen.getByText("3 waiting")).toBeOnTheScreen();
  });

  test("the read count shows from the PM's minimum, in the PM's words, unless switched off", async () => {
    const counted = fixtures.several.shows.map((each, index) => ({ ...each, reminderCount: [12, 4, 0][index] }));
    const { rerender } = await renderTile(<UpcomingLiveStrip01 shows={counted} />);
    expect(screen.getByText("12 waiting")).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 11, fontWeight: "700" });
    expect(screen.getByText("4 waiting")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:people-outline")).toHaveLength(2);
    expect(screen.getByText("in 7h 0m")).toBeOnTheScreen();
    await rerender(<UpcomingLiveStrip01 shows={counted} waitingFrom={5} waitingLabel="{count} set a reminder" />);
    expect(screen.getByText("12 set a reminder")).toBeOnTheScreen();
    expect(screen.queryByText("4 set a reminder")).toBeNull();
    await rerender(<UpcomingLiveStrip01 shows={counted} showWaiting={false} />);
    expect(screen.queryByText(/waiting/)).toBeNull();
  });

  test("from 15 minutes before, STARTING SOON takes the line above the title and the count follows the time", async () => {
    const soonShow = { ...fixtures.startingSoon.shows[0], reminderCount: 9 };
    await renderTile(<UpcomingLiveStrip01 shows={[soonShow]} />);
    expect(screen.getByText("STARTING SOON")).toBeOnTheScreen();
    expect(screen.getByText(/^in \d+m · 9 waiting$/)).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:people-outline")).toBeNull();
  });

  test("Turn on answered denied keeps the question, now Open settings, which opens Settings", async () => {
    const onOpenSettings = jest.fn();
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} onTurnOnPush={async () => "denied" as const} onOpenSettings={onOpenSettings} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Turn on notifications" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Open settings" }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(windows()).toHaveLength(0);
  });

  test("notifications refused for good: Open settings in Turn on's place, without asking the phone", async () => {
    const onTurnOnPush = jest.fn(async () => "on" as const);
    const onOpenSettings = jest.fn();
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} pushPermission="denied" onTurnOnPush={onTurnOnPush} onOpenSettings={onOpenSettings} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Open settings" }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(onTurnOnPush).not.toHaveBeenCalled();
  });

  test("Add to calendar instead opens that show's entry and closes; Not now closes", async () => {
    const onAddToCalendar = jest.fn();
    await renderTile(<UpcomingLiveStrip01 {...fixtures.several} onAddToCalendar={onAddToCalendar} />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Add to calendar instead" }));
    expect(onAddToCalendar).toHaveBeenCalledWith(fixtures.several.shows[1]);
    expect(windows()).toHaveLength(0);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    await user().press(within(windowWith(ASK)).getByRole("button", { name: "Not now" }));
    expect(windows()).toHaveLength(0);
  });

  test("a show naming no host: the store fills {host}, then the PM's words", async () => {
    const unnamed = fixtures.several.shows.map((each) => ({ ...each, hostName: null }));
    const { rerender } = await renderTile(<UpcomingLiveStrip01 shows={unnamed} storeName="Your Store" />);
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    expect(windowWith("Want a ping when Your Store goes live?")).toBeTruthy();
    await rerender(<UpcomingLiveStrip01 shows={unnamed} hostFallback="us" />);
    expect(windowWith("Want a ping when us goes live?")).toBeTruthy();
  });

  test("15 minutes before: STARTING SOON beside a pulsing live-red dot, and SOON on the date", async () => {
    const loop = jest.spyOn(Animated, "loop");
    await renderTile(<UpcomingLiveStrip01 {...fixtures.startingSoon} />);
    expect(screen.getByText("STARTING SOON")).toHaveStyle({ color: "#E23B2B" });
    expect(screen.getByTestId("starting-soon-dot")).toHaveStyle({ width: 7, height: 7, backgroundColor: "#E23B2B" });
    expect(loop).toHaveBeenCalled();
    expect(screen.getByText("SOON")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("SOON").parent).toHaveStyle({ backgroundColor: "#E23B2B" });
    expect(screen.getByText("in 10m")).toBeOnTheScreen();
  });

  test("with reduce motion on, the dot stays still", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const loop = jest.spyOn(Animated, "loop");
    await renderTile(<UpcomingLiveStrip01 {...fixtures.startingSoon} />);
    expect(screen.getByTestId("starting-soon-dot")).toBeOnTheScreen();
    expect(loop).not.toHaveBeenCalled();
  });

  test("late: STARTING SOON and Starting any minute", async () => {
    await renderTile(<UpcomingLiveStrip01 {...fixtures.late} />);
    expect(screen.getByText("STARTING SOON")).toBeOnTheScreen();
    expect(screen.getByText("Starting any minute")).toBeOnTheScreen();
    expect(stripButton("Flash sale")).toHaveProp("accessibilityValue", { text: "Starting any minute" });
  });

  test("the picture with a countdown and a round bell: the clock on the picture, the day and time under the title", async () => {
    const { rerender } = await renderTile(<UpcomingLiveStrip01 {...fixtures.bandAndBell} />);
    expect(screen.queryByTestId("tear-off-date")).toBeNull();
    const pictures = screen.getAllByTestId("show-picture");
    expect(pictures[0]).toHaveStyle({ width: 66, height: 66, borderRadius: 10 });
    expect(within(pictures[0]).getByText("07:00:00").parent).toHaveStyle({ backgroundColor: "rgba(20,20,20,0.8)" });
    expect(within(pictures[0]).getByText("07:00:00")).toHaveStyle({ color: "#FFFFFF", fontSize: 11, fontWeight: "700", fontVariant: ["tabular-nums"] });
    expect(screen.getByText("Tue 7:00 PM")).toBeOnTheScreen();
    expect(screen.getByText("Thu 6:00 PM")).toBeOnTheScreen();
    const bell = screen.getByRole("button", { name: "Remind me: Christmas jewelry part 2" });
    expect(bell).toHaveStyle({ width: 44, height: 44, borderRadius: 22 });
    expect(within(bell).getByTestId("icon:notifications-outline")).toHaveProp("size", 20);
    expect(screen.queryByText("Remind me")).toBeNull();
    await rerender(<UpcomingLiveStrip01 {...fixtures.bandAndBell} notificationsOn />);
    expect(within(screen.getByRole("button", { name: "Remind me: Morning drops" })).getByTestId("icon:notifications-outline")).toBeOnTheScreen();
  });

  test("the countdown moves every second; the screen reader's time left only once a minute", async () => {
    await renderTile(<UpcomingLiveStrip01 {...fixtures.bandStartingSoon} />);
    expect(screen.getByText("10:05")).toBeOnTheScreen();
    expect(stripButton("Show 1")).toHaveProp("accessibilityValue", { text: "Starts in 10m" });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText("10:04")).toBeOnTheScreen();
    expect(stripButton("Show 1")).toHaveProp("accessibilityValue", { text: "Starts in 10m" });
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByText("09:59")).toBeOnTheScreen();
    expect(stripButton("Show 1")).toHaveProp("accessibilityValue", { text: "Starts in 9m" });
  });

  test("the countdown stops while the app is in the background, or the screen is paused", async () => {
    let onAppState: (state: AppStateStatus) => void = () => undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      onAppState = handler as (state: AppStateStatus) => void;
      return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
    });
    const view = await renderTile(<UpcomingLiveStrip01 {...fixtures.bandStartingSoon} />);
    await act(async () => onAppState("background"));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(screen.getByText("10:05")).toBeOnTheScreen();
    // Back in the foreground it reads the clock at once.
    await act(async () => onAppState("active"));
    expect(pictureClock()).not.toBe("10:05");

    await view.rerender(<UpcomingLiveStrip01 {...fixtures.bandStartingSoon} paused />);
    const whenPaused = pictureClock();
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(pictureClock()).toBe(whenPaused);
  });

  test("the PM's words, on the strip and to a screen reader", async () => {
    const { rerender } = await renderTile(<UpcomingLiveStrip01 {...fixtures.relabelled} />);
    for (const words of ["TONITE", "NEXT", "Th", "pm", "am", "starts in 7h 0m", "Notify me"]) {
      expect(screen.getAllByText(words).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByRole("header", { name: "Coming up next" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Notify me of: Christmas jewelry part 2" })).toBeOnTheScreen();
    await rerender(<UpcomingLiveStrip01 {...fixtures.relabelled} notificationsOn />);
    expect(screen.getAllByText("Notify me").length).toBeGreaterThan(0);
    expect(stripButton("Christmas jewelry part 2")).toHaveProp("accessibilityValue", { text: "Begins in 7h 0m" });

    await renderTile(<UpcomingLiveStrip01 {...fixtures.relabelledSoon} />);
    expect(screen.getAllByText("ALMOST LIVE")).toHaveLength(2);
    expect(screen.getAllByText("NOW")).toHaveLength(2);
    expect(screen.getByText("Any second")).toBeOnTheScreen();
  });

  test("every word cleared falls back to its default, and a button always has a name", async () => {
    await renderTile(<UpcomingLiveStrip01 {...fixtures.wordsCleared} />);
    expect(screen.getAllByRole("header", { name: "Upcoming Live" })).toHaveLength(1);
    expect(screen.getByText("TODAY")).toBeOnTheScreen();
    expect(screen.getByText("Thu")).toBeOnTheScreen();
    expect(screen.getAllByText("PM").length).toBeGreaterThan(0);
    expect(screen.getByText("in 7h 0m")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remind me: Morning drops" })).toBeOnTheScreen();
  });

  test("the PM's colours, corners and row spacing", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingLiveStrip01 {...fixtures.restyled} />);
    expect(stripBox("Morning drops")).toHaveStyle({ backgroundColor: "#FAFAFA", borderColor: "#D6D4D4", borderRadius: 4 });
    expect(screen.getByText("Morning drops")).toHaveStyle({ color: "#222222" });
    expect(screen.getByText("in 22h 30m")).toHaveStyle({ color: "#555555" });
    expect(screen.getByRole("header", { name: "Upcoming Live" })).toHaveStyle({ color: "#333333" });
    expect(screen.getByRole("header", { name: "Upcoming Live" }).parent).toHaveStyle({ paddingLeft: 20, paddingTop: 10.5 });
    expect(screen.getAllByTestId("icon:alarm-outline")).toHaveLength(3);
    expect(listProps(render)?.contentContainerStyle).toMatchObject({ paddingLeft: 20, paddingRight: 16 });
    await user().press(screen.getByRole("button", { name: "Remind me: Morning drops" }));
    const turnOn = within(windowWith(ASK)).getByRole("button", { name: "Turn on notifications" });
    expect(turnOn).toHaveStyle({ backgroundColor: "#A17266" });
    expect(within(turnOn).getByText("Turn on notifications")).toHaveStyle({ color: "#FFF8E1" });
  });

  test("a bad publish or bad shows still draw, with the defaults", async () => {
    await renderTile(<UpcomingLiveStrip01 {...fixtures.badColours} />);
    expect(stripBox("Morning drops")).toHaveStyle({ backgroundColor: THEME.colors.background.light, borderColor: "#E6E3DE" });
    expect(screen.getByRole("header", { name: "Upcoming Live" })).toHaveStyle({ color: THEME.colors.onBackground.light });

    await renderTile(<UpcomingLiveStrip01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByTestId("tear-off-date")).toHaveLength(3);
    expect(screen.getAllByText("Remind me")).toHaveLength(3);
    expect(screen.getByText("Thu")).toBeOnTheScreen();
    expect(stripBox("Morning drops")).toHaveStyle({ borderRadius: 24 });

    await renderTile(<UpcomingLiveStrip01 {...fixtures.badShows} />);
    expect(remindButtons()).toHaveLength(1);
    expect(screen.getByText("Live show")).toBeOnTheScreen();

    await renderTile(<UpcomingLiveStrip01 {...fixtures.bareShow} />);
    expect(screen.getByText("Live show")).toBeOnTheScreen();
    expect(within(screen.getByTestId("show-picture")).queryByTestId("show-photo")).toBeNull();
  });
});
