import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { clips, fixtures } from "./fixtures";
import ClipReel01, { type ClipReel01Props, type ClipReelItem } from "./index";

/** The reel's height on the phone: each clip fills it. */
const PAGE_HEIGHT = 700;

/**
 * Renders the reel as the Clips screen does. The reel measures its own height before it draws any
 * clip, so the test gives it the height a phone would, and waits for its list to lay out the pages.
 */
async function showReel(props: ClipReel01Props) {
  const rendered = await renderTile(<ClipReel01 {...props} />);
  await giveTheReelItsHeight();
  return rendered;
}
async function giveTheReelItsHeight() {
  const reel = drawnByTile()[0];
  if (!reel || typeof reel === "string") throw new Error("The reel drew nothing");
  await fireEvent(reel, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: PAGE_HEIGHT } } });
  // The list it then mounts lays out twice, the second time a frame later.
  await waitForFrame();
}

/** The video view playing a clip. */
function videoOf(clip: ClipReelItem) {
  const video = screen.getAllByTestId("video").find((view) => view.props.player.source === clip.videoUrl);
  if (!video) throw new Error(`No video for ${clip.id}`);
  return video;
}
const playerOf = (clip: ClipReelItem): TestVideoPlayer => videoOf(clip).props.player;
/** A clip's page: its video, poster, buttons and product bar. */
function pageOf(clip: ClipReelItem) {
  const page = videoOf(clip).parent;
  if (!page) throw new Error(`No page for ${clip.id}`);
  return page;
}
/** The poster over a clip's video: an image drawn straight on its page. */
const postersOn = (clip: ClipReelItem) => pageOf(clip).children.filter((child) => typeof child !== "string" && child.type === "Image");
/** What the shopper's swipe does: the list scrolls to that page. */
async function swipeToPage(page: number) {
  await fireEvent.scroll(screen.getAllByTestId("video")[0], { nativeEvent: { contentOffset: { x: 0, y: page * PAGE_HEIGHT } } });
}

describe("ClipReel01, the pages", () => {
  test("waits for its own height before it draws a clip", async () => {
    await renderTile(<ClipReel01 {...fixtures.reel} />);
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
    await giveTheReelItsHeight();
    expect(screen.getAllByTestId("video")).toHaveLength(3);
  });

  test("each page fills the reel and has its product bar, mute and share", async () => {
    await showReel(fixtures.reel);
    expect(pageOf(clips.cutFromShow)).toHaveStyle({ height: PAGE_HEIGHT });
    const page = within(pageOf(clips.cutFromShow));
    expect(page.getByText("Velvet Holiday Dress")).toBeOnTheScreen();
    expect(page.getByText("$68.00")).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Buy Velvet Holiday Dress" })).toHaveTextContent("Buy");
    expect(page.getByRole("button", { name: "Unmute" })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Share" })).toBeOnTheScreen();
    expect(within(pageOf(clips.wholeVideo)).getByRole("button", { name: "Buy Cable Knit Cardigan" })).toBeOnTheScreen();
  });

  test("a clip with no product has no product bar and no share button, but keeps mute", async () => {
    await showReel(fixtures.reel);
    const page = within(pageOf(clips.withoutProduct));
    expect(page.queryByRole("button", { name: /^Buy/ })).not.toBeOnTheScreen();
    expect(page.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Unmute" })).toBeOnTheScreen();
  });

  test("a PM who renames Buy is read the same word, before the product", async () => {
    await showReel({ ...fixtures.reel, buyLabel: "Shop" });
    expect(screen.getByRole("button", { name: "Shop Cable Knit Cardigan" })).toHaveTextContent("Shop");
  });

  test("Buy and Share send the clip to the screen", async () => {
    const onBuy = jest.fn();
    const onShare = jest.fn();
    const user = userEvent.setup();
    await showReel({ ...fixtures.reel, onBuy, onShare });
    await user.press(screen.getByRole("button", { name: "Buy Cable Knit Cardigan" }));
    expect(onBuy).toHaveBeenCalledWith(clips.wholeVideo);
    await user.press(within(pageOf(clips.cutFromShow)).getByRole("button", { name: "Share" }));
    expect(onShare).toHaveBeenCalledWith(clips.cutFromShow);
    expect(onBuy).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("the poster covers the video until its first frame, and a clip without one has none", async () => {
    await showReel(fixtures.reel);
    expect(postersOn(clips.cutFromShow)).toHaveLength(1);
    expect(postersOn(clips.cutFromShow)[0]).toHaveProp("source", { uri: clips.cutFromShow.posterUrl });
    await fireEvent(videoOf(clips.cutFromShow), "firstFrameRender");
    expect(postersOn(clips.cutFromShow)).toHaveLength(0);
    expect(postersOn(clips.wholeVideo)).toHaveLength(1);
    expect(postersOn(clips.withoutProduct)).toHaveLength(0);
  });

  test("the PM can hide the mute button and keep share", async () => {
    await showReel(fixtures.muteHidden);
    expect(screen.queryByRole("button", { name: /mute/i })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Share" })).toHaveLength(2);
  });

  test("the PM can hide the share button and keep mute", async () => {
    await showReel(fixtures.shareHidden);
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Unmute" })).toHaveLength(3);
  });

  test("the PM can hide the product bar and keep the side buttons", async () => {
    await showReel(fixtures.productBarHidden);
    expect(screen.queryByRole("button", { name: /^Buy/ })).not.toBeOnTheScreen();
    expect(screen.queryByText("Velvet Holiday Dress")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Share" })).toHaveLength(2);
  });

  test("the PM's words replace every label, screen-reader ones included", async () => {
    const user = userEvent.setup();
    await showReel(fixtures.relabelled);
    const page = within(pageOf(clips.cutFromShow));
    // The button's word and what a screen reader says are set apart, in the PM's own word order.
    expect(page.getByRole("button", { name: "Velvet Holiday Dress, shop now" })).toHaveTextContent("Shop");
    expect(page.getByRole("button", { name: "Sound on" })).toBeOnTheScreen();
    expect(page.getByRole("button", { name: "Send to a friend" })).toBeOnTheScreen();
    await user.press(page.getByRole("button", { name: "Hold" }));
    expect(page.getByRole("button", { name: "Resume" })).toBeOnTheScreen();
  });

  test("still draws the clips when a bad publish sends words and out-of-range numbers", async () => {
    await showReel(fixtures.badLiveLayerValues);
    const page = within(pageOf(clips.cutFromShow));
    // 99 is past a circle: held to 28. "round" isn't a number: the bar keeps its 8.
    expect(page.getByRole("button", { name: "Unmute" })).toHaveStyle({ borderRadius: 28 });
    expect(page.getByRole("button", { name: "Buy Velvet Holiday Dress" }).parent).toHaveStyle({ borderRadius: 8 });
  });
});

describe("ClipReel01, playing", () => {
  test("only the clip on screen plays", async () => {
    await showReel(fixtures.reel);
    expect(playerOf(clips.cutFromShow).playing).toBe(true);
    expect(playerOf(clips.wholeVideo).playing).toBe(false);
    expect(playerOf(clips.withoutProduct).playing).toBe(false);
  });

  test("swiping on plays the next clip, and pauses and rewinds the one left to its start", async () => {
    await showReel(fixtures.reel);
    await swipeToPage(1);
    expect(playerOf(clips.wholeVideo).playing).toBe(true);
    expect(playerOf(clips.cutFromShow).playing).toBe(false);
    expect(playerOf(clips.cutFromShow).currentTime).toBe(12);
    playerOf(clips.wholeVideo).currentTime = 8;
    await swipeToPage(2);
    expect(playerOf(clips.withoutProduct).playing).toBe(true);
    expect(playerOf(clips.wholeVideo).playing).toBe(false);
    expect(playerOf(clips.wholeVideo).currentTime).toBe(0);
  });

  test("opened on a clip tapped in a rail: the reel starts there and plays it; swipes then decide", async () => {
    await showReel(fixtures.openedOnSecond);
    expect(playerOf(clips.wholeVideo).playing).toBe(true);
    expect(playerOf(clips.cutFromShow).playing).toBe(false);
    await swipeToPage(0);
    expect(playerOf(clips.cutFromShow).playing).toBe(true);
    expect(playerOf(clips.wholeVideo).playing).toBe(false);
  });

  test("a clip it doesn't have: the reel opens on the first", async () => {
    await showReel(fixtures.openedOnUnknown);
    expect(playerOf(clips.cutFromShow).playing).toBe(true);
  });

  test("a scroll past the last clip keeps the last clip playing", async () => {
    await showReel(fixtures.reel);
    await swipeToPage(4);
    expect(playerOf(clips.withoutProduct).playing).toBe(true);
  });

  test("while the screen is behind another, no clip plays; back on screen, the clip on screen plays again", async () => {
    const { rerender } = await showReel(fixtures.reel);
    playerOf(clips.cutFromShow).currentTime = 20;
    await rerender(<ClipReel01 {...fixtures.paused} />);
    expect(playerOf(clips.cutFromShow).playing).toBe(false);
    expect(playerOf(clips.cutFromShow).currentTime).toBe(12);
    expect(playerOf(clips.wholeVideo).playing).toBe(false);
    await rerender(<ClipReel01 {...fixtures.reel} />);
    expect(playerOf(clips.cutFromShow).playing).toBe(true);
  });

  test("a reel that starts paused plays nothing", async () => {
    await showReel(fixtures.paused);
    for (const clip of fixtures.paused.clips) expect(playerOf(clip).playing).toBe(false);
  });

  test("a tap pauses the clip on screen, with a play icon, and a second tap resumes it", async () => {
    const user = userEvent.setup();
    await showReel(fixtures.reel);
    const page = within(pageOf(clips.cutFromShow));
    await user.press(page.getByRole("button", { name: "Pause" }));
    expect(playerOf(clips.cutFromShow).playing).toBe(false);
    expect(page.getByRole("button", { name: "Play" })).toBeOnTheScreen();
    expect(page.getByTestId("icon:play")).toBeOnTheScreen();
    await user.press(page.getByRole("button", { name: "Play" }));
    expect(playerOf(clips.cutFromShow).playing).toBe(true);
    expect(page.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(page.queryByTestId("icon:play")).not.toBeOnTheScreen();
  });

  test("a pause ends when the shopper swipes away: coming back, the clip plays", async () => {
    const user = userEvent.setup();
    await showReel(fixtures.reel);
    await user.press(within(pageOf(clips.cutFromShow)).getByRole("button", { name: "Pause" }));
    await swipeToPage(1);
    await swipeToPage(0);
    expect(playerOf(clips.cutFromShow).playing).toBe(true);
    expect(within(pageOf(clips.cutFromShow)).getByRole("button", { name: "Pause" })).toBeOnTheScreen();
  });

  test("starts muted; the button says Unmute and asks the screen to switch the sound", async () => {
    const onToggleMute = jest.fn();
    const user = userEvent.setup();
    await showReel({ ...fixtures.reel, onToggleMute });
    for (const clip of fixtures.reel.clips) expect(playerOf(clip).muted).toBe(true);
    await user.press(within(pageOf(clips.cutFromShow)).getByRole("button", { name: "Unmute" }));
    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  test("with the sound on, every clip plays it and the button says Mute", async () => {
    const onToggleMute = jest.fn();
    const user = userEvent.setup();
    const { rerender } = await showReel(fixtures.reel);
    await rerender(<ClipReel01 {...fixtures.unmuted} onToggleMute={onToggleMute} />);
    for (const clip of fixtures.unmuted.clips) expect(playerOf(clip).muted).toBe(false);
    expect(screen.getAllByRole("button", { name: "Mute" })).toHaveLength(3);
    expect(screen.queryByTestId("icon:volume-mute")).not.toBeOnTheScreen();
    await user.press(within(pageOf(clips.wholeVideo)).getByRole("button", { name: "Mute" }));
    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  test("a reel that starts with the sound on makes its players with it", async () => {
    await showReel(fixtures.unmuted);
    for (const clip of fixtures.unmuted.clips) expect(playerOf(clip).muted).toBe(false);
  });
});

describe("ClipReel01, a clip cut from a longer recording", () => {
  test("loops on its cut, not the player's own loop; a whole video loops itself", async () => {
    await showReel(fixtures.reel);
    expect(playerOf(clips.cutFromShow).loop).toBe(false);
    expect(playerOf(clips.wholeVideo).loop).toBe(true);
  });

  test("seeks to the cut's start once the recording loads", async () => {
    await showReel(fixtures.reel);
    const player = playerOf(clips.cutFromShow);
    expect(player.currentTime).toBe(0);
    await act(async () => player.emit("sourceLoad"));
    expect(player.currentTime).toBe(12);
    const wholeVideo = playerOf(clips.wholeVideo);
    await act(async () => wholeVideo.emit("sourceLoad"));
    expect(wholeVideo.currentTime).toBe(0);
  });

  test("on screen, goes back to the cut's start when it passes the end", async () => {
    await showReel(fixtures.reel);
    const player = playerOf(clips.cutFromShow);
    expect(player.timeUpdateEventInterval).toBe(0.1);
    player.currentTime = 20;
    await act(async () => player.emit("timeUpdate", { currentTime: 20 }));
    expect(player.currentTime).toBe(20);
    player.currentTime = 27.05;
    await act(async () => player.emit("timeUpdate", { currentTime: 27.05 }));
    expect(player.currentTime).toBe(12);
  });

  test("goes to the start when far before it, and leaves a seek that landed a few seconds early", async () => {
    await showReel(fixtures.reel);
    const player = playerOf(clips.cutFromShow);
    player.currentTime = 9;
    await act(async () => player.emit("timeUpdate", { currentTime: 9 }));
    expect(player.currentTime).toBe(9);
    player.currentTime = 3;
    await act(async () => player.emit("timeUpdate", { currentTime: 3 }));
    expect(player.currentTime).toBe(12);
  });

  test("off screen, a clip stops checking its cut", async () => {
    await showReel(fixtures.reel);
    await swipeToPage(1);
    const player = playerOf(clips.cutFromShow);
    expect(player.timeUpdateEventInterval).toBe(0);
    player.currentTime = 40;
    await act(async () => player.emit("timeUpdate", { currentTime: 40 }));
    expect(player.currentTime).toBe(40);
  });

  test("a whole video never checks a cut", async () => {
    await showReel(fixtures.reel);
    await swipeToPage(1);
    const player = playerOf(clips.wholeVideo);
    expect(player.playing).toBe(true);
    expect(player.timeUpdateEventInterval).toBe(0);
  });

  test("a cut with no end loops at the end of the recording, once the video knows it", async () => {
    await showReel(fixtures.cutToTheEnd);
    const player = playerOf(clips.cutToTheEnd);
    player.currentTime = 100;
    await act(async () => player.emit("timeUpdate", { currentTime: 100 }));
    expect(player.currentTime).toBe(100);
    player.duration = 95;
    player.currentTime = 95;
    await act(async () => player.emit("timeUpdate", { currentTime: 95 }));
    expect(player.currentTime).toBe(45);
  });
});

describe("ClipReel01, with no clips to show", () => {
  test("shows a spinner while the clips load, announced to screen readers", async () => {
    await renderTile(<ClipReel01 {...fixtures.loading} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Loading clips" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's words replace what the spinner says", async () => {
    await renderTile(<ClipReel01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding videos" })).toBeOnTheScreen();
  });

  test("keeps the clips on screen while they load again", async () => {
    await showReel(fixtures.reloading);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    expect(screen.getAllByTestId("video")).toHaveLength(3);
  });

  test("on an error, says so and offers Retry", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipReel01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByText("Couldn't load clips")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("with none at all, says so and offers Retry too", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipReel01 {...fixtures.empty} onRetry={onRetry} />);
    expect(screen.getByText("No clips yet.")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's words replace the messages and Retry", async () => {
    await renderTile(<ClipReel01 {...fixtures.emptyRelabelled} />);
    expect(screen.getByText("New videos are coming soon.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeOnTheScreen();
    await renderTile(<ClipReel01 {...fixtures.errorRelabelled} />);
    expect(screen.getByText("The videos didn't load")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });
});

describe("ClipReel01's colours", () => {
  const { colors } = THEME;
  /** A clip's product bar: around its title and price. */
  const productBarOf = (title: string) => screen.getByText(title).parent?.parent as HostElement;

  test("by default: white on see-through dark over a black page, the product bar edged in white at 30%, Buy in the theme's primary", async () => {
    await showReel(fixtures.reel);
    const page = within(pageOf(clips.cutFromShow));
    expect(pageOf(clips.cutFromShow)).toHaveStyle({ backgroundColor: "#000000" });
    expect(page.getByRole("button", { name: "Share" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(page.getByTestId("icon:share-social-outline")).toHaveProp("color", "#FFFFFF");
    expect(productBarOf("Velvet Holiday Dress")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", borderColor: "rgba(255,255,255,0.3)" });
    expect(page.getByText("Velvet Holiday Dress")).toHaveStyle({ color: "#FFFFFF" });
    expect(page.getByRole("button", { name: "Buy Velvet Holiday Dress" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(page.getByText("Buy")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("with no clips: a grey message on the theme's background", async () => {
    await renderTile(<ClipReel01 {...fixtures.empty} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("No clips yet.")).toHaveStyle({ color: "#707070" });
  });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await showReel(fixtures.ownColours);
    const page = within(pageOf(clips.cutFromShow));
    expect(pageOf(clips.cutFromShow)).toHaveStyle({ backgroundColor: "#1C1714" });
    expect(page.getByRole("button", { name: "Share" })).toHaveStyle({ backgroundColor: colors.background.light });
    expect(page.getByTestId("icon:share-social-outline")).toHaveProp("color", colors.onBackground.light);
    expect(productBarOf("Velvet Holiday Dress")).toHaveStyle({ borderColor: "#FFFFFF" });
    expect(page.getByRole("button", { name: "Buy Velvet Holiday Dress" })).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(page.getByText("Buy")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await showReel(fixtures.badColours);
    const page = within(pageOf(clips.cutFromShow));
    expect(pageOf(clips.cutFromShow)).toHaveStyle({ backgroundColor: "#000000" });
    expect(page.getByRole("button", { name: "Share" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(page.getByTestId("icon:share-social-outline")).toHaveProp("color", "#FFFFFF");
    expect(productBarOf("Velvet Holiday Dress")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", borderColor: "rgba(255,255,255,0.3)" });
    expect(page.getByRole("button", { name: "Buy Velvet Holiday Dress" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(page.getByText("Buy")).toHaveStyle({ color: colors.onPrimary.light });
  });
});
