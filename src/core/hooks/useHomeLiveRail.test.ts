import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { useHomeLiveRail } from "./useHomeLiveRail";

// Jest lets a mock factory read only names that start with "mock".
const mockRefreshOnAir = jest.fn<() => Promise<void>>();
const mockRefreshRecordings = jest.fn<() => Promise<void>>();
/** What the screen and the app are doing: each test sets its own. */
const mockState = {
  liveNow: null as { streamingId: string; title: string } | null,
  session: { status: "ended", stream: null as { streamingId: string } | null, pipMode: "none" },
  homeOnShow: true,
};

// The show on air and the recordings as the SDK hands them over: a rehearsal a shopper can't see is
// never among them (its `hiddenShows`, tested there). Whether the card plays is the SDK's own rule.
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  useOngoingLive: () => ({ liveNow: mockState.liveNow, refresh: mockRefreshOnAir }),
  useReplays: () => ({ replays: [], refresh: mockRefreshRecordings }),
  useLiveSession: () => mockState.session,
  canPlayInCard: jest.requireActual<{ canPlayInCard: unknown }>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveShow").canPlayInCard,
}));
jest.mock("@react-navigation/native", () => {
  const { useEffect } = jest.requireActual<typeof import("react")>("react");
  return {
    // A visit: the focus callback runs once, as on a screen coming into view.
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
    useIsFocused: () => mockState.homeOnShow,
  };
});

const SHOW = { streamingId: "s-1", title: "10/05 - Monday, Live Show" };

/** The show on air, and the app's session in its room and playing, with Home on show. */
function onAirAndPlaying(show = SHOW) {
  mockState.liveNow = show;
  mockState.session = { status: "playing", stream: { streamingId: show.streamingId }, pipMode: "none" };
}

describe("Home's live rail", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshOnAir.mockResolvedValue(undefined);
    mockRefreshRecordings.mockResolvedValue(undefined);
    mockState.liveNow = null;
    mockState.session = { status: "ended", stream: null, pipMode: "none" };
    mockState.homeOnShow = true;
  });

  test("each visit reads the show on air again", async () => {
    await renderHook(() => useHomeLiveRail());
    expect(mockRefreshOnAir).toHaveBeenCalledTimes(1);
    expect(mockRefreshRecordings).not.toHaveBeenCalled();
  });

  test("pull to refresh re-reads the grid, the show on air and the recordings together (the bug: only the grid)", async () => {
    const refreshGrid = jest.fn();
    const { result } = await renderHook(() => useHomeLiveRail());
    mockRefreshOnAir.mockClear();
    await act(async () => {
      await result.current.refreshWith(refreshGrid)();
    });
    expect(refreshGrid).toHaveBeenCalledTimes(1);
    expect(mockRefreshOnAir).toHaveBeenCalledTimes(1);
    expect(mockRefreshRecordings).toHaveBeenCalledTimes(1);
  });
});

describe("Home's live card plays the show, muted (the bug: only the poster)", () => {
  beforeEach(() => {
    mockState.homeOnShow = true;
    onAirAndPlaying();
  });

  test("plays while the session is in the show's room and playing, Home is on show and there is no bubble", async () => {
    const { result } = await renderHook(() => useHomeLiveRail());
    expect(result.current.live).toEqual(SHOW);
    expect(result.current.videoActive).toBe(true);
  });

  test("the poster while another screen is on show: the Live tab, the Live screen, a page over the tabs", async () => {
    mockState.homeOnShow = false;
    const { result } = await renderHook(() => useHomeLiveRail());
    expect(result.current.videoActive).toBe(false);
  });

  test("the poster while the bubble has the show, in the app or the system's window", async () => {
    mockState.session = { ...mockState.session, pipMode: "inapp" };
    expect((await renderHook(() => useHomeLiveRail())).result.current.videoActive).toBe(false);
    mockState.session = { ...mockState.session, pipMode: "system" };
    expect((await renderHook(() => useHomeLiveRail())).result.current.videoActive).toBe(false);
  });

  test("the poster until the session is in this show's room and playing", async () => {
    mockState.session = { ...mockState.session, status: "connecting" };
    expect((await renderHook(() => useHomeLiveRail())).result.current.videoActive).toBe(false);
    // Still in the last show's room, just after a new one went on air.
    mockState.session = { status: "playing", stream: { streamingId: "s-0" }, pipMode: "none" };
    expect((await renderHook(() => useHomeLiveRail())).result.current.videoActive).toBe(false);
  });

  test("nothing plays with no show on air", async () => {
    mockState.liveNow = null;
    const { result } = await renderHook(() => useHomeLiveRail());
    expect(result.current.live).toBeNull();
    expect(result.current.videoActive).toBe(false);
  });
});
