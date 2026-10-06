import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";
import type { LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { renderTile, type HostElement } from "@/test/renderTile";
import { setTestLiveSession } from "@/test/stand-ins/liveSelling";
import { LiveBubble } from "./liveBubble";

// Jest lets a mock factory read only names that start with "mock".
const mockDispatch = jest.fn();
jest.mock("@/navigation/navigationRef", () => ({ navigationRef: { isReady: () => true, dispatch: (action: unknown) => mockDispatch(action) } }));
const mockKeepAwake = { on: jest.fn(async (_tag?: string) => undefined), off: jest.fn(async (_tag?: string) => undefined) };
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: (tag?: string) => mockKeepAwake.on(tag),
  deactivateKeepAwake: (tag?: string) => mockKeepAwake.off(tag),
}));

const SHOW = { streamingId: "s-1", title: "09/23 - Wednesday, Live Show", thumbnailUrl: "https://images.example/s-1.jpg", status: "live" } as LiveStream;

/** Lays the overlay out on a phone's screen, as the device does after the first frame (see the replay bubble's tests). */
async function layOut() {
  let overlay: HostElement | null = screen.getByRole("button", { name: "Back to the live show" });
  while (overlay && !overlay.props.onLayout) overlay = overlay.parent;
  const onLayout = overlay?.props.onLayout as ((event: unknown) => void) | undefined;
  await act(async () => onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } }));
}

describe("the live show's bubble", () => {
  beforeEach(() => {
    mockDispatch.mockClear();
    mockKeepAwake.on.mockClear();
    mockKeepAwake.off.mockClear();
  });

  test("draws nothing while the picture isn't in the bubble, and holds no screen-on", async () => {
    setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "none" });
    await renderTile(<LiveBubble />);
    expect(screen.queryByRole("button", { name: "Back to the live show" })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("live-video")).not.toBeOnTheScreen();
    expect(mockKeepAwake.on).not.toHaveBeenCalled();
  });

  test("in the bubble: the show's picture over its poster, claiming the room at the shopper's own sound", async () => {
    setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
    await renderTile(<LiveBubble />);
    await layOut();
    const video = screen.getByTestId("live-video");
    expect(video).toHaveProp("active", true);
    // No `muted` of its own: the bubble plays the shopper's setting.
    expect(video.props.muted).toBeUndefined();
    expect(screen.getByRole("button", { name: "Close the live show" })).toBeOnTheScreen();
    expect(mockKeepAwake.on).toHaveBeenCalledWith("live-bubble");
  });

  test("a tap goes back to the Live screen already open, never a second one", async () => {
    setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
    await renderTile(<LiveBubble />);
    await layOut();
    await userEvent.setup().press(screen.getByRole("button", { name: "Back to the live show" }));
    expect(mockDispatch).toHaveBeenCalledWith({ type: "NAVIGATE", payload: { name: "Live", params: { streamId: "s-1" }, merge: undefined, pop: true } });
  });

  test("✕ stops the show and lets the session follow what's on air again", async () => {
    const session = setTestLiveSession({ status: "waitingForHost", stream: SHOW, pipMode: "inapp" });
    await renderTile(<LiveBubble />);
    await layOut();
    await userEvent.setup().press(screen.getByRole("button", { name: "Close the live show" }));
    expect(session.actions.exitPip).toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).toHaveBeenCalledTimes(1);
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  describe("the phone's own floating window (phase 6)", () => {
    test("iOS, a window that came from the bubble: the bubble stays drawn behind it with the same video view, and comes back as it was", async () => {
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
      const { rerender } = await renderTile(<LiveBubble />);
      await layOut();
      const videoInTheBubble = screen.getByTestId("live-video");
      // The app is put away: iOS's window takes the show.
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system" });
      await rerender(<LiveBubble />);
      expect(screen.getByTestId("live-video")).toBe(videoInTheBubble);
      expect(videoInTheBubble).toHaveProp("active", true);
      expect(screen.getByRole("button", { name: "Back to the live show" })).toBeOnTheScreen();
      // Back in the app: the same bubble, the same view, never taken down on the way.
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
      await rerender(<LiveBubble />);
      expect(screen.getByTestId("live-video")).toBe(videoInTheBubble);
      expect(mockKeepAwake.off).not.toHaveBeenCalled();
    });

    test("iOS, a window that came from the Live screen: nothing here, the Live screen keeps its own picture", async () => {
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "none" });
      const { rerender } = await renderTile(<LiveBubble />);
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system" });
      await rerender(<LiveBubble />);
      expect(screen.queryByTestId("live-video")).not.toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Back to the live show" })).not.toBeOnTheScreen();
    });

    test("Android: the window is the app, so the picture fills it over the poster, whichever surface it came from, with the screen kept on", async () => {
      const platform = jest.replaceProperty(Platform, "OS", "android");
      try {
        // From the bubble, and from the Live screen.
        for (const before of ["inapp", "none"] as const) {
          mockKeepAwake.on.mockClear();
          setTestLiveSession({ status: "playing", stream: SHOW, pipMode: before });
          const { rerender } = await renderTile(<LiveBubble />);
          setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system" });
          await rerender(<LiveBubble />);
          const video = screen.getByTestId("live-video");
          expect(video).toHaveProp("active", true);
          // No bubble and no controls: a picture-in-picture window takes no taps.
          expect(screen.queryByRole("button")).not.toBeOnTheScreen();
          const window = video.parent;
          expect(window).toHaveStyle({ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "#000000" });
          expect(window?.props.pointerEvents).toBe("none");
          const poster = window?.children.find((child) => typeof child !== "string" && child.type === "Image");
          expect(poster).toBeDefined();
          expect(mockKeepAwake.on).toHaveBeenCalledWith("live-bubble");
        }
      } finally {
        platform.restore();
      }
    });
  });

  test("a show that has ended is never drawn in the bubble", async () => {
    setTestLiveSession({ status: "ended", stream: SHOW, pipMode: "inapp" });
    await renderTile(<LiveBubble />);
    expect(screen.queryByRole("button", { name: "Back to the live show" })).not.toBeOnTheScreen();
    expect(mockKeepAwake.on).not.toHaveBeenCalled();
  });
});
