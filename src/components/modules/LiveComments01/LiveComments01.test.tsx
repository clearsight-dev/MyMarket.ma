import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, ScrollView, StyleSheet } from "react-native";
import type { LiveComment } from "@tiledev/sdk-apptile-live-selling";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveComments01 from "./index";

/** The tile's root. */
const root = () => drawnByTile()[0] as HostElement;

/** The box the chat's list sits in, whose height is the pane's. */
function pane(): HostElement {
  let found: HostElement | null = null;
  const visit = (element: HostElement) => {
    if (found) return;
    if (element.type === "RCTScrollView") {
      for (let parent = element.parent; parent; parent = parent.parent) {
        const style = Object.assign({}, ...[parent.props.style].flat(Infinity).filter(Boolean)) as { height?: unknown };
        if (typeof style.height === "number") {
          found = parent;
          return;
        }
      }
    }
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  if (!found) throw new Error("no chat pane");
  return found;
}

/** The chat's scroller, as the phone draws it. */
function scrollerOfThePane(): HostElement {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "RCTScrollView") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  if (!found[0]) throw new Error("no scroller");
  return found[0];
}

describe("LiveComments01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("shows what the room has said, oldest first, each line read as its author then its words", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    for (const words of ["sahil", "Hello", "Love that cardigan", "Size M please", "Does it come in green?"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByLabelText("sahil: Hello")).toBeOnTheScreen();
  });

  test("never draws an email address: only the part before the @; an @handle stays whole", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    expect(screen.getByText("priya.k")).toBeOnTheScreen();
    expect(screen.queryByText(/example\.com/)).not.toBeOnTheScreen();
    expect(screen.getByText("@maria")).toBeOnTheScreen();
  });

  test("the host and moderators are drawn like everyone, and a screen reader still hears who they are", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    expect(screen.getByLabelText("Example Store, Host: Welcome in! New arrivals tonight")).toBeOnTheScreen();
    expect(screen.getByLabelText("Dana, Moderator: Please keep it kind, everyone")).toBeOnTheScreen();
    expect(screen.getByText("Example Store")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.queryByText("Host")).not.toBeOnTheScreen();
    expect(screen.queryByText("Moderator")).not.toBeOnTheScreen();
  });

  test("the Live Layer can tag the host and moderators, in gold", async () => {
    await renderTile(<LiveComments01 {...fixtures.staffTags} />);
    expect(screen.getByText("Example Store")).toHaveStyle({ color: "#F5C451" });
    expect(screen.getByText("Host")).toBeOnTheScreen();
    expect(screen.getByText("Moderator")).toBeOnTheScreen();
    // The tag's words are the theme's ink, not a store's colour written into the tile (2026-10-19).
    expect(screen.getByText("Host")).toHaveStyle({ color: THEME.colors.onBackground.light });
    // A shopper's name keeps the plain colour.
    expect(screen.getByText("sahil")).toHaveStyle({ color: "#FFFFFF" });
  });

  test("the look: see-through bubbles at most 60% wide (ENG-969), the name bold over the words at 14, a see-through Hide button", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    expect(screen.getByLabelText("sahil: Hello")).toHaveStyle({ backgroundColor: "#00000073", maxWidth: "60%", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 });
    expect(screen.getByLabelText("You: Size M please")).toHaveStyle({ backgroundColor: "#00000073" });
    expect(screen.getByText("sahil")).toHaveStyle({ color: "#FFFFFF", fontSize: 14, lineHeight: 19, fontWeight: "700" });
    expect(screen.getByText("Hello")).toHaveStyle({ color: "#FFFFFF", fontSize: 14, lineHeight: 19 });
    const toggle = screen.getByRole("button", { name: "Hide Comments" });
    expect(toggle).toHaveStyle({ backgroundColor: "#00000073", borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 });
    expect(screen.getByText("Hide Comments")).toHaveStyle({ color: "#FFFFFF", fontSize: 13, fontWeight: "600" });
    expect(root()).toHaveStyle({ gap: 6, paddingLeft: 12, paddingRight: 12 });
    // 44 to a finger: the pill is 28 tall (6 + a 16-point line + 6), reaching 6 up and 10 down.
    const reach = toggle.props.hitSlop as { top: number; bottom: number; left: number; right: number };
    expect(28 + reach.top + reach.bottom).toBeGreaterThanOrEqual(44);
    expect(reach.top).toBeLessThanOrEqual(6);
  });

  test("the shopper's own lines sit on the right and are read as theirs", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    const own = screen.getByLabelText("You: Size M please");
    expect(own.parent).toHaveStyle({ alignItems: "flex-end" });
    expect(screen.getByLabelText("sahil: Hello").parent).toHaveStyle({ alignItems: "flex-start" });
  });

  test("history from before the host's name was known: the host's \"You\" is the host, a line with no name is Anonymous, a tip shows its amount", async () => {
    await renderTile(<LiveComments01 {...fixtures.historyBeforeTheHostsName} />);
    expect(screen.getByLabelText("Example Store, Host: Doors open in 5")).toBeOnTheScreen();
    expect(screen.queryByText("You")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Anonymous: hi")).toBeOnTheScreen();
    expect(screen.getByText("Thanks! · $5.00")).toBeOnTheScreen();
  });

  test("a tap on a name replies to them; a screen reader has it as the line's action; never on the shopper's own line", async () => {
    const onPressName = jest.fn();
    await renderTile(<LiveComments01 {...fixtures.talking} onPressName={onPressName} />);
    await fireEvent.press(screen.getByText("priya.k"));
    expect(onPressName).toHaveBeenLastCalledWith("priya.k");
    const hostLine = screen.getByLabelText("Example Store, Host: Welcome in! New arrivals tonight");
    expect(hostLine).toHaveProp("accessibilityActions", [{ name: "activate", label: "Reply to Example Store" }]);
    await fireEvent(hostLine, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
    expect(onPressName).toHaveBeenLastCalledWith("Example Store");
    // The name is part of the line, not a control inside it.
    expect(screen.queryAllByRole("button").filter((button) => insideAnotherControl(button))).toHaveLength(0);
    const own = screen.getByLabelText("You: Size M please");
    expect(own.props.accessibilityActions).toBeUndefined();
    onPressName.mockClear();
    await fireEvent.press(screen.getByText("Jess"));
    expect(onPressName).not.toHaveBeenCalled();
  });

  test("without a comment box to reply into, names do nothing", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    expect(screen.getByLabelText("sahil: Hello").props.accessibilityActions).toBeUndefined();
  });

  test("Hide Comments puts the chat away; the button then brings it back", async () => {
    const onToggleHidden = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveComments01 {...fixtures.talking} onToggleHidden={onToggleHidden} />);
    const hide = screen.getByRole("button", { name: "Hide Comments" });
    expect(hide).toHaveProp("accessibilityState", { expanded: true });
    await user.press(hide);
    expect(onToggleHidden).toHaveBeenCalledTimes(1);
    await renderTile(<LiveComments01 {...fixtures.putAway} />);
    expect(screen.queryByText("Hello")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show Comments" })).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.getByTestId("icon:chevron-up")).toBeOnTheScreen();
  });

  test("before anyone has spoken, nothing: no button over an empty pane", async () => {
    await renderTile(<LiveComments01 {...fixtures.quiet} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("hidden by the screen (the show isn't on air), nothing renders; the button can be turned off", async () => {
    await renderTile(<LiveComments01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveComments01 {...fixtures.toggleOff} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.getByText("Hello")).toBeOnTheScreen();
  });

  test("as tall as its lines, up to a third of the screen", async () => {
    await renderTile(<LiveComments01 comments={fixtures.talking.comments.slice(0, 2)} />);
    expect(pane()).toHaveStyle({ height: 2 * 54 });
    await renderTile(<LiveComments01 {...fixtures.tooTall} maxHeightPercent={undefined} />);
    expect(pane()).toHaveStyle({ height: Math.round(844 * 0.34) });
  });

  test("once its lines are measured, the pane is exactly their height (a size of nothing is ignored)", async () => {
    await renderTile(<LiveComments01 comments={fixtures.talking.comments.slice(0, 2)} />);
    const scroller = scrollerOfThePane();
    await act(async () => scroller.props.onContentSizeChange(390, 97));
    expect(pane()).toHaveStyle({ height: 97 });
    await act(async () => scroller.props.onContentSizeChange(390, 0));
    expect(pane()).toHaveStyle({ height: 97 });
    await act(async () => scroller.props.onContentSizeChange(390, 900));
    expect(pane()).toHaveStyle({ height: Math.round(844 * 0.34) });
  });

  test("the shopper's own new comment brings the chat down to it; with reduce motion on, without scrolling", async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype, "scrollToEnd").mockImplementation(() => undefined);
    const mine: LiveComment = { id: "c-7", userName: "Jess", text: "Ordered!", source: "USER", isOwn: true };
    const { rerender } = await renderTile(<LiveComments01 {...fixtures.talking} />);
    scrollToEnd.mockClear();
    await rerender(<LiveComments01 comments={[...fixtures.talking.comments, mine]} />);
    await waitForFrame();
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: true });

    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const view = await renderTile(<LiveComments01 {...fixtures.talking} />);
    scrollToEnd.mockClear();
    await view.rerender(<LiveComments01 comments={[...fixtures.talking.comments, mine]} />);
    await waitForFrame();
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: false });
  });

  test("the pinned comment, tapped: its line comes into view, outlined for a moment; found by id, else by its words (ENG-969)", async () => {
    const line = (label: RegExp) => screen.getByLabelText(label);
    // Drawn on the real clock (the list's first frame), then on a clock the test alone moves.
    const view = await renderTile(<LiveComments01 {...fixtures.talking} />);
    // The newest line, drawn in the test's pane (the list draws what fits).
    const maria = () => line(/^@maria: /);
    expect(maria()).not.toHaveStyle({ borderWidth: 1 });
    jest.useFakeTimers();
    const show = async (showComment: { id: string; text: string; at: number }) => {
      await act(async () => {
        await view.rerender(<LiveComments01 {...fixtures.talking} showComment={showComment} />);
      });
    };
    const later = async (ms: number) => {
      await act(async () => {
        jest.advanceTimersByTime(ms);
      });
    };
    try {
      await show({ id: "c-6", text: "", at: 1 });
      expect(maria()).toHaveStyle({ borderWidth: 1, borderColor: "#FFFFFF" });
      await later(1500);
      expect(maria()).not.toHaveStyle({ borderWidth: 1 });

      // A pin's id that isn't its line's: the newest line with the same words.
      await show({ id: "pin-9", text: " Does it come in green? ", at: 2 });
      expect(maria()).toHaveStyle({ borderWidth: 1 });
      await later(1500);

      // A line the chat doesn't hold: nothing is outlined.
      await show({ id: "pin-10", text: "Not said here", at: 3 });
      expect(maria()).not.toHaveStyle({ borderWidth: 1 });
    } finally {
      jest.useRealTimers();
    }
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<LiveComments01 {...fixtures.relabelled} onPressName={() => undefined} />);
    expect(screen.getByLabelText("The Studio, Owner: Doors open in 5")).toBeOnTheScreen();
    expect(screen.getByLabelText("Dana, Mod: Please keep it kind, everyone")).toBeOnTheScreen();
    expect(screen.getByLabelText("Guest: hi")).toBeOnTheScreen();
    expect(screen.getByLabelText("Me: Size M please")).toBeOnTheScreen();
    expect(screen.getByLabelText("sahil: Hello")).toHaveProp("accessibilityActions", [{ name: "activate", label: "Answer sahil" }]);
    expect(screen.getByRole("button", { name: "Quiet" })).toBeOnTheScreen();
    await renderTile(<LiveComments01 {...fixtures.relabelled} hidden />);
    expect(screen.getByRole("button", { name: "Chat" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every line has a name and the button a label", async () => {
    await renderTile(<LiveComments01 {...fixtures.wordsCleared} />);
    expect(screen.getByLabelText("Host, Host: Doors open in 5")).toBeOnTheScreen();
    expect(screen.getByLabelText("Dana, Moderator: Please keep it kind, everyone")).toBeOnTheScreen();
    expect(screen.getByLabelText("Anonymous: hi")).toBeOnTheScreen();
    expect(screen.getByLabelText("You: Size M please")).toBeOnTheScreen();
    expect(screen.getByLabelText("sahil: Hello")).toHaveProp("accessibilityActions", [{ name: "activate", label: "Reply to sahil" }]);
    expect(screen.getByRole("button", { name: "Hide Comments" })).toBeOnTheScreen();
    await renderTile(<LiveComments01 {...fixtures.wordsCleared} hidden />);
    expect(screen.getByRole("button", { name: "Show Comments" })).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveComments01 {...fixtures.restyled} />);
    expect(screen.getByLabelText("sahil: Hello")).toHaveStyle({ backgroundColor: "#00000099" });
    expect(screen.getByLabelText("You: Size M please")).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("sahil")).toHaveStyle({ color: THEME.colors.accent.light });
    expect(screen.getByText("Hello")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("Example Store")).toHaveStyle({ color: "#7FD1AE" });
    expect(screen.getByText("Host")).toHaveStyle({ color: "#000000" });
    expect(screen.getByRole("button", { name: "Hide Comments" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(pane()).toHaveStyle({ height: Math.round(844 * 0.3) });
    expect(root()).toHaveStyle({ paddingLeft: 20, paddingRight: 12, marginBottom: 4 });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LiveComments01 {...fixtures.badLiveLayerValues} />);
    expect(pane()).toHaveStyle({ height: Math.round(844 * 0.34) });
    expect(screen.getByLabelText("sahil: Hello")).toHaveStyle({ backgroundColor: "#00000073" });
    expect(screen.getByText("Example Store")).toHaveStyle({ color: "#F5C451" });
    expect(screen.getByText("Host")).toBeOnTheScreen();
    expect(root()).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<LiveComments01 {...fixtures.badColours} />);
    expect(screen.getByLabelText("sahil: Hello")).toHaveStyle({ backgroundColor: "#00000073" });
    expect(screen.getByLabelText("You: Size M please")).toHaveStyle({ backgroundColor: "#00000073" });
    expect(screen.getByLabelText("Example Store, Host: Welcome in! New arrivals tonight")).toHaveStyle({ backgroundColor: "#00000073" });
    expect(screen.getByText("sahil")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Hello")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Example Store")).toHaveStyle({ color: "#F5C451" });
    expect(screen.getByText("Host")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Hide Comments" })).toHaveStyle({ backgroundColor: "#00000073" });
    expect(screen.getByText("Hide Comments")).toHaveStyle({ color: "#FFFFFF" });
    await renderTile(<LiveComments01 {...fixtures.badBidColour} />);
    expect(screen.getByText("$64.00")).toHaveStyle({ color: "#00FF26" });
  });

  test("a height out of range is held to 40% of the screen", async () => {
    await renderTile(<LiveComments01 {...fixtures.tooTall} />);
    expect(pane()).toHaveStyle({ height: Math.round(844 * 0.4) });
  });

  describe("on an auction show (DEL-3012, in the bidding green)", () => {
    test("a bid's amount and a winner's whole line are green; other lines, and 'Bid now!', aren't", async () => {
      await renderTile(<LiveComments01 {...fixtures.auctionRoom} />);
      await waitForFrame();
      expect(screen.getByText("$64.00")).toHaveStyle({ color: "#00FF26" });
      expect(screen.getByText("$64.00").parent).toHaveStyle({ color: "#FFFFFF" });
      expect(screen.getByText("Congratulations!! Jane is the winner of Leather Tote")).toHaveStyle({ color: "#00FF26", fontSize: 14 });
      expect(screen.getByText("Bid now!")).toHaveStyle({ color: "#FFFFFF" });
      expect(screen.getByText("I'd bid 50 on that")).toHaveStyle({ color: "#FFFFFF" });
      // A screen reader still hears the line whole.
      expect(screen.getByLabelText("Jane: Bid $64.00")).toBeOnTheScreen();
    });

    test("the PM can turn the green off, or choose its colour", async () => {
      await renderTile(<LiveComments01 {...fixtures.auctionAccentsOff} />);
      await waitForFrame();
      expect(screen.getByText("Bid $64.00")).toHaveStyle({ color: "#FFFFFF" });
      expect(screen.getByText("Congratulations!! Jane is the winner of Leather Tote")).toHaveStyle({ color: "#FFFFFF" });
      await renderTile(<LiveComments01 {...fixtures.auctionRestyled} />);
      await waitForFrame();
      expect(screen.getByText("$64.00")).toHaveStyle({ color: "#FFC107" });
    });
  });
});

describe("LiveComments01, the host's and moderators' bubbles and whose lines sit on the right", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** The host's line, a moderator's, the shopper's own and someone else's, as the chat draws them. */
  const hostLine = () => screen.getByLabelText("Example Store, Host: Welcome in! New arrivals tonight");
  const moderatorLine = () => screen.getByLabelText("Dana, Moderator: Please keep it kind, everyone");
  const ownLine = () => screen.getByLabelText("You: Size M please");
  const shopperLine = () => screen.getByLabelText("sahil: Hello");

  test("off by default: the host and moderators in everyone's colour on the left, the shopper's own on the right", async () => {
    await renderTile(<LiveComments01 {...fixtures.talking} />);
    for (const line of [hostLine(), moderatorLine(), shopperLine()]) {
      expect(line).toHaveStyle({ backgroundColor: "#00000073" });
      expect(line.parent).toHaveStyle({ alignItems: "flex-start" });
    }
    expect(ownLine().parent).toHaveStyle({ alignItems: "flex-end" });
  });

  test("the host's and moderators' lines in their own colour on the right; the shopper's own on the left in theirs", async () => {
    await renderTile(<LiveComments01 {...fixtures.staffOnTheRight} />);
    for (const line of [hostLine(), moderatorLine()]) {
      expect(line).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
      expect(line.parent).toHaveStyle({ alignItems: "flex-end" });
    }
    expect(ownLine()).toHaveStyle({ backgroundColor: "#00000038" });
    expect(ownLine().parent).toHaveStyle({ alignItems: "flex-start" });
    expect(shopperLine()).toHaveStyle({ backgroundColor: "#00000073" });
    expect(shopperLine().parent).toHaveStyle({ alignItems: "flex-start" });
  });

  test("nobody on the right: every line on the left, and a cleared host colour takes everyone's", async () => {
    await renderTile(<LiveComments01 {...fixtures.nobodyOnTheRight} />);
    for (const line of [hostLine(), moderatorLine(), ownLine(), shopperLine()]) expect(line.parent).toHaveStyle({ alignItems: "flex-start" });
    expect(hostLine()).toHaveStyle({ backgroundColor: "#00000099" });
  });

  test("a bad publish still renders: the shopper's own on the right, the host in everyone's colour", async () => {
    await renderTile(<LiveComments01 {...fixtures.badSideValues} />);
    expect(ownLine().parent).toHaveStyle({ alignItems: "flex-end" });
    expect(hostLine().parent).toHaveStyle({ alignItems: "flex-start" });
    expect(hostLine()).toHaveStyle({ backgroundColor: "#00000073" });
  });
});

// ENG-656 (2026-10-19, Head of Engineering): only the host's and moderators' links can be tapped, decided by
// who wrote the line (its `source`), never by what the words look like.
describe("LiveComments01: links in the chat", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** A link's own words, drawn underlined and tappable, or not found. */
  const tappableLink = (words: string) => screen.queryAllByText(words).find((element) => typeof element.props.onPress === "function" && StyleSheet.flatten(element.props.style)?.textDecorationLine === "underline");

  test("a host's link is underlined and a tap opens it; a `www.` link opens as https", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={onOpenLink} />);
    const product = tappableLink("https://shop.example.com/products/linen-dress");
    expect(product).toBeDefined();
    await fireEvent.press(product as HostElement);
    expect(onOpenLink).toHaveBeenLastCalledWith("https://shop.example.com/products/linen-dress");
    await fireEvent.press(tappableLink("www.example-affiliate.com/hoops") as HostElement);
    expect(onOpenLink).toHaveBeenLastCalledWith("https://www.example-affiliate.com/hoops");
  });

  test("a host's link is light blue by default, and the Live Layer's Link Color when set (ENG-969)", async () => {
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={jest.fn()} />);
    const link = () => tappableLink("https://shop.example.com/products/linen-dress") as HostElement;
    expect(StyleSheet.flatten(link().props.style)).toMatchObject({ color: "#8EC5FF", textDecorationLine: "underline" });
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={jest.fn()} linkColor="#FFD60A" />);
    expect(StyleSheet.flatten(link().props.style)).toMatchObject({ color: "#FFD60A" });
  });

  test("a moderator's link opens too, without the full stop after it", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={onOpenLink} />);
    await fireEvent.press(tappableLink("https://shop.example.com/pages/size-guide") as HostElement);
    expect(onOpenLink).toHaveBeenCalledWith("https://shop.example.com/pages/size-guide");
  });

  test("a shopper's links stay words however they are spelled, and so does a tip's", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={onOpenLink} />);
    expect(screen.getByText("look https://google.com and www.google.com and Google.com")).toBeOnTheScreen();
    expect(tappableLink("https://google.com")).toBeUndefined();
    expect(screen.getByText("for you https://example.com/tip · $5.00")).toBeOnTheScreen();
    expect(tappableLink("https://example.com/tip")).toBeUndefined();
    // A tap on a shopper's line opens nothing.
    await fireEvent.press(screen.getByText("look https://google.com and www.google.com and Google.com"));
    expect(onOpenLink).not.toHaveBeenCalled();
    expect(screen.getByLabelText("sahil: look https://google.com and www.google.com and Google.com")).toHaveProp("accessibilityActions", [{ name: "activate", label: "Reply to sahil" }]);
  });

  test("a host's link that isn't https stays words: the app opens https pages only", async () => {
    await renderTile(<LiveComments01 {...fixtures.links} />);
    expect(tappableLink("http://example.com/old")).toBeUndefined();
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={() => undefined} />);
    expect(tappableLink("http://example.com/old")).toBeUndefined();
    expect(screen.getByText("Old page http://example.com/old")).toBeOnTheScreen();
  });

  test("with nowhere to open them (the screen gave no way), every link is words", async () => {
    await renderTile(<LiveComments01 {...fixtures.linksWithNowhereToOpen} />);
    expect(tappableLink("https://shop.example.com/products/linen-dress")).toBeUndefined();
    expect(screen.getByText("The dress: https://shop.example.com/products/linen-dress and more at www.example-affiliate.com/hoops")).toBeOnTheScreen();
  });

  test("a screen reader has an action per link on the host's line, beside replying", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<LiveComments01 {...fixtures.links} onOpenLink={onOpenLink} />);
    const hostLine = screen.getByLabelText(
      "Example Store, Host: The dress: https://shop.example.com/products/linen-dress and more at www.example-affiliate.com/hoops",
    );
    expect(hostLine).toHaveProp("accessibilityActions", [
      { name: "activate", label: "Reply to Example Store" },
      { name: "openLink0", label: "Open shop.example.com" },
      { name: "openLink1", label: "Open example-affiliate.com" },
    ]);
    await fireEvent(hostLine, "accessibilityAction", { nativeEvent: { actionName: "openLink1" } });
    expect(onOpenLink).toHaveBeenCalledWith("https://www.example-affiliate.com/hoops");
  });

  test("the action's words come from the Live Layer, and fall back when cleared", async () => {
    await renderTile(<LiveComments01 {...fixtures.linkActionRelabelled} />);
    expect(screen.getByLabelText("Dana, Moderator: Size guide https://shop.example.com/pages/size-guide.")).toHaveProp("accessibilityActions", [
      { name: "openLink0", label: "Visit shop.example.com" },
    ]);
    await renderTile(<LiveComments01 {...fixtures.links} openLinkLabel="" onPressName={undefined} />);
    expect(screen.getByLabelText("Dana, Moderator: Size guide https://shop.example.com/pages/size-guide.")).toHaveProp("accessibilityActions", [
      { name: "openLink0", label: "Open shop.example.com" },
    ]);
  });
});
