import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { StackActions } from "@react-navigation/native";
import { screen } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import PreRecordLive from "./index";

// Pre Record Live: which show it plays, and that it draws the Live screen's tiles from the pre-recorded
// wiring. The wiring (`usePreRecordedLivePage`) and the tiles have tests of their own, so here the tiles
// record their props and the wiring hands over what a test sets.

// Jest lets a mock factory read only names that start with "mock".
const mockDispatch = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), dispatch: mockDispatch }),
  useRoute: () => ({ key: "PreRecordLive-1", params: { streamId: "show-1" } }),
}));

const mockShow = { streamingId: "show-1", title: "Autumn edit" };
let mockCheck: { state: "checking" } | { state: "other" } | { state: "preRecorded"; show: typeof mockShow } = { state: "checking" };
jest.mock("@/core/hooks/usePreRecordedShow", () => ({ usePreRecordedShow: () => mockCheck }));

let mockHidden = false;
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  useHiddenShows: () => ({ isHidden: () => mockHidden, visible: <T,>(shows: T[]) => shows }),
  useCommentLinkCards: () => ({}),
}));

const mockPage = {
  lightStatusBar: true,
  player: { status: "playing", posterUrl: null, isAuction: false, videoPlayer: { tag: "player" } },
  header: { viewerCount: 12, canPip: false },
  chat: {
    typing: false,
    keyboardUp: false,
    comments: { visible: true, comments: [{ id: "c1", text: "hi" }], hidden: false, onToggleHidden: () => undefined },
    commentBox: { visible: true },
    reactionButton: { visible: true },
    reactions: { visible: true, reactions: [] },
    pinnedComment: { visible: true, pinnedComment: null },
  },
  shop: { productCard: { visible: true }, shopButton: { visible: true }, cartChips: { visible: true, chips: [] } },
};
let mockChoicesAsked: unknown = undefined;
jest.mock("@/core/hooks/usePreRecordedLivePage", () => ({
  usePreRecordedLivePage: (_show: unknown, options: { reactionChoices: unknown }) => {
    mockChoicesAsked = options.reactionChoices;
    return mockPage;
  },
}));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (_path: unknown, defaults: unknown) => defaults,
}));

/** Each tile's last props, by name. */
let mockDrawn: Record<string, Record<string, unknown>> = {};
jest.mock("@/components/modules", () => {
  const records = (name: string) => (props: Record<string, unknown>) => {
    mockDrawn[name] = props;
    return null;
  };
  return {
    LiveCartChips01: records("LiveCartChips01"),
    LiveCommentBox01: records("LiveCommentBox01"),
    LiveComments01: records("LiveComments01"),
    LiveHeader01: records("LiveHeader01"),
    LivePinnedComment01: records("LivePinnedComment01"),
    LivePlayer01: records("LivePlayer01"),
    LiveProductCard01: records("LiveProductCard01"),
    LiveReactionButton01: records("LiveReactionButton01"),
    LiveReactions01: records("LiveReactions01"),
    LiveShopButton01: records("LiveShopButton01"),
    reactionChoicesOf: () => [
      { id: "reaction1", emoji: "❤️", reactionUrl: "https://cdn/heart.png" },
      { id: "reaction2", emoji: "🔥", reactionUrl: "https://cdn/fire.png" },
    ],
  };
});

beforeEach(() => {
  mockCheck = { state: "checking" };
  mockHidden = false;
  mockDrawn = {};
  mockDispatch.mockClear();
});

describe("which show it plays", () => {
  test("while the record is read: a dark screen with a spinner", async () => {
    await renderTile(<PreRecordLive />);
    expect(screen.getByTestId("pre-record-live-checking")).toBeTruthy();
    expect(mockDrawn.LivePlayer01).toBeUndefined();
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  test("a show that isn't pre-recorded goes back to the Live screen, in this page's place", async () => {
    mockCheck = { state: "other" };
    await renderTile(<PreRecordLive />);
    expect(mockDispatch).toHaveBeenCalledWith(StackActions.replace("Live", { streamId: "show-1" }));
    expect(mockDrawn.LivePlayer01).toBeUndefined();
  });

  test("a rehearsal this shopper may not see goes back to the Live screen too", async () => {
    mockCheck = { state: "preRecorded", show: mockShow };
    mockHidden = true;
    await renderTile(<PreRecordLive />);
    expect(mockDispatch).toHaveBeenCalledWith(StackActions.replace("Live", { streamId: "show-1" }));
    expect(mockDrawn.LivePlayer01).toBeUndefined();
  });
});

describe("the show", () => {
  beforeEach(() => {
    mockCheck = { state: "preRecorded", show: mockShow };
  });

  test("the Live screen's tiles, on this page's own Live Layer paths, fed by the pre-recorded wiring", async () => {
    await renderTile(<PreRecordLive />);
    expect(mockDispatch).not.toHaveBeenCalled();
    const paths = Object.fromEntries(Object.entries(mockDrawn).map(([name, props]) => [name, props.llPath]));
    expect(paths).toEqual({
      LivePlayer01: "preRecordLive.tile1",
      LiveHeader01: "preRecordLive.tile2",
      LiveComments01: "preRecordLive.tile3",
      LiveCommentBox01: "preRecordLive.tile4",
      LiveReactionButton01: "preRecordLive.tile5",
      LiveReactions01: "preRecordLive.tile6",
      LivePinnedComment01: "preRecordLive.tile7",
      LiveProductCard01: "preRecordLive.tile10",
      LiveShopButton01: "preRecordLive.tile11",
      LiveCartChips01: "preRecordLive.tile13",
    });
    expect(mockDrawn.LiveHeader01).toMatchObject({ viewerCount: 12, canPip: false });
    expect(mockDrawn.LiveComments01).toMatchObject({ comments: [{ id: "c1", text: "hi" }] });
  });

  test("the player draws the show's own video in the room's place, never Zego's", async () => {
    await renderTile(<PreRecordLive />);
    const player = mockDrawn.LivePlayer01;
    expect(player.status).toBe("playing");
    expect(player).not.toHaveProperty("videoPlayer");
    const picture = player.picture as { props: { player: unknown; testID: string } };
    expect(picture.props.testID).toBe("pre-recorded-video");
    expect(picture.props.player).toEqual({ tag: "player" });
  });

  test("the wiring gets the reaction button's reactions: a tap goes as its own, others' rise in theirs", async () => {
    await renderTile(<PreRecordLive />);
    expect(mockChoicesAsked).toEqual([
      { id: "reaction1", emoji: "❤️", reactionUrl: "https://cdn/heart.png" },
      { id: "reaction2", emoji: "🔥", reactionUrl: "https://cdn/fire.png" },
    ]);
    // The same list the floating layer draws reactions as emoji by.
    expect(mockDrawn.LiveReactions01.choices).toBe(mockChoicesAsked);
  });
});
