/**
 * A pre-recorded show's comment room, as the Live screen's tiles read it: the chat, the pinned comment,
 * the viewer count, the hearts rising over the video and the "added to cart" chips.
 *
 * - **Who:** the SDK's viewer id (`liveSelling.viewer.id()`, the same one a Zego show's room knows this
 *   phone by) and the name the app's live session has for the shopper. The room shows the name its
 *   ticket carries, so a new name takes a new ticket (`renewIdentity`). The page passes a name the
 *   shopper just saved straight to `rename`, before the comment that waited for it is sent: the box
 *   sends it as the save resolves, before this hook sees the session's new name.
 * - **When:** joined while the show hasn't ended, left when the screen goes. In the background the
 *   socket is closed (`suspend`) and on return it catches up from the last comment seen (`resume`).
 * - **Comments** are the room's, oldest first, the last 300 kept (as the SDK keeps a Zego show's). This
 *   phone's own are marked `isOwn`. A send settles when the room sends it back, or refuses it.
 * - **Hearts:** a tap rises at once here and goes to the room in batches (`createHeartBatcher`), each
 *   saying which reactions its hearts were (the tapped one's emoji, or its slot id when it has none:
 *   `reactionKeyOf`). Others' rise as the room reports them, each in its own reaction's picture; from a
 *   room that doesn't say which (and for one this tray doesn't offer), in the first reaction's.
 * - **Adds:** an add that lands is told to the room (`announce`) and shown here at once; others' come
 *   back as chips with the shopper's full chat name, for as long as the SDK shows a Zego show's.
 */
import { CART_CARD_MS, liveSelling, REACTION_MS, rememberRemovedPhotos, withoutRemovedPhotos } from "@tiledev/sdk-apptile-live-selling";
import type { FloatingReaction, LiveCartChip, LiveComment, LivePinnedComment } from "@tiledev/sdk-apptile-live-selling";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { avatarUrlForPic } from "@/core/shopper/pic";

import {
  createCommentRoom,
  createHeartBatcher,
  fetchCommentsTicket,
  mergeActivity,
  reactionKeyForUrl,
  reactionsToDraw,
  type ActivityItem,
  type CartActivity,
  type CommentRoom,
  type PreRecordedShow,
  type ReactionChoice,
  type RoomComment,
} from "@/core/services/preRecorded";

/** As the SDK keeps a Zego show's chat. */
export const MAX_COMMENTS = 300;

export interface PreRecordedRoom {
  comments: LiveComment[];
  pinnedComment: LivePinnedComment | null;
  /** The room's count, times the show's view multiplier; null until the room says. */
  viewerCount: number | null;
  reactions: FloatingReaction[];
  cartChips: LiveCartChip[];
  /** The room says the show is over (the merchant ended it, or its video ran out). */
  ended: boolean;
  /** Resolves true once the room has the comment, false when it refused it or the socket is down. */
  sendComment: (text: string) => Promise<boolean>;
  react: (reactionUrl: string) => void;
  /** An add that landed, from this phone: told to the room, and shown here at once. */
  announce: (activity: CartActivity) => void;
  /**
   * The shopper's name changed (they just saved one): a new ticket under it at once, and comments sent
   * until the room has it wait for it. The session's name reaching this hook does the same, later.
   */
  rename: (name: string) => void;
}

interface RoomInput {
  show: PreRecordedShow;
  /** Join the room (the show hasn't ended). */
  enabled: boolean;
  /** The name the shopper comments under, or null while the app has none. */
  viewerName: string | null;
  /**
   * The reactions the reaction button offers (`reactionChoicesOf`): a tap is sent as its reaction, and
   * others' are drawn in theirs. The first is the one hearts are drawn in when the room doesn't say which.
   */
  reactionChoices: readonly ReactionChoice[];
}

let localIds = 0;
const nextLocalId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(localIds += 1).toString(36)}`;

function toLiveComment(comment: RoomComment, viewerId: string): LiveComment {
  return {
    id: comment.id,
    text: comment.text,
    userName: comment.name,
    source: comment.role === "host" ? "HOST" : comment.role === "moderator" ? "MODERATOR" : "USER",
    isOwn: comment.uid === `v:${viewerId}`,
    // The author's photo (sdk-apptile-live-selling 0.21's `avatarUrl`), drawn beside the line.
    ...(comment.pic ? { avatarUrl: avatarUrlForPic(comment.pic) ?? undefined } : {}),
  } as LiveComment;
}

/** Keeps items for `ms` after they arrive: returns `add`, and the list as it stands. */
function useFading<Item extends { id: string }>(ms: number): [Item[], (items: Item[]) => void] {
  const [items, setItems] = useState<Item[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);
  const add = useCallback(
    (fresh: Item[]) => {
      if (fresh.length === 0) return;
      setItems((was) => [...was, ...fresh]);
      const ids = new Set(fresh.map((item) => item.id));
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setItems((was) => was.filter((item) => !ids.has(item.id)));
      }, ms);
      timers.current.add(timer);
    },
    [ms]
  );
  return [items, add];
}

export function usePreRecordedRoom({ show, enabled, viewerName, reactionChoices }: RoomInput): PreRecordedRoom {
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [pinnedComment, setPinnedComment] = useState<LivePinnedComment | null>(null);
  const [roomViewers, setRoomViewers] = useState<number | null>(null);
  const [ended, setEnded] = useState(false);
  const [reactions, addReactions] = useFading<FloatingReaction>(REACTION_MS);
  const [cartChips, addCartChips] = useFading<LiveCartChip>(CART_CARD_MS);

  const roomRef = useRef<CommentRoom | null>(null);
  const viewerIdRef = useRef("");
  const nameRef = useRef(viewerName ?? "");
  nameRef.current = viewerName ?? "";
  /** The name the room's tickets carry: the session's, or one just saved that the session hasn't passed down yet. */
  const ticketName = useRef(viewerName ?? "");
  const choicesRef = useRef(reactionChoices);
  choicesRef.current = reactionChoices;
  const lotNumbersRef = useRef(show.lotNumbers);
  lotNumbersRef.current = show.lotNumbers;
  /** Sends waiting for the room to send them back, by client id. */
  const waitingSends = useRef(new Map<string, (landed: boolean) => void>());
  const activitySeen = useRef<ActivityItem[]>([]);

  const settleSend = (clientId: string | null, landed: boolean) => {
    if (!clientId) return;
    const settle = waitingSends.current.get(clientId);
    waitingSends.current.delete(clientId);
    settle?.(landed);
  };

  // ─── The room ───────────────────────────────────────────────────────────────────────────────────
  const streamingId = show.streamingId;
  const wsUrl = show.wsUrl;
  useEffect(() => {
    if (!enabled) return;
    let room: CommentRoom | null = null;
    let alive = true;
    const pending = waitingSends.current;
    void liveSelling.viewer.id().then((viewerId) => {
      if (!alive) return;
      viewerIdRef.current = viewerId;
      room = createCommentRoom({
        streamingId,
        viewerId,
        name: () => ticketName.current,
        wsUrl,
        fetchTicket: fetchCommentsTicket,
        handlers: {
          onComments: ({ reset, added, deletedIds, removedPics }) => {
            // First, so the comments added below are drawn without them too.
            rememberRemovedPhotos(removedPics);
            for (const comment of added) settleSend(comment.clientId, true);
            const gone = new Set(deletedIds);
            setComments((was) => {
              const kept = (reset ? [] : was).filter((comment) => !gone.has(comment.id));
              const known = new Set(kept.map((comment) => comment.id));
              const fresh = added.filter((comment) => !known.has(comment.id)).map((comment) => toLiveComment(comment, viewerId));
              return withoutRemovedPhotos([...kept, ...fresh], removedPics).slice(-MAX_COMMENTS);
            });
          },
          onPinned: (comment) => setPinnedComment(comment ? { id: comment.id, text: comment.text } : null),
          onEnded: () => setEnded(true),
          onViewers: setRoomViewers,
          onHearts: (count, _total, reactions) => {
            const urls = reactionsToDraw(choicesRef.current, count, reactions?.counts);
            if (urls.length === 0) return;
            const createdAt = Date.now();
            addReactions(urls.map((reactionUrl) => ({ id: nextLocalId("h"), reactionUrl, userName: "", createdAt })));
          },
          onActivity: (items, replace) => {
            const merged = mergeActivity(activitySeen.current, items, viewerId, replace);
            const seen = new Set(activitySeen.current.map((item) => item.id));
            activitySeen.current = merged;
            // `hello`'s list is what happened before this phone came in: history, not news.
            if (replace) return;
            addCartChips(
              merged
                .filter((item) => !seen.has(item.id))
                .map((item) => ({
                  id: `a${item.id}`,
                  name: item.name?.trim() || null,
                  productTitle: item.product_name,
                  lotNumber: lotNumbersRef.current[item.product_id] ?? null,
                }))
            );
          },
          onError: (code, clientId) => {
            settleSend(clientId, false);
            // A comment refused because the room has ended: the show is over even if `ended` was missed.
            if (code === "ended") setEnded(true);
          },
        },
      });
      roomRef.current = room;
      if (AppState.currentState === "background") room.suspend();
      room.connect();
    });
    return () => {
      alive = false;
      room?.close();
      roomRef.current = null;
      pending.forEach((settle) => settle(false));
      pending.clear();
    };
  }, [enabled, streamingId, wsUrl, addReactions, addCartChips]);

  // In the background the socket is closed; on return it catches up.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") roomRef.current?.suspend();
      else if (state === "active") roomRef.current?.resume();
    });
    return () => subscription.remove();
  }, []);

  // A new name: a new ticket, as the room shows the name its ticket carries.
  const rename = useCallback((name: string) => {
    nameRef.current = name;
    if (ticketName.current === name) return;
    ticketName.current = name;
    roomRef.current?.renewIdentity();
  }, []);
  useEffect(() => {
    rename(viewerName ?? "");
  }, [viewerName, rename]);

  // ─── Sending ────────────────────────────────────────────────────────────────────────────────────
  const sendComment = useCallback((text: string) => {
    const room = roomRef.current;
    const clientId = nextLocalId("c");
    if (!room) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      waitingSends.current.set(clientId, resolve);
      if (!room.sendComment(text, clientId)) settleSend(clientId, false);
    });
  }, []);

  const batcher = useRef<ReturnType<typeof createHeartBatcher> | null>(null);
  useEffect(() => {
    const hearts = createHeartBatcher((count, reactions) => roomRef.current?.sendHearts(count, reactions));
    batcher.current = hearts;
    return () => hearts.dispose();
  }, []);
  // The tray hands over the tapped reaction's picture: the room is told which reaction it was.
  const react = useCallback(
    (reactionUrl: string) => {
      addReactions([{ id: nextLocalId("r"), reactionUrl, userName: nameRef.current, createdAt: Date.now() }]);
      batcher.current?.tap(reactionKeyForUrl(choicesRef.current, reactionUrl));
    },
    [addReactions]
  );

  const announce = useCallback(
    (activity: CartActivity) => {
      roomRef.current?.sendActivity(activity);
      addCartChips([
        {
          id: nextLocalId("own"),
          name: nameRef.current.trim() || null,
          productTitle: activity.product_name,
          lotNumber: lotNumbersRef.current[activity.product_id] ?? null,
        },
      ]);
    },
    [addCartChips]
  );

  const viewerCount = roomViewers === null ? null : Math.round(roomViewers * show.viewerMultiplier);
  return { comments, pinnedComment, viewerCount, reactions, cartChips, ended, sendComment, react, announce, rename };
}
