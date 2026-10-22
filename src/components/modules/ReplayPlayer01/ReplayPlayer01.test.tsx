import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ReplayPlayer01 from "./index";
import { THEME } from "@/core/providers";

/**
 * What the Replay screen passes while the shopper has paused the show: sdk-apptile-live-selling's
 * `useReplayPage().player` still says `paused` (its 0.15 play mark), which the tile no longer draws.
 */
const pausedByTheScreen = { ...fixtures.playing, paused: true };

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
const posters = () => allOfType("Image").map((image) => (image.props.source as { uri: string }).uri);
const videoButton = () => screen.getByRole("button");
/** The tile's own root: what measures the page. */
const root = () => drawnByTile()[0] as HostElement;
/** The phone's screen, as the root reports it on layout: the neighbours wait this far away. */
async function layOut() {
  await act(async () => {
    fireEvent(root(), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
  });
}
/** Screen readers' "next show" / "previous show". */
async function accessibilityAction(actionName: string) {
  await act(async () => {
    fireEvent(videoButton(), "accessibilityAction", { nativeEvent: { actionName } });
  });
}

describe("ReplayPlayer01", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("while the screen finds the show: a labelled spinner, and no video yet", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.findingTheShow} />);
    expect(spinners()).toHaveLength(1);
    expect(screen.getByLabelText("Loading the show")).toHaveProp("accessibilityRole", "progressbar");
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
  });

  test("put away, the phone's window takes the video while the screen arms it, and the screen hears it open and close (ENG-941)", async () => {
    const onPictureInPictureStart = jest.fn();
    const onPictureInPictureStop = jest.fn();
    await renderTile(
      <ReplayPlayer01
        {...fixtures.playing}
        startsPictureInPictureAutomatically
        onPictureInPictureStart={onPictureInPictureStart}
        onPictureInPictureStop={onPictureInPictureStop}
      />,
    );
    const video = screen.getByTestId("video");
    expect(video).toHaveProp("startsPictureInPictureAutomatically", true);
    video.props.onPictureInPictureStart();
    video.props.onPictureInPictureStop();
    expect(onPictureInPictureStart).toHaveBeenCalledTimes(1);
    expect(onPictureInPictureStop).toHaveBeenCalledTimes(1);
  });

  test("plays the show on the screen's player, filling the screen with no native controls", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.playing} />);
    const video = screen.getByTestId("video");
    expect(video.props.player).toBe(fixtures.playing.player);
    expect(video).toHaveProp("contentFit", "cover");
    expect(video).toHaveProp("nativeControls", false);
    // The phone's own window is allowed, and asked for only while the screen arms it (ENG-941).
    expect(video).toHaveProp("allowsPictureInPicture", true);
    expect(video).toHaveProp("startsPictureInPictureAutomatically", false);
    expect(spinners()).toHaveLength(0);
    // The app's own video area, by a test id that reads the same on iOS and Android, with the tap inside.
    const videoArea = screen.getByTestId("replay-video");
    expect(videoArea).toContainElement(video);
    expect(videoArea).toContainElement(screen.getByRole("button", { name: "Pause or play the recording" }));
  });

  test("keeps the poster over the video, with a spinner, until the video has its first picture", async () => {
    const onVideoFirstFrame = jest.fn();
    const { rerender } = await renderTile(<ReplayPlayer01 {...fixtures.startingToPlay} onVideoFirstFrame={onVideoFirstFrame} />);
    expect(posters()).toEqual(["https://live.apptile.io/0482737c/thumbnail.jpg"]);
    expect(spinners()).toHaveLength(1);
    await act(async () => {
      fireEvent(screen.getByTestId("video"), "firstFrameRender");
    });
    expect(onVideoFirstFrame).toHaveBeenCalledTimes(1);
    await rerender(<ReplayPlayer01 {...fixtures.startingToPlay} videoReady buffering={false} />);
    expect(posters()).toEqual([]);
    expect(spinners()).toHaveLength(0);
  });

  test("a show with no poster shows the background until its video does", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.noPoster} />);
    expect(posters()).toEqual([]);
    expect(root()).toHaveStyle({ backgroundColor: "#000000" });
  });

  test("a tap on the video is the screen's, and screen readers hear what it does", async () => {
    const onTapVideo = jest.fn();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<ReplayPlayer01 {...fixtures.playing} onTapVideo={onTapVideo} />);
    await user.press(screen.getByRole("button", { name: "Pause or play the recording" }));
    expect(onTapVideo).toHaveBeenCalledTimes(1);
    // Paused: the same tap, from anywhere on the picture.
    await rerender(<ReplayPlayer01 {...pausedByTheScreen} onTapVideo={onTapVideo} />);
    await user.press(videoButton());
    expect(onTapVideo).toHaveBeenCalledTimes(2);
    // One control, whatever the state: the controls' Pause and Play is the other, by its own words.
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual(["Pause or play the recording"]);
  });

  test("paused, nothing is drawn in the middle of the picture: the controls' Play is the only play button (ENG-953)", async () => {
    await renderTile(<ReplayPlayer01 {...pausedByTheScreen} />);
    // The tap's area is empty: no play mark, no icon, playing or paused.
    expect(videoButton().children).toHaveLength(0);
    expect(screen.queryByTestId("icon:play")).not.toBeOnTheScreen();
    expect(screen.getByTestId("video")).toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("while a skip loads: the spinner over the picture", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.loadingASkip} />);
    expect(spinners()).toHaveLength(1);
  });

  test("the shows above and below wait at the screen's edges as posters, ready to slide in", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.playing} />);
    // Before the page is measured there's nowhere to put them.
    expect(posters()).toEqual([]);
    await layOut();
    expect(posters()).toEqual(["https://live.apptile.io/f707/thumbnail.jpg", "https://live.apptile.io/9f1c/thumbnail.jpg"]);
  });

  test("screen readers move to the next or previous show with actions, as the swipe does", async () => {
    const onSwipeToNext = jest.fn();
    const onSwipeToPrevious = jest.fn();
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<ReplayPlayer01 {...fixtures.playing} onSwipeToNext={onSwipeToNext} onSwipeToPrevious={onSwipeToPrevious} />);
    await layOut();
    expect(videoButton().props.accessibilityActions).toEqual([
      { name: "next", label: "Next show" },
      { name: "previous", label: "Previous show" },
    ]);
    await accessibilityAction("next");
    // The picture slides away first, then the screen moves on.
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(onSwipeToNext).toHaveBeenCalledTimes(1);
    await accessibilityAction("previous");
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(onSwipeToPrevious).toHaveBeenCalledTimes(1);
  });

  test("with reduce motion on, a move to the next show lands at once, without sliding", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const onSwipeToNext = jest.fn();
    await renderTile(<ReplayPlayer01 {...fixtures.playing} onSwipeToNext={onSwipeToNext} />);
    await accessibilityAction("next");
    expect(onSwipeToNext).toHaveBeenCalledTimes(1);
  });

  test("the first show in the feed offers only the next one", async () => {
    const onSwipeToPrevious = jest.fn();
    await renderTile(<ReplayPlayer01 {...fixtures.firstInFeed} onSwipeToPrevious={onSwipeToPrevious} />);
    expect(videoButton().props.accessibilityActions).toEqual([{ name: "next", label: "Next show" }]);
    await accessibilityAction("previous");
    expect(onSwipeToPrevious).not.toHaveBeenCalled();
  });

  test("with swiping turned off: one show, no neighbours and no actions", async () => {
    const onSwipeToNext = jest.fn();
    await renderTile(<ReplayPlayer01 {...fixtures.swipingOff} onSwipeToNext={onSwipeToNext} />);
    await layOut();
    expect(posters()).toEqual([]);
    expect(videoButton().props.accessibilityActions).toEqual([]);
    await accessibilityAction("next");
    expect(onSwipeToNext).not.toHaveBeenCalled();
  });

  test("renders nothing when the screen shows its no-recording state instead", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.relabelled} />);
    expect(screen.getByRole("button", { name: "Toggle the controls" })).toBeOnTheScreen();
    expect(videoButton().props.accessibilityActions).toEqual([
      { name: "next", label: "Newer show" },
      { name: "previous", label: "Older show" },
    ]);
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("button", { name: "Pause or play the recording" })).toBeOnTheScreen();
    expect(videoButton().props.accessibilityActions).toEqual([
      { name: "next", label: "Next show" },
      { name: "previous", label: "Previous show" },
    ]);
    await renderTile(<ReplayPlayer01 {...fixtures.findingTheShow} loadingLabel="" />);
    expect(screen.getByLabelText("Loading the show")).toBeOnTheScreen();
  });

  test("takes its colours from the Live Layer, theme tokens included", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.restyled} />);
    expect(root()).toHaveStyle({ backgroundColor: "#202020" });
    expect(spinners()[0]).toHaveProp("color", THEME.colors.primary.light);
  });

  test("a bad publish still renders: a word for the swipe switch leaves swiping on, a bad colour keeps the default", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("video")).toBeOnTheScreen();
    expect(videoButton().props.accessibilityActions).toEqual([{ name: "next", label: "Next show" }]);
    expect(root()).toHaveStyle({ backgroundColor: "#000000" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a name cut short", async () => {
    await renderTile(<ReplayPlayer01 {...fixtures.badColours} />);
    expect(root()).toHaveStyle({ backgroundColor: "#000000" });
    await renderTile(<ReplayPlayer01 {...fixtures.badSpinnerColour} />);
    expect(spinners()[0]).toHaveProp("color", "#FFFFFF");
  });
});
