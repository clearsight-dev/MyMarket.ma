import { useIsFocused, useNavigation, type NavigationProp, type ParamListBase } from "@react-navigation/native";
import { MAX_VIEWER_NAME, isBlockedViewerName, useLiveSession } from "@tiledev/sdk-apptile-live-selling";
import { useCustomer, useSignIn } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Platform } from "react-native";
import type { LiveCommentMention } from "@/components/modules";
import { useAccountName } from "@/core/hooks/useAccountName";
import { useBlockedNames } from "@/core/hooks/useBlockedNames";

/** What the Live screen knows about the show, which decides what the chat shows. */
export interface LiveChatShow {
  /** This show is playing or waiting for its host: not joining, ended or failed. */
  onAir: boolean;
  /** The show takes comments (`capabilitiesFor(show).canComment`). */
  canComment: boolean;
  /** The show takes reactions (`capabilitiesFor(show).canReact`). */
  canReact: boolean;
  /**
   * Opens a link from the chat inside the app, the show in the bubble (`useLivePage`'s `openLink`). The
   * chat hands over only the host's and moderators' links (ENG-656).
   */
  openLink: (url: string) => void;
  /** An auction show (`capabilitiesFor(show).canBid`): the comment box's "Sign in to comment" has a switch per kind of show. */
  auction?: boolean;
}

/**
 * The Live screen's chat and reactions (phase 2 of the "Live player plan": Freckled Poppy's, through
 * sdk-apptile-live-selling 0.9.0; docs/ARCHITECTURE.md "Live chat today"). `useLivePage` calls it with
 * what it knows about the show and hands the result to the screen, one set of props per tile.
 *
 * - **Only while the show is on air** (playing, or waiting for its host): the chat, the comment box,
 *   the reaction button, the floating reactions and the pinned comment all go once it has ended, as
 *   Freckled Poppy's, and while it is still joining (nothing can be said into a room not yet joined).
 * - **The SDK does the work:** the room's history in front of what arrives since (`session.comments`),
 *   the name a comment goes out under, holding a signed-in shopper's comment until their name loads,
 *   the pin (`session.pinnedComment`), the host's reaction setting (`session.reactionStyle`), and the
 *   shopper's own comment and reaction shown at once. Nothing here repeats it.
 * - **Anyone can comment** (Freckled Poppy's rule, decided): a shopper the room has no name for (signed
 *   out, never asked) is asked for one on their first comment, inside the comment box, and the SDK saves
 *   it on this phone (`chooseViewerName`) before the comment goes out. A signed-in shopper comments
 *   under their account's name (`AppLiveSessionProvider`'s `viewerName`); while their account loads
 *   (on app open, or a moment after signing in), Send waits.
 * - **A signed-in shopper with no first name on their account is asked once** (ENG-686, decided
 *   2026-10-19 by the Head of Engineering: old Amore's and old K-Marie's way). A Shopify sign-in by
 *   emailed code leaves the name blank, and the room showed such a shopper by their email's part before
 *   the @ (the SDK's fallback until 0.13.0). The comment box asks for a first and a last name (the last
 *   optional, starting from what the account has), saves them on the account (sdk-shopify's
 *   `updateProfile`, through `useAccountName`) and only then sends the comment, so the account, the
 *   room and the next show all have it. A giveaway entry asks the same way (`useLiveGiveawaysAndPolls`),
 *   so whichever comes first asks, once. A name typed as a guest before signing in isn't used for this: the account's name governs
 *   (old Amore's), and the sheet starts from the account. Asked only once the account has loaded: a name
 *   that hasn't arrived isn't a missing one. A save that didn't go through sends nothing and says so in
 *   the sheet; closing the sheet sends nothing, and the next Send asks again. sdk-shopify says "Profile
 *   updated" on a save, as it does for Edit Profile: the toast is the app's, under the sheet, so it
 *   shows once the sheet has gone and its keyboard with it.
 * - **The show's team's names can't be used** (decided 2026-10-19, Head of Engineering: Host and
 *   Moderator by default, Settings › Live Room; `useBlockedNames`), signed in or not. The sheet says so
 *   as the name is typed and Save stays off (`isNameAllowed`); an account whose name is one of them is
 *   asked as one with no name. The SDK refuses them too, and never shows one.
 * - **"Sign in to comment"** (decided 2026-10-19, Head of Engineering; option C of the signed-out room's
 *   research): the comment box's two Live Layer switches, one for live shows and one for auction shows,
 *   off by default. On, a signed-out shopper's tap on the box starts the app's sign-in (`useSignIn`, as
 *   a bid does) in place of the name sheet; back on this screen signed in, the keyboard comes up in the
 *   box (`keyboardRequest`). Back still signed out, nothing more happens. Which switch applies is the
 *   tile's (`auction`); this says who is signed out and does the sign-in.
 * - **Reactions** need no sign-in. Which ones is the button tile's (its Live Layer slots); the Live
 *   screen hands the same list to the floating reactions.
 * - **A tap on a name** in the chat puts "@name" in the comment box.
 * - **A tap on a link in a host's or moderator's line** opens it inside the app, the show in the bubble
 *   (`openLink`, ENG-656, 2026-10-19): the store's product or collection on its screen, any other https
 *   page in the app's web page. A shopper's links are words (`LiveComments01` decides by who wrote the
 *   line, the comment's `source`).
 * - **Hide Comments** is the shopper's, for this visit to the screen.
 * - **`keyboardUp`**: the comment box's keyboard is up, so the screen lets a tap on the video put it
 *   away (iOS has no key for that).
 */
export function useLiveChat({ onAir, canComment, canReact, openLink, auction = false }: LiveChatShow) {
  // The SDK's session: it changes only on the room's events, never on a clock ("Live auctions today").
  const session = useLiveSession();
  const { sendComment, sendReaction, chooseViewerName } = session.actions;
  const { loggedIn, restoring } = useCustomer();
  const { accountLoading, nameToComplete, saveNameToAccount } = useAccountName();
  const blockedNames = useBlockedNames();

  // ─── Who the shopper is in the room ──────────────────────────────────────────────────────────────
  const named = !!session.viewerName?.trim();
  // A stored sign-in is still being read on app open: not a signed-out shopper to ask.
  const signedIn = !!loggedIn || !!restoring;
  // Signed in with no first name on the account (`useAccountName`): asked once, and saved to it.
  const askForName = !!nameToComplete || (!named && !signedIn);

  // ─── "Sign in to comment", and back to the box ───────────────────────────────────────────────────
  const nav = useNavigation<NavigationProp<ParamListBase>>();
  const isFocused = useIsFocused();
  const signIn = useSignIn({ onOpenSignInPage: (method) => nav.navigate("SignIn", { method }) });
  /** The shopper tapped the box to sign in: once back here signed in, the keyboard comes up in it. */
  const [backToTheBox, setBackToTheBox] = useState(false);
  /** A new number each time the box should take the keyboard. */
  const [keyboardRequest, setKeyboardRequest] = useState(0);
  const startSignIn = signIn.start;
  const signInToComment = useCallback(() => {
    setBackToTheBox(true);
    void startSignIn();
  }, [startSignIn]);
  // Back here: this screen focused (the Sign In page closed), and no system sign-in sheet up.
  const screenOnShow = isFocused && !signIn.signingIn;
  const wasOnShow = useRef(screenOnShow);
  useEffect(() => {
    const cameBackOnShow = screenOnShow && !wasOnShow.current;
    wasOnShow.current = screenOnShow;
    if (!backToTheBox) return;
    if (loggedIn && screenOnShow) {
      setBackToTheBox(false);
      setKeyboardRequest((request) => request + 1);
    }
    // Back without signing in: the box stays as it was, now and after a later sign-in elsewhere.
    else if (!loggedIn && cameBackOnShow) setBackToTheBox(false);
  }, [backToTheBox, loggedIn, screenOnShow]);

  // ─── Commenting ─────────────────────────────────────────────────────────────────────────────────
  const [sending, setSending] = useState(false);
  const send = useCallback(
    async (text: string) => {
      setSending(true);
      try {
        await sendComment(text);
      } finally {
        setSending(false);
      }
    },
    [sendComment],
  );
  /** False for a name the show's team goes by: the sheet says so before Save. */
  const isNameAllowed = useCallback((name: string) => !isBlockedViewerName(name, blockedNames), [blockedNames]);
  /** Signed out: true once the SDK has saved the name on this phone, and the engine has it for the comment that follows. */
  const saveName = useCallback(async (name: string) => !!(await chooseViewerName(name)), [chooseViewerName]);
  /**
   * Signed in: true once the name is on the account. Then given to the SDK as well, as the room reads
   * the account's name only on the next render, after the comment waiting for it has gone: this gives
   * the engine the name for that comment, and keeps it on this phone.
   */
  const saveAccountName = useCallback(
    async (firstName: string, lastName: string) => {
      const savedName = await saveNameToAccount(firstName, lastName);
      return !!savedName && !!(await chooseViewerName(savedName));
    },
    [saveNameToAccount, chooseViewerName],
  );

  const [mention, setMention] = useState<LiveCommentMention | null>(null);
  const mentionsSoFar = useRef(0);
  const replyTo = useCallback((name: string) => {
    mentionsSoFar.current += 1;
    setMention({ name, key: mentionsSoFar.current });
  }, []);

  const [commentsHidden, setCommentsHidden] = useState(false);
  const toggleComments = useCallback(() => setCommentsHidden((hidden) => !hidden), []);

  // ─── Reacting ───────────────────────────────────────────────────────────────────────────────────
  const react = useCallback((reactionUrl: string) => void sendReaction(reactionUrl), [sendReaction]);

  // ─── The keyboard ───────────────────────────────────────────────────────────────────────────────
  const [keyboardUp, setKeyboardUp] = useState(false);
  /**
   * The comment box has the keyboard. The bottom group rises only then (fixed 2026-10-05: it rose for
   * any keyboard, and Shopify's sign-in sheet, opened by a bid while signed out, left it stuck a
   * keyboard's height up the screen when the sheet closed without the screen hearing the keyboard go).
   */
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboardUp(true));
    const hidden = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboardUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const commentBoxShown = onAir && canComment;
  return {
    keyboardUp: commentBoxShown && typing && keyboardUp,
    /** The comment box has the keyboard: the screen lifts its bottom group for it, and for nothing else. */
    typing: commentBoxShown && typing,
    comments: {
      visible: onAir,
      comments: session.comments ?? [],
      hidden: commentsHidden,
      onToggleHidden: toggleComments,
      // Only with a comment box to reply into.
      onPressName: commentBoxShown ? replyTo : undefined,
      onOpenLink: openLink,
    },
    commentBox: {
      visible: commentBoxShown,
      askForName,
      accountName: nameToComplete,
      waitingForName: accountLoading,
      signedOut: !signedIn,
      auction,
      keyboardRequest,
      onSignInToComment: signInToComment,
      sending,
      mention,
      nameMaxLength: MAX_VIEWER_NAME,
      onSend: send,
      onSaveName: saveName,
      onSaveAccountName: saveAccountName,
      isNameAllowed,
      onTypingChange: setTyping,
    },
    reactionButton: {
      visible: onAir && canReact,
      onReact: react,
    },
    reactions: {
      visible: onAir,
      reactions: session.reactions ?? [],
      reactionStyle: session.reactionStyle ?? "single",
    },
    pinnedComment: {
      visible: onAir,
      pinnedComment: session.pinnedComment ?? null,
    },
  };
}
