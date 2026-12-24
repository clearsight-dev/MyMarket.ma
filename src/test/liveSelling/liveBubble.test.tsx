/**
 * These test sdk-apptile-live-selling's live bubble (`LiveBubble`, its `/ui` entry) inside the base app:
 * ported from the app's own tests (src/core/overlays/liveBubble.test.tsx) on 2026-10-21, when the code
 * moved to the SDK (0.14.0), until the SDK has a React Native test setup. Where the app's bubble
 * dispatched to the navigator, the SDK's takes `LiveSellingProvider`'s `routes.openLive`.
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";
import type { LiveSellingRoutes, LiveStream } from "@tiledev/sdk-apptile-live-selling";
import { renderTile, type HostElement } from "@/test/renderTile";
import { setTestLiveSession } from "@/test/stand-ins/liveSelling";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { LiveBubble } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/ui/LiveBubble";

// Jest lets a mock factory read only names that start with "mock".
const mockKeepAwake = { on: jest.fn(async (_tag?: string) => undefined), off: jest.fn(async (_tag?: string) => undefined) };
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: (tag?: string) => mockKeepAwake.on(tag),
  deactivateKeepAwake: (tag?: string) => mockKeepAwake.off(tag),
}));
// The SDK's session and video target, as its bubbles read them (`dist/react/platformSession`): the
// session a test sets, and the stand-in's video view (`testID` `live-video`).
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => {
  const { useLiveSession, LiveVideoTarget } = jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling");
  return { useLiveSession, LiveVideoTarget };
});
// The gateway's client, which the provider configures as it mounts: nothing to reach here.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({ liveSelling: { configure: () => undefined } }));

// A Cloudflare show's co-hosts, each a video of their own (`dist/react/liveV2WebRtc`): none unless a test puts them on air.
const mockCoHosts = { tiles: [] as object[], layout: "SPLIT" };
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/liveV2WebRtc", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const set = { tiles: () => mockCoHosts.tiles, layout: () => mockCoHosts.layout, subscribe: () => () => undefined, setActive: () => undefined };
  return {
    ...jest.requireActual<object>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/liveV2WebRtc"),
    guestTiles: () => set,
    rtcViewComponent: () => (props: { streamURL: string }) => <View testID={`co-host-${props.streamURL}`} />,
  };
});

/** Where the SDK sends the shopper: the app's routes (App.tsx's `LIVE_ROUTES`), as mocks, with its sheets. */
const routes = {
  openLive: jest.fn(),
  openReplay: jest.fn(),
  replaceWithReplay: jest.fn(),
  backToLiveTab: jest.fn(),
  openHome: jest.fn(),
  openCart: jest.fn(),
  openVariantPage: jest.fn(),
  openSignIn: jest.fn(),
  sheets: ["VariantSelector", "SignIn"],
} satisfies LiveSellingRoutes;
const CONFIG = { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() };
/** The bubble as App.tsx mounts it: inside the app's `LiveSellingProvider`, which has its routes. */
const bubble = () => (
  <LiveSellingProvider config={CONFIG} routes={routes}>
    <LiveBubble />
  </LiveSellingProvider>
);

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
    routes.openLive.mockClear();
    mockKeepAwake.on.mockClear();
    mockKeepAwake.off.mockClear();
  });

  test("draws nothing while the picture isn't in the bubble, and holds no screen-on", async () => {
    setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "none" });
    await renderTile(bubble());
    expect(screen.queryByRole("button", { name: "Back to the live show" })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("live-video")).not.toBeOnTheScreen();
    expect(mockKeepAwake.on).not.toHaveBeenCalled();
  });

  test("in the bubble: the show's picture over its poster, claiming the room at the shopper's own sound", async () => {
    setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
    await renderTile(bubble());
    await layOut();
    const video = screen.getByTestId("live-video");
    expect(video).toHaveProp("active", true);
    // No `muted` of its own: the bubble plays the shopper's setting.
    expect(video.props.muted).toBeUndefined();
    expect(screen.getByRole("button", { name: "Close the live show" })).toBeOnTheScreen();
    expect(mockKeepAwake.on).toHaveBeenCalledWith("live-bubble");
  });

  test("a Cloudflare show's co-hosts are in it with the host, in the layout the host chose; a camera that is off shows the name", async () => {
    const coHost = { slot: "guest:1", slotNumber: 1, name: "Al", pic: null, streamUrl: "al", camOff: false };
    mockCoHosts.tiles = [coHost, { ...coHost, slot: "guest:2", slotNumber: 2, name: "Cy", streamUrl: "cy", camOff: true }];
    try {
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
      await renderTile(bubble());
      await layOut();
      expect(screen.getByTestId("live-video")).toHaveStyle({ top: "0%", height: "50%" });
      expect(screen.getByTestId("co-host-al")).toBeOnTheScreen();
      expect(screen.queryByTestId("co-host-cy")).not.toBeOnTheScreen();
      expect(screen.getByText("Cy")).toBeOnTheScreen();
    } finally {
      mockCoHosts.tiles = [];
    }
  });

  test("a tap goes back to the Live screen already open, never a second one", async () => {
    setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
    await renderTile(bubble());
    await layOut();
    await userEvent.setup().press(screen.getByRole("button", { name: "Back to the live show" }));
    // The app's route (App.tsx: navigate to Live with `pop: true`, so the one in the stack is reused).
    expect(routes.openLive).toHaveBeenCalledWith("s-1");
  });

  test("✕ stops the show and lets the session follow what's on air again", async () => {
    const session = setTestLiveSession({ status: "waitingForHost", stream: SHOW, pipMode: "inapp" });
    await renderTile(bubble());
    await layOut();
    await userEvent.setup().press(screen.getByRole("button", { name: "Close the live show" }));
    expect(session.actions.exitPip).toHaveBeenCalledWith({ stopVideo: true });
    expect(session.actions.releaseStream).toHaveBeenCalledTimes(1);
    expect(routes.openLive).not.toHaveBeenCalled();
  });

  describe("the phone's own floating window (phase 6)", () => {
    test("iOS, a window that came from the bubble: the bubble stays drawn behind it with the same video view, and comes back as it was", async () => {
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
      const { rerender } = await renderTile(bubble());
      await layOut();
      const videoInTheBubble = screen.getByTestId("live-video");
      // The app is put away: iOS's window takes the show.
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system" });
      await rerender(bubble());
      expect(screen.getByTestId("live-video")).toBe(videoInTheBubble);
      expect(videoInTheBubble).toHaveProp("active", true);
      expect(screen.getByRole("button", { name: "Back to the live show" })).toBeOnTheScreen();
      // Back in the app: the same bubble, the same view, never taken down on the way.
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "inapp" });
      await rerender(bubble());
      expect(screen.getByTestId("live-video")).toBe(videoInTheBubble);
      expect(mockKeepAwake.off).not.toHaveBeenCalled();
    });

    test("iOS, a window that came from the Live screen: nothing here, the Live screen keeps its own picture", async () => {
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "none" });
      const { rerender } = await renderTile(bubble());
      setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system" });
      await rerender(bubble());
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
          const { rerender } = await renderTile(bubble());
          setTestLiveSession({ status: "playing", stream: SHOW, pipMode: "system" });
          await rerender(bubble());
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
    await renderTile(bubble());
    expect(screen.queryByRole("button", { name: "Back to the live show" })).not.toBeOnTheScreen();
    expect(mockKeepAwake.on).not.toHaveBeenCalled();
  });
});
