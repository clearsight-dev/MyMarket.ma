import { describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import Replay from "./index";

// DEL-4168: a push for a show that was deleted opens Replay with no recording. The empty state shows, and the
// playback controls must not: ReplayControls01 keeps a paused replay's controls up whatever `visible` says (ENG-953),
// and with nothing to play it is never playing.

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true, setParams: jest.fn() }),
  useRoute: () => ({ params: { streamId: "deleted-show" } }),
}));

// Jest lets a mock factory read only names that start with "mock".
let mockMissing = true;
// A sentinel, not the store's words (hard rule 12): the Live Layer group `replay.tile7` is where the screen's empty
// state gets its title (the SDK's `missing` carries none), so the sentinel rides that path and must reach the screen.
const mockEnded = "sentinel-replay-missing-title";
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (path: string[], defaults: object) => (path.join(".") === "replay.tile7" ? { ...defaults, title: mockEnded } : defaults),
}));
// The real SDK isn't loaded (its native video target doesn't run under jest): the screen reads only `useReplayPage`.
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  useReplayPage: () => ({
    darkBehindStatusBar: false,
    player: { visible: !mockMissing },
    header: {},
    comments: {},
    nowCard: {},
    shopBar: {},
    // What the SDK hands over with no show: controls not visible, not playing.
    controls: { visible: false, playing: false, positionMs: 0, durationMs: 0, onScrub: jest.fn(), onSeek: jest.fn(), onSkip: jest.fn(), onTogglePlay: jest.fn() },
    missing: { visible: mockMissing, onAction: jest.fn() },
  }),
}));

// The video and the tiles over it need a show; only the empty state and the controls are under test.
jest.mock("@/components/modules", () => {
  const actual = jest.requireActual<Record<string, unknown>>("@/components/modules");
  const none = () => null;
  return {
    ...actual,
    ReplayPlayer01: none,
    ReplayHeader01: none,
    ReplayComments01: none,
    ReplayNowCard01: none,
    ReplayShopBar01: none,
  };
});

// A pre-recorded show the screen would stop (Live.test does the same): none here.
jest.mock("@/core/hooks/useStopsPreRecordedShow", () => ({ useStopsPreRecordedShow: () => undefined }));

describe("Replay with no recording (DEL-4168)", () => {
  test("shows the empty state and no playback controls", async () => {
    mockMissing = true;
    await renderTile(<Replay />);
    expect(screen.getByText(mockEnded)).toBeTruthy();
    expect(screen.queryByTestId("replay-play-pause-button")).toBeNull();
    expect(screen.queryByTestId("replay-skip-back-button")).toBeNull();
    expect(screen.queryByTestId("replay-skip-forward-button")).toBeNull();
  });

  test("a paused recording keeps its Play button (ENG-953)", async () => {
    mockMissing = false;
    await renderTile(<Replay />);
    expect(screen.queryByText(mockEnded)).toBeNull();
    expect(screen.getByTestId("replay-play-pause-button")).toBeTruthy();
  });
});
