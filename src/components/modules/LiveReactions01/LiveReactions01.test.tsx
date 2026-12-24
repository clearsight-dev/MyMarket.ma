import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures, reactionsFrom } from "./fixtures";
import LiveReactions01 from "./index";

/** Every emoji in the air. */
const flying = () => screen.queryAllByTestId(/^reaction-/, { includeHiddenElements: true });
/** The style an emoji is drawn with, flattened. */
const styleOf = (element: HostElement) => Object.assign({}, ...[element.props.style].flat(Infinity).filter(Boolean)) as Record<string, unknown>;

describe("LiveReactions01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    // The middle of every random pick: each emoji at its designed size.
    jest.spyOn(Math, "random").mockReturnValue(0.5);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("a reaction under the host's \"multiple\" setting throws a burst of six; under \"single\", one", async () => {
    await renderTile(<LiveReactions01 {...fixtures.oneHeartBurst} />);
    expect(flying()).toHaveLength(6);
    expect(screen.getAllByText("❤️", { includeHiddenElements: true })).toHaveLength(6);
    await renderTile(<LiveReactions01 {...fixtures.oneHeartSingle} />);
    expect(flying()).toHaveLength(1);
  });

  test("the host changing the setting during the show reaches the next reaction", async () => {
    const { rerender } = await renderTile(<LiveReactions01 {...fixtures.oneHeartSingle} />);
    await rerender(<LiveReactions01 {...fixtures.oneHeartSingle} reactionStyle="multiple" reactions={reactionsFrom(2)} />);
    // The first keeps its one; the new one bursts.
    expect(flying()).toHaveLength(7);
  });

  test("never more than 40 emoji in the air, however busy the room; a burst never changes mid-flight", async () => {
    const { rerender } = await renderTile(<LiveReactions01 {...fixtures.busyRoom} />);
    // Six each for the first six reactions, then what is left (4), then none.
    expect(flying()).toHaveLength(40);
    expect(screen.queryAllByTestId(/^reaction-r1-/, { includeHiddenElements: true })).toHaveLength(6);
    expect(screen.queryAllByTestId(/^reaction-r7-/, { includeHiddenElements: true })).toHaveLength(4);
    expect(screen.queryAllByTestId(/^reaction-r8-/, { includeHiddenElements: true })).toHaveLength(0);
    // The first reactions land and the SDK drops them: room again for new ones, old ones unchanged.
    const later = reactionsFrom(14, "https://cdn.example.com/fire.png").slice(6);
    await rerender(<LiveReactions01 {...fixtures.busyRoom} reactions={later} />);
    expect(screen.queryAllByTestId(/^reaction-r7-/, { includeHiddenElements: true })).toHaveLength(4);
    expect(screen.queryAllByTestId(/^reaction-r8-/, { includeHiddenElements: true })).toHaveLength(0);
    expect(screen.queryAllByTestId(/^reaction-r13-/, { includeHiddenElements: true })).toHaveLength(6);
    expect(flying().length).toBeLessThanOrEqual(40);
  });

  test("with reduce motion on: one emoji a reaction, fading where it appears, never moving", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<LiveReactions01 {...fixtures.oneHeartBurst} />);
    expect(flying()).toHaveLength(1);
    const style = styleOf(flying()[0]);
    expect(style.transform).toBeUndefined();
    expect(style.opacity).toBeDefined();
  });

  test("a reaction this app has no emoji for draws its picture", async () => {
    await renderTile(<LiveReactions01 {...fixtures.fromElsewhere} />);
    const [emoji] = flying();
    const picture = emoji.children[0] as HostElement;
    expect(picture.props.source).toEqual({ uri: "https://cdn.example.com/clap.png" });
  });

  test("another viewer's reaction on a Cloudflare show, an emoji with no picture, draws the emoji", async () => {
    await renderTile(<LiveReactions01 {...fixtures.fromAnotherViewer} />);
    expect(flying()).toHaveLength(2);
    expect(screen.getByText("🔥", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("❤️", { includeHiddenElements: true })).toBeTruthy();
  });

  test("decoration only: it never takes a tap and screen readers skip it", async () => {
    await renderTile(<LiveReactions01 {...fixtures.oneHeartSingle} />);
    const layer = drawnByTile()[0] as HostElement;
    expect(layer).toHaveProp("pointerEvents", "none");
    expect(layer).toHaveProp("importantForAccessibility", "no-hide-descendants");
    expect(screen.queryByText("❤️")).not.toBeOnTheScreen();
  });

  test("with nothing in the air it stays mounted, empty, so its height is known for the first one", async () => {
    await renderTile(<LiveReactions01 {...fixtures.quiet} />);
    expect(drawnByTile()).toHaveLength(1);
    expect(flying()).toHaveLength(0);
  });

  test("hidden by the screen (the show isn't on air), nothing renders", async () => {
    await renderTile(<LiveReactions01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its size from the Live Layer, held to 20–48; a bad publish keeps the default", async () => {
    await renderTile(<LiveReactions01 {...fixtures.bigEmoji} />);
    expect(screen.getByText("❤️", { includeHiddenElements: true })).toHaveStyle({ fontSize: 44 });
    await renderTile(<LiveReactions01 {...fixtures.tooBig} />);
    expect(screen.getByText("❤️", { includeHiddenElements: true })).toHaveStyle({ fontSize: 48 });
    await renderTile(<LiveReactions01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("❤️", { includeHiddenElements: true })).toHaveStyle({ fontSize: 30 });
  });
});
