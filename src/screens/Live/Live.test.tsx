import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { StackActions } from "@react-navigation/native";
import { Keyboard, Platform } from "react-native";
import { APP_INFO } from "@/core/providers";
import { renderTile, type HostElement } from "@/test/renderTile";
import Live from "./index";

// What lifts the bottom group over the comment box's keyboard (ENG-575). The tiles and their wiring
// have tests of their own, so here they draw nothing and their hooks hand over empty props.

// Jest lets a mock factory read only names that start with "mock".
/** The comment box has the keyboard (`useLiveChat`'s `typing`). */
let mockTyping = false;
/** Android's keyboard height when the screen opens, and the way to move it after (as the real hook's state does). */
let mockFirstKeyboardHeight = 0;
let mockKeyboardSettlesAt: (height: number) => void = () => undefined;
jest.mock("@/core/hooks/useKeyboardHeight", () => ({
  useKeyboardHeight: () => {
    const React = jest.requireActual<typeof import("react")>("react");
    const [height, setHeight] = React.useState(mockFirstKeyboardHeight);
    mockKeyboardSettlesAt = setHeight;
    return height;
  },
}));
// The page hooks are sdk-apptile-live-selling's (0.14.0; its stand-in, src/test/stand-ins/liveSelling.ts,
// for the rest of the package).
// The screen's route: a test sets `openAllProducts`, as the variant page's ← does (ENG-971).
let mockRouteParams: { streamId: string; openAllProducts?: boolean } = { streamId: "stream-1" };
const mockSetParams = jest.fn();
const mockDispatch = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), setParams: mockSetParams, dispatch: mockDispatch }),
  useRoute: () => ({ params: mockRouteParams }),
}));
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  ...jest.requireActual<Record<string, unknown>>("../../test/stand-ins/liveSelling"),
  useLivePage: () => ({
    lightStatusBar: false,
    inSystemWindow: false,
    player: {},
    header: { onCart: () => undefined },
    chat: {
      typing: mockTyping,
      keyboardUp: mockTyping,
      reactions: {},
      comments: { comments: mockComments, hidden: mockChatHidden, onToggleHidden: mockToggleChat },
      commentBox: {},
      reactionButton: {},
      pinnedComment: { pinnedComment: mockPin },
    },
  }),
  // The store's cards for the chat's links: what the screen asked for them with, and what it hands back.
  useCommentLinkCards: (comments: unknown, storeHosts: unknown) => {
    mockLinkCardsAskedWith = { comments, storeHosts };
    return mockLinkCards;
  },
  useLiveShop: () => ({ productCard: {}, shopButton: {}, soldChips: {}, cartChips: {} }),
  // A rehearsal hidden from this shopper (`hiddenShows`), when a test says so.
  useHiddenShows: () => ({ isHidden: () => mockShowHidden, visible: <T,>(shows: T[]) => shows }),
  useLiveGiveawaysAndPolls: () => ({ pollButton: {}, giveawayButton: {}, giveawayDraw: {} }),
  useLiveAuction: () => ({ productCard: {}, shopButton: {}, bidBar: {}, finalCountdown: {}, biddingWar: {}, win: {} }),
}));
// Which player the show needs (a pre-recorded show's own screen has tests of its own): a Zego show,
// unless a test says the record is still being read or names a pre-recorded show.
let mockShowHidden = false;
let mockShowCheck: { state: "checking" } | { state: "other" } | { state: "preRecorded"; show: { streamingId: string } } = {
  state: "other",
};
jest.mock("@/core/hooks/usePreRecordedShow", () => ({ usePreRecordedShow: () => mockShowCheck }));
// The app's pre-recorded player is its own (PreRecordedPlayerProvider tests): here, nothing to stop.
jest.mock("@/core/hooks/useStopsPreRecordedShow", () => ({ useStopsPreRecordedShow: () => undefined }));
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLLGroup: (_path: unknown, defaults: unknown) => defaults,
}));
jest.mock("@/components/modules", () => {
  const drawsNothing = () => null;
  return {
    LiveAuctionWin01: drawsNothing,
    LiveBidBar01: drawsNothing,
    LiveBiddingWar01: drawsNothing,
    LiveCartChips01: drawsNothing,
    LiveCommentBox01: drawsNothing,
    LiveComments01: (props: ChatProps) => {
      mockChatProps = props;
      return null;
    },
    LiveFinalCountdown01: drawsNothing,
    LiveGiveawayButton01: () => {
      mockTagsDrawn.push("giveaway");
      return null;
    },
    LiveGiveawayDraw01: drawsNothing,
    LiveHeader01: drawsNothing,
    LivePinnedComment01: (props: { onPress?: () => void }) => {
      mockPinnedProps = props;
      return null;
    },
    LivePlayer01: drawsNothing,
    LivePollButton01: () => {
      mockTagsDrawn.push("poll");
      return null;
    },
    LiveProductCard01: drawsNothing,
    LiveReactionButton01: drawsNothing,
    LiveReactions01: drawsNothing,
    // What the screen gives it: whether All Products is open, and how it hears the tile open or close it.
    LiveShopButton01: (props: { sheetOpen?: boolean; onSheetOpenChange?: (open: boolean) => void }) => {
      mockShopButton = props;
      return null;
    },
    LiveSoldChips01: drawsNothing,
    reactionChoicesOf: () => [],
  };
});

/** What the host pinned, whether the shopper put the chat away, and the chat's toggle. */
let mockPin: { id: string; text: string } | null = null;
let mockChatHidden = false;
const mockToggleChat = jest.fn();
/** The pinned comment's and the chat's last props from the screen. */
let mockPinnedProps: { onPress?: () => void } = {};
type ChatProps = { showComment?: { id: string; text: string; at: number } | null; linkCards?: Record<string, unknown> };
let mockChatProps: ChatProps = {};
/** The room's lines, the cards the SDK found for their links, and what the screen asked it for them with. */
let mockComments: { id: string; text: string }[] = [];
let mockLinkCards: Record<string, unknown> = {};
let mockLinkCardsAskedWith: { comments: unknown; storeHosts: unknown } | null = null;
/** The order the giveaway pill and the poll chip were drawn in. */
let mockTagsDrawn: string[] = [];
/** The Shop button's last props from the screen. */
let mockShopButton: { sheetOpen?: boolean; onSheetOpenChange?: (open: boolean) => void } = {};

/** renderTile's phone: 844 tall, 34 of home indicator under the bottom group. */
const SAFE_AREA_BOTTOM = 34;
const AT_REST = SAFE_AREA_BOTTOM + 8;

/** React Native's keyboard listeners, by event, as the screen's KeyboardAvoidingView added them. */
let keyboardListeners: Record<string, (event: unknown) => void>;
beforeEach(() => {
  mockShowCheck = { state: "other" };
  mockShowHidden = false;
  mockDispatch.mockClear();
  mockTyping = false;
  mockFirstKeyboardHeight = 0;
  mockRouteParams = { streamId: "stream-1" };
  mockSetParams.mockReset();
  mockShopButton = {};
  mockTagsDrawn = [];
  mockPin = null;
  mockChatHidden = false;
  mockToggleChat.mockReset();
  mockPinnedProps = {};
  mockChatProps = {};
  mockComments = [];
  mockLinkCards = {};
  mockLinkCardsAskedWith = null;
  keyboardListeners = {};
  jest.spyOn(Keyboard, "addListener").mockImplementation(((eventName: string, listener: (event: unknown) => void) => {
    keyboardListeners[eventName] = listener;
    return { remove: () => undefined };
  }) as unknown as typeof Keyboard.addListener);
});

const bottomGroup = () => screen.getByTestId("bottom-group");
const keyboardRoom = () => screen.getByTestId("keyboard-room");

describe("Android: the bottom group pads by Reanimated's keyboard height", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android");
  });

  test("while the comment box has the keyboard, 20 above it; the safe area's 8 otherwise", async () => {
    mockTyping = true;
    mockFirstKeyboardHeight = 300;
    await renderTile(<Live />);
    expect(bottomGroup()).toHaveStyle({ paddingBottom: 320 });
  });

  test("another page's or sheet's keyboard doesn't move it", async () => {
    mockFirstKeyboardHeight = 300;
    await renderTile(<Live />);
    expect(bottomGroup()).toHaveStyle({ paddingBottom: AT_REST });
  });

  test("the emoji panel, taller with the keyboard still up, lifts it again; letters bring it back down", async () => {
    mockTyping = true;
    mockFirstKeyboardHeight = 300;
    await renderTile(<Live />);
    await act(async () => mockKeyboardSettlesAt(436));
    expect(bottomGroup()).toHaveStyle({ paddingBottom: 456 });
    await act(async () => mockKeyboardSettlesAt(300));
    expect(bottomGroup()).toHaveStyle({ paddingBottom: 320 });
  });

  test("once the keyboard has gone it is back at rest, though the box keeps its focus (the back gesture)", async () => {
    mockTyping = true;
    mockFirstKeyboardHeight = 300;
    await renderTile(<Live />);
    await act(async () => mockKeyboardSettlesAt(0));
    expect(bottomGroup()).toHaveStyle({ paddingBottom: AT_REST });
  });

  test("KeyboardAvoidingView stays off, so the lift is never made twice", async () => {
    mockTyping = true;
    mockFirstKeyboardHeight = 300;
    await renderTile(<Live />);
    const layout = { nativeEvent: { layout: { x: 0, y: 500, width: 390, height: 344 } }, persist: () => undefined };
    await fireEvent(keyboardRoom(), "layout", layout);
    // React Native's report of the same keyboard, its top 544 down the 844 screen.
    await act(async () => keyboardListeners.keyboardDidShow?.({ endCoordinates: { screenX: 0, screenY: 544, width: 390, height: 300 }, duration: 0, easing: "keyboard" }));
    expect(keyboardRoom()).toHaveStyle({ paddingBottom: 0 });
    expect(bottomGroup()).toHaveStyle({ paddingBottom: 320 });
  });
});

describe("iOS: KeyboardAvoidingView, as before, with the box 20 above the keyboard", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "ios");
  });

  /** The bottom group's room laid out along the foot of the 844 screen, then a 300 keyboard up (top at 544). */
  async function keyboardComesUp() {
    const layout = { nativeEvent: { layout: { x: 0, y: 500, width: 390, height: 344 } }, persist: () => undefined };
    await fireEvent(keyboardRoom(), "layout", layout);
    await act(async () => keyboardListeners.keyboardWillShow?.({ endCoordinates: { screenX: 0, screenY: 544, width: 390, height: 300 }, duration: 0, easing: "keyboard" }));
  }

  test("the comment box's keyboard: the room is what it covers, less the safe area, plus 12; the group keeps its own padding", async () => {
    mockTyping = true;
    await renderTile(<Live />);
    await keyboardComesUp();
    // 300 - 34 + 12 = 278, and the group's 34 + 8 over it: the box ends 20 above the keyboard's top.
    expect(keyboardRoom()).toHaveStyle({ paddingBottom: 278 });
    expect(bottomGroup()).toHaveStyle({ paddingBottom: AT_REST });
    await act(async () => keyboardListeners.keyboardWillHide?.(null));
    expect(keyboardRoom()).toHaveStyle({ paddingBottom: 0 });
  });

  test("another keyboard makes no room", async () => {
    await renderTile(<Live />);
    await keyboardComesUp();
    expect(keyboardRoom()).toHaveStyle({ paddingBottom: 0 });
    expect(bottomGroup()).toHaveStyle({ paddingBottom: AT_REST });
  });

  test("Android's keyboard height is never used", async () => {
    mockTyping = true;
    mockFirstKeyboardHeight = 300;
    await renderTile(<Live />);
    expect(bottomGroup()).toHaveStyle({ paddingBottom: AT_REST });
  });
});

// ENG-971 (decided 2026-10-22, Head of Engineering: "Back arrow → All Products"): the screen holds whether All
// Products (the Shop button's sheet) is open, and opens it when the variant page's ← brings the shopper back.
describe("under the product card", () => {
  test("the giveaway pill and the poll chip share one row, the giveaway on the left half and the poll on the right (ENG-969)", async () => {
    await renderTile(<Live />);
    const tags = screen.getByTestId("live-tags");
    expect(tags).toHaveStyle({ flexDirection: "row" });
    expect(tags.children).toHaveLength(2);
    for (const half of tags.children as HostElement[]) expect(half).toHaveStyle({ flex: 1 });
    expect(mockTagsDrawn.slice(0, 2)).toEqual(["giveaway", "poll"]);
  });
});

describe("the pinned comment, tapped (ENG-969)", () => {
  test("the chat shows the pinned line; a chat put away comes back first", async () => {
    mockPin = { id: "pin-1", text: "Use code LIVE10" };
    mockChatHidden = true;
    await renderTile(<Live />);
    expect(mockChatProps.showComment ?? null).toBeNull();
    await act(async () => mockPinnedProps.onPress?.());
    expect(mockToggleChat).toHaveBeenCalledTimes(1);
    expect(mockChatProps.showComment).toMatchObject({ id: "pin-1", text: "Use code LIVE10" });
  });

  test("a chat already open isn't toggled; nothing pinned, nothing happens", async () => {
    mockPin = { id: "pin-1", text: "Use code LIVE10" };
    await renderTile(<Live />);
    await act(async () => mockPinnedProps.onPress?.());
    expect(mockToggleChat).not.toHaveBeenCalled();
    expect(mockChatProps.showComment).toMatchObject({ id: "pin-1" });

    mockPin = null;
    mockChatProps = {};
    await renderTile(<Live />);
    await act(async () => mockPinnedProps.onPress?.());
    expect(mockChatProps.showComment ?? null).toBeNull();
  });
});

// Link cards (2026-10-27, Sahil: "External urls are not rendering as comment card").
describe("the chat's link cards", () => {
  test("the chat gets the store's cards for the room's links, read against the store's own hosts", async () => {
    mockComments = [{ id: "c-1", text: "The dress: https://shop.example.com/products/linen-dress" }];
    mockLinkCards = { "https://shop.example.com/products/linen-dress": { title: "Linen Dress" } };
    await renderTile(<Live />);
    expect(mockLinkCardsAskedWith).toEqual({ comments: mockComments, storeHosts: APP_INFO.storeWebHosts });
    expect(mockChatProps.linkCards).toBe(mockLinkCards);
  });
});

describe("All Products, back from a product with the variant page's ←", () => {
  test("closed to start; the tile opens and closes it through the screen", async () => {
    await renderTile(<Live />);
    expect(mockShopButton.sheetOpen).toBe(false);
    await act(async () => mockShopButton.onSheetOpenChange?.(true));
    expect(mockShopButton.sheetOpen).toBe(true);
    await act(async () => mockShopButton.onSheetOpenChange?.(false));
    expect(mockShopButton.sheetOpen).toBe(false);
  });

  test("Android: open at once, and the param cleared", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    mockRouteParams = { streamId: "stream-1", openAllProducts: true };
    await renderTile(<Live />);
    expect(mockShopButton.sheetOpen).toBe(true);
    expect(mockSetParams).toHaveBeenCalledWith({ openAllProducts: undefined });
  });

  test("iOS: open once the page has slid away (500 ms), then the param cleared", async () => {
    jest.replaceProperty(Platform, "OS", "ios");
    mockRouteParams = { streamId: "stream-1", openAllProducts: true };
    await renderTile(<Live />);
    expect(mockShopButton.sheetOpen).toBe(false);
    expect(mockSetParams).not.toHaveBeenCalled();
    await act(async () => new Promise((resolve) => setTimeout(resolve, 550)));
    expect(mockShopButton.sheetOpen).toBe(true);
    expect(mockSetParams).toHaveBeenCalledWith({ openAllProducts: undefined });
  });
});

describe("which page the show needs (pre-recorded shows)", () => {
  test("while the record is read, a dark screen with a spinner, and nothing of the Zego show's", async () => {
    mockShowCheck = { state: "checking" };
    await renderTile(<Live />);
    expect(screen.getByTestId("live-checking")).toBeTruthy();
    expect(screen.queryByTestId("bottom-group")).toBeNull();
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  test("a pre-recorded show goes on to Pre Record Live, in this screen's place, never joining Zego here", async () => {
    mockShowCheck = { state: "preRecorded", show: { streamingId: "stream-1" } };
    await renderTile(<Live />);
    expect(mockDispatch).toHaveBeenCalledWith(StackActions.replace("PreRecordLive", { streamId: "stream-1" }));
    expect(screen.getByTestId("live-checking")).toBeTruthy();
    expect(screen.queryByTestId("bottom-group")).toBeNull();
  });

  test("a pre-recorded rehearsal this shopper may not see stays here (which sends it to the Live tab)", async () => {
    mockShowCheck = { state: "preRecorded", show: { streamingId: "stream-1" } };
    mockShowHidden = true;
    await renderTile(<Live />);
    expect(mockDispatch).not.toHaveBeenCalled();
    expect(screen.getByTestId("bottom-group")).toBeTruthy();
  });

  test("any other show plays here, as before", async () => {
    await renderTile(<Live />);
    expect(screen.getByTestId("bottom-group")).toBeTruthy();
    expect(mockDispatch).not.toHaveBeenCalled();
  });
});
