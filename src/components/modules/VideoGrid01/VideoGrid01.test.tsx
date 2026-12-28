import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Platform, StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import VideoGrid01 from "./index";

const { colors } = THEME;

/** The video views on screen: one while a video plays, none otherwise. */
const videoViews = () => screen.queryAllByTestId("video");
/** The player of the one video playing. */
const player = (): TestVideoPlayer => screen.getByTestId("video").props.player;
/** The play buttons' triangles on screen, one per card waiting for a tap. */
const playButtons = () => screen.queryAllByTestId("icon:play");

/** The pictures the tile drew (posters), in order. */
function pictures(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** The sideways scroller holding the row's cards, if the tile drew one. */
function sidewaysList(): HostElement | undefined {
  let found: HostElement | undefined;
  const visit = (element: HostElement) => {
    if (!found && element.props.horizontal === true) found = element;
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** The section itself: the view round the heading and the cards. */
function section(): HostElement {
  const [root] = drawnByTile();
  if (!root || typeof root === "string") throw new Error("The tile drew nothing");
  return root;
}

/** Renders the tile as the web preview does. */
async function onTheWeb(run: () => Promise<void>) {
  const platform = jest.replaceProperty(Platform, "OS", "web");
  try {
    await run();
  } finally {
    platform.restore();
  }
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("VideoGrid01, the cards", () => {
  test("a heading, then a sideways row of portrait cards, each a poster with a play button and its caption", async () => {
    await renderTile(<VideoGrid01 {...fixtures.row} />);
    expect(section()).toHaveStyle({ backgroundColor: colors.onBackground.light, paddingTop: 16, paddingBottom: 16 });
    expect(screen.getByRole("header", { name: "Showcase" })).toHaveStyle({
      textAlign: "center",
      color: colors.background.light,
      fontSize: 22,
      paddingHorizontal: 16,
      paddingBottom: 12,
    });
    expect(sidewaysList()).toBeDefined();
    expect(pictures().map((picture) => picture.props.source.uri)).toEqual(fixtures.row.videos.map((video) => video.posterUrl));
    expect(playButtons()).toHaveLength(3);
    expect(videoViews()).toHaveLength(0);
    // 0.44 of a 390-wide phone, the gap after each card but the last.
    const card = screen.getByRole("button", { name: "Play: A day in my life, shooting, BTS and more" });
    expect(card).toHaveStyle({ width: 172 });
    expect(card.parent).toHaveStyle({ paddingRight: 12 });
    expect(screen.getByRole("button", { name: "Play: Inside the studio" }).parent?.props.style).toBeFalsy();
    const frame = pictures()[0].parent as HostElement;
    expect(frame).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 12, overflow: "hidden", backgroundColor: "#F1F1F1" });
    expect(screen.getByText("The leather edit, on set")).toHaveStyle({ color: "#707070", marginTop: 8, fontSize: 14 });
    expect(screen.getByText("The leather edit, on set").props.numberOfLines).toBe(2);
  });

  test("two a line in the grid, the gap between them, a caption line each", async () => {
    await renderTile(<VideoGrid01 {...fixtures.grid} />);
    expect(sidewaysList()).toBeUndefined();
    const card = screen.getByRole("button", { name: "Play: Our atelier, start to finish" });
    const cell = card.parent as HostElement;
    expect(cell).toHaveStyle({ width: "50%", paddingHorizontal: 6 });
    expect(cell.parent).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10, rowGap: 12 });
    expect(screen.getByRole("header", { name: "Watch the Collection" })).not.toHaveStyle({ textAlign: "center" });
    expect(pictures()[0].parent).toHaveStyle({ aspectRatio: 0.8, borderRadius: 8 });
    expect(screen.getByText("Inside the studio").props.numberOfLines).toBe(1);
  });

  test("the play button: a disc in the scrim colour with a white triangle", async () => {
    await renderTile(<VideoGrid01 {...fixtures.oneVideo} />);
    expect(playButtons()[0]).toHaveProp("color", "#FFFFFF");
    expect(playButtons()[0].parent).toHaveStyle({ width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(17,17,17,0.45)" });
  });

  test("the PM's width, gap, corners, colours, font, spacing and screen-reader words", async () => {
    await renderTile(<VideoGrid01 {...fixtures.styled} />);
    const card = screen.getByRole("button", { name: "Watch A day in my life, shooting, BTS and more" });
    expect(card).toHaveStyle({ width: 234 });
    expect(card.parent).toHaveStyle({ paddingRight: 20 });
    expect(pictures()[0].parent).toHaveStyle({ borderRadius: 0 });
    expect(playButtons()[0]).toHaveProp("color", colors.onBackground.light);
    expect(playButtons()[0].parent).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("Inside the studio")).toHaveStyle({ fontSize: 16 });
    expect(section()).toHaveStyle({ marginTop: 24, paddingTop: 0, paddingBottom: 16 });
  });

  test("no posters and no captions: plain cards with their play buttons, named by their place", async () => {
    await renderTile(<VideoGrid01 {...fixtures.noPostersNoCaptions} />);
    expect(pictures()).toHaveLength(0);
    expect(playButtons()).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Play: Video 2" })).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("renders nothing when the PM hides it, or without a video", async () => {
    await renderTile(<VideoGrid01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<VideoGrid01 {...fixtures.noVideos} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("VideoGrid01, playing", () => {
  test("a tap plays that video in its card, muted and looping; only one plays at a time; a tap on it stops it", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoGrid01 {...fixtures.row} />);
    await user.press(screen.getByRole("button", { name: "Play: The leather edit, on set" }));
    expect(videoViews()).toHaveLength(1);
    expect(player()).toMatchObject({ source: fixtures.row.videos[1].videoUrl, playing: true, muted: true, loop: true });
    expect(playButtons()).toHaveLength(2);
    // Its poster covers it until its first frame.
    expect(pictures().map((picture) => picture.props.source.uri)).toContain(fixtures.row.videos[1].posterUrl);

    await user.press(screen.getByRole("button", { name: "Play: Inside the studio" }));
    expect(videoViews()).toHaveLength(1);
    expect(player().source).toBe(fixtures.row.videos[2].videoUrl);
    expect(screen.getByRole("button", { name: "Play: The leather edit, on set" })).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Stop: Inside the studio" }));
    expect(videoViews()).toHaveLength(0);
    expect(playButtons()).toHaveLength(3);
  });

  test("its poster goes once the video shows its first frame", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoGrid01 {...fixtures.oneVideo} />);
    await user.press(screen.getByRole("button", { name: "Play: A day in my life, shooting, BTS and more" }));
    expect(pictures()).toHaveLength(1);
    expect(pictures()[0].parent).toBe(screen.getByTestId("video").parent);
    await act(async () => screen.getByTestId("video").props.onFirstFrameRender());
    expect(pictures()).toHaveLength(0);
  });

  test("leaving the screen stops it; back on it, every card waits for a tap", async () => {
    const user = userEvent.setup();
    const shown = await renderTile(<VideoGrid01 {...fixtures.row} />);
    await user.press(screen.getByRole("button", { name: "Play: Inside the studio" }));
    expect(videoViews()).toHaveLength(1);
    await shown.rerender(<VideoGrid01 {...fixtures.row} playing={false} />);
    expect(videoViews()).toHaveLength(0);
    await shown.rerender(<VideoGrid01 {...fixtures.row} playing />);
    expect(videoViews()).toHaveLength(0);
    expect(playButtons()).toHaveLength(3);
  });

  test("never plays while the screen is behind another, or says anything but true", async () => {
    const user = userEvent.setup();
    const away = await renderTile(<VideoGrid01 {...fixtures.screenAway} />);
    await user.press(screen.getByRole("button", { name: "Play: Inside the studio" }));
    expect(videoViews()).toHaveLength(0);
    // Back on show, the tap made while away starts nothing.
    await away.rerender(<VideoGrid01 {...fixtures.screenAway} playing />);
    expect(videoViews()).toHaveLength(0);
    await renderTile(<VideoGrid01 {...fixtures.badPlaying} />);
    await user.press(screen.getByRole("button", { name: "Play: Inside the studio" }));
    expect(videoViews()).toHaveLength(0);
  });

  test("with sound and once through, when the PM says so: back to its card at its end", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoGrid01 {...fixtures.withSoundOnce} />);
    await user.press(screen.getByRole("button", { name: "Play: Inside the studio" }));
    expect(player()).toMatchObject({ muted: false, loop: false, playing: true });
    await act(async () => player().emit("playToEnd"));
    expect(videoViews()).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Play: Inside the studio" })).toBeOnTheScreen();
  });

  test("a grid's card plays the same way", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoGrid01 {...fixtures.grid} />);
    await user.press(screen.getByRole("button", { name: "Play: Our atelier, start to finish" }));
    expect(player().source).toBe(fixtures.grid.videos[3].videoUrl);
  });
});

describe("VideoGrid01, on the web", () => {
  test("each card is its poster with a play button, one picture named by its caption; nothing plays", async () => {
    await onTheWeb(async () => {
      await renderTile(<VideoGrid01 {...fixtures.row} />);
      expect(screen.queryByRole("button")).not.toBeOnTheScreen();
      expect(screen.getByRole("image", { name: "Inside the studio" })).toBeOnTheScreen();
      expect(pictures()).toHaveLength(3);
      expect(playButtons()).toHaveLength(3);
      expect(videoViews()).toHaveLength(0);
    });
  });
});

describe("VideoGrid01, a bad publish", () => {
  test("leaves out entries without an https video, and a poster that isn't https; draws at most 10", async () => {
    await renderTile(<VideoGrid01 {...fixtures.videosWithoutVideo} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Play: Kept" })).toBeOnTheScreen();
    expect(pictures()).toHaveLength(0);
    await renderTile(<VideoGrid01 {...fixtures.tooManyVideos} />);
    expect(screen.getAllByRole("button")).toHaveLength(10);
  });

  test("a colour that is no colour draws the tile's own: a hex cut short, words, a blank, a number, a name cut short", async () => {
    await renderTile(<VideoGrid01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "Showcase" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("The leather edit, on set")).toHaveStyle({ color: "#707070" });
    expect(playButtons()[0].parent).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(playButtons()[0]).toHaveProp("color", "#FFFFFF");
    expect(StyleSheet.flatten(section().props.style).backgroundColor).toBeUndefined();
  });

  test("words and numbers out of range fall back or are held; an unknown layout is the row", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoGrid01 {...fixtures.badLiveLayerValues} />);
    expect(sidewaysList()).toBeDefined();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    // 0.9 of the screen at most, the default gap, square corners at least, two caption lines.
    const card = screen.getByRole("button", { name: "Play: Inside the studio" });
    expect(screen.getByRole("button", { name: "Play: A day in my life, shooting, BTS and more" })).toHaveStyle({ width: 351 });
    expect(pictures()[0].parent).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 0 });
    expect(screen.getByText("Inside the studio").props.numberOfLines).toBe(3);
    expect(playButtons()[0].parent).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    const sectionStyle = StyleSheet.flatten(section().props.style);
    expect(sectionStyle.backgroundColor).toBeUndefined();
    expect(sectionStyle.paddingTop).toBe(16);
    expect(sectionStyle.paddingBottom).toBe(6);
    expect(sectionStyle.marginLeft).toBeUndefined();
    await user.press(card);
    expect(player()).toMatchObject({ muted: true, loop: true });
  });
});
