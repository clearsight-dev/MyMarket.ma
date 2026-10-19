import { MAX_VIEWER_NAME, useLiveSession } from "@tiledev/sdk-apptile-live-selling";
import { useCustomer } from "@tiledev/sdk-shopify";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Platform } from "react-native";
import type { LiveCommentMention } from "@/components/modules";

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
 *   it (`chooseViewerName`) before the comment goes out. A signed-in shopper comments under their
 *   account's name (`AppLiveSessionProvider`'s `viewerName`); while it loads, Send waits, as the SDK
 *   only holds a comment for a shopper it can already name as a bidder.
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
export function useLiveChat({ onAir, canComment, canReact, openLink }: LiveChatShow) {
  // The SDK's session: it changes only on the room's events, never on a clock ("Live auctions today").
  const session = useLiveSession();
  const { sendComment, sendReaction, chooseViewerName } = session.actions;
  const { loggedIn, restoring } = useCustomer();

  // ─── Who the shopper is in the room ──────────────────────────────────────────────────────────────
  const named = !!session.viewerName?.trim();
  // A stored sign-in is still being read on app open: not a signed-out shopper to ask.
  const signedIn = !!loggedIn || !!restoring;
  const askForName = !named && !signedIn;
  const waitingForName = !named && signedIn;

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
  /** True once the SDK has saved the name, and the engine has it for the comment that follows. */
  const saveName = useCallback(async (name: string) => !!(await chooseViewerName(name)), [chooseViewerName]);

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
      waitingForName,
      sending,
      mention,
      nameMaxLength: MAX_VIEWER_NAME,
      onSend: send,
      onSaveName: saveName,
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
