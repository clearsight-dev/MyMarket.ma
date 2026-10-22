import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ReplayControls01, { formatClock } from "./index";

const MINUTE = 60_000;
const bar = () => screen.getByRole("adjustable");
const root = () => drawnByTile()[0] as HostElement;

/** One finger on the screen, as React Native's responder system records it. */
function fingerAt(pageX: number, previousPageX: number, timestamp: number, startPageX: number) {
  const touch = {
    touchActive: true,
    startPageX,
    startPageY: 400,
    startTimeStamp: 1,
    currentPageX: pageX,
    currentPageY: 400,
    currentTimeStamp: timestamp,
    previousPageX,
    previousPageY: 400,
    previousTimeStamp: timestamp - 1,
  };
  return { numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: timestamp, touchBank: [touch] };
}

/**
 * What React Native's responder system calls on the bar. Called directly: Testing Library's `fireEvent`
 * first asks the responder's `onStartShouldSetResponder()` and `onMoveShouldSetResponder()` with no
 * event, which a PanResponder can't answer, so it never delivers responder events to one.
 */
async function responder(name: "onResponderGrant" | "onResponderMove" | "onResponderRelease", pageX: number, previousPageX: number, timestamp: number) {
  await act(async () => {
    bar().props[name]({ nativeEvent: { locationX: name === "onResponderGrant" ? 100 : 7, pageX }, touchHistory: fingerAt(pageX, previousPageX, timestamp, 150) });
  });
}
/** A screen reader's action on the bar (called directly, for the same reason). */
async function barAction(actionName: string) {
  await act(async () => {
    bar().props.onAccessibilityAction({ nativeEvent: { actionName } });
  });
}

/** The bar's width once laid out: 300 points (called directly too: the bar is a responder). */
async function layOutBar() {
  await act(async () => {
    bar().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 28 } } });
  });
}

describe("ReplayControls01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("shows the skip buttons, pause while playing, the time so far and the length", async () => {
    await renderTile(<ReplayControls01 {...fixtures.playing} />);
    expect(screen.getByRole("button", { name: "Back 10 seconds" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Forward 10 seconds" })).toBeOnTheScreen();
    expect(screen.getByText("3:05")).toBeOnTheScreen();
    expect(screen.getByText("45:00")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:pause")).toBeOnTheScreen();
  });

  test("paused: the middle button plays", async () => {
    await renderTile(<ReplayControls01 {...fixtures.paused} />);
    expect(screen.getByRole("button", { name: "Play" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:play")).toBeOnTheScreen();
  });

  test("each control has a test id, the same whichever word the middle button says", async () => {
    const { rerender } = await renderTile(<ReplayControls01 {...fixtures.playing} />);
    expect(screen.getByTestId("replay-skip-back-button")).toHaveProp("accessibilityLabel", "Back 10 seconds");
    expect(screen.getByTestId("replay-play-pause-button")).toHaveProp("accessibilityLabel", "Pause");
    expect(screen.getByTestId("replay-skip-forward-button")).toHaveProp("accessibilityLabel", "Forward 10 seconds");
    expect(screen.getByTestId("replay-seek-bar")).toBe(bar());
    await rerender(<ReplayControls01 {...fixtures.paused} />);
    expect(screen.getByTestId("replay-play-pause-button")).toHaveProp("accessibilityLabel", "Play");
  });

  test("an hour-long show counts in hours", async () => {
    await renderTile(<ReplayControls01 {...fixtures.longShow} />);
    expect(screen.getByText("1:12:23")).toBeOnTheScreen();
    expect(screen.getByText("1:15:00")).toBeOnTheScreen();
    expect(formatClock(Number.NaN)).toBe("0:00");
  });

  test("each button calls the screen: play or pause, and a skip back or forward", async () => {
    const onTogglePlay = jest.fn();
    const onSkip = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayControls01 {...fixtures.playing} onTogglePlay={onTogglePlay} onSkip={onSkip} />);
    await user.press(screen.getByRole("button", { name: "Pause" }));
    await user.press(screen.getByRole("button", { name: "Back 10 seconds" }));
    await user.press(screen.getByRole("button", { name: "Forward 10 seconds" }));
    expect(onTogglePlay).toHaveBeenCalledTimes(1);
    expect(onSkip.mock.calls).toEqual([[-10_000], [10_000]]);
  });

  test("dragging along the bar follows the finger from where it landed, and goes there when it lifts", async () => {
    const onScrub = jest.fn();
    const onSeek = jest.fn();
    await renderTile(<ReplayControls01 {...fixtures.playing} onScrub={onScrub} onSeek={onSeek} />);
    await layOutBar();
    // The finger lands a third of the way along the 300-point bar: 15 minutes into the 45.
    await responder("onResponderGrant", 150, 150, 2);
    expect(onScrub).toHaveBeenLastCalledWith(15 * MINUTE);
    // It moves 100 points right. `locationX` here is relative to whatever is under the finger now (the
    // kit's maths read it, and so cancelled the move out): the move counts from where it landed.
    await responder("onResponderMove", 250, 150, 3);
    expect(onScrub).toHaveBeenLastCalledWith(30 * MINUTE);
    // Past the end of the bar: held at the end.
    await responder("onResponderMove", 900, 250, 4);
    expect(onScrub).toHaveBeenLastCalledWith(45 * MINUTE);
    expect(onSeek).not.toHaveBeenCalled();
    await responder("onResponderRelease", 900, 900, 5);
    expect(onSeek).toHaveBeenCalledWith(45 * MINUTE);
  });

  test("before the length is known the bar can't be dragged", async () => {
    await renderTile(<ReplayControls01 {...fixtures.lengthUnknown} />);
    await layOutBar();
    expect(bar().props.onStartShouldSetResponder({ nativeEvent: { touches: [{}] }, touchHistory: fingerAt(10, 10, 1, 10) })).toBe(false);
    expect(bar().props.onMoveShouldSetResponder({ nativeEvent: { touches: [{}] }, touchHistory: fingerAt(20, 10, 2, 10) })).toBe(false);
    expect(screen.getAllByText("0:00")).toHaveLength(2);
  });

  test("screen readers hear where the show is and adjust it a skip at a time", async () => {
    const onSkip = jest.fn();
    await renderTile(<ReplayControls01 {...fixtures.playing} onSkip={onSkip} />);
    expect(bar()).toHaveProp("accessibilityLabel", "Playback position");
    expect(bar().props.accessibilityValue).toEqual({ min: 0, max: 2700, now: 185, text: "3:05 of 45:00" });
    await barAction("increment");
    await barAction("decrement");
    expect(onSkip.mock.calls).toEqual([[10_000], [-10_000]]);
  });

  test("no button sits inside another", async () => {
    await renderTile(<ReplayControls01 {...fixtures.playing} />);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
    expect(insideAnotherControl(bar())).toBe(false);
  });

  test("faded out, they take no touches and screen readers skip them", async () => {
    await renderTile(<ReplayControls01 {...fixtures.fadedOut} />);
    expect(root()).toHaveProp("pointerEvents", "none");
    expect(root()).toHaveProp("accessibilityElementsHidden", true);
    expect(root()).toHaveProp("importantForAccessibility", "no-hide-descendants");
    expect(screen.queryByRole("button", { name: "Pause" })).not.toBeOnTheScreen();
  });

  test("hidden by the screen, they stop taking touches at once, while they fade", async () => {
    const { rerender } = await renderTile(<ReplayControls01 {...fixtures.playing} />);
    expect(root()).toHaveStyle({ opacity: 1 });
    expect(root()).toHaveProp("pointerEvents", "box-none");
    await rerender(<ReplayControls01 {...fixtures.playing} visible={false} />);
    expect(root()).toHaveProp("pointerEvents", "none");
  });

  test("paused, they stay up when the screen would hide them: their Play is the only one (ENG-953)", async () => {
    const { rerender } = await renderTile(<ReplayControls01 {...fixtures.paused} visible={false} />);
    expect(root()).toHaveStyle({ opacity: 1 });
    expect(root()).toHaveProp("pointerEvents", "box-none");
    expect(screen.getByRole("button", { name: "Play" })).toBeOnTheScreen();
    // Playing again, the screen's hiding counts.
    await rerender(<ReplayControls01 {...fixtures.playing} visible={false} />);
    expect(root()).toHaveProp("pointerEvents", "none");
  });

  test("with reduce motion on, they go and come back at once, without fading", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const { rerender } = await renderTile(<ReplayControls01 {...fixtures.playing} />);
    await rerender(<ReplayControls01 {...fixtures.playing} visible={false} />);
    expect(root()).toHaveStyle({ opacity: 0 });
    await rerender(<ReplayControls01 {...fixtures.playing} />);
    expect(root()).toHaveStyle({ opacity: 1 });
  });

  test("the skip buttons and the times can be turned off", async () => {
    await renderTile(<ReplayControls01 {...fixtures.extrasHidden} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByText("3:00")).not.toBeOnTheScreen();
    expect(bar()).toBeOnTheScreen();
  });

  test("the skip is the Live Layer's, 5 to 30 seconds", async () => {
    const onSkip = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayControls01 {...fixtures.longerSkips} onSkip={onSkip} />);
    await user.press(screen.getByRole("button", { name: "Forward 30 seconds" }));
    expect(onSkip).toHaveBeenCalledWith(30_000);
    await renderTile(<ReplayControls01 {...fixtures.skipTooLong} />);
    expect(screen.getByRole("button", { name: "Back 30 seconds" })).toBeOnTheScreen();
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<ReplayControls01 {...fixtures.relabelled} />);
    expect(screen.getByRole("button", { name: "Hold" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Rewind 10s" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Skip 10s" })).toBeOnTheScreen();
    expect(bar()).toHaveProp("accessibilityLabel", "Show timeline");
    expect(bar().props.accessibilityValue.text).toBe("3:00 into 45:00");
    await renderTile(<ReplayControls01 {...fixtures.relabelled} playing={false} />);
    expect(screen.getByRole("button", { name: "Resume" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderTile(<ReplayControls01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back 10 seconds" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Forward 10 seconds" })).toBeOnTheScreen();
    expect(bar()).toHaveProp("accessibilityLabel", "Playback position");
    expect(bar().props.accessibilityValue.text).toBe("3:00 of 45:00");
    await renderTile(<ReplayControls01 {...fixtures.wordsCleared} playing={false} />);
    expect(screen.getByRole("button", { name: "Play" })).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<ReplayControls01 {...fixtures.restyled} />);
    expect(screen.getByRole("button", { name: "Play" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByTestId("icon:play")).toHaveProp("color", "#FFF8E1");
    expect(screen.getByText("3:00")).toHaveStyle({ color: "#FFF8E1" });
    expect(root()).toHaveStyle({ paddingLeft: 24, paddingRight: 12, marginBottom: 6 });
  });

  test("by default: white icons and times on see-through dark buttons, a white bar on white at 30%", async () => {
    await renderTile(<ReplayControls01 {...fixtures.restyled} buttonColor={undefined} iconColor={undefined} trackColor={undefined} trackBackgroundColor={undefined} timeColor={undefined} />);
    expect(screen.getByRole("button", { name: "Play" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:play")).toHaveProp("color", "#FFFFFF");
    expect(screen.getByText("3:00")).toHaveStyle({ color: "#FFFFFF" });
    const [track, knob] = bar().children as HostElement[];
    expect(track).toHaveStyle({ backgroundColor: "rgba(255,255,255,0.3)" });
    expect(track.children[0] as HostElement).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(knob).toHaveStyle({ backgroundColor: "#FFFFFF" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<ReplayControls01 {...fixtures.badColours} />);
    expect(screen.getByRole("button", { name: "Play" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:play")).toHaveProp("color", "#FFFFFF");
    expect(screen.getByText("3:00")).toHaveStyle({ color: "#FFFFFF" });
    const [track, knob] = bar().children as HostElement[];
    expect(track).toHaveStyle({ backgroundColor: "rgba(255,255,255,0.3)" });
    expect(track.children[0] as HostElement).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(knob).toHaveStyle({ backgroundColor: "#FFFFFF" });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<ReplayControls01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByRole("button", { name: "Back 10 seconds" })).toBeOnTheScreen();
    expect(root()).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
  });

  test("a position past the end or a length that isn't one still draws", async () => {
    await renderTile(<ReplayControls01 {...fixtures.badTimes} />);
    expect(screen.getByText("1:39:00")).toBeOnTheScreen();
    expect(screen.getByText("0:00")).toBeOnTheScreen();
  });
});
