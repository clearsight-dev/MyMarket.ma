import { describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { AccessibilityInfo, Platform, processColor } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LivePlayer01 from "./index";

const POSTER = fixtures.connecting.posterUrl;

/** Every element of a native type (`"Image"`), under the screen. */
const allOfType = (type: string, root: HostElement = screen.container): HostElement[] =>
  root.children.flatMap((child) => (typeof child === "string" ? [] : [...(child.type === type ? [child] : []), ...allOfType(type, child)]));
const posters = () => allOfType("Image").filter((image) => (image.props.source as { uri?: string })?.uri === POSTER);
const video = () => screen.getByTestId("live-video");
/**
 * The top and bottom scrims, in that order: expo-linear-gradient's native view. The test renderer
 * keeps only native views, so a scrim is found by its native name and its colours are read as the
 * gradient hands them on (`asSent`).
 */
const scrims = () => allOfType("ViewManagerAdapter_ExpoLinearGradient");
/** Colours as expo-linear-gradient sends them to its native view: each one through `processColor`. */
const asSent = (colors: string[]) => colors.map((color) => processColor(color));

describe("LivePlayer01", () => {
  test("joining: the poster with a named spinner, 'Joining the live show', and the player claiming the picture", async () => {
    await renderTile(<LivePlayer01 {...fixtures.connecting} />);
    expect(screen.getByText("Joining the live show")).toBeOnTheScreen();
    expect(screen.getByText("One moment")).toBeOnTheScreen();
    const [spinner] = spinners();
    expect(spinner).toHaveProp("accessibilityRole", "progressbar");
    expect(spinner).toHaveProp("accessibilityLabel", "Joining the live show");
    expect(video()).toHaveProp("active", true);
    // Under the picture, and over it while there is none.
    expect(posters()).toHaveLength(2);
  });

  test("playing: the picture over the poster, nothing covering it, at the shopper's own sound", async () => {
    await renderTile(<LivePlayer01 {...fixtures.playing} />);
    expect(video()).toHaveProp("active", true);
    expect(video().props.muted).toBeUndefined();
    expect(posters()).toHaveLength(1);
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(spinners()).toHaveLength(0);
  });

  test("waiting for the host: a pill over the poster, no spinner", async () => {
    await renderTile(<LivePlayer01 {...fixtures.waitingForHost} />);
    expect(screen.getByText("Waiting for the host to present")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:videocam-off-outline")).toBeOnTheScreen();
    // The pill in the ink at 55%, over a 45% wash.
    expect(screen.getByText("Waiting for the host to present").parent).toHaveStyle({ backgroundColor: `${THEME.colors.onBackground.light}8c`, borderRadius: 999 });
    expect(screen.getByText("Waiting for the host to present")).toHaveStyle({ fontSize: 15, fontWeight: "600" });
    expect(spinners()).toHaveLength(0);
    expect(video()).toHaveProp("active", true);
  });

  test("ended: a live show's words, as a heading", async () => {
    await renderTile(<LivePlayer01 {...fixtures.ended} />);
    expect(screen.getByRole("header", { name: "The live show has ended" })).toBeOnTheScreen();
    expect(screen.getByText("Watch it back from the Live tab and shop everything the host held up.")).toBeOnTheScreen();
    expect(posters()).toHaveLength(2);
  });

  test("ended on an auction show: the auction's words", async () => {
    await renderTile(<LivePlayer01 {...fixtures.auctionEnded} />);
    expect(screen.getByRole("header", { name: "The auction has ended" })).toBeOnTheScreen();
    expect(screen.queryByText("The live show has ended")).not.toBeOnTheScreen();
  });

  test("couldn't join: one alert with both lines, told to VoiceOver", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    try {
      await renderTile(<LivePlayer01 {...fixtures.error} />);
      expect(screen.getByRole("alert", { name: "Could not join the live show. Please try again in a moment" })).toBeOnTheScreen();
      expect(announce).toHaveBeenCalledWith("Could not join the live show. Please try again in a moment");
    } finally {
      announce.mockRestore();
    }
  });

  test("while the show is in the bubble the player lets the picture go", async () => {
    await renderTile(<LivePlayer01 {...fixtures.inTheBubble} />);
    expect(video()).toHaveProp("active", false);
  });

  test("the phone's own floating window takes the show when the app is put away, only when the screen says so", async () => {
    await renderTile(<LivePlayer01 {...fixtures.systemWindowWhenAway} />);
    expect(video()).toHaveProp("active", true);
    expect(video()).toHaveProp("autoPip", true);
    // Not asked: putting the app away doesn't open a window of this player.
    await renderTile(<LivePlayer01 {...fixtures.playing} />);
    expect(video()).toHaveProp("autoPip", false);
  });

  test("a show without a poster draws the background, never a broken image", async () => {
    await renderTile(<LivePlayer01 {...fixtures.noPoster} />);
    expect(allOfType("Image")).toHaveLength(0);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByRole("header", { name: "The live show has ended" })).toBeOnTheScreen();
  });

  test("the look: the ink behind it all, scrims top and bottom, the covers' words", async () => {
    await renderTile(<LivePlayer01 {...fixtures.ended} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByRole("header", { name: "The live show has ended" })).toHaveStyle({ fontSize: 24, lineHeight: 30, fontWeight: "700", color: THEME.colors.background.light });
    expect(screen.getByText("Watch it back from the Live tab and shop everything the host held up.")).toHaveStyle({ fontSize: 14, marginTop: 4 });
    const [top, bottom] = scrims();
    expect(top.props.style).toMatchObject({ top: 0, height: 130 });
    expect(top).toHaveProp("colors", asSent([`${THEME.colors.onBackground.light}8c`, `${THEME.colors.onBackground.light}00`]));
    expect(bottom.props.style).toMatchObject({ bottom: 0, height: 220 });
    expect(bottom).toHaveProp("colors", asSent([`${THEME.colors.onBackground.light}00`, `${THEME.colors.onBackground.light}8c`]));
    // They take no taps: the controls over them do.
    expect(top).toHaveProp("pointerEvents", "none");
    await renderTile(<LivePlayer01 {...fixtures.noScrims} />);
    expect(scrims()).toHaveLength(0);
  });

  test("renders nothing when the screen hides it", async () => {
    await renderTile(<LivePlayer01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("on the web (the Tile preview): the poster and the ended words, never a video", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "web");
    try {
      await renderTile(<LivePlayer01 {...fixtures.playing} />);
      expect(screen.queryByTestId("live-video")).not.toBeOnTheScreen();
      expect(screen.getByRole("header", { name: "The live show has ended" })).toBeOnTheScreen();
      expect(posters().length).toBeGreaterThan(0);
    } finally {
      platform.restore();
    }
  });

  test("takes its words from the Live Layer", async () => {
    await renderTile(<LivePlayer01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "That's a wrap" })).toBeOnTheScreen();
    expect(screen.getByText("Catch the replay soon.")).toBeOnTheScreen();
    await renderTile(<LivePlayer01 {...fixtures.relabelled} isAuction />);
    expect(screen.getByRole("header", { name: "Bidding's closed" })).toBeOnTheScreen();
    await renderTile(<LivePlayer01 {...fixtures.relabelled} status="connecting" />);
    expect(screen.getByText("Tuning in")).toBeOnTheScreen();
    expect(screen.getByText("Hang tight")).toBeOnTheScreen();
    expect(spinners()[0]).toHaveProp("accessibilityLabel", "Tuning in to the show");
    await renderTile(<LivePlayer01 {...fixtures.relabelled} status="waitingForHost" />);
    expect(screen.getByText("The host will be right back")).toBeOnTheScreen();
    await renderTile(<LivePlayer01 {...fixtures.relabelled} status="error" />);
    expect(screen.getByRole("alert", { name: "We lost the show. Try again shortly" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default", async () => {
    await renderTile(<LivePlayer01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: "The live show has ended" })).toBeOnTheScreen();
    expect(screen.getByText("Watch it back from the Live tab and shop everything the host held up.")).toBeOnTheScreen();
    await renderTile(<LivePlayer01 {...fixtures.wordsCleared} status="connecting" />);
    expect(screen.getByText("Joining the live show")).toBeOnTheScreen();
    expect(screen.getByText("One moment")).toBeOnTheScreen();
    expect(spinners()[0]).toHaveProp("accessibilityLabel", "Joining the live show");
    await renderTile(<LivePlayer01 {...fixtures.wordsCleared} status="waitingForHost" />);
    expect(screen.getByText("Waiting for the host to present")).toBeOnTheScreen();
    await renderTile(<LivePlayer01 {...fixtures.wordsCleared} status="error" />);
    expect(screen.getByRole("alert", { name: "Could not join the live show. Please try again in a moment" })).toBeOnTheScreen();
    await renderTile(<LivePlayer01 {...fixtures.wordsCleared} isAuction />);
    expect(screen.getByRole("header", { name: "The auction has ended" })).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LivePlayer01 {...fixtures.restyled} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: "#101010" });
    expect(screen.getByText("The live show has ended")).toHaveStyle({ color: "#FFF8E1" });
    expect(scrims()[0]).toHaveProp("colors", asSent(["#00000099", "#00000000"]));
    const wash = allOfType("View").find((view) => {
      const style = [view.props.style].flat(3) as { backgroundColor?: string }[];
      return style.some((part) => part?.backgroundColor === "rgba(0,0,0,0.2)");
    });
    expect(wash).toBeDefined();
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LivePlayer01 {...fixtures.badLiveLayerValues} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByRole("header", { name: "The live show has ended" })).toHaveStyle({ color: THEME.colors.background.light });
    // Not a switch's value: the scrims stay, in the default shade.
    expect(scrims()[0]).toHaveProp("colors", asSent([`${THEME.colors.onBackground.light}8c`, `${THEME.colors.onBackground.light}00`]));
    expect(screen.getByText("Watch it back from the Live tab and shop everything the host held up.")).toBeOnTheScreen();
    const wash = allOfType("View").find((view) => {
      const style = [view.props.style].flat(3) as { backgroundColor?: string }[];
      return style.some((part) => part?.backgroundColor === "rgba(17,17,17,0.45)");
    });
    expect(wash).toBeDefined();
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a name cut short", async () => {
    await renderTile(<LivePlayer01 {...fixtures.badColours} />);
    expect(drawnByTile()[0]).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByRole("header", { name: "The live show has ended" })).toHaveStyle({ color: THEME.colors.background.light });
    expect(scrims()[0]).toHaveProp("colors", asSent([`${THEME.colors.onBackground.light}8c`, `${THEME.colors.onBackground.light}00`]));
    const wash = allOfType("View").find((view) => {
      const style = [view.props.style].flat(3) as { backgroundColor?: string }[];
      return style.some((part) => part?.backgroundColor === "rgba(17,17,17,0.45)");
    });
    expect(wash).toBeDefined();
    await renderTile(<LivePlayer01 {...fixtures.badWaitingPillColour} />);
    expect(screen.getByText("Waiting for the host to present").parent).toHaveStyle({ backgroundColor: `${THEME.colors.onBackground.light}8c` });
  });
});
