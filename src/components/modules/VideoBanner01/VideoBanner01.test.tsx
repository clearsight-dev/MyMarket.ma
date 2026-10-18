import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, Platform, StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import VideoBanner01 from "./index";

const { colors } = THEME;

/** The video view, and the player it shows. */
const video = () => screen.getByTestId("video");
const player = (): TestVideoPlayer => video().props.player;

/** The banner itself: the view around the video, the caption and the button. */
function banner(): HostElement {
  const [root] = drawnByTile();
  if (!root || typeof root === "string") throw new Error("The tile drew nothing");
  return root;
}

/** The pictures the tile drew (posters). */
function pictures(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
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

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe("VideoBanner01, the video", () => {
  test("a muted loop at its own shape, playing while the screen is on show, read as one picture named by its caption", async () => {
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(player().source).toBe(fixtures.banner.videoUrl);
    expect(player()).toMatchObject({ muted: true, loop: true, playing: true });
    expect(video()).toHaveProp("contentFit", "cover");
    expect(video()).toHaveProp("nativeControls", false);
    const frame = screen.getByRole("image", { name: "MADE IN OUR WORKSHOP" });
    expect(video().parent).toBe(frame);
    expect(frame).toHaveStyle({ aspectRatio: 16 / 9, alignSelf: "stretch", overflow: "hidden", backgroundColor: colors.surface.light });
  });

  test("its poster covers it until its first frame", async () => {
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(pictures()).toHaveLength(1);
    expect(pictures()[0]).toHaveProp("source", { uri: fixtures.banner.posterUrl });
    expect(pictures()[0].parent).toBe(video().parent);
    await fireEvent(video(), "firstFrameRender");
    expect(pictures()).toHaveLength(0);
  });

  test("paused while the screen is behind another, playing again when it is back", async () => {
    const shown = await renderTile(<VideoBanner01 {...fixtures.screenAway} />);
    expect(player().playing).toBe(false);
    await shown.rerender(<VideoBanner01 {...fixtures.screenAway} playing />);
    expect(player().playing).toBe(true);
    await shown.rerender(<VideoBanner01 {...fixtures.screenAway} playing={false} />);
    expect(player().playing).toBe(false);
  });

  test("never starts by itself when the phone asks for less motion", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(player().playing).toBe(false);
  });

  test("with autoplay off it waits for the phone's controls, which stay reachable, and leaving the screen pauses it", async () => {
    const shown = await renderTile(<VideoBanner01 {...fixtures.autoplayOff} />);
    expect(player().playing).toBe(false);
    expect(video()).toHaveProp("nativeControls", true);
    expect(video()).toHaveProp("accessibilityLabel", "MADE IN OUR WORKSHOP");
    expect(video().parent).toHaveProp("accessible", false);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
    // The shopper presses play on the controls: nothing undoes it while the screen stays on show.
    player().play();
    await shown.rerender(<VideoBanner01 {...fixtures.autoplayOff} />);
    expect(player().playing).toBe(true);
    await shown.rerender(<VideoBanner01 {...fixtures.autoplayOff} playing={false} />);
    expect(player().playing).toBe(false);
  });

  test("with sound, once through, when the PM says so", async () => {
    await renderTile(<VideoBanner01 {...fixtures.withSoundOnce} />);
    expect(player()).toMatchObject({ muted: false, loop: false, playing: true });
  });

  test("without a poster, the video alone", async () => {
    await renderTile(<VideoBanner01 {...fixtures.noPoster} />);
    expect(pictures()).toHaveLength(0);
    expect(video()).toBeOnTheScreen();
  });

  test("renders nothing when the PM hides it, or without a video", async () => {
    await renderTile(<VideoBanner01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<VideoBanner01 {...fixtures.noVideo} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("VideoBanner01, the caption and the button", () => {
  test("the caption centred under the video, and a button that opens the collection", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<VideoBanner01 {...fixtures.banner} onPress={onPress} />);
    expect(screen.getByText("MADE IN OUR WORKSHOP")).toHaveStyle({ color: colors.text.light, textAlign: "center", fontSize: 18, lineHeight: 27 });
    const button = screen.getByRole("link", { name: "SHOP NOW" });
    expect(button).toHaveStyle({
      backgroundColor: colors.primary.light,
      borderColor: colors.primary.light,
      borderWidth: 1,
      borderRadius: 0,
      paddingVertical: 6,
      paddingHorizontal: 12,
    });
    expect(screen.getByText("SHOP NOW")).toHaveStyle({ color: colors.onPrimary.light, fontSize: 16, fontWeight: "700", lineHeight: 24 });
    expect(banner()).toHaveStyle({ alignItems: "center", gap: 16, paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 });
    await user.press(button);
    expect(onPress).toHaveBeenCalledWith("workshop");
  });

  test("a designed look: a tall portrait with the phone's controls, letter-spaced words, more room below", async () => {
    await renderTile(<VideoBanner01 {...fixtures.designed} onPress={jest.fn()} />);
    expect(video().parent).toHaveStyle({ aspectRatio: 0.6 });
    expect(video()).toHaveProp("nativeControls", true);
    expect(player().playing).toBe(true);
    expect(screen.getByText("MADE IN OUR WORKSHOP")).toHaveStyle({ fontSize: 19, lineHeight: 28.5, letterSpacing: 1.5 });
    expect(screen.getByText("SHOP NOW")).toHaveStyle({ fontSize: 16, fontWeight: "700", lineHeight: 24, letterSpacing: 0.5 });
    expect(banner()).toHaveStyle({ gap: 16, paddingTop: 16, paddingRight: 16, paddingBottom: 20, paddingLeft: 16 });
  });

  test("the PM's colours, corners, gap and spacing", async () => {
    await renderTile(<VideoBanner01 {...fixtures.styled} onPress={jest.fn()} />);
    expect(screen.getByText("MADE IN OUR WORKSHOP")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByRole("link", { name: "SHOP NOW" })).toHaveStyle({
      backgroundColor: colors.accent.light,
      borderColor: colors.border.light,
      borderRadius: 8,
    });
    expect(screen.getByText("SHOP NOW")).toHaveStyle({ color: colors.text.light });
    expect(banner()).toHaveStyle({ gap: 24, marginTop: 8, paddingTop: 16 });
  });

  test("no button without a collection, without words, or with no tap to report it to", async () => {
    await renderTile(<VideoBanner01 {...fixtures.noCollection} onPress={jest.fn()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.queryByText("SHOP NOW")).not.toBeOnTheScreen();
    await renderTile(<VideoBanner01 {...fixtures.noButtonLabel} onPress={jest.fn()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });

  test("a video alone: no words, named by the default", async () => {
    await renderTile(<VideoBanner01 {...fixtures.videoOnly} onPress={jest.fn()} />);
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Video" })).toBeOnTheScreen();
  });

  test("an emptied screen-reader name falls back to the caption", async () => {
    await renderTile(<VideoBanner01 {...fixtures.noLabel} />);
    expect(screen.getByRole("image", { name: "MADE IN OUR WORKSHOP" })).toBeOnTheScreen();
    await renderTile(<VideoBanner01 {...fixtures.noLabel} accessibilityLabel="Inside the workshop" />);
    expect(screen.getByRole("image", { name: "Inside the workshop" })).toBeOnTheScreen();
  });
});

describe("VideoBanner01, on the web", () => {
  test("the poster takes the video's place at its shape, under the caption and the button", async () => {
    await onTheWeb(async () => {
      await renderTile(<VideoBanner01 {...fixtures.banner} onPress={jest.fn()} />);
      expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
      expect(player).toThrow();
      const frame = screen.getByRole("image", { name: "MADE IN OUR WORKSHOP" });
      expect(frame).toHaveStyle({ aspectRatio: 16 / 9 });
      expect(pictures()).toHaveLength(1);
      expect(pictures()[0]).toHaveProp("source", { uri: fixtures.banner.posterUrl });
      expect(pictures()[0].parent).toBe(frame);
      expect(screen.getByText("MADE IN OUR WORKSHOP")).toBeOnTheScreen();
      expect(screen.getByRole("link", { name: "SHOP NOW" })).toBeOnTheScreen();
    });
  });

  test("without a poster, a placeholder that says a video goes there, never a blank box", async () => {
    await onTheWeb(async () => {
      await renderTile(<VideoBanner01 {...fixtures.noPoster} />);
      expect(screen.getByTestId("icon:videocam-outline")).toBeOnTheScreen();
      expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
    });
  });

  test("the phone's controls are never asked for there", async () => {
    await onTheWeb(async () => {
      await renderTile(<VideoBanner01 {...fixtures.autoplayOff} />);
      expect(screen.getByRole("image", { name: "MADE IN OUR WORKSHOP" })).toBeOnTheScreen();
    });
  });
});

describe("VideoBanner01, a bad publish", () => {
  test("a video that isn't https://, or isn't an address, draws nothing rather than a blank box", async () => {
    await renderTile(<VideoBanner01 {...fixtures.insecureVideo} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<VideoBanner01 {...fixtures.notAnAddress} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("words in the numbers and switches keep the defaults, numbers are held, bad spacing sides keep their own", async () => {
    await renderTile(<VideoBanner01 {...fixtures.badLiveLayerValues} onPress={jest.fn()} />);
    expect(video().parent).toHaveStyle({ aspectRatio: 16 / 9 });
    expect(player()).toMatchObject({ muted: true, loop: true, playing: true });
    expect(video()).toHaveProp("nativeControls", false);
    expect(screen.queryByText("42")).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Video" })).toBeOnTheScreen();
    // A poster that isn't https is no poster.
    expect(pictures()).toHaveLength(0);
    expect(screen.getByRole("link", { name: "SHOP NOW" })).toHaveStyle({ backgroundColor: colors.primary.light, borderRadius: 0 });
    const bannerStyle = StyleSheet.flatten(banner().props.style);
    expect(bannerStyle.gap).toBe(32);
    expect(bannerStyle.paddingTop).toBe(16);
    expect(bannerStyle.paddingLeft).toBe(16);
    expect(bannerStyle.paddingBottom).toBe(30);
  });

  test("a shape out of range is held to 2, and a shape sent as words still works", async () => {
    await renderTile(<VideoBanner01 {...fixtures.shapeOutOfRange} />);
    expect(video().parent).toHaveStyle({ aspectRatio: 2 });
    await renderTile(<VideoBanner01 {...fixtures.shapeInWords} />);
    expect(video().parent).toHaveStyle({ aspectRatio: 0.6 });
  });

  test("anything but true from the screen for its focus never plays", async () => {
    await renderTile(<VideoBanner01 {...fixtures.badPlaying} />);
    expect(player().playing).toBe(false);
  });
});
