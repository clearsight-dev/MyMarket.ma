import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { PreRecordedBubble } from "@/core/overlays/PreRecordedBubble";
import { resetPreRecordedRegistry, toPreRecordedShow, type PreRecordedShow } from "@/core/services/preRecorded";
import { resetServerClock } from "@/core/services/preRecorded/serverClock";
import { backgroundGuard, WINDOW_GRACE_MS } from "@/core/services/preRecorded/systemWindow";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { resetTestPreRecordedApi, setTestPreRecordedRecord } from "@/test/stand-ins/preRecordedApi";

import { PreRecordedPlayerProvider, RECHECK_MS, usePreRecordedPlayer } from "./PreRecordedPlayerProvider";

// The SDK pieces read here: the viewer id (the registry), and the bubble's frame as a plain view with its taps.
jest.mock("@tiledev/sdk-apptile-live-selling", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { Pressable, View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    liveSelling: { viewer: { id: async () => "me" } },
    REACTION_MS: 4_000,
    CART_CARD_MS: 5_000,
    BubbleFrame: ({ onOpen, onClose, children }: { onOpen: () => void; onClose: () => void; children: ReactNode }) =>
      createElement(
        View,
        { testID: "bubble" },
        createElement(Pressable, { testID: "bubble-open", onPress: onOpen }),
        createElement(Pressable, { testID: "bubble-close", onPress: onClose }),
        children
      ),
  };
});

const START_MS = Date.UTC(2026, 11, 2, 12, 0, 0);
const record = (id: string, status = 2) => ({
  streaming_id: id,
  streaming_name: "Autumn edit",
  streaming_status: status,
  broadcast_mode: "pre_recorded",
  start_time_unix: START_MS / 1000,
  pre_recorded: { playback_url: `https://live.apptile.io/${id}/playlist.m3u8`, duration_ms: 600_000, video_status: "ready" },
  product_info: [],
});
const showOf = (id: string, status = 2) => toPreRecordedShow(record(id, status)) as PreRecordedShow;
const SHOW = showOf("show-1");

const at = (ms: number) => jest.setSystemTime(new Date(START_MS + ms));
const flush = () => act(async () => undefined);
const wrapper = ({ children }: { children: ReactNode }) => <PreRecordedPlayerProvider>{children}</PreRecordedPlayerProvider>;
const playerOf = (result: { current: ReturnType<typeof usePreRecordedPlayer> }) => result.current.playback.player as unknown as TestVideoPlayer;

let appStateListener: ((state: AppStateStatus) => void) | null = null;

beforeEach(() => {
  jest.useFakeTimers();
  at(90_000);
  resetPreRecordedRegistry();
  resetTestPreRecordedApi();
  resetServerClock();
  appStateListener = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Held, with the screen `screen-1` on show. */
async function watching() {
  const hook = await renderHook(() => usePreRecordedPlayer(), { wrapper });
  await act(async () => {
    hook.result.current.watch(SHOW);
    hook.result.current.setScreenShowing("screen-1", true);
  });
  return hook;
}

describe("the app's pre-recorded player", () => {
  test("idle until a screen hands it a show; then it plays while the screen is on show", async () => {
    const { result } = await renderHook(() => usePreRecordedPlayer(), { wrapper });
    expect(result.current.show).toBeNull();
    expect(playerOf(result).playing).toBe(false);

    await act(async () => {
      result.current.watch(SHOW);
      result.current.setScreenShowing("screen-1", true);
    });
    expect(result.current.show?.streamingId).toBe("show-1");
    expect(playerOf(result).playing).toBe(true);
    expect(playerOf(result).currentTime).toBe(90);

    await act(async () => result.current.setScreenShowing("screen-1", false));
    expect(playerOf(result).playing).toBe(false);
  });

  test("the screen closing with no bubble stops the show", async () => {
    const { result } = await watching();
    await act(async () => result.current.screenClosed("screen-1"));
    expect(result.current.show).toBeNull();
  });

  test("shrunk on air: the bubble plays it on after the screen closes, and ✕ stops it", async () => {
    const { result } = await watching();
    let shrunk = false;
    await act(async () => {
      shrunk = result.current.shrink("show-1");
      result.current.screenClosed("screen-1");
    });
    expect(shrunk).toBe(true);
    expect(result.current.bubbleShown).toBe(true);
    expect(result.current.show?.streamingId).toBe("show-1");
    expect(playerOf(result).playing).toBe(true);

    await act(async () => result.current.stop());
    expect(result.current.show).toBeNull();
    expect(result.current.bubbleShown).toBe(false);
  });

  test("nothing to shrink before the start, or for another show", async () => {
    at(-30_000);
    const { result } = await watching();
    expect(result.current.shrink("show-1")).toBe(false);
    at(90_000);
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(result.current.shrink("show-2")).toBe(false);
    expect(result.current.bubbleShown).toBe(false);
  });

  test("another show takes the player's place, and the bubble closes", async () => {
    const { result } = await watching();
    await act(async () => void result.current.shrink());
    await act(async () => result.current.watch(showOf("show-2")));
    expect(result.current.show?.streamingId).toBe("show-2");
    expect(result.current.bubbleShown).toBe(false);
  });

  test("the show playing out in the bubble closes it", async () => {
    const { result } = await watching();
    await act(async () => void result.current.shrink());
    at(600_000);
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(result.current.show).toBeNull();
    expect(result.current.bubbleShown).toBe(false);
  });

  test("ended early from the dashboard while in the bubble: the record says so, and the bubble closes", async () => {
    const { result } = await watching();
    await act(async () => {
      result.current.shrink();
      result.current.screenClosed("screen-1");
    });
    setTestPreRecordedRecord("show-1", record("show-1", 3));
    await act(async () => jest.advanceTimersByTime(RECHECK_MS));
    await flush();
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(result.current.show).toBeNull();
  });

  test("the room's word that the show is over ends it at once", async () => {
    const { result } = await watching();
    await act(async () => result.current.roomEnded("show-1"));
    expect(result.current.playback.phase).toBe("ended");
    expect(playerOf(result).playing).toBe(false);
  });

  test("put away with no window it pauses, and picks up on return; in the phone's window it plays on", async () => {
    const { result } = await watching();
    await act(async () => appStateListener?.("background"));
    await act(async () => jest.advanceTimersByTime(WINDOW_GRACE_MS));
    expect(playerOf(result).playing).toBe(false);
    await act(async () => appStateListener?.("active"));
    expect(playerOf(result).playing).toBe(true);

    await act(async () => {
      result.current.noteSystemWindow(true);
      appStateListener?.("background");
    });
    await act(async () => jest.advanceTimersByTime(WINDOW_GRACE_MS));
    expect(playerOf(result).playing).toBe(true);
  });

  test("the phone's window closed with the app still away: it pauses", async () => {
    const { result } = await watching();
    await act(async () => {
      result.current.noteSystemWindow(true);
      appStateListener?.("background");
    });
    await act(async () => jest.advanceTimersByTime(WINDOW_GRACE_MS));
    expect(playerOf(result).playing).toBe(true);
    await act(async () => result.current.noteSystemWindow(false));
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(playerOf(result).playing).toBe(false);
  });
});

describe("the bubble", () => {
  function Harness({ onOpen }: { onOpen: (id: string) => void }) {
    const player = usePreRecordedPlayer();
    return (
      <>
        <PreRecordedBubble onOpen={onOpen} />
        {/* What the screen does: hand the show over, then shrink it. */}
        <ControlsFor player={player} />
      </>
    );
  }
  let controls: ReturnType<typeof usePreRecordedPlayer> | null = null;
  function ControlsFor({ player }: { player: ReturnType<typeof usePreRecordedPlayer> }) {
    controls = player;
    return null;
  }

  test("up only while the show is in it: a tap opens the show's screen, ✕ stops it, and the window is offered", async () => {
    const onOpen = jest.fn();
    await render(
      <PreRecordedPlayerProvider>
        <Harness onOpen={onOpen} />
      </PreRecordedPlayerProvider>
    );
    expect(screen.queryByTestId("bubble")).toBeNull();

    await act(async () => {
      controls?.watch(SHOW);
      controls?.setScreenShowing("screen-1", true);
    });
    await act(async () => void controls?.shrink());
    expect(screen.getByTestId("bubble")).toBeTruthy();
    expect(screen.getByTestId("video").props.allowsPictureInPicture).toBe(true);
    await act(async () => jest.advanceTimersByTime(2_100));
    expect(screen.getByTestId("video").props.startsPictureInPictureAutomatically).toBe(true);

    await act(async () => fireEvent.press(screen.getByTestId("bubble-open")));
    expect(onOpen).toHaveBeenCalledWith("show-1");

    await act(async () => fireEvent.press(screen.getByTestId("bubble-close")));
    expect(screen.queryByTestId("bubble")).toBeNull();
    expect(controls?.show).toBeNull();
  });
});

describe("backgroundGuard", () => {
  test("away with no window after the grace: away; back: back; a window in time: nothing", () => {
    const away = jest.fn();
    const back = jest.fn();
    let inWindow = false;
    const guard = backgroundGuard({ inWindow: () => inWindow, away, back });

    guard.appStateChanged("background");
    jest.advanceTimersByTime(WINDOW_GRACE_MS);
    expect(away).toHaveBeenCalledTimes(1);

    guard.appStateChanged("active");
    expect(back).toHaveBeenCalledTimes(1);

    inWindow = true;
    guard.appStateChanged("background");
    jest.advanceTimersByTime(WINDOW_GRACE_MS);
    expect(away).toHaveBeenCalledTimes(1);

    // Inactive (Control Centre pulled down) is neither.
    guard.appStateChanged("inactive");
    expect(back).toHaveBeenCalledTimes(1);
  });

  test("back before the grace is up: never paused", () => {
    const away = jest.fn();
    const guard = backgroundGuard({ inWindow: () => false, away, back: () => undefined });
    guard.appStateChanged("background");
    guard.appStateChanged("active");
    jest.advanceTimersByTime(WINDOW_GRACE_MS * 2);
    expect(away).not.toHaveBeenCalled();
    guard.stop();
  });
});
