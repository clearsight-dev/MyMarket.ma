import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { Keyboard } from "react-native";
import type { LiveComment, LiveSession } from "@tiledev/sdk-apptile-live-selling";
import { setTestLiveSession } from "@/test/stand-ins/liveSelling";
import { useLiveChat, type LiveChatShow } from "./useLiveChat";

// Jest lets a mock factory read only names that start with "mock".
const mockCustomer = { loggedIn: false, restoring: false };
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
}));

const COMMENTS: LiveComment[] = [
  { id: "history-1", userName: "sahil", text: "Hello", source: "USER", isOwn: false },
  { id: "c-2", userName: "Amore Fashion", text: "Welcome in!", source: "HOST", isOwn: false },
];
const PIN = { id: "pin-1", text: "Use code LIVE10" };
/** The Live screen's way to open a link (`useLivePage`'s `openLink`). */
const openLink = jest.fn();
const ON_AIR: LiveChatShow = { onAir: true, canComment: true, canReact: true, openLink };

/** The session's chat actions, as mocks the test reads. */
function chatActions() {
  return {
    sendComment: jest.fn(async (_text: string) => undefined),
    sendReaction: jest.fn(async (_reactionUrl: string) => undefined),
    chooseViewerName: jest.fn(async (raw: string) => raw.trim() || null),
  };
}

/** The hook on a session with these values, and the chat actions it was given. */
async function renderChat(show: LiveChatShow, values: Partial<LiveSession> = {}) {
  const session = setTestLiveSession({ status: "playing", comments: COMMENTS, reactions: [], reactionStyle: "multiple", pinnedComment: PIN, viewerName: "Jess", ...values });
  const actions = Object.assign(session.actions, chatActions());
  const rendered = await renderHook((props: LiveChatShow) => useLiveChat(props), { initialProps: show });
  return { actions, chat: () => rendered.result.current, rerender: rendered.rerender };
}

describe("the Live screen's chat", () => {
  beforeEach(() => {
    mockCustomer.loggedIn = false;
    mockCustomer.restoring = false;
  });

  test("on air: the chat, the comment box, reactions and the pin, from the SDK's session", async () => {
    const { chat } = await renderChat(ON_AIR);
    expect(chat().comments).toMatchObject({ visible: true, comments: COMMENTS, hidden: false });
    expect(chat().commentBox.visible).toBe(true);
    // The reactions themselves are the button tile's Live Layer slots: the Live screen passes them.
    expect(chat().reactionButton).toMatchObject({ visible: true });
    expect(chat().reactionButton).not.toHaveProperty("choices");
    expect(chat().reactions).toMatchObject({ visible: true, reactionStyle: "multiple" });
    expect(chat().pinnedComment).toEqual({ visible: true, pinnedComment: PIN });
  });

  test("ended, joining or failed (not on air): everything goes", async () => {
    const { chat } = await renderChat({ ...ON_AIR, onAir: false });
    expect(chat().comments.visible).toBe(false);
    expect(chat().commentBox.visible).toBe(false);
    expect(chat().reactionButton.visible).toBe(false);
    expect(chat().reactions.visible).toBe(false);
    expect(chat().pinnedComment.visible).toBe(false);
    // Names don't reply into a comment box that isn't there.
    expect(chat().comments.onPressName).toBeUndefined();
  });

  // ENG-656 (2026-10-19): the chat opens the host's and moderators' links (the tile decides whose) through the screen's action.
  test("a link in the chat opens through the Live screen's action: inside the app, the show in the bubble", async () => {
    const { chat } = await renderChat(ON_AIR);
    expect(chat().comments.onOpenLink).toBe(openLink);
  });

  test("a show that takes no comments or reactions shows neither control", async () => {
    const { chat } = await renderChat({ ...ON_AIR, canComment: false, canReact: false });
    expect(chat().commentBox.visible).toBe(false);
    expect(chat().reactionButton.visible).toBe(false);
    expect(chat().comments.onPressName).toBeUndefined();
    expect(chat().comments.visible).toBe(true);
  });

  test("Send goes to the SDK, with the box locked until it has gone", async () => {
    const { actions, chat } = await renderChat(ON_AIR);
    let finish: () => void = () => undefined;
    actions.sendComment.mockImplementation(() => new Promise<undefined>((resolve) => (finish = () => resolve(undefined))));
    let sent: Promise<void> | undefined;
    await act(async () => {
      sent = chat().commentBox.onSend("Size M please");
    });
    expect(actions.sendComment).toHaveBeenCalledWith("Size M please");
    expect(chat().commentBox.sending).toBe(true);
    await act(async () => {
      finish();
      await sent;
    });
    expect(chat().commentBox.sending).toBe(false);
  });

  test("signed out with no name: asked for one; Save gives it to the SDK, which says whether it took it", async () => {
    const { actions, chat } = await renderChat(ON_AIR, { viewerName: null });
    expect(chat().commentBox).toMatchObject({ askForName: true, waitingForName: false });
    await expect(chat().commentBox.onSaveName("  Jess ")).resolves.toBe(true);
    expect(actions.chooseViewerName).toHaveBeenCalledWith("  Jess ");
    await expect(chat().commentBox.onSaveName("   ")).resolves.toBe(false);
  });

  test("named on this phone before, or signed in with a name: never asked", async () => {
    const { chat } = await renderChat(ON_AIR, { viewerName: "Jess" });
    expect(chat().commentBox).toMatchObject({ askForName: false, waitingForName: false });
    mockCustomer.loggedIn = true;
    const signedIn = await renderChat(ON_AIR, { viewerName: "Jess Doe" });
    expect(signedIn.chat().commentBox).toMatchObject({ askForName: false, waitingForName: false });
  });

  test("signed in, the account's name still loading (or the sign-in still being read): Send waits, nobody is asked", async () => {
    mockCustomer.loggedIn = true;
    const { chat } = await renderChat(ON_AIR, { viewerName: null });
    expect(chat().commentBox).toMatchObject({ askForName: false, waitingForName: true });
    mockCustomer.loggedIn = false;
    mockCustomer.restoring = true;
    const restoring = await renderChat(ON_AIR, { viewerName: null });
    expect(restoring.chat().commentBox).toMatchObject({ askForName: false, waitingForName: true });
  });

  test("a tap on a name puts it in the comment box, a new one each tap", async () => {
    const { chat } = await renderChat(ON_AIR);
    expect(chat().commentBox.mention).toBeNull();
    await act(async () => chat().comments.onPressName?.("sahil"));
    const first = chat().commentBox.mention;
    expect(first).toMatchObject({ name: "sahil" });
    await act(async () => chat().comments.onPressName?.("sahil"));
    expect(chat().commentBox.mention?.name).toBe("sahil");
    expect(chat().commentBox.mention?.key).not.toBe(first?.key);
  });

  test("Hide Comments puts the chat away and brings it back", async () => {
    const { chat } = await renderChat(ON_AIR);
    await act(async () => chat().comments.onToggleHidden());
    expect(chat().comments.hidden).toBe(true);
    await act(async () => chat().comments.onToggleHidden());
    expect(chat().comments.hidden).toBe(false);
  });

  test("a reaction goes to the SDK, which shows it at once and tells the room", async () => {
    const { actions, chat } = await renderChat(ON_AIR);
    chat().reactionButton.onReact("https://cdn.example.com/fire.png");
    expect(actions.sendReaction).toHaveBeenCalledWith("https://cdn.example.com/fire.png");
  });

  test("the host's reaction setting, live; one emoji when the session has none", async () => {
    const { chat } = await renderChat(ON_AIR, { reactionStyle: "single" });
    expect(chat().reactions.reactionStyle).toBe("single");
    const unset = await renderChat(ON_AIR, { reactionStyle: undefined });
    expect(unset.chat().reactions.reactionStyle).toBe("single");
  });

  test("nothing pinned: no pin", async () => {
    const { chat } = await renderChat(ON_AIR, { pinnedComment: null });
    expect(chat().pinnedComment.pinnedComment).toBeNull();
  });

  test("the comment box's keyboard up: the screen lets a tap on the video put it away", async () => {
    const listeners = new Map<string, () => void>();
    jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
      listeners.set(event, listener as () => void);
      return { remove: () => listeners.delete(event) } as unknown as ReturnType<typeof Keyboard.addListener>;
    });
    const { chat } = await renderChat(ON_AIR);
    expect(chat().keyboardUp).toBe(false);
    await act(async () => chat().commentBox.onTypingChange?.(true));
    await act(async () => listeners.get("keyboardWillShow")?.());
    expect(chat().keyboardUp).toBe(true);
    expect(chat().typing).toBe(true);
    await act(async () => listeners.get("keyboardWillHide")?.());
    expect(chat().keyboardUp).toBe(false);
    jest.restoreAllMocks();
  });

  // Found on the phone 2026-10-05: a bid while signed out opened Shopify's sign-in sheet, its code field
  // raised a keyboard, and the bottom group stayed a keyboard's height up after the sheet closed.
  test("another page's or sheet's keyboard never lifts the bottom group; only the comment box's", async () => {
    const listeners = new Map<string, () => void>();
    jest.spyOn(Keyboard, "addListener").mockImplementation((event, listener) => {
      listeners.set(event, listener as () => void);
      return { remove: () => listeners.delete(event) } as unknown as ReturnType<typeof Keyboard.addListener>;
    });
    const { chat } = await renderChat(ON_AIR);
    await act(async () => listeners.get("keyboardWillShow")?.());
    expect(chat().typing).toBe(false);
    expect(chat().keyboardUp).toBe(false);
    await act(async () => chat().commentBox.onTypingChange?.(true));
    expect(chat().typing).toBe(true);
    await act(async () => chat().commentBox.onTypingChange?.(false));
    expect(chat().typing).toBe(false);
    expect(chat().keyboardUp).toBe(false);
    jest.restoreAllMocks();
  });
});
