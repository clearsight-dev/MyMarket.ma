import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { FIXTURES_MADE_AT, fixtures } from "./fixtures";
import UpcomingLiveHero01 from "./index";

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

/** The countdown: one element for screen readers, its cells inside. */
const countdown = () => screen.getByRole("timer");
/** The numbers in the countdown's cells, in order. */
const cellNumbers = () => countdown().children.map((cell) => ((cell as HostElement).children[0] as HostElement).children.join(""));
/** The words under them. */
const cellWords = () => countdown().children.map((cell) => ((cell as HostElement).children[1] as HostElement).children.join(""));

/** The date block's words for a show time, as the phone writes them (the tests run in Node's own language and zone). */
function expectedDateWords(showTime: number) {
  const date = new Date(showTime);
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date).replace(/\.$/, "").toUpperCase();
  const parts = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((each) => each.type === type)?.value ?? "";
  return { weekday, time: `${part("hour")}:${part("minute")}`, under: [part("dayPeriod").toUpperCase(), part("timeZoneName")].filter(Boolean).join(" ") };
}

const tick = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

describe("UpcomingLiveHero01", () => {
  // The clock at the fixtures' making, so "2 days 03:04:05" is the fixtures' 2 d 3 h 4 min 5 s.
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true, now: FIXTURES_MADE_AT });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("shows the cover with its chip, the host line, the title, when it starts and the description", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} />);
    expect(allOfType("Image").map((image) => image.props.source)).toEqual([{ uri: "https://cdn.example.com/shows/fall-drop.jpg" }]);
    expect(screen.getByText("UPCOMING LIVE")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:videocam")).toBeOnTheScreen();
    expect(screen.getByText("with Jen · Your Store")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Fall Jewelry Drop: New Stacks and Charms" })).toBeOnTheScreen();
    expect(screen.getByText(/first looks at the fall collection/)).toBeOnTheScreen();
    const { weekday, time, under } = expectedDateWords(fixtures.daysAway.show.scheduledAtMs as number);
    for (const words of [weekday, time, under]) expect(screen.getByText(words)).toBeOnTheScreen();
  });

  test("a bare GMT from the phone gets its offset (iOS writes India's zone as \"GMT\", ENG-1121)", async () => {
    const formatToParts = Intl.DateTimeFormat.prototype.formatToParts;
    jest.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockImplementation(function (this: Intl.DateTimeFormat, date) {
      return formatToParts.call(this, date).map((part) => (part.type === "timeZoneName" ? { ...part, value: "GMT" } : part));
    });
    jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-330);
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} />);
    expect(screen.getByText(/GMT\+5:30$/)).toBeOnTheScreen();
    expect(screen.queryByText(/GMT$/)).not.toBeOnTheScreen();
  });

  test("under the description: circles and \"88 people getting notified\", the number and people in bold", async () => {
    const show = { ...fixtures.daysAway.show, reminderCount: 88 };
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} />);
    const bold = screen.getByText("88 people");
    expect(bold).toHaveStyle({ fontWeight: "700", fontSize: 13 });
    expect(bold.parent).toHaveTextContent("88 people getting notified");
  });

  test.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 3],
    [88, 3],
  ])("one circle a person, three at most: %i getting notified → %i circles", async (count, circles) => {
    const show = { ...fixtures.daysAway.show, reminderCount: count };
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} />);
    expect(screen.queryAllByTestId("waiting-circle", { includeHiddenElements: true })).toHaveLength(circles);
  });

  test("one person reads \"1 person getting notified\", not \"1 people\"", async () => {
    const show = { ...fixtures.daysAway.show, reminderCount: 1 };
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} />);
    expect(screen.getByText("1 person").parent).toHaveTextContent("1 person getting notified");
  });

  test("for one person: the PM's own one-person line", async () => {
    const show = { ...fixtures.daysAway.show, reminderCount: 1 };
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} waitingOneLabel="*{count} fan* waiting" />);
    expect(screen.getByText("1 fan").parent).toHaveTextContent("1 fan waiting");
  });

  test("for one person, with only the PM's plural line published: theirs, not the default's words", async () => {
    const show = { ...fixtures.daysAway.show, reminderCount: 1 };
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} waitingLabel="*{count} fans* waiting" />);
    expect(screen.getByText("1 fans").parent).toHaveTextContent("1 fans waiting");
  });

  test("no count, under the PM's minimum, or switched off: no line; the PM's words otherwise", async () => {
    const { rerender } = await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} />);
    expect(screen.queryByText(/getting notified/)).toBeNull();
    const show = { ...fixtures.daysAway.show, reminderCount: 4 };
    await rerender(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} waitingFrom={5} />);
    expect(screen.queryByText(/getting notified/)).toBeNull();
    await rerender(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} showWaiting={false} />);
    expect(screen.queryByText(/getting notified/)).toBeNull();
    await rerender(<UpcomingLiveHero01 {...fixtures.daysAway} show={show} waitingLabel="*{count}* set a reminder" />);
    expect(screen.getByText("4")).toHaveStyle({ fontWeight: "700" });
    expect(screen.getByText("4").parent).toHaveTextContent("4 set a reminder");
  });

  test("counts down in days, hours, minutes and seconds, once a second", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} />);
    expect(cellNumbers()).toEqual(["2", "03", "04", "05"]);
    expect(cellWords()).toEqual(["days", "hrs", "min", "sec"]);
    await tick(1000);
    expect(cellNumbers()).toEqual(["2", "03", "04", "04"]);
  });

  test("under a day the days cell goes", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.underADay} />);
    expect(cellNumbers()).toEqual(["16", "43", "20"]);
    expect(cellWords()).toEqual(["hrs", "min", "sec"]);
  });

  test("a screen reader hears the time left once a minute, not every second", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.underADay} />);
    expect(countdown()).toHaveProp("accessibilityLabel", "Starts in");
    expect(countdown()).toHaveProp("accessibilityValue", { text: "16 hours 43 minutes" });
    await tick(1000);
    expect(cellNumbers()).toEqual(["16", "43", "19"]);
    expect(countdown()).toHaveProp("accessibilityValue", { text: "16 hours 43 minutes" });
    await tick(20_000);
    expect(countdown()).toHaveProp("accessibilityValue", { text: "16 hours 42 minutes" });
  });

  test("a screen reader hears the days too, and under a minute no numbers", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} />);
    expect(countdown()).toHaveProp("accessibilityValue", { text: "2 days 3 hours 4 minutes" });
    await renderTile(<UpcomingLiveHero01 {...fixtures.aboutToStart} />);
    expect(countdown()).toHaveProp("accessibilityValue", { text: "less than a minute" });
  });

  test("in the last 15 minutes the numbers turn live red; elsewhere they are the accent", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.underADay} />);
    const firstNumber = () => (countdown().children[0] as HostElement).children[0] as HostElement;
    expect(firstNumber()).toHaveStyle({ color: THEME.colors.accent.light, fontSize: 20, fontWeight: "700", fontVariant: ["tabular-nums"] });
    await renderTile(<UpcomingLiveHero01 {...fixtures.startingSoon} />);
    expect(cellNumbers()).toEqual(["00", "14", "59"]);
    expect(firstNumber()).toHaveStyle({ color: "#E23B2B" });
  });

  test("once the time passes on screen, Starting any minute takes the countdown's place", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.aboutToStart} />);
    expect(cellNumbers()).toEqual(["00", "00", "02"]);
    await tick(2100);
    expect(screen.queryByRole("timer")).not.toBeOnTheScreen();
    expect(screen.getByText("Starting any minute")).toHaveStyle({ color: "#E23B2B" });
    // The date block stays.
    expect(screen.getByText(expectedDateWords(fixtures.aboutToStart.show.scheduledAtMs as number).time)).toBeOnTheScreen();
  });

  test("a show already late says Starting any minute", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.late} />);
    expect(screen.getByText("Starting any minute")).toBeOnTheScreen();
    expect(screen.queryByRole("timer")).not.toBeOnTheScreen();
  });

  test("the clock stops while the app is in the background and catches up when it's back", async () => {
    let onChange: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      onChange = handler as (state: AppStateStatus) => void;
      return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
    });
    await renderTile(<UpcomingLiveHero01 {...fixtures.underADay} />);
    expect(cellNumbers()).toEqual(["16", "43", "20"]);
    await act(async () => onChange?.("background"));
    await tick(5000);
    expect(cellNumbers()).toEqual(["16", "43", "20"]);
    await act(async () => onChange?.("active"));
    expect(cellNumbers()).toEqual(["16", "43", "15"]);
  });

  test("while the show is read: a placeholder the shape of the hero, read as loading", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.loading} />);
    const placeholder = screen.getByRole("progressbar", { name: "Loading the show" });
    expect(placeholder.children[0]).toHaveStyle({ height: 250, backgroundColor: "#F1F1F1" });
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    await renderTile(<UpcomingLiveHero01 {...fixtures.relabelledLoading} />);
    expect(screen.getByRole("progressbar", { name: "Getting the show" })).toBeOnTheScreen();
  });

  test("a show with no picture: a tinted cover, the chip still on it", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.noPicture} />);
    expect(allOfType("Image")).toHaveLength(0);
    const cover = screen.getByText("UPCOMING LIVE").parent?.parent as HostElement;
    // The base's accent, #111111, at 12%.
    expect(cover).toHaveStyle({ height: 250, backgroundColor: "#1111111f" });
    await renderTile(<UpcomingLiveHero01 {...fixtures.restyledNoPicture} />);
    expect(screen.getByText("UPCOMING LIVE").parent?.parent).toHaveStyle({ backgroundColor: "#EDE7F6" });
  });

  test("the host line leaves out what is missing, and names a host who is the store once", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.noHost} />);
    expect(screen.getByText("Your Store")).toBeOnTheScreen();
    expect(screen.queryByText(/with/)).not.toBeOnTheScreen();
    await renderTile(<UpcomingLiveHero01 {...fixtures.hostIsStore} />);
    expect(screen.getByText("Your Store")).toBeOnTheScreen();
    await renderTile(<UpcomingLiveHero01 {...fixtures.noHostNoStore} />);
    expect(screen.queryByText(/with|·/)).not.toBeOnTheScreen();
  });

  test("no description and no time: neither row", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.bare} />);
    expect(screen.queryByRole("timer")).not.toBeOnTheScreen();
    expect(screen.queryByText("Starting any minute")).not.toBeOnTheScreen();
    expect(screen.queryByText(/first looks/)).not.toBeOnTheScreen();
    expect(screen.getByRole("header")).toBeOnTheScreen();
  });

  test("the PM can hide the chip, the host, the countdown and the description, or the whole hero", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.partsHidden} />);
    for (const words of ["UPCOMING LIVE", "with Jen · Your Store", /first looks/]) expect(screen.queryByText(words)).not.toBeOnTheScreen();
    expect(screen.queryByRole("timer")).not.toBeOnTheScreen();
    expect(screen.getByRole("header")).toBeOnTheScreen();
    await renderTile(<UpcomingLiveHero01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM's words, and their defaults when cleared", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.relabelled} />);
    expect(screen.getByText("COMING UP")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:radio-outline")).toBeOnTheScreen();
    expect(screen.getByText("hosted by Jen · Your Store")).toBeOnTheScreen();
    expect(cellWords()).toEqual(["d", "h", "m", "s"]);
    expect(countdown()).toHaveProp("accessibilityLabel", "Goes live in");
    expect(countdown()).toHaveProp("accessibilityValue", { text: "2d 3h 4m" });
    await renderTile(<UpcomingLiveHero01 {...fixtures.relabelledLate} />);
    expect(screen.getByText("Any second now")).toBeOnTheScreen();
    await renderTile(<UpcomingLiveHero01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("UPCOMING LIVE")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:videocam")).toBeOnTheScreen();
    expect(screen.getByText("with Jen · Your Store")).toBeOnTheScreen();
    expect(cellWords()).toEqual(["days", "hrs", "min", "sec"]);
    expect(countdown()).toHaveProp("accessibilityLabel", "Starts in");
    expect(countdown()).toHaveProp("accessibilityValue", { text: "2 days 3 hours 4 minutes" });
  });

  test("draws in its default look", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.daysAway} />);
    const chipWords = screen.getByText("UPCOMING LIVE");
    expect(chipWords).toHaveStyle({ color: THEME.colors.accent.light, fontSize: 12, fontWeight: "700" });
    expect(chipWords.parent).toHaveStyle({ backgroundColor: "#FFFFFF", height: 28, borderRadius: 14 });
    expect(screen.getByText("with Jen · Your Store")).toHaveStyle({ color: "#707070", fontSize: 13 });
    const title = screen.getByRole("header");
    expect(title).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 26, fontWeight: "700" });
    expect(title).toHaveProp("numberOfLines", 3);
    expect(title.parent).toHaveStyle({ paddingTop: 16, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 });
    const { weekday } = expectedDateWords(fixtures.daysAway.show.scheduledAtMs as number);
    const weekdayWords = screen.getByText(weekday);
    expect(weekdayWords).toHaveStyle({ color: THEME.colors.onAccent.light });
    expect(weekdayWords.parent).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(weekdayWords.parent?.parent).toHaveStyle({ width: 64, borderRadius: 10, borderColor: "#E2E2E2", backgroundColor: THEME.colors.background.light });
    const firstCell = countdown().children[0] as HostElement;
    // The base's accent, #111111, at 6%.
    expect(firstCell).toHaveStyle({ borderRadius: 10, backgroundColor: "#1111110f" });
    expect(firstCell.children[1]).toHaveStyle({ color: "#707070", fontSize: 11 });
    expect(screen.getByText(/first looks/)).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 15, lineHeight: 23 });
  });

  test("the PM's look", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.restyled} />);
    const chipWords = screen.getByText("UPCOMING LIVE");
    expect(chipWords).toHaveStyle({ color: "#FFFFFF" });
    expect(chipWords.parent).toHaveStyle({ backgroundColor: "#111111" });
    expect(chipWords.parent?.parent).toHaveStyle({ height: 300 });
    expect(screen.getByText("with Jen · Your Store")).toHaveStyle({ color: "#555555" });
    const title = screen.getByRole("header");
    expect(title).toHaveStyle({ color: "#222222" });
    expect(title).toHaveProp("numberOfLines", 2);
    expect(title.parent).toHaveStyle({ paddingTop: 24, paddingLeft: 20, paddingRight: 16 });
    const { weekday, time } = expectedDateWords(fixtures.restyled.show.scheduledAtMs as number);
    expect(screen.getByText(weekday)).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText(weekday).parent).toHaveStyle({ backgroundColor: "#A17266" });
    expect(screen.getByText(weekday).parent?.parent).toHaveStyle({ borderColor: "#D6D4D4", backgroundColor: "#FAFAFA" });
    expect(screen.getByText(time)).toHaveStyle({ color: "#333333" });
    const firstCell = countdown().children[0] as HostElement;
    expect(firstCell).toHaveStyle({ backgroundColor: "#F5EEEC" });
    // 14 minutes away: starting soon, in the PM's live colour.
    expect(firstCell.children[0]).toHaveStyle({ color: "#C2185B" });
    expect(firstCell.children[1]).toHaveStyle({ color: "#444444" });
    expect(screen.getByText(/first looks/)).toHaveStyle({ color: "#666666" });
  });

  test("a bad publish draws the defaults", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.badColours} />);
    const chipWords = screen.getByText("UPCOMING LIVE");
    expect(chipWords).toHaveStyle({ color: THEME.colors.accent.light });
    expect(chipWords.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(chipWords.parent?.parent).toHaveStyle({ backgroundColor: "#1111111f" });
    expect(screen.getByText("with Jen · Your Store")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("header")).toHaveStyle({ color: THEME.colors.onBackground.light });
    const firstCell = countdown().children[0] as HostElement;
    expect(firstCell).toHaveStyle({ backgroundColor: "#1111110f" });
    expect(firstCell.children[0]).toHaveStyle({ color: THEME.colors.accent.light });

    await renderTile(<UpcomingLiveHero01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("UPCOMING LIVE").parent?.parent).toHaveStyle({ height: 250 });
    expect(screen.getByTestId("icon:videocam")).toBeOnTheScreen();
    expect(screen.getByRole("header")).toHaveProp("numberOfLines", 5);
    expect(screen.getByRole("header").parent).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 6 });

    await renderTile(<UpcomingLiveHero01 {...fixtures.outOfRange} />);
    expect(screen.getByText("UPCOMING LIVE").parent?.parent).toHaveStyle({ height: 160 });
    expect(screen.getByRole("header")).toHaveProp("numberOfLines", 1);
  });

  test("a record with nothing usable still draws: the cover, the chip, no broken words", async () => {
    await renderTile(<UpcomingLiveHero01 {...fixtures.badShow} />);
    expect(screen.getByText("UPCOMING LIVE")).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByRole("timer")).not.toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
  });
});
