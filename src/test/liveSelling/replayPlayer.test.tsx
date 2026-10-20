/**
 * These test sdk-apptile-live-selling's replay player (`ReplayPlayerProvider`, `useReplayPlayer`) and the
 * replay's bubble (`ReplayBubble`, its `/ui` entry) inside the base app: ported from the app's own tests
 * (src/core/providers/replayPlayer.test.tsx) on 2026-10-21, when the code moved to the SDK (0.14.0),
 * until the SDK has a React Native test setup. Where the app's bubble dispatched to the navigator, the
 * SDK's takes `LiveSellingProvider`'s `routes.openReplay`.
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook, screen, userEvent } from "@testing-library/react-native";
import type { ReactNode } from "react";
import type { LiveSellingRoutes, Replay } from "@tiledev/sdk-apptile-live-selling";
import { renderTile, type HostElement } from "@/test/renderTile";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { ReplayPlayerProvider, useReplayPlayer, type ReplayPlayerState } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/replayPlayer";
import { ReplayBubble } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/ui/ReplayBubble";

// The gateway's client, which the provider configures as it mounts: nothing to reach here.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({ liveSelling: { configure: () => undefined } }));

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

const recording = (id: string): Replay => ({
  id,
  streamingId: `stream-${id}`,
  title: `Show ${id}`,
  videoUrl: `https://live.example/${id}/playlist.m3u8`,
  thumbnailUrl: `https://images.example/${id}.jpg`,
  productIds: [],
  viewCount: 0,
  publishedAt: null,
});
const SHOW_A = recording("a");
const SHOW_B = recording("b");

const wrapper = ({ children }: { children: ReactNode }) => <ReplayPlayerProvider>{children}</ReplayPlayerProvider>;
/** The app's replay player, with nothing else around it. */
async function renderPlayer() {
  const rendered = await renderHook(() => useReplayPlayer(), { wrapper });
  const testPlayer = () => rendered.result.current.player as unknown as TestVideoPlayer;
  /** Runs one of the player's actions, as a screen or the bubble would. */
  const run = async (action: (player: ReplayPlayerState) => void) => {
    await act(async () => action(rendered.result.current));
  };
  return { result: rendered.result, testPlayer, run };
}

describe("the app's replay player", () => {
  test("holds nothing until a recording is opened", async () => {
    const { result, testPlayer } = await renderPlayer();
    expect(result.current.recording).toBeNull();
    expect(testPlayer().source).toBeNull();
    expect(testPlayer().playing).toBe(false);
  });

  test("opens a recording once: opening it again leaves it where it is", async () => {
    const { result, testPlayer, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    expect(result.current.recording?.id).toBe("a");
    expect(testPlayer().source).toBe(SHOW_A.videoUrl);
    testPlayer().currentTime = 42;
    await run((player) => player.openRecording(SHOW_A));
    expect(testPlayer().currentTime).toBe(42);
    expect(result.current.holdsVideo(SHOW_A.videoUrl)).toBe(true);
    expect(result.current.holdsVideo(SHOW_B.videoUrl)).toBe(false);
  });

  test("plays only while the Replay screen or the bubble shows it", async () => {
    const { testPlayer, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    expect(testPlayer().playing).toBe(false);
    await run((player) => player.setScreenShowing("replay-1", true));
    expect(testPlayer().playing).toBe(true);
    await run((player) => player.setScreenShowing("replay-1", false));
    expect(testPlayer().playing).toBe(false);
    await run((player) => player.showBubble());
    expect(testPlayer().playing).toBe(true);
  });

  test("the shopper's pause holds into the bubble; another recording starts unpaused", async () => {
    const { result, testPlayer, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    await run((player) => player.setScreenShowing("replay-1", true));
    await run((player) => player.setPausedByShopper(true));
    expect(testPlayer().playing).toBe(false);
    await run((player) => player.showBubble());
    expect(testPlayer().playing).toBe(false);
    await run((player) => player.hideBubble());
    await run((player) => player.openRecording(SHOW_B));
    expect(result.current.pausedByShopper).toBe(false);
    expect(testPlayer().playing).toBe(true);
  });

  test("there is no bubble without a recording", async () => {
    const { result, run } = await renderPlayer();
    await run((player) => player.showBubble());
    expect(result.current.bubbleShown).toBe(false);
  });

  test("a Replay screen closing stops the video, unless the bubble took it", async () => {
    const { result, testPlayer, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    await run((player) => player.setScreenShowing("replay-1", true));
    await run((player) => {
      player.showBubble();
      player.screenClosed("replay-1");
    });
    expect(result.current.recording?.id).toBe("a");
    expect(testPlayer().playing).toBe(true);

    await run((player) => player.hideBubble());
    await run((player) => player.setScreenShowing("replay-2", true));
    await run((player) => player.screenClosed("replay-2"));
    expect(result.current.recording).toBeNull();
    expect(testPlayer().source).toBeNull();
    expect(testPlayer().playing).toBe(false);
  });

  test("another Replay screen on show keeps the video when one closes", async () => {
    const { result, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    await run((player) => player.setScreenShowing("replay-2", true));
    await run((player) => player.screenClosed("replay-1"));
    expect(result.current.recording?.id).toBe("a");
  });

  test("stopping closes the bubble, takes the video out and puts the sound back to how a show starts", async () => {
    const { result, testPlayer, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    await run((player) => player.setMuted(true));
    await run((player) => player.showBubble());
    expect(testPlayer().muted).toBe(true);
    await run((player) => player.stop());
    expect(result.current.bubbleShown).toBe(false);
    expect(result.current.recording).toBeNull();
    expect(testPlayer().source).toBeNull();
    expect(result.current.muted).toBe(false);
    expect(testPlayer().muted).toBe(false);
  });

  test("the end of the recording closes the bubble; on the Replay screen it stays", async () => {
    const { result, testPlayer, run } = await renderPlayer();
    await run((player) => player.openRecording(SHOW_A));
    await run((player) => player.setScreenShowing("replay-1", true));
    await act(async () => testPlayer().emit("playToEnd"));
    expect(result.current.recording?.id).toBe("a");
    await run((player) => player.showBubble());
    await act(async () => testPlayer().emit("playToEnd"));
    expect(result.current.bubbleShown).toBe(false);
    expect(result.current.recording).toBeNull();
  });
});

describe("the replay's bubble", () => {
  let player: ReplayPlayerState | null = null;
  /** Hands the test the player the bubble reads. */
  function Controls() {
    player = useReplayPlayer();
    return null;
  }
  /** The bubble as App.tsx mounts it: inside the app's `LiveSellingProvider` (its routes) and the replay player. */
  const renderBubble = () =>
    renderTile(
      <LiveSellingProvider config={CONFIG} routes={routes}>
        <ReplayPlayerProvider>
          <Controls />
          <ReplayBubble />
        </ReplayPlayerProvider>
      </LiveSellingProvider>,
    );
  /**
   * Lays the overlay out on a phone's screen, as the device does after the first frame. Called on the
   * handler itself: the overlay lets touches through (`box-none`), so the test renderer won't fire
   * events on it.
   */
  const layOut = async () => {
    let overlay: HostElement | null = screen.getByRole("button", { name: "Back to the replay" });
    while (overlay && !overlay.props.onLayout) overlay = overlay.parent;
    const onLayout = overlay?.props.onLayout as ((event: unknown) => void) | undefined;
    await act(async () => onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } }));
  };
  /** Every element of a native type (`"Image"`), under the screen. */
  const allOfType = (type: string, root: HostElement = screen.container): HostElement[] =>
    root.children.flatMap((child) => (typeof child === "string" ? [] : [...(child.type === type ? [child] : []), ...allOfType(type, child)]));
  const bubbleUp = async () => {
    await renderBubble();
    await act(async () => player?.openRecording(SHOW_A));
    await act(async () => player?.showBubble());
    await layOut();
  };

  beforeEach(() => {
    player = null;
    routes.openReplay.mockClear();
  });

  test("is hidden, and lets touches through, until it has been laid out in its corner", async () => {
    await renderBubble();
    await act(async () => player?.openRecording(SHOW_A));
    await act(async () => player?.showBubble());
    let bubble: HostElement | null = screen.getByRole("button", { name: "Back to the replay" });
    while (bubble && bubble.props.pointerEvents === undefined) bubble = bubble.parent;
    expect(bubble).toHaveProp("pointerEvents", "none");
    expect(bubble).toHaveStyle({ opacity: 0 });
    await layOut();
    expect(bubble).toHaveProp("pointerEvents", "auto");
  });

  test("draws nothing while the video isn't in the bubble", async () => {
    await renderBubble();
    await act(async () => player?.openRecording(SHOW_A));
    expect(screen.queryByRole("button", { name: "Back to the replay" })).not.toBeOnTheScreen();
  });

  test("plays the app's player, over the recording's poster", async () => {
    await bubbleUp();
    expect(screen.getByTestId("video")).toHaveProp("player", player?.player);
    expect(screen.getByRole("button", { name: "Close the replay" })).toBeOnTheScreen();
    expect(allOfType("Image")[0]).toHaveProp("source", { uri: SHOW_A.thumbnailUrl });
  });

  test("a tap goes back to the recording's Replay screen, the one in the stack if there is one", async () => {
    await bubbleUp();
    await userEvent.setup().press(screen.getByRole("button", { name: "Back to the replay" }));
    // The app's route (App.tsx: navigate to Replay with `pop: true`, so the one in the stack is reused).
    expect(routes.openReplay).toHaveBeenCalledWith("a");
  });

  test("✕ stops the video and closes the bubble", async () => {
    await bubbleUp();
    await userEvent.setup().press(screen.getByRole("button", { name: "Close the replay" }));
    expect(screen.queryByRole("button", { name: "Back to the replay" })).not.toBeOnTheScreen();
    expect(player?.recording).toBeNull();
    expect(routes.openReplay).not.toHaveBeenCalled();
  });
});
