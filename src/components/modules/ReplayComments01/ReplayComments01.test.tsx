import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, ScrollView } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ReplayComments01 from "./index";

/** The tile's root. */
const root = () => drawnByTile()[0] as HostElement;
/** The chat pane's scroller. */
function scrollers(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "RCTScrollView") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

describe("ReplayComments01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("shows what has been said so far, oldest first, each comment read as its author then its words", async () => {
    await renderTile(<ReplayComments01 {...fixtures.talking} />);
    for (const words of ["sahil", "Hello", "Aritra", "Love that cardigan", "Naveen", "Bid $10.00"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByLabelText("Aritra: Love that cardigan")).toBeOnTheScreen();
  });

  test("the host's own comments carry the store's name, never \"You\"", async () => {
    await renderTile(<ReplayComments01 {...fixtures.talking} />);
    expect(screen.getByText("Example Store")).toBeOnTheScreen();
    expect(screen.queryByText("You")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Example Store: Guys please avoid sensitive comments")).toBeOnTheScreen();
  });

  test("takes at most 22% of the screen's height by default", async () => {
    await renderTile(<ReplayComments01 {...fixtures.talking} />);
    expect(scrollers()[0]).toHaveStyle({ maxHeight: Math.round(844 * 0.22) });
  });

  test("Hide Comments puts the chat away; the button then brings it back", async () => {
    const onToggleHidden = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ReplayComments01 {...fixtures.talking} onToggleHidden={onToggleHidden} />);
    const hide = screen.getByRole("button", { name: "Hide Comments" });
    expect(hide).toHaveProp("accessibilityState", { expanded: true });
    await user.press(hide);
    expect(onToggleHidden).toHaveBeenCalledTimes(1);
    await renderTile(<ReplayComments01 {...fixtures.putAway} />);
    expect(screen.queryByText("Hello")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show Comments" })).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.getByTestId("icon:chevron-up")).toBeOnTheScreen();
  });

  test("before anyone has spoken, no button over an empty pane; a show with no chat draws nothing", async () => {
    await renderTile(<ReplayComments01 {...fixtures.beforeTheFirstComment} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ReplayComments01 {...fixtures.noChat} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("keeps the newest comment in view as the show goes on, unless the shopper scrolled up to read back", async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, "scrollToEnd").mockImplementation(() => undefined);
    const { rerender } = await renderTile(<ReplayComments01 {...fixtures.talking} />);
    const calls = scrollToEnd.mock.calls.length;
    const next = { id: "replay-comment-4", author: "Priya", text: "Size M please" };
    await rerender(<ReplayComments01 {...fixtures.talking} comments={[...fixtures.talking.comments, next]} />);
    expect(scrollToEnd.mock.calls.length).toBeGreaterThan(calls);
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: true });
    // The shopper scrolls up, well away from the bottom (after our own scroll has settled).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 450));
      scrollers()[0].props.onScroll({ nativeEvent: { contentOffset: { y: 0 }, contentSize: { height: 900 }, layoutMeasurement: { height: 186 } } });
    });
    const afterScrollingUp = scrollToEnd.mock.calls.length;
    await rerender(<ReplayComments01 {...fixtures.talking} comments={[...fixtures.talking.comments, next, { id: "replay-comment-5", author: "Ana", text: "Hi" }]} />);
    expect(scrollToEnd.mock.calls.length).toBe(afterScrollingUp);
  });

  test("with reduce motion on, the chat jumps to the newest comment without scrolling", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const scrollToEnd = jest.spyOn(ScrollView.prototype, "scrollToEnd").mockImplementation(() => undefined);
    const { rerender } = await renderTile(<ReplayComments01 {...fixtures.talking} />);
    await rerender(<ReplayComments01 {...fixtures.talking} comments={[...fixtures.talking.comments, { id: "x", author: "Ana", text: "Hi" }]} />);
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: false });
  });

  test("the button can be turned off; hidden by the screen, nothing renders", async () => {
    await renderTile(<ReplayComments01 {...fixtures.toggleOff} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.getByText("Hello")).toBeOnTheScreen();
    await renderTile(<ReplayComments01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<ReplayComments01 {...fixtures.relabelled} />);
    expect(screen.getByText("The Studio")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Quiet" })).toBeOnTheScreen();
    await renderTile(<ReplayComments01 {...fixtures.relabelled} hidden />);
    expect(screen.getByRole("button", { name: "Chat" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so the button keeps a name and the host a name", async () => {
    await renderTile(<ReplayComments01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Host")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Hide Comments" })).toBeOnTheScreen();
    await renderTile(<ReplayComments01 {...fixtures.wordsCleared} hidden />);
    expect(screen.getByRole("button", { name: "Show Comments" })).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<ReplayComments01 {...fixtures.restyled} />);
    expect(screen.getByLabelText("sahil: Hello")).toHaveStyle({ backgroundColor: "#00000099" });
    expect(screen.getByText("sahil")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(screen.getByText("Hello")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByRole("button", { name: "Hide Comments" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(scrollers()[0]).toHaveStyle({ maxHeight: Math.round(844 * 0.3) });
    expect(root()).toHaveStyle({ paddingLeft: 20, paddingRight: 12, marginBottom: 4 });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<ReplayComments01 {...fixtures.badLiveLayerValues} />);
    expect(scrollers()[0]).toHaveStyle({ maxHeight: Math.round(844 * 0.22) });
    expect(screen.getByLabelText("sahil: Hello")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(root()).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
  });

  test("a height out of range is held to 40% of the screen", async () => {
    await renderTile(<ReplayComments01 {...fixtures.tooTall} />);
    expect(scrollers()[0]).toHaveStyle({ maxHeight: Math.round(844 * 0.4) });
  });
});

describe("ReplayComments01, the host's comments set apart", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** The host's comment and someone else's, as the chat draws them. */
  const hostComment = () => screen.getByLabelText(/: Guys please avoid sensitive comments$/);
  const shopperComment = () => screen.getByLabelText("sahil: Hello");

  test("off by default: the host's comments are drawn like everyone's, on the left", async () => {
    await renderTile(<ReplayComments01 {...fixtures.talking} />);
    expect(hostComment()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", alignSelf: "flex-start" });
    expect(shopperComment()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", alignSelf: "flex-start" });
  });

  test("the host's comments in their own colour on the right, everyone else's as before", async () => {
    await renderTile(<ReplayComments01 {...fixtures.hostSetApart} />);
    expect(hostComment()).toHaveStyle({ backgroundColor: THEME.colors.accent.light, alignSelf: "flex-end" });
    expect(shopperComment()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", alignSelf: "flex-start" });
  });

  test("a cleared host colour takes everyone's", async () => {
    await renderTile(<ReplayComments01 {...fixtures.hostColorCleared} />);
    expect(hostComment()).toHaveStyle({ backgroundColor: "#00000099" });
  });

  test("a bad publish still renders: everyone's colour, and \"yes\" isn't on", async () => {
    await renderTile(<ReplayComments01 {...fixtures.hostBadValues} />);
    expect(hostComment()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", alignSelf: "flex-start" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<ReplayComments01 {...fixtures.badColours} />);
    expect(shopperComment()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(hostComment()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("sahil")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Hello")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByRole("button", { name: "Hide Comments" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", "#FFFFFF");
  });
});
