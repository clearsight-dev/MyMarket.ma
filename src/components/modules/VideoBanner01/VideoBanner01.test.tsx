import type { TLink } from "@tiledev/types";
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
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
    expect(frame).toHaveStyle({ aspectRatio: 16 / 9, alignSelf: "stretch", overflow: "hidden", backgroundColor: "#F1F1F1" });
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
    expect(screen.getByText("MADE IN OUR WORKSHOP")).toHaveStyle({ color: colors.onBackground.light, textAlign: "center", fontSize: 18, lineHeight: 27 });
    const button = screen.getByRole("link", { name: "SHOP NOW" });
    // No outline unless the PM sets one: a see-through border over the fill (§6.2 rule 17).
    expect(button).toHaveStyle({
      backgroundColor: colors.primary.light,
      borderColor: "transparent",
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
      borderColor: "#E2E2E2",
      borderRadius: 8,
    });
    expect(screen.getByText("SHOP NOW")).toHaveStyle({ color: colors.onBackground.light });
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

/** The play button's disc (the view round its triangle), when it shows. */
const playDisc = () => screen.queryByTestId("icon:play")?.parent ?? null;

describe("VideoBanner01, a heading above the video", () => {
  test("a header first in the banner, at the left in the text colour; centred when the PM says", async () => {
    const shown = await renderTile(<VideoBanner01 {...fixtures.headingAbove} onPress={jest.fn()} />);
    const heading = screen.getByRole("header", { name: "Dress To Impress" });
    expect(banner().children[0]).toBe(heading);
    expect(heading).toHaveStyle({ color: colors.onBackground.light, fontSize: 20, letterSpacing: 1, alignSelf: "stretch" });
    expect(StyleSheet.flatten(heading.props.style).textAlign).toBeUndefined();
    // The video under it, then the caption and the outlined button, the gap between each.
    expect(banner().children[1]).toBe(screen.getByRole("button", { name: "Play: Check out our collab with your favourite stars" }));
    expect(screen.getByRole("link", { name: "Have a look" })).toHaveStyle({ backgroundColor: colors.background.light, borderColor: colors.onBackground.light });
    await shown.rerender(<VideoBanner01 {...fixtures.headingAbove} titleAlign="center" onPress={jest.fn()} />);
    expect(screen.getByRole("header", { name: "Dress To Impress" })).toHaveStyle({ textAlign: "center" });
  });

  test("no heading by default, nor one of spaces", async () => {
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    await renderTile(<VideoBanner01 {...fixtures.badOptions} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });
});

describe("VideoBanner01, tap to play", () => {
  test("the poster with a play button until a tap; a tap plays it, a tap on it playing pauses it", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoBanner01 {...fixtures.tapToPlay} />);
    expect(player().playing).toBe(false);
    expect(playDisc()).toHaveStyle({ width: 56, height: 56, borderRadius: 28, backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:play")).toHaveProp("color", "#FFFFFF");
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Play: Video" }));
    expect(player().playing).toBe(true);
    expect(playDisc()).toBeNull();
    await user.press(screen.getByRole("button", { name: "Pause: Video" }));
    expect(player().playing).toBe(false);
    expect(playDisc()).not.toBeNull();
  });

  test("leaving the screen stops the shopper's play; back on it, the play button waits again", async () => {
    const user = userEvent.setup();
    const shown = await renderTile(<VideoBanner01 {...fixtures.tapToPlay} />);
    await user.press(screen.getByRole("button", { name: "Play: Video" }));
    await shown.rerender(<VideoBanner01 {...fixtures.tapToPlay} playing={false} />);
    expect(player().playing).toBe(false);
    await shown.rerender(<VideoBanner01 {...fixtures.tapToPlay} playing />);
    expect(player().playing).toBe(false);
    expect(screen.getByRole("button", { name: "Play: Video" })).toBeOnTheScreen();
  });

  test("played once through from a tap, the play button comes back", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoBanner01 {...fixtures.tapToPlayOnce} />);
    await user.press(screen.getByRole("button", { name: "Play: Video" }));
    expect(player()).toMatchObject({ playing: true, loop: false });
    await act(async () => player().emit("playToEnd"));
    expect(player().playing).toBe(false);
    expect(screen.getByRole("button", { name: "Play: Video" })).toBeOnTheScreen();
  });

  test("with Play by Itself on, the button shows only when the phone asks for less motion, and plays it from there", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoBanner01 {...fixtures.playButtonWithAutoplay} />);
    expect(player().playing).toBe(true);
    expect(playDisc()).toBeNull();
    expect(screen.getByRole("image", { name: "Video" })).toBeOnTheScreen();

    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<VideoBanner01 {...fixtures.playButtonWithAutoplay} />);
    expect(player().playing).toBe(false);
    await user.press(screen.getByRole("button", { name: "Play: Video" }));
    expect(player().playing).toBe(true);
  });

  test("with the phone's controls too: the play button first, the phone's controls once it has started", async () => {
    const user = userEvent.setup();
    await renderTile(<VideoBanner01 {...fixtures.playButtonAndControls} />);
    expect(video()).toHaveProp("nativeControls", false);
    await user.press(screen.getByRole("button", { name: "Play: MADE IN OUR WORKSHOP" }));
    expect(player().playing).toBe(true);
    expect(video()).toHaveProp("nativeControls", true);
    expect(video()).toHaveProp("accessibilityLabel", "MADE IN OUR WORKSHOP");
    expect(video().parent).toHaveProp("accessible", false);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the play button in the PM's colours, and screen-reader words", async () => {
    await renderTile(
      <VideoBanner01
        {...fixtures.tapToPlay}
        caption="Inside the workshop"
        playButtonColor="colors.background"
        playIconColor="colors.onBackground"
        playAccessibilityLabel="Watch {title}"
      />,
    );
    expect(playDisc()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByTestId("icon:play")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "Watch Inside the workshop" })).toBeOnTheScreen();
  });

  test("off by default: no play button, even with Play by Itself off", async () => {
    await renderTile(<VideoBanner01 {...fixtures.autoplayOff} />);
    expect(playDisc()).toBeNull();
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(playDisc()).toBeNull();
  });
});

describe("VideoBanner01, the caption box and its line", () => {
  test("the caption and its line in a box joined to the video's foot, at the left", async () => {
    await renderTile(<VideoBanner01 {...fixtures.captionBox} />);
    const caption = screen.getByText("EXPERT TIPS & MUST-HAVES");
    const line = screen.getByText("Expert beauty tips, trends, and essentials to elevate your routine");
    const box = caption.parent as HostElement;
    expect(line.parent).toBe(box);
    expect(box).toHaveStyle({ backgroundColor: "#F1F1F1", paddingVertical: 12, paddingHorizontal: 16 });
    expect(caption).toHaveStyle({ textAlign: "left", fontSize: 14, color: colors.onBackground.light });
    expect(line).toHaveStyle({ textAlign: "left", marginTop: 4, fontSize: 13, color: "#707070" });
    // The video and the box are one piece in the banner, the box right under the video.
    const group = box.parent as HostElement;
    expect(group.parent).toBe(banner());
    expect(group.children[0]).toBe(screen.getByRole("button", { name: "Play: EXPERT TIPS & MUST-HAVES" }));
    expect(group.children[1]).toBe(box);
  });

  test("no box without words for it; words at the left put the button there", async () => {
    await renderTile(<VideoBanner01 {...fixtures.boxWithoutWords} onPress={jest.fn()} />);
    expect(video().parent?.parent).toBe(banner());
    expect(screen.getByRole("link", { name: "SHOP NOW" })).toHaveStyle({ alignSelf: "flex-start" });
  });

  test("a line alone sits under the video, centred, in the caption's colour", async () => {
    await renderTile(<VideoBanner01 {...fixtures.lineOnly} captionColor="colors.accent" />);
    expect(screen.getByText("Every piece made by hand")).toHaveStyle({ textAlign: "center", marginTop: 0, fontSize: 15, color: colors.accent.light });
  });
});

describe("VideoBanner01, the banner's ground and corners", () => {
  test("a dark section: the ground behind it all, the heading in the PM's colour, the video's corners rounded", async () => {
    await renderTile(<VideoBanner01 {...fixtures.darkGallery} />);
    expect(banner()).toHaveStyle({ backgroundColor: colors.onBackground.light, paddingTop: 20, paddingBottom: 24 });
    expect(screen.getByRole("header", { name: "Gallery" })).toHaveStyle({ color: colors.background.light, fontSize: 22 });
    expect(video().parent).toHaveStyle({ borderRadius: 16, overflow: "hidden" });
  });

  test("none by default: no ground, square corners", async () => {
    await renderTile(<VideoBanner01 {...fixtures.banner} />);
    expect(StyleSheet.flatten(banner().props.style).backgroundColor).toBeUndefined();
    expect(StyleSheet.flatten(video().parent?.props.style).borderRadius).toBeUndefined();
  });
});

describe("VideoBanner01, a picture beside the video", () => {
  test("half and half at the video's shape, the picture at the left, read as part of the banner", async () => {
    await renderTile(<VideoBanner01 {...fixtures.pictureBeside} />);
    const frame = screen.getByRole("button", { name: "Play: Video" });
    const row = frame.parent as HostElement;
    expect(row).toHaveStyle({ flexDirection: "row", alignSelf: "stretch", overflow: "hidden" });
    const [side] = row.children as HostElement[];
    expect(side.type).toBe("Image");
    expect(side).toHaveProp("source", { uri: fixtures.pictureBeside.imageUrl });
    expect(side).toHaveStyle({ flex: 1, aspectRatio: 0.57 });
    expect(side.props.accessible).toBeFalsy();
    expect(row.children[1]).toBe(frame);
    expect(frame).toHaveStyle({ flex: 1, aspectRatio: 0.57 });
    expect(banner()).toHaveStyle({ paddingTop: 0, paddingLeft: 0 });
  });

  test("the picture on the right, the two and the caption box rounded as one", async () => {
    await renderTile(<VideoBanner01 {...fixtures.pictureBesideRightBoxed} />);
    const row = video().parent?.parent as HostElement;
    expect(row).toHaveStyle({ flexDirection: "row-reverse" });
    expect(StyleSheet.flatten(row.props.style).borderRadius).toBeUndefined();
    const group = row.parent as HostElement;
    expect(group).toHaveStyle({ borderRadius: 12, overflow: "hidden" });
    expect(screen.getByText("MADE IN OUR WORKSHOP")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("MADE IN OUR WORKSHOP").parent).toHaveStyle({ backgroundColor: "#E2E2E2" });
  });
});

describe("VideoBanner01, the options on the web", () => {
  test("the play button sits on the poster, which stays one picture", async () => {
    await onTheWeb(async () => {
      await renderTile(<VideoBanner01 {...fixtures.tapToPlay} />);
      expect(playDisc()).not.toBeNull();
      expect(screen.getByRole("image", { name: "Video" })).toBeOnTheScreen();
      expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    });
  });

  test("the picture beside the poster", async () => {
    await onTheWeb(async () => {
      await renderTile(<VideoBanner01 {...fixtures.pictureBeside} />);
      expect(pictures().map((picture) => picture.props.source.uri)).toEqual([fixtures.pictureBeside.imageUrl, fixtures.pictureBeside.posterUrl]);
    });
  });
});

describe("VideoBanner01, a bad publish of the options", () => {
  test("an unknown layout is the video alone; words for the corners are square; a cleared colour or label is the default", async () => {
    await renderTile(<VideoBanner01 {...fixtures.badOptions} />);
    expect(pictures()).toHaveLength(0);
    const frame = screen.getByRole("button", { name: "Play: MADE IN OUR WORKSHOP" });
    expect(frame.parent).toBe(banner());
    expect(StyleSheet.flatten(frame.props.style).borderRadius).toBeUndefined();
    expect(StyleSheet.flatten(banner().props.style).backgroundColor).toBeUndefined();
    expect(playDisc()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    // "yes" for the box is no box: the caption under the video, centred.
    expect(screen.getByText("MADE IN OUR WORKSHOP").parent).toBe(banner());
    expect(screen.getByText("MADE IN OUR WORKSHOP")).toHaveStyle({ textAlign: "center" });
  });

  test("a colour that is no colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<VideoBanner01 {...fixtures.badColours} onPress={() => undefined} />);
    expect(StyleSheet.flatten(banner().props.style).backgroundColor).toBeUndefined();
    expect(screen.getByRole("header", { name: "Dress To Impress" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Check out our collab with your favourite stars")).toHaveStyle({ color: colors.onBackground.light });
    expect(playDisc()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:play")).toHaveProp("color", "#FFFFFF");
    expect(screen.getByRole("link", { name: "Have a look" })).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: "transparent" });
    expect(screen.getByText("Have a look")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<VideoBanner01 {...fixtures.badCaptionBoxColours} />);
    expect(screen.getByText("EXPERT TIPS & MUST-HAVES").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Expert beauty tips, trends, and essentials to elevate your routine")).toHaveStyle({ color: colors.onBackground.light });
  });

  test("a picture that isn't https is the video alone; corners out of range are held to 24", async () => {
    await renderTile(<VideoBanner01 {...fixtures.insecureSidePicture} />);
    expect(pictures()).toHaveLength(0);
    expect(video().parent?.parent).toBe(banner());
    await renderTile(<VideoBanner01 {...fixtures.cornersOutOfRange} />);
    expect(video().parent).toHaveStyle({ borderRadius: 24 });
  });
});

describe("VideoBanner01's button link (2026-10-27): one destination, through the callback for its kind", () => {
  const openers = () => ({ onPress: jest.fn(), onOpenProduct: jest.fn(), onPressUrl: jest.fn(), onOpenScreen: jest.fn() });

  test.each([
    ["a collection", { type: "collection", handle: "workshop" }, "onPress", "workshop"],
    ["a product", { type: "product", handle: "charm-set" }, "onOpenProduct", "charm-set"],
    ["a page", { type: "page", url: "https://example.com/pages/workshop" }, "onPressUrl", "https://example.com/pages/workshop"],
    ["a screen", { type: "screen", screen: "Shop" }, "onOpenScreen", "Shop"],
  ] as [string, TLink, "onPress" | "onOpenProduct" | "onPressUrl" | "onOpenScreen", string][])("%s opens through its own callback, and no other", async (_, link, callback, destination) => {
    const open = openers();
    const user = userEvent.setup();
    await renderTile(<VideoBanner01 {...fixtures.noCollection} link={link} {...open} />);
    await user.press(screen.getByRole("link", { name: "SHOP NOW" }));
    for (const [name, mock] of Object.entries(open)) {
      if (name === callback) expect(mock).toHaveBeenCalledWith(destination);
      else expect(mock).not.toHaveBeenCalled();
    }
  });

  test("the link wins over the collection published before it; Nothing (null) is no button", async () => {
    const open = openers();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<VideoBanner01 {...fixtures.banner} link={{ type: "product", handle: "charm-set" }} {...open} />);
    await user.press(screen.getByRole("link", { name: "SHOP NOW" }));
    expect(open.onOpenProduct).toHaveBeenCalledWith("charm-set");
    expect(open.onPress).not.toHaveBeenCalled();
    await rerender(<VideoBanner01 {...fixtures.banner} link={null as never} {...open} />);
    expect(screen.queryByRole("link", { name: "SHOP NOW" })).not.toBeOnTheScreen();
  });
});
