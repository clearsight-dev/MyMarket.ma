import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, Dimensions, Platform, ScrollView } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures, replays } from "./fixtures";
import LiveSalesRail01 from "./index";

const cardNames = () => screen.getAllByRole("button").map((card) => card.props.accessibilityLabel);

/** What a screen reader says for each card of the default rail: badge, title, time and viewers. */
const LIVE_CARD = "Live: Fall Boutique Haul, 12 minutes ago, 48 watching";
const SWEATERS_CARD = "Replay: Cozy Sweater Try-On, 1 hour ago, 1200 views";
const HOLIDAY_CARD = "Replay: Holiday Dresses Preview, 3 days ago, 2000 views";
const JEWELRY_CARD = "Replay: Gold Jewelry Restock, just now, 1500000 views";

describe("LiveSalesRail01", () => {
  test("leads with the live show, then the recorded shows, under its heading", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    expect(screen.getByRole("header", { name: "Shop Live Sales" })).toBeOnTheScreen();
    expect(cardNames()).toEqual([LIVE_CARD, SWEATERS_CARD, HOLIDAY_CARD, JEWELRY_CARD]);
    expect(screen.getByText("Live")).toBeOnTheScreen();
    expect(screen.getAllByText("Replay")).toHaveLength(3);
  });

  test("says how long ago each show started or was published", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    expect(screen.getByText("12 minutes ago")).toBeOnTheScreen();
    expect(screen.getByText("1 hour ago")).toBeOnTheScreen();
    expect(screen.getByText("3 days ago")).toBeOnTheScreen();
    expect(screen.getByText("just now")).toBeOnTheScreen();
  });

  test("uses the one-item words for 1 minute, 1 day and 1 view, and the plural ones past them", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.singularAndPlural} />);
    expect(screen.getByText("1 minute ago")).toBeOnTheScreen();
    expect(screen.getByText("2 hours ago")).toBeOnTheScreen();
    expect(screen.getByText("1 day ago")).toBeOnTheScreen();
    expect(cardNames()).toEqual([
      "Replay: First Look: Winter Coats, 1 minute ago, 1 view",
      "Replay: Scarves Five Ways, 2 hours ago, 64 views",
      "Replay: Rain Boots Restock, 1 day ago, 15 views",
    ]);
  });

  test("shows the viewer counts, shortened past a thousand", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    expect(screen.getByText("48")).toBeOnTheScreen();
    expect(screen.getByText("1.2k")).toBeOnTheScreen();
    expect(screen.getByText("2k")).toBeOnTheScreen();
    expect(screen.getByText("1.5M")).toBeOnTheScreen();
  });

  test("the live card opens the live show, and a replay opens that replay", async () => {
    const onPressLive = jest.fn();
    const onPressReplay = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} onPressLive={onPressLive} onPressReplay={onPressReplay} />);
    await user.press(screen.getByRole("button", { name: LIVE_CARD }));
    expect(onPressLive).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: HOLIDAY_CARD }));
    expect(onPressReplay).toHaveBeenCalledWith(replays.holiday);
    expect(onPressReplay).toHaveBeenCalledTimes(1);
  });

  test("a live show alone still makes a rail", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveOnly} />);
    expect(cardNames()).toEqual([LIVE_CARD]);
  });

  test("with no show on air, the rail starts with the replays", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    expect(cardNames()).toEqual([SWEATERS_CARD, HOLIDAY_CARD, JEWELRY_CARD]);
    expect(screen.queryByText("Live")).not.toBeOnTheScreen();
  });

  test("a live show with no title takes the fallback title, on the card and in its label", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveWithoutTitle} />);
    expect(screen.getByRole("button", { name: "Live: Live now, 12 minutes ago, 48 watching" })).toBeOnTheScreen();
    expect(screen.getByText("Live now")).toBeOnTheScreen();
  });

  test("leaves out a viewer count and a time the show doesn't have, on the card and in its label", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveWithoutViewerCountOrStart} />);
    expect(screen.getByRole("button", { name: "Live: Live Q&A" })).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:people")).not.toBeOnTheScreen();
    expect(screen.queryByText(/ago|just now/)).not.toBeOnTheScreen();
  });

  test("a replay with no date shows its views but no time", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.replayWithoutDate} />);
    expect(screen.getByRole("button", { name: "Replay: Boots and Booties, 87 views" })).toBeOnTheScreen();
    expect(screen.getByText("87")).toBeOnTheScreen();
    expect(screen.queryByText(/ago|just now/)).not.toBeOnTheScreen();
  });

  test("shows no more recorded shows than the PM allows", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.fewerReplays} />);
    expect(cardNames()).toEqual([SWEATERS_CARD, HOLIDAY_CARD, JEWELRY_CARD]);
  });

  test("the PM can hide the heading, the viewer counts and the times, which leave the labels too", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.extrasHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:people")).not.toBeOnTheScreen();
    expect(screen.queryByText(/ago|just now/)).not.toBeOnTheScreen();
    expect(cardNames()).toEqual([
      "Live: Fall Boutique Haul",
      "Replay: Cozy Sweater Try-On",
      "Replay: Holiday Dresses Preview",
      "Replay: Gold Jewelry Restock",
    ]);
  });

  test("the PM's heading and badge words replace the defaults, labels included", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "Shop With Jamie" })).toBeOnTheScreen();
    expect(cardNames()).toEqual([
      "On Air: Fall Boutique Haul, 12 minutes ago, 48 watching",
      "Watch Again: Cozy Sweater Try-On, 1 hour ago, 1200 views",
    ]);
    expect(screen.getByText("On Air")).toBeOnTheScreen();
    expect(screen.getByText("Watch Again")).toBeOnTheScreen();
  });

  test("the PM's words replace every time and count ending, labels included", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.timesAndCountsRelabelled} />);
    for (const time of ["12 min ago", "an hour ago", "3d ago", "moments ago", "a minute ago", "2 hr ago", "yesterday"]) {
      expect(screen.getByText(time)).toBeOnTheScreen();
    }
    expect(screen.getByText("1.2K")).toBeOnTheScreen();
    expect(screen.getByText("2K")).toBeOnTheScreen();
    expect(screen.getByText("1.5m")).toBeOnTheScreen();
    // None of the default words is left.
    expect(screen.queryByText(/^\d+ (minutes?|hours?|days?) ago$|^just now$/)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Live: Fall Boutique Haul, 12 min ago, 48 watching" })).toBeOnTheScreen();
  });

  test("the PM's words replace the cards' screen-reader labels", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.screenReaderRelabelled} />);
    expect(cardNames()).toEqual([
      "Fall Boutique Haul (Live), 12 minutes ago, 48 people watching",
      "Cozy Sweater Try-On (Replay), 1 hour ago, watched 1200 times",
      "First Look: Winter Coats (Replay), 1 minute ago, watched once",
    ]);
  });

  test("renders nothing with no live show and no replays", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.nothingToShow} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM hides it", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("still draws every card when a bad publish sends words and out-of-range numbers", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.badLiveLayerValues} />);
    // "all" isn't a number: up to 20 replays, so all five. 5 is past the widest card, 0.6 of the screen.
    expect(screen.getAllByRole("button")).toHaveLength(6);
    expect(screen.getByRole("button", { name: LIVE_CARD })).toHaveStyle({
      width: Math.round(Dimensions.get("window").width * 0.6),
      borderRadius: 8,
    });
  });

  test("shows at least three replays when asked for fewer", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.replayCountBelowRange} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  test("the live show's viewer count is the session's, beside the show: none until the room says it", async () => {
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.liveWithoutViewerCountOrStart} />);
    expect(screen.queryByTestId("icon:people")).not.toBeOnTheScreen();
    await rerender(<LiveSalesRail01 {...fixtures.liveWithoutViewerCountOrStart} viewerCount={1_250} />);
    expect(screen.getByText("1.3k")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Live: Live Q&A, 1250 watching" })).toBeOnTheScreen();
  });

  test("a bad feed still draws: recordings that aren't recordings or have no id are skipped, and what isn't the right shape is left out", async () => {
    const onPressReplay = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveSalesRail01 {...fixtures.badFeedValues} onPressReplay={onPressReplay} />);
    expect(cardNames()).toEqual(["Live: Live now", "Replay: Boots and Booties", SWEATERS_CARD]);
    expect(screen.getByText("Live now")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:people")).toHaveLength(1);
    expect(screen.queryByText(/NaN|-4/)).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: SWEATERS_CARD }));
    expect(onPressReplay).toHaveBeenCalledWith(replays.sweaters);
  });
});

describe("LiveSalesRail01, left on screen", () => {
  const MINUTE_MS = 60_000;
  /** Which `setInterval` calls started a minute timer, by their place among the calls. */
  const minuteTimerCalls = (setIntervalCalls: ReadonlyArray<ReadonlyArray<unknown>>) =>
    setIntervalCalls.flatMap((call, place) => (call[1] === MINUTE_MS ? [place] : []));

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("moves its times on every minute, on the cards and in their labels", async () => {
    // The clock runs as usual (so the list still lays out) and the test moves it a minute on.
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    expect(screen.getByText("12 minutes ago")).toBeOnTheScreen();
    expect(screen.getByText("just now")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(MINUTE_MS);
    });
    expect(screen.getByText("13 minutes ago")).toBeOnTheScreen();
    expect(screen.getByText("1 minute ago")).toBeOnTheScreen();
    expect(screen.queryByText("12 minutes ago")).not.toBeOnTheScreen();
    expect(screen.queryByText("just now")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Live: Fall Boutique Haul, 13 minutes ago, 48 watching" })).toBeOnTheScreen();
  });

  test("stops its minute timer when it leaves the screen", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    const clearIntervalSpy = jest.spyOn(globalThis, "clearInterval");
    const { unmount } = await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    const started = minuteTimerCalls(setIntervalSpy.mock.calls);
    expect(started).toHaveLength(1);
    const timer = setIntervalSpy.mock.results[started[0]].value;
    await unmount();
    expect(clearIntervalSpy).toHaveBeenCalledWith(timer);
  });

  test("starts no timer when it shows no time", async () => {
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    await renderTile(<LiveSalesRail01 {...fixtures.extrasHidden} />);
    expect(minuteTimerCalls(setIntervalSpy.mock.calls)).toHaveLength(0);
    await renderTile(<LiveSalesRail01 {...fixtures.replayWithoutDate} />);
    expect(minuteTimerCalls(setIntervalSpy.mock.calls)).toHaveLength(0);
  });
});

describe("LiveSalesRail01, words under the photo", () => {
  test("puts a play button on each photo and the title and time under it, with no badge or view count", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelow} />);
    expect(screen.getAllByTestId("icon:play")).toHaveLength(3);
    expect(screen.queryByText("Replay")).not.toBeOnTheScreen();
    expect(screen.queryByText("1.2k")).not.toBeOnTheScreen();
    expect(screen.getByText("Cozy Sweater Try-On")).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("1 hour ago")).toHaveStyle({ color: "#707070" });
    expect(cardNames()).toEqual([
      "Replay: Cozy Sweater Try-On, 1 hour ago",
      "Replay: Holiday Dresses Preview, 3 days ago",
      "Replay: Gold Jewelry Restock, just now",
    ]);
  });

  test("keeps the card width the PM chose", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelow} />);
    expect(screen.getByRole("button", { name: "Replay: Cozy Sweater Try-On, 1 hour ago" })).toHaveStyle({
      width: Math.round(Dimensions.get("window").width * 0.42),
    });
  });

  test("the live show keeps its badge, and says no viewer count", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelowWithLive} />);
    expect(screen.getByText("Live")).toBeOnTheScreen();
    expect(screen.queryByText("48")).not.toBeOnTheScreen();
    expect(cardNames()).toEqual(["Live: Fall Boutique Haul, 12 minutes ago", "Replay: Cozy Sweater Try-On, 1 hour ago"]);
  });

  test("the time's colour and the play button's size are the PM's; the size stays 36–64", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelow} timeColor="#B07A6E" playButtonSize={44} />);
    expect(screen.getByText("1 hour ago")).toHaveStyle({ color: "#B07A6E" });
    const play = screen.getAllByTestId("icon:play")[0];
    expect(play).toHaveProp("size", 20);
    expect(play.parent).toHaveStyle({ width: 44, height: 44, borderRadius: 22 });
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelow} playButtonSize={100} />);
    expect(screen.getAllByTestId("icon:play")[0].parent).toHaveStyle({ width: 64, height: 64 });
  });

  test("by default the play button is 56 with a 26 glyph", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelow} />);
    const play = screen.getAllByTestId("icon:play")[0];
    expect(play).toHaveProp("size", 26);
    expect(play.parent).toHaveStyle({ width: 56, height: 56, borderRadius: 28 });
  });

  test("a tap opens the live show or the replay", async () => {
    const onPressLive = jest.fn();
    const onPressReplay = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelowWithLive} onPressLive={onPressLive} onPressReplay={onPressReplay} />);
    await user.press(screen.getByRole("button", { name: "Live: Fall Boutique Haul, 12 minutes ago" }));
    expect(onPressLive).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole("button", { name: "Replay: Cozy Sweater Try-On, 1 hour ago" }));
    expect(onPressReplay).toHaveBeenCalledWith(replays.sweaters);
  });
});

describe("LiveSalesRail01, dates", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("writes the day and time a show was published instead of how long ago", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.dates} />);
    expect(screen.getByText("23 Sep 2026, 03:44 pm")).toBeOnTheScreen();
    expect(screen.getByText("05 Jan 2026, 09:07 am")).toBeOnTheScreen();
    expect(screen.getByText("31 Dec 2026, 12:30 am")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Replay: Wednesday Live Show, 23 Sep 2026, 03:44 pm, 40 views" })).toBeOnTheScreen();
  });

  test("the PM's month and am/pm words replace the defaults; fewer than twelve months keep the defaults", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.datesRelabelled} />);
    expect(screen.getByText("23 sept 2026, 03:44 PM")).toBeOnTheScreen();
    expect(screen.getByText("05 janv 2026, 09:07 AM")).toBeOnTheScreen();
    await renderTile(<LiveSalesRail01 {...fixtures.datesTooFewMonths} />);
    expect(screen.getByText("23 Sep 2026, 03:44 pm")).toBeOnTheScreen();
  });

  test("a date never moves, so it starts no minute timer", async () => {
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    await renderTile(<LiveSalesRail01 {...fixtures.dates} />);
    expect(setIntervalSpy.mock.calls.filter((call) => call[1] === 60_000)).toHaveLength(0);
  });
});

describe("LiveSalesRail01, the heading's line and link", () => {
  test("shows a line under the heading and a See all link beside it, which reports a tap", async () => {
    const onPressAction = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveSalesRail01 {...fixtures.subtitleAndAction} onPressAction={onPressAction} />);
    expect(screen.getByRole("header", { name: "Past Streams" })).toBeOnTheScreen();
    expect(screen.getByText("Watch a sale back and shop everything the host held up.")).toHaveStyle({
      color: "#707070",
      fontSize: 13,
    });
    const link = screen.getByRole("button", { name: "See all: Past Streams" });
    expect(screen.getByText("See all")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 16, fontWeight: "600" });
    await user.press(link);
    expect(onPressAction).toHaveBeenCalledTimes(1);
  });

  test("the PM's words, link label and colours replace the defaults", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.subtitleAndActionRelabelled} onPressAction={() => {}} />);
    expect(screen.getByText("Every show, saved.")).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByText("View every show")).toHaveStyle({ color: "#A94D62" });
    expect(screen.getByRole("button", { name: "Past Streams, View every show" })).toBeOnTheScreen();
  });

  test("leaves the line and link out when switched off, blank, or with nowhere for the link to go", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.subtitleAndActionOff} onPressAction={() => {}} />);
    expect(screen.queryByText("Every show, saved.")).not.toBeOnTheScreen();
    expect(screen.queryByText("See all")).not.toBeOnTheScreen();
    await renderTile(<LiveSalesRail01 {...fixtures.subtitleAndActionBlank} onPressAction={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    await renderTile(<LiveSalesRail01 {...fixtures.subtitleAndAction} />);
    expect(screen.queryByText("See all")).not.toBeOnTheScreen();
    expect(screen.getByText("Watch a sale back and shop everything the host held up.")).toBeOnTheScreen();
  });
});

describe("LiveSalesRail01, grid", () => {
  test("lays every show it is given in two columns, past the one-row limit", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.grid} />);
    expect(screen.getAllByRole("button")).toHaveLength(5);
    // Two columns, 16 from each edge and 12 between them.
    const cardWidth = Math.floor((Dimensions.get("window").width - 16 * 2 - 12) / 2);
    expect(screen.getByRole("button", { name: "Replay: Cozy Sweater Try-On, 1 hour ago" })).toHaveStyle({ width: cardWidth });
  });

  test("draws the cards with words on the photo too, the live show first", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.gridOverlayCards} />);
    expect(cardNames()).toEqual([LIVE_CARD, SWEATERS_CARD, HOLIDAY_CARD, JEWELRY_CARD]);
  });
});

describe("LiveSalesRail01, every badge's words have a field of their own (§6.2 rule 17)", () => {
  test("the Live badge's icon and words take the PM's colour, with the words on the photo and under it", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Live")).toHaveStyle({ color: "#101010" });
    expect(screen.getByTestId("icon:radio-outline")).toHaveProp("color", "#101010");
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelowWithLive} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Live")).toHaveStyle({ color: "#101010" });
    expect(screen.getByTestId("icon:radio-outline")).toHaveProp("color", "#101010");
  });

  test("by default they keep today's white", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    expect(screen.getByText("Live")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByTestId("icon:radio-outline")).toHaveProp("color", "#FFFFFF");
  });
});

describe("LiveSalesRail01's colours", () => {
  test("by default: the heading and link in the theme's onBackground, the line grey, a red Live badge, a white Replay pill with black words, soft grey under each photo", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.everyColour} onPressAction={() => {}} />);
    expect(screen.getByRole("header", { name: "Past Streams" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Every show, saved.")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("See all")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Live").parent).toHaveStyle({ backgroundColor: "#f0323c" });
    expect(screen.getByText("Live")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getAllByText("Replay")[0].parent).toHaveStyle({ backgroundColor: "#ffffff" });
    expect(screen.getAllByText("Replay")[0]).toHaveStyle({ color: "#000000" });
    expect(screen.getByRole("button", { name: SWEATERS_CARD })).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.badColours} onPressAction={() => {}} />);
    expect(screen.getByRole("header", { name: "Past Streams" })).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Every show, saved.")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("See all")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("Live").parent).toHaveStyle({ backgroundColor: "#f0323c" });
    expect(screen.getByText("Live")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getAllByText("Replay")[0].parent).toHaveStyle({ backgroundColor: "#ffffff" });
    expect(screen.getAllByText("Replay")[0]).toHaveStyle({ color: "#000000" });
    await renderTile(<LiveSalesRail01 {...fixtures.badTimeColour} />);
    expect(screen.getByText("1 hour ago")).toHaveStyle({ color: "#707070" });
  });
});

describe("LiveSalesRail01, the live show playing on its card", () => {
  /** The card a host element sits in: the nearest button above it. */
  const cardOf = (element: HostElement) => {
    let node: HostElement | null = element;
    while (node && node.props.accessibilityRole !== "button") node = node.parent;
    return node;
  };

  test("plays the live show on its card, muted, over its poster, when the screen says so; the recordings keep their photos", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.livePlaying} />);
    const video = screen.getByTestId("live-preview");
    expect(video).toHaveProp("active", true);
    expect(video).toHaveProp("active", true);
    // On the live card only, and it doesn't take the card's tap.
    expect(cardOf(video)).toHaveProp("accessibilityLabel", LIVE_CARD);
    expect(video.parent).toHaveProp("pointerEvents", "none");
    expect(cardNames()).toEqual([LIVE_CARD, SWEATERS_CARD]);
  });

  test("words under the photo: the show plays in the live card's photo, in place of its play button", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.livePlayingBelow} />);
    const video = screen.getByTestId("live-preview");
    expect(video).toHaveProp("active", true);
    expect(cardOf(video)).toHaveProp("accessibilityLabel", "Live: Fall Boutique Haul, 12 minutes ago");
    // The live card keeps its badge; only the recording has a play button.
    expect(screen.getByText("Live")).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:play")).toHaveLength(1);
    expect(cardOf(screen.getByTestId("icon:play"))).toHaveProp("accessibilityLabel", "Replay: Cozy Sweater Try-On, 1 hour ago");
  });

  test("the poster alone when the screen doesn't say so, on a bad screen value, with nothing on air, and on the web", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
    await renderTile(<LiveSalesRail01 {...fixtures.cardsBelowWithLive} />);
    expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:play")).toHaveLength(2);
    await renderTile(<LiveSalesRail01 {...fixtures.badVideoActive} />);
    expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
    await renderTile(<LiveSalesRail01 {...fixtures.replaysOnlyPlaying} />);
    expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
    const platform = jest.replaceProperty(Platform, "OS", "web");
    try {
      await renderTile(<LiveSalesRail01 {...fixtures.livePlayingBelow} />);
      expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
      expect(screen.getAllByTestId("icon:play")).toHaveLength(2);
    } finally {
      platform.restore();
    }
  });
});

describe("LiveSalesRail01, words cleared or bad", () => {
  test("every cleared word falls back to its default, so every card keeps its badge and its name", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: "Shop Live Sales" })).toBeOnTheScreen();
    expect(screen.getByText("Live")).toBeOnTheScreen();
    expect(screen.getAllByText("Replay")).toHaveLength(3);
    expect(screen.getByText("Live now")).toBeOnTheScreen();
    expect(screen.getByText("1.2k")).toBeOnTheScreen();
    expect(screen.getByText("1.5M")).toBeOnTheScreen();
    expect(cardNames()).toEqual([
      "Live: Live now, 12 minutes ago, 48 watching",
      "Replay: Cozy Sweater Try-On, 1 hour ago, 1200 views",
      "Replay: First Look: Winter Coats, 1 minute ago, 1 view",
      "Replay: Gold Jewelry Restock, just now, 1500000 views",
    ]);
    await renderTile(<LiveSalesRail01 {...fixtures.datesWordsCleared} />);
    expect(screen.getByText("23 Sep 2026, 03:44 pm")).toBeOnTheScreen();
    expect(screen.getByText("05 Jan 2026, 09:07 am")).toBeOnTheScreen();
  });

  test("a bad publish in the word fields still draws every card, named, with the live show playing", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.badWords} />);
    expect(screen.getByRole("header", { name: "Shop Live Sales" })).toBeOnTheScreen();
    expect(cardNames()).toEqual([LIVE_CARD, SWEATERS_CARD]);
    expect(screen.getByText("1.2k")).toBeOnTheScreen();
    expect(screen.getByTestId("live-preview")).toHaveProp("active", true);
  });
});

describe("LiveSalesRail01, spacing", () => {
  /** The rail's scroller: its content's padding is the space before the first card and after the last. */
  const scrollerOf = (element: HostElement) => {
    let node: HostElement | null = element;
    while (node && node.type !== "RCTScrollView") node = node.parent;
    return node;
  };
  /** The cell a card sits in: it carries the gap after the card. */
  const cellOf = (name: string) => screen.getByRole("button", { name }).parent;
  const LINE = "Watch a sale back and shop everything the host held up.";

  test("by default: the heading 10.5 above and below and 14 in, the link 16 from the right; the cards 16 from the ends, 12 apart", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.subtitleAndAction} onPressAction={() => {}} />);
    expect(screen.getByRole("header", { name: "Past Streams" }).parent).toHaveStyle({
      paddingTop: 10.5,
      paddingRight: 16,
      paddingBottom: 10.5,
      paddingLeft: 14,
      gap: 14,
    });
    expect(screen.getByText(LINE)).toHaveStyle({ paddingLeft: 14, paddingRight: 16, paddingBottom: 12 });
    expect(scrollerOf(screen.getByRole("button", { name: SWEATERS_CARD }))).toHaveProp("contentContainerStyle", { paddingLeft: 16, paddingRight: 16 });
    expect(cellOf(SWEATERS_CARD)).toHaveStyle({ paddingRight: 12 });
    expect(cellOf(HOLIDAY_CARD)).toHaveStyle({ paddingRight: 12 });
    // The gap is between cards: none after the last.
    expect(cellOf(JEWELRY_CARD)).not.toHaveStyle({ paddingRight: 12 });
  });

  test("a heading alone keeps the same spacing", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    expect(screen.getByRole("header", { name: "Shop Live Sales" }).parent).toHaveStyle({
      paddingTop: 10.5,
      paddingRight: 16,
      paddingBottom: 10.5,
      paddingLeft: 14,
    });
  });

  test("the PM's spacing moves the heading, its line and link, the row's ends and the gap between cards", async () => {
    const cards = ["Replay: Cozy Sweater Try-On, 1 hour ago", "Replay: Holiday Dresses Preview, 3 days ago", "Replay: Gold Jewelry Restock, just now"];
    await renderTile(<LiveSalesRail01 {...fixtures.spaced} onPressAction={() => {}} />);
    expect(screen.getByRole("header", { name: "Past Streams" }).parent).toHaveStyle({
      paddingTop: 20,
      paddingRight: 12,
      paddingBottom: 12,
      paddingLeft: 12,
    });
    expect(screen.getByText("Every show, saved.")).toHaveStyle({ paddingLeft: 12, paddingRight: 12 });
    const scroller = scrollerOf(screen.getByRole("button", { name: cards[0] }));
    expect(scroller).toHaveProp("contentContainerStyle", { paddingLeft: 8, paddingRight: 8 });
    // The rest of the row's spacing goes around the row (FlashList wraps its scroller in a view of its own).
    expect(scroller?.parent?.parent).toHaveStyle({ marginBottom: 10 });
    expect(cellOf(cards[0])).toHaveStyle({ paddingRight: 16 });
    expect(cellOf(cards[1])).toHaveStyle({ paddingRight: 16 });
  });

  test("keeps its own spacing for sides a bad publish got wrong, takes the good ones, and holds the gap to 4–24", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.badSpacing} onPressAction={() => {}} />);
    expect(screen.getByRole("header", { name: "Past Streams" }).parent).toHaveStyle({ paddingTop: 10.5, paddingLeft: 14, marginTop: 6 });
    const scroller = scrollerOf(screen.getByRole("button", { name: SWEATERS_CARD }));
    expect(scroller).toHaveProp("contentContainerStyle", { paddingLeft: 16, paddingRight: 16 });
    // Around the row: FlashList's own view, then the view that holds the cards' height (words on the photo).
    expect(scroller?.parent?.parent?.parent).toHaveStyle({ marginBottom: 10 });
    // "big" isn't a number: the default gap.
    expect(cellOf(SWEATERS_CARD)).toHaveStyle({ paddingRight: 12 });
    await renderTile(<LiveSalesRail01 {...fixtures.gapTooLarge} />);
    expect(cellOf(SWEATERS_CARD)).toHaveStyle({ paddingRight: 24 });
    await renderTile(<LiveSalesRail01 {...fixtures.gapTooSmall} />);
    expect(cellOf(SWEATERS_CARD)).toHaveStyle({ paddingRight: 4 });
  });

  test("a grid takes the gap between its columns and rows, with its cards the same width", async () => {
    await renderTile(<LiveSalesRail01 {...fixtures.gridWithGap} />);
    const cardWidth = Math.floor((Dimensions.get("window").width - 16 * 2 - 8) / 2);
    const first = screen.getByRole("button", { name: "Replay: Cozy Sweater Try-On, 1 hour ago" });
    const second = screen.getByRole("button", { name: "Replay: Holiday Dresses Preview, 3 days ago" });
    expect(first).toHaveStyle({ width: cardWidth });
    expect(first.parent).toHaveStyle({ paddingLeft: 16, paddingRight: 4, paddingBottom: 8 });
    expect(second.parent).toHaveStyle({ paddingLeft: 4, paddingRight: 16, paddingBottom: 8 });
  });
});

// 2026-10-23 (Head of Engineering: "Rail + Live tab grid"): a recorded show's picture, from the recording
// (the default) or the cover the host chose, as K-Marie's earlier app showed.
describe("LiveSalesRail01: Replay Picture", () => {
  const covered = [
    { ...replays.sweaters, coverUrl: "https://cdn.example.com/covers/sweaters.png" },
    { ...replays.holiday, coverUrl: null },
    { ...replays.jewelry, coverUrl: "https://cdn.example.com/covers/jewelry.png" },
  ];
  /** The cards' pictures, in order. */
  function pictures(): unknown[] {
    const found: unknown[] = [];
    const visit = (element: HostElement) => {
      if (element.type === "Image") found.push(element.props.source?.uri);
      for (const child of element.children) if (typeof child !== "string") visit(child);
    };
    for (const element of drawnByTile() as HostElement[]) visit(element);
    return found;
  }

  test("by default, the recording's picture, the cover never", async () => {
    await renderTile(<LiveSalesRail01 replays={covered} />);
    expect(pictures()).toEqual([replays.sweaters.thumbnailUrl, replays.holiday.thumbnailUrl]);
  });

  test("Show's Cover: each show's cover, the recording's picture where it has none; Words Under too", async () => {
    await renderTile(<LiveSalesRail01 replays={covered} replayPicture="cover" />);
    expect(pictures()).toEqual(["https://cdn.example.com/covers/sweaters.png", replays.holiday.thumbnailUrl, "https://cdn.example.com/covers/jewelry.png"]);
    await renderTile(<LiveSalesRail01 replays={covered} replayPicture="cover" cardStyle="below" />);
    expect(pictures()).toEqual(["https://cdn.example.com/covers/sweaters.png", replays.holiday.thumbnailUrl, "https://cdn.example.com/covers/jewelry.png"]);
  });

  test("a bad publish keeps the recording's picture", async () => {
    await renderTile(<LiveSalesRail01 replays={covered} replayPicture={"poster" as never} />);
    expect(pictures()).toEqual([replays.sweaters.thumbnailUrl, replays.holiday.thumbnailUrl]);
  });
});

describe("LiveSalesRail01, a show going live", () => {
  /** The rail's scroller, as the phone draws it. */
  const railScroller = (): HostElement => {
    const found: HostElement[] = [];
    const visit = (element: HostElement) => {
      if (element.type === "RCTScrollView") found.push(element);
      for (const child of element.children) if (typeof child !== "string") visit(child);
    };
    visit(screen.container);
    if (!found[0]) throw new Error("no rail");
    return found[0];
  };
  /** A drag event as the phone sends it: the rail scrolled some way along. */
  const dragEvent = { nativeEvent: { contentOffset: { x: 220, y: 0 }, contentSize: { width: 900, height: 100 }, layoutMeasurement: { width: 390, height: 100 } } };
  const startOfTheRail = { x: 0, y: 0, animated: true };
  /** Another show, going live after the default one. */
  const nextShow = { ...fixtures.liveAndReplays.live, streamingId: "stream-777", title: "Winter Coats Live" };
  let scrollTo: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    // React Native's stand-in scroller shares one `scrollTo` between tests: its calls are cleared here.
    scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => undefined);
    scrollTo.mockClear();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("holds no card in place when its shows change, so the live card comes in at the start", async () => {
    // FlashList 2 held the first recording where it was, which put the live card just off the left edge.
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    expect(railScroller().props.maintainVisibleContentPosition).toBeUndefined();
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    await waitForFrame();
    expect(screen.getByRole("button", { name: LIVE_CARD })).toBeOnTheScreen();
    expect(railScroller().props.maintainVisibleContentPosition).toBeUndefined();
  });

  test("goes back to its start when a show goes live, so a shopper who had scrolled along sees it", async () => {
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    expect(scrollTo).not.toHaveBeenCalled();
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    await waitForFrame();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith(startOfTheRail);
  });

  test("never moves under the shopper's finger: it goes to its start as they let go", async () => {
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    await act(async () => railScroller().props.onScrollBeginDrag(dragEvent));
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    await waitForFrame();
    expect(scrollTo).not.toHaveBeenCalled();
    await act(async () => railScroller().props.onScrollEndDrag(dragEvent));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith(startOfTheRail);
    // Their next drag is theirs alone.
    await act(async () => railScroller().props.onScrollBeginDrag(dragEvent));
    await act(async () => railScroller().props.onScrollEndDrag(dragEvent));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  test("stays where the shopper put it on a refresh with the same show, and when only a recording is added", async () => {
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    // The same show and recordings, sent again as new objects, with a new viewer count.
    await rerender(<LiveSalesRail01 live={{ ...fixtures.liveAndReplays.live }} viewerCount={52} replays={[...fixtures.liveAndReplays.replays]} />);
    await waitForFrame();
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} replays={[replays.boots, ...fixtures.liveAndReplays.replays]} />);
    await waitForFrame();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  test("goes back to its start for each new show on air: one after another, and the next after one ended", async () => {
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} live={nextShow} />);
    await waitForFrame();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    // The show ends: its card goes, and the rail stays where it is.
    await rerender(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    await waitForFrame();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    await waitForFrame();
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith(startOfTheRail);
  });

  test("with reduce motion on, it jumps to its start instead of scrolling there", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const { rerender } = await renderTile(<LiveSalesRail01 {...fixtures.replaysOnly} />);
    await rerender(<LiveSalesRail01 {...fixtures.liveAndReplays} />);
    await waitForFrame();
    expect(scrollTo).toHaveBeenLastCalledWith({ ...startOfTheRail, animated: false });
  });
});
