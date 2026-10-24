import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveReactionButton01, { reactionChoicesOf } from "./index";

const mockShowToast = jest.fn();
jest.mock("@/core/providers/ToastProvider", () => ({
  ...jest.requireActual<object>("@/core/providers/ToastProvider"),
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

/** The tray's window; undefined while it's closed. */
const tray = () =>
  drawnByTile()
    .flatMap((drawn) => (typeof drawn === "string" ? [] : drawn.children))
    .find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Modal" && drawn.props.visible !== false);

describe("LiveReactionButton01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the button opens the tray, one reaction a row, each a control of its own", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} />);
    const button = screen.getByRole("button", { name: "Reactions" });
    expect(button).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.getByTestId("icon:happy-outline")).toBeOnTheScreen();
    expect(tray()).toBeUndefined();
    await user.press(button);
    expect(tray()).toBeDefined();
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveProp("accessibilityState", { expanded: true });
    for (const name of ["Love it", "Fire", "Heart eyes", "Mind blown"]) {
      const choice = screen.getByRole("button", { name });
      expect(insideAnotherControl(choice)).toBe(false);
    }
    expect(screen.getByText("🔥")).toBeOnTheScreen();
    // See-through: the show stays in view behind it.
    expect(tray()).toHaveProp("transparent", true);
    expect(tray()).toHaveProp("animationType", "fade");
  });

  test("a reaction sends its picture to the room and closes the tray", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} onReact={onReact} />);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    await user.press(screen.getByRole("button", { name: "Fire" }));
    expect(onReact).toHaveBeenCalledWith("https://cdn.example.com/fire.png");
    expect(tray()).toBeUndefined();
  });

  test("with nothing published: the four built-in reactions, each sending its picture on Apptile's CDN", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.defaults} onReact={onReact} />);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    for (const name of ["Love it", "Fire", "Heart eyes", "Mind blown"]) expect(screen.getByRole("button", { name })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Mind blown" }));
    expect(onReact).toHaveBeenCalledWith("https://cdn.apptile.io/c6a46a39-83b1-4306-871a-fd2050d9c641/c3dd1799-84cf-44e6-80b4-3792579b6f1d/original.png");
  });

  test("a PM's slots: a cleared emoji removes its reaction, a filled slot adds one, an http picture leaves it out", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.editedSlots} onReact={onReact} />);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(screen.queryByRole("button", { name: "Fire" })).toBeNull();
    expect(screen.queryByText("😂")).toBeNull();
    await user.press(screen.getByRole("button", { name: "Clap" }));
    expect(onReact).toHaveBeenCalledWith("https://cdn.example.com/clap.png");
  });

  test("reactionChoicesOf gives the same list the tray shows, in slot order (what the Live screen hands LiveReactions01)", () => {
    expect(reactionChoicesOf(fixtures.editedSlots).map((choice) => [choice.emoji, choice.reactionUrl])).toEqual([
      ["❤️", "https://cdn.example.com/heart.png"],
      ["😍", "https://cdn.example.com/heart-eyes.png"],
      ["🤯", "https://cdn.example.com/mind-blown.png"],
      ["👏", "https://cdn.example.com/clap.png"],
    ]);
    expect(reactionChoicesOf(fixtures.defaults)).toHaveLength(4);
    expect(reactionChoicesOf(fixtures.noReactions)).toEqual([]);
  });

  test("a tap outside the tray closes it, sending nothing", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} onReact={onReact} />);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    await user.press(screen.getByRole("button", { name: "Close reactions" }));
    expect(tray()).toBeUndefined();
    expect(onReact).not.toHaveBeenCalled();
  });

  test("with reduce motion on, the tray appears without fading", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} />);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(tray()).toHaveProp("animationType", "none");
  });

  test("no reactions, or hidden by the screen (the show isn't on air): nothing renders", async () => {
    await renderTile(<LiveReactionButton01 {...fixtures.noReactions} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveReactionButton01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("takes its words and icon from the Live Layer", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.relabelled} />);
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "React" }));
    expect(screen.getByRole("button", { name: "Done reacting" })).toBeOnTheScreen();
  });

  test("every cleared word falls back, so every control keeps a name: a reaction without one is read as its emoji", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.wordsCleared} />);
    expect(screen.getByTestId("icon:happy-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(screen.getByRole("button", { name: "Close reactions" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "❤️" })).toBeOnTheScreen();
  });

  test("the look: the light smiley on the video, filled on a faint disc while open; the tray in the ink at 55%", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} />);
    const reactionButton = screen.getByRole("button", { name: "Reactions" });
    expect(reactionButton).toHaveStyle({ width: 44, height: 44, backgroundColor: "transparent" });
    expect(screen.getByTestId("icon:happy-outline")).toHaveProp("color", THEME.colors.background.light);
    expect(screen.getByTestId("icon:happy-outline")).toHaveProp("size", 26);
    await user.press(reactionButton);
    expect(screen.getByTestId("icon:happy")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: `${THEME.colors.background.light}38` });
    expect(screen.getByRole("button", { name: "Fire" }).parent).toHaveStyle({ backgroundColor: `${THEME.colors.onBackground.light}8c`, width: 44, borderRadius: 22 });
  });

  test("the open disc doesn't follow the icon's colour: it has its own field (§6.2 rule 17)", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} iconColor="colors.accent" />);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(screen.getByTestId("icon:happy")).toHaveProp("color", THEME.colors.accent.light);
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: `${THEME.colors.background.light}38` });
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.restyled} />);
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByTestId("icon:happy-outline")).toHaveProp("color", THEME.colors.accent.light);
    expect(drawnByTile()[0]).toHaveStyle({ marginLeft: 6 });
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByRole("button", { name: "Fire" }).parent).toHaveStyle({ backgroundColor: "#00000099" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a name cut short", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.badColours} />);
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: "transparent" });
    expect(screen.getByTestId("icon:happy-outline")).toHaveProp("color", THEME.colors.background.light);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: `${THEME.colors.background.light}38` });
    expect(screen.getByRole("button", { name: "Fire" }).parent).toHaveStyle({ backgroundColor: `${THEME.colors.onBackground.light}8c` });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:happy-outline")).toHaveProp("color", THEME.colors.background.light);
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(screen.getByTestId("icon:happy")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Reactions" })).toHaveStyle({ backgroundColor: `${THEME.colors.background.light}38` });
    expect(screen.getByRole("button", { name: "Fire" }).parent).toHaveStyle({ backgroundColor: `${THEME.colors.onBackground.light}8c` });
    // A number for an emoji: that slot's default emoji, not a missing reaction.
    expect(screen.getByRole("button", { name: "Heart eyes" })).toBeOnTheScreen();
    expect(screen.getByText("😍")).toBeOnTheScreen();
  });
});

/** The picture in place of the icon. */
const buttonPicture = () => screen.getByRole("button", { name: "Reactions" }).children.find((drawn): drawn is HostElement => typeof drawn !== "string" && drawn.type === "Image");

describe("LiveReactionButton01, a single button and a picture", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("off by default: the smiley, and a tap opens the tray", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.ready} onReact={onReact} />);
    expect(buttonPicture()).toBeUndefined();
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(tray()).toBeDefined();
    expect(onReact).not.toHaveBeenCalled();
  });

  test("a single picture button sends reaction 1 at once, with no tray, each tap", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.singlePicture} onReact={onReact} />);
    const button = screen.getByRole("button", { name: "Reactions" });
    // Nothing opens, so no open or closed state.
    expect(button.props.accessibilityState?.expanded).toBeUndefined();
    expect(screen.queryByTestId("icon:happy-outline")).not.toBeOnTheScreen();
    expect(buttonPicture()).toHaveProp("source", { uri: "https://cdn.example.com/sparkle.png" });
    expect(buttonPicture()).toHaveStyle({ width: 26, height: 26 });
    await user.press(button);
    await user.press(button);
    expect(onReact).toHaveBeenCalledTimes(2);
    expect(onReact).toHaveBeenLastCalledWith("https://cdn.example.com/heart.png");
    expect(tray()).toBeUndefined();
    expect(screen.queryByRole("button", { name: "Fire" })).not.toBeOnTheScreen();
  });

  test("a single button with reaction 1 cleared sends the next reaction; without a picture it keeps the smiley", async () => {
    const user = userEvent.setup();
    const onReact = jest.fn();
    await renderTile(<LiveReactionButton01 {...fixtures.singleWithoutReaction1} onReact={onReact} />);
    expect(screen.getByTestId("icon:happy-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(onReact).toHaveBeenCalledWith("https://cdn.example.com/fire.png");
  });

  test("the tray's button can show a picture too, 30 by default, kept while the tray is open", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.trayPicture} />);
    expect(buttonPicture()).toHaveStyle({ width: 30, height: 30 });
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(tray()).toBeDefined();
    expect(buttonPicture()).toHaveProp("source", { uri: "https://cdn.example.com/sparkle.png" });
    expect(screen.queryByTestId("icon:happy")).not.toBeOnTheScreen();
  });

  test("a bad publish still renders: an unknown style opens the tray, an http picture is the smiley, a size is kept to 20–40", async () => {
    const user = userEvent.setup();
    await renderTile(<LiveReactionButton01 {...fixtures.badPictureValues} />);
    expect(buttonPicture()).toBeUndefined();
    expect(screen.getByTestId("icon:happy-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Reactions" }));
    expect(tray()).toBeDefined();
    await renderTile(<LiveReactionButton01 {...fixtures.pictureTooBig} />);
    expect(buttonPicture()).toHaveStyle({ width: 40, height: 40 });
  });

  test("past the reaction limit, the app's toast says so once a notice: the SDK's words, or the PM's", async () => {
    mockShowToast.mockClear();
    const notice = { id: 1, message: "Please wait before reacting again." };
    const { rerender } = await renderTile(<LiveReactionButton01 {...fixtures.trayPicture} limitNotice={notice} />);
    expect(mockShowToast).toHaveBeenCalledWith("Please wait before reacting again.", "info");
    await rerender(<LiveReactionButton01 {...fixtures.trayPicture} limitNotice={notice} />);
    expect(mockShowToast).toHaveBeenCalledTimes(1);
    await rerender(<LiveReactionButton01 {...fixtures.trayPicture} limitNotice={{ id: 2, message: notice.message }} limitMessage="Slow down a little!" />);
    expect(mockShowToast).toHaveBeenLastCalledWith("Slow down a little!", "info");
    expect(mockShowToast).toHaveBeenCalledTimes(2);
  });
});
