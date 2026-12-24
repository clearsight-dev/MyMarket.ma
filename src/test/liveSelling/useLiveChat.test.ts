/**
 * These test sdk-apptile-live-selling's page hooks inside the base app (here `useLiveChat`, the Live
 * screen's chat): ported from the app's own tests (src/core/hooks/useLiveChat.test.ts) on 2026-10-21,
 * when the code moved to the SDK (0.14.0; eng928's links, account names, blocked names and "Sign in to
 * comment" in 0.15.0), until the SDK has a React Native test setup. The chat sits in the app's
 * `LiveSellingProvider`: its routes (`openSignIn`, and `openLink`, without which the chat's links are
 * words) and its blocked names (App.tsx's `blockedNamesFrom` the Settings panel's list, here unpublished).
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { createElement, type ReactNode } from "react";
import { Keyboard } from "react-native";
import type { LiveComment, LiveSellingRoutes, LiveSession } from "@tiledev/sdk-apptile-live-selling";
import { setTestLiveSession } from "@/test/stand-ins/liveSelling";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { useLiveChat, type LiveChatShow } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useLiveChat";
import { blockedNamesFrom } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showNames";

// Jest lets a mock factory read only names that start with "mock".
type TestCustomer = { firstName: string | null; lastName: string | null } | null;
const mockCustomer = {
  loggedIn: false,
  restoring: false,
  customer: null as TestCustomer,
  updateProfile: jest.fn(async (_changes: { firstName?: string; lastName?: string }) => true),
};
/** Signed in, with the account read: these names on it. */
function signedInAs(firstName: string | null, lastName: string | null = null) {
  mockCustomer.loggedIn = true;
  mockCustomer.customer = { firstName, lastName };
}
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
  useSignIn: () => mockSignIn,
}));
/** The app's sign-in: `signingIn` while Shopify's sheet is up. */
const mockSignIn = { start: jest.fn(async () => undefined), signingIn: false, failed: false };
/** Whether the Live screen is on top (the Sign In page closes back to it). */
let mockFocused = true;
const mockNav = { navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => mockFocused,
}));
// The SDK's session, as its page hooks read it (`dist/react/platformSession`): the one a test sets.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/platformSession", () => {
  const { useLiveSession } = jest.requireActual<typeof import("@/test/stand-ins/liveSelling")>("@/test/stand-ins/liveSelling");
  return { useLiveSession };
});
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
  openLink: jest.fn(),
  sheets: ["VariantSelector", "SignIn"],
} satisfies LiveSellingRoutes;
const CONFIG = { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() };
/** The app's `LiveSellingProvider` around the screen, as App.tsx mounts it, with nothing published for its blocked names. */
const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(LiveSellingProvider, { config: CONFIG, routes, blockedNames: blockedNamesFrom(undefined), children });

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
  const rendered = await renderHook((props: LiveChatShow) => useLiveChat(props), { initialProps: show, wrapper });
  return { actions, chat: () => rendered.result.current, rerender: rendered.rerender };
}

describe("the Live screen's chat", () => {
  beforeEach(() => {
    mockCustomer.loggedIn = false;
    mockCustomer.restoring = false;
    mockCustomer.customer = null;
    mockCustomer.updateProfile = jest.fn(async (_changes: { firstName?: string; lastName?: string }) => true);
    mockSignIn.start = jest.fn(async () => undefined);
    mockSignIn.signingIn = false;
    mockFocused = true;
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
    expect(chat().commentBox).toMatchObject({ askForName: false, accountName: null, waitingForName: false });
    signedInAs("Jess", "Doe");
    const signedIn = await renderChat(ON_AIR, { viewerName: "Jess Doe" });
    expect(signedIn.chat().commentBox).toMatchObject({ askForName: false, accountName: null, waitingForName: false });
    // A first name alone is a name.
    signedInAs("Jess");
    const firstNameOnly = await renderChat(ON_AIR, { viewerName: "Jess" });
    expect(firstNameOnly.chat().commentBox).toMatchObject({ askForName: false, accountName: null });
  });

  // ENG-686: a Shopify sign-in by emailed code leaves the name blank, and the room showed the email's handle.
  test("signed in with no first name on the account (blank or spaces): asked, starting from what the account has", async () => {
    signedInAs(null);
    const blank = await renderChat(ON_AIR, { viewerName: null });
    expect(blank.chat().commentBox).toMatchObject({ askForName: true, accountName: { firstName: "", lastName: "" }, waitingForName: false });
    signedInAs("   ", " Doe ");
    const spaces = await renderChat(ON_AIR, { viewerName: "Doe" });
    expect(spaces.chat().commentBox).toMatchObject({ askForName: true, accountName: { firstName: "", lastName: "Doe" } });
  });

  test("a name typed as a guest before signing in isn't used: an account with no name is still asked (old Amore's)", async () => {
    signedInAs(null);
    // The SDK still names the room by the name typed on this phone, until the account has one.
    const { chat } = await renderChat(ON_AIR, { viewerName: "Jess" });
    expect(chat().commentBox).toMatchObject({ askForName: true, accountName: { firstName: "", lastName: "" } });
  });

  test("Save, signed in: the name goes on the account first, then to the SDK for the waiting comment", async () => {
    signedInAs(null);
    const { actions, chat } = await renderChat(ON_AIR, { viewerName: null });
    await expect(chat().commentBox.onSaveAccountName("  Jane   Mary ", " Doe ")).resolves.toBe(true);
    expect(mockCustomer.updateProfile).toHaveBeenCalledWith({ firstName: "Jane Mary", lastName: "Doe" });
    expect(actions.chooseViewerName).toHaveBeenCalledWith("Jane Mary Doe");
    expect(mockCustomer.updateProfile.mock.invocationCallOrder[0]).toBeLessThan(actions.chooseViewerName.mock.invocationCallOrder[0]);
    // No last name: the first alone, and the account's last name written empty.
    await expect(chat().commentBox.onSaveAccountName("Jane", "  ")).resolves.toBe(true);
    expect(mockCustomer.updateProfile).toHaveBeenLastCalledWith({ firstName: "Jane", lastName: "" });
    expect(actions.chooseViewerName).toHaveBeenLastCalledWith("Jane");
  });

  test("Save, signed in, that didn't go through (refused, offline): nothing reaches the room, and the sheet says so", async () => {
    signedInAs(null);
    mockCustomer.updateProfile = jest.fn(async (_changes: { firstName?: string; lastName?: string }) => false);
    const { actions, chat } = await renderChat(ON_AIR, { viewerName: null });
    await expect(chat().commentBox.onSaveAccountName("Jane", "Doe")).resolves.toBe(false);
    expect(actions.chooseViewerName).not.toHaveBeenCalled();
    // No first name: nothing is sent to the account at all.
    await expect(chat().commentBox.onSaveAccountName("   ", "Doe")).resolves.toBe(false);
    expect(mockCustomer.updateProfile).toHaveBeenCalledTimes(1);
  });

  // Decided 2026-10-19 (Head of Engineering): nobody watching goes by the show's team's names.
  test("the show's team's names can't be used, signed in or not (Host and Moderator unless Settings › Live Room says)", async () => {
    const { chat } = await renderChat(ON_AIR, { viewerName: null });
    const { isNameAllowed } = chat().commentBox;
    for (const name of ["Host", "moderator", "H.o.s.t", "Hôst 🎤"]) expect(isNameAllowed(name)).toBe(false);
    for (const name of ["Jess", "The Host", "M0derator"]) expect(isNameAllowed(name)).toBe(true);
  });

  test("an account named as the team is asked as one with no name, and its answer can't be the team's either", async () => {
    signedInAs("Host");
    const { actions, chat } = await renderChat(ON_AIR, { viewerName: null });
    expect(chat().commentBox).toMatchObject({ askForName: true, accountName: { firstName: "Host", lastName: "" } });
    await expect(chat().commentBox.onSaveAccountName("Moderator", "")).resolves.toBe(false);
    expect(mockCustomer.updateProfile).not.toHaveBeenCalled();
    expect(actions.chooseViewerName).not.toHaveBeenCalled();
    // A real name that has the word in it is a name.
    signedInAs("Host", "Smith");
    const named = await renderChat(ON_AIR, { viewerName: "Host Smith" });
    expect(named.chat().commentBox).toMatchObject({ askForName: false, accountName: null });
  });

  test("signed in, the account still loading (or the sign-in still being read): Send waits, nobody is asked", async () => {
    mockCustomer.loggedIn = true;
    const { chat } = await renderChat(ON_AIR, { viewerName: null });
    expect(chat().commentBox).toMatchObject({ askForName: false, accountName: null, waitingForName: true });
    // A name typed as a guest doesn't go out meanwhile: the account's name is on its way.
    const guestName = await renderChat(ON_AIR, { viewerName: "Jess" });
    expect(guestName.chat().commentBox).toMatchObject({ askForName: false, waitingForName: true });
    mockCustomer.loggedIn = false;
    mockCustomer.restoring = true;
    const restoring = await renderChat(ON_AIR, { viewerName: null });
    expect(restoring.chat().commentBox).toMatchObject({ askForName: false, waitingForName: true });
  });

  // Decided 2026-10-19 (Head of Engineering): "Sign in to comment", a switch per kind of show on the comment box.
  test("the comment box hears whether the shopper is signed out and what kind of show it is, for its \"Sign in to comment\" switches", async () => {
    const { chat } = await renderChat({ ...ON_AIR, auction: true }, { viewerName: null });
    expect(chat().commentBox).toMatchObject({ signedOut: true, auction: true, keyboardRequest: 0 });
    mockCustomer.restoring = true;
    const restoring = await renderChat(ON_AIR, { viewerName: null });
    // A stored sign-in being read isn't a signed-out shopper to send to the sign-in.
    expect(restoring.chat().commentBox).toMatchObject({ signedOut: false, auction: false });
    signedInAs("Jess");
    const signedIn = await renderChat(ON_AIR);
    expect(signedIn.chat().commentBox.signedOut).toBe(false);
  });

  test("signing in to comment: the app's sign-in, and back here signed in the keyboard comes up in the box", async () => {
    const { chat, rerender } = await renderChat(ON_AIR, { viewerName: null });
    await act(async () => chat().commentBox.onSignInToComment());
    expect(mockSignIn.start).toHaveBeenCalledTimes(1);
    // Shopify's sheet is up, then the shopper is signed in and it has gone.
    mockSignIn.signingIn = true;
    await act(async () => rerender(ON_AIR));
    expect(chat().commentBox.keyboardRequest).toBe(0);
    signedInAs(null);
    mockSignIn.signingIn = false;
    await act(async () => rerender(ON_AIR));
    expect(chat().commentBox.keyboardRequest).toBe(1);
    // Once: nothing more on the next render.
    await act(async () => rerender(ON_AIR));
    expect(chat().commentBox.keyboardRequest).toBe(1);
  });

  test("signing in to comment on the Sign In page, then backing out: nothing, now or after a later sign-in elsewhere", async () => {
    const { chat, rerender } = await renderChat(ON_AIR, { viewerName: null });
    await act(async () => chat().commentBox.onSignInToComment());
    mockFocused = false;
    await act(async () => rerender(ON_AIR));
    mockFocused = true;
    await act(async () => rerender(ON_AIR));
    expect(chat().commentBox.keyboardRequest).toBe(0);
    signedInAs("Jess");
    await act(async () => rerender(ON_AIR));
    expect(chat().commentBox.keyboardRequest).toBe(0);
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
    chat().reactionButton.onReact("https://cdn.example.com/fire.png", "🔥");
    expect(actions.sendReaction).toHaveBeenCalledWith("https://cdn.example.com/fire.png", "🔥");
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
