/**
 * A pre-recorded show's comment room: one WebSocket to the comment service (comments.apptile.io, a
 * Cloudflare Durable Object per show) carrying both pipelines. Protocol: apptile-live-selling
 * `docs/PRE_RECORDED_LIVE.md` §5 (comments) and §9 (live data).
 *
 * - **Comments:** `hello` on every connect carries the room's state since `last_seq` (or a `reset` with
 *   the latest comments when too much was missed), then `events` frames. Each connect after the first
 *   asks from the last sequence seen, so a reconnect replays only what was missed.
 * - **Live data:** `hello` carries the viewer count, the hearts so far and the latest add-to-bag
 *   activity; `live` frames say what changed in the last second. Hearts and activity go out as `heart`
 *   and `activity` frames. A `heart` frame says which reactions its hearts were (`reactions`, by emoji),
 *   and a room that knows them says which others sent (`live` frames' `reactions.counts`); an older room
 *   ignores the one and never sends the other, and hearts work as before.
 * - **Staying up:** reconnects with a growing wait (1 s to 10 s, jittered); `ping` every 30 s (the room
 *   answers `pong` without waking); a new ticket a few minutes before the old one lapses, or after two
 *   failed attempts in a row (the likeliest repeat failure is a stale ticket).
 * - **Put away:** `suspend` closes the socket and stops reconnecting (the app in the background);
 *   `resume` connects at once and catches up from the last sequence.
 * - **The name:** the room shows the name the ticket carries, so `renewIdentity` takes a new ticket and
 *   reconnects (the shopper chose a name, or signed in). A comment sent meanwhile (the one that was
 *   waiting for the name) waits for the new socket, so it goes out under the new name.
 *
 * The web widget has an HTTP polling fallback for networks that block WebSockets; a phone on a mobile
 * network doesn't need it, so this has none.
 */
import type { CommentsTicket } from "./api";
import { cartActivityPayload, heartPayload, roomReactionsOf, type CartActivity, type ReactionCounts, type RoomReactions } from "./liveData";
import { syncServerClock } from "./serverClock";
import { shopperPicOf } from "@/core/shopper/pic";

export const PING_EVERY_MS = 30_000;
/** A new ticket this long before the old one lapses. */
const TICKET_REFRESH_MARGIN_MS = 5 * 60_000;
const RECONNECT_MIN_MS = 1_000;
const RECONNECT_MAX_MS = 10_000;
const RECONNECT_GROWTH = 1.5;
/** Adds told while the socket is down wait for it, up to this many (a reconnect takes a second or two). */
const MAX_WAITING_ACTIVITY = 5;
/** Comments held through a new name's reconnect: the one that waited for the name, and a few more. */
const MAX_WAITING_COMMENTS = 5;

export type RoomRole = "viewer" | "host" | "moderator";

/** One comment, as the room sends it. */
export interface RoomComment {
  id: string;
  uid: string;
  name: string;
  text: string;
  role: RoomRole;
  clientId: string | null;
  ts: number;
  /** The author's profile photo key, when they have one (the comments Worker's `pic`). */
  pic: string | null;
}

/** What a frame changed in the comments. `reset`: the list is replaced by `added`. */
export interface CommentsUpdate {
  reset: boolean;
  added: RoomComment[];
  deletedIds: string[];
  /** Photo keys staff removed: they leave every comment, and the shopper's next one. */
  removedPics: string[];
}

/** The room's refusals (`error` frames). */
export type RoomErrorCode =
  | "rate_limited"
  | "too_long"
  | "empty"
  | "blocked"
  | "banned"
  | "ended"
  | "bad_request"
  | "unauthorized"
  | "send_failed"
  | (string & {});

export interface CommentRoomHandlers {
  onComments: (update: CommentsUpdate) => void;
  onPinned: (comment: RoomComment | null) => void;
  onEnded: () => void;
  onViewers: (count: number) => void;
  /**
   * `count`: hearts from others since the last frame; `total`: the room's running total; `reactions`:
   * which reactions they were, from a room that says (none from an older room, nor with `hello`'s total).
   */
  onHearts: (count: number, total: number, reactions?: RoomReactions) => void;
  /** `replace` for `hello`'s list, which stands in for what was known. */
  onActivity: (items: unknown[], replace: boolean) => void;
  onError: (code: RoomErrorCode, clientId: string | null) => void;
  onConnected?: (connected: boolean) => void;
}

/** The parts of a WebSocket this uses: React Native's global one, or a test's. */
export interface SocketLike {
  readyState: number;
  onopen: ((event: unknown) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
}

export interface CommentRoomOptions {
  streamingId: string;
  viewerId: string;
  /** The name to comment under, read at each new ticket. */
  name: () => string;
  /** The record's address, when a ticket comes without one. */
  wsUrl: string | null;
  handlers: CommentRoomHandlers;
  fetchTicket: (streamingId: string, viewerId: string, name: string) => Promise<CommentsTicket>;
  openSocket?: (url: string) => SocketLike;
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
  random?: () => number;
}

export interface CommentRoom {
  connect: () => void;
  /** The app went to the background: close, and don't reconnect until `resume`. */
  suspend: () => void;
  /** Back: connect at once, catching up from the last sequence seen. */
  resume: () => void;
  /** The name changed: a new ticket, and a reconnect under it; comments sent meanwhile wait for it. */
  renewIdentity: () => void;
  /** False when the socket is down (the box tells the shopper to try again), unless a new name's reconnect is under way. */
  sendComment: (text: string, clientId: string) => boolean;
  /** `reactions`: which reactions the hearts were, by key (`count` then is their sum). */
  sendHearts: (count: number, reactions?: ReactionCounts) => void;
  sendActivity: (activity: CartActivity) => void;
  close: () => void;
}

const OPEN = 1;

type RawComment = {
  type?: unknown;
  id?: unknown;
  uid?: unknown;
  name?: unknown;
  text?: unknown;
  role?: unknown;
  client_id?: unknown;
  ts?: unknown;
  pic?: unknown;
};
type RawEvent = RawComment & { seq?: unknown; comment?: RawComment | null };

function toRoomComment(raw: RawComment | null | undefined): RoomComment | null {
  if (!raw || typeof raw.id !== "string" || typeof raw.text !== "string") return null;
  const role: RoomRole = raw.role === "host" || raw.role === "moderator" ? raw.role : "viewer";
  return {
    id: raw.id,
    uid: typeof raw.uid === "string" ? raw.uid : "",
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Viewer",
    text: raw.text,
    role,
    clientId: typeof raw.client_id === "string" ? raw.client_id : null,
    ts: typeof raw.ts === "number" ? raw.ts : 0,
    pic: shopperPicOf(raw.pic),
  };
}

const withParams = (base: string, params: Record<string, string>): string =>
  `${base}${base.includes("?") ? "&" : "?"}${Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&")}`;

export function createCommentRoom(options: CommentRoomOptions): CommentRoom {
  const { handlers } = options;
  const now = options.now ?? Date.now;
  const setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
  const clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>));
  const random = options.random ?? Math.random;
  const openSocket = options.openSocket ?? ((url: string) => new WebSocket(url) as unknown as SocketLike);

  let socket: SocketLike | null = null;
  let ticket: CommentsTicket | null = null;
  let lastSeq: number | null = null;
  let closed = false;
  let suspended = false;
  let connecting = false;
  let open = false;
  let failStreak = 0;
  let attemptStartedAt = 0;
  let awaitingHello = false;
  let reconnectTimer: unknown = null;
  let pingTimer: unknown = null;
  /** Moves on at each suspend and new identity, so a ticket asked for before one isn't used after it. */
  let generation = 0;
  let waitingActivity: string[] = [];
  /** Between a new name and the socket under it: comments wait for that socket rather than going out under the old name. */
  let renewing = false;
  let waitingComments: string[] = [];

  /** The reconnect under a new name failed: what waited for it is dropped (its send settles as not sent), and later sends say so at once. */
  const giveUpRenewing = () => {
    renewing = false;
    waitingComments = [];
  };

  const stopTimers = () => {
    if (reconnectTimer !== null) clearTimer(reconnectTimer);
    if (pingTimer !== null) clearTimer(pingTimer);
    reconnectTimer = null;
    pingTimer = null;
  };

  const ping = () => {
    pingTimer = null;
    if (open && socket?.readyState === OPEN) socket.send("ping");
    if (open) pingTimer = setTimer(ping, PING_EVERY_MS);
  };

  const ensureTicket = async (): Promise<CommentsTicket> => {
    if (ticket && ticket.expiresAt - now() > TICKET_REFRESH_MARGIN_MS) return ticket;
    ticket = await options.fetchTicket(options.streamingId, options.viewerId, options.name());
    return ticket;
  };

  const applyEvents = (events: unknown, reset: boolean) => {
    const added: RoomComment[] = [];
    const deletedIds: string[] = [];
    const removedPics: string[] = [];
    let pinned: RoomComment | null | undefined;
    let ended = false;
    for (const event of Array.isArray(events) ? (events as RawEvent[]) : []) {
      if (typeof event?.seq === "number" && (lastSeq === null || event.seq > lastSeq)) lastSeq = event.seq;
      switch (event?.type) {
        case "comment": {
          const comment = toRoomComment(event);
          if (comment) added.push(comment);
          break;
        }
        case "delete":
          if (typeof event.id === "string") deletedIds.push(event.id);
          break;
        case "photo_removed":
          if (typeof event.pic === "string") removedPics.push(event.pic);
          break;
        case "pin":
          pinned = toRoomComment(event.comment);
          break;
        case "unpin":
          pinned = null;
          break;
        case "ended":
          ended = true;
          break;
        default:
          // Polls have no pre-recorded screen yet.
          break;
      }
    }
    if (reset || added.length || deletedIds.length || removedPics.length) {
      const gone = new Set(deletedIds);
      handlers.onComments({ reset, added: added.filter((comment) => !gone.has(comment.id)), deletedIds, removedPics });
    }
    if (pinned !== undefined) handlers.onPinned(pinned);
    if (ended) handlers.onEnded();
  };

  type Hello = {
    server_time?: unknown;
    last_seq?: unknown;
    reset?: unknown;
    events?: unknown;
    pinned?: RawComment | null;
    ended?: unknown;
    viewers?: unknown;
    hearts_total?: unknown;
    activity?: unknown;
  };

  const applyHello = (hello: Hello, sentAt: number, receivedAt: number) => {
    syncServerClock(hello.server_time, sentAt, receivedAt);
    applyEvents(hello.events, hello.reset === true);
    // The hello's pinned comment is the one pinned now, whatever the events said.
    if (hello.pinned !== undefined) handlers.onPinned(toRoomComment(hello.pinned));
    if (typeof hello.last_seq === "number") lastSeq = hello.last_seq;
    if (hello.ended === true) handlers.onEnded();
    if (typeof hello.viewers === "number") handlers.onViewers(hello.viewers);
    if (typeof hello.hearts_total === "number") handlers.onHearts(0, hello.hearts_total);
    if (Array.isArray(hello.activity)) handlers.onActivity(hello.activity, true);
  };

  type LiveFrame = {
    viewers?: unknown;
    hearts?: { count?: unknown; total?: unknown } | null;
    reactions?: unknown;
    activity?: unknown;
  };

  const applyLive = (frame: LiveFrame) => {
    if (typeof frame.viewers === "number") handlers.onViewers(frame.viewers);
    if (frame.hearts && typeof frame.hearts.total === "number") {
      const count = typeof frame.hearts.count === "number" ? Math.max(0, frame.hearts.count) : 0;
      const reactions = roomReactionsOf(frame.reactions);
      if (reactions) handlers.onHearts(count, frame.hearts.total, reactions);
      else handlers.onHearts(count, frame.hearts.total);
    }
    if (Array.isArray(frame.activity) && frame.activity.length) handlers.onActivity(frame.activity, false);
  };

  const onMessage = (data: unknown) => {
    if (typeof data !== "string" || data === "pong") return;
    let message: { type?: unknown; items?: unknown; last_seq?: unknown; code?: unknown; client_id?: unknown } & Hello &
      LiveFrame;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    switch (message?.type) {
      case "hello": {
        const receivedAt = now();
        // The room stamps hello as it takes the socket: inside [the attempt's start, now].
        applyHello(message, awaitingHello ? attemptStartedAt : receivedAt, receivedAt);
        awaitingHello = false;
        break;
      }
      case "events":
        applyEvents(message.items, false);
        if (typeof message.last_seq === "number") lastSeq = message.last_seq;
        break;
      case "live":
        applyLive(message);
        break;
      case "error":
        handlers.onError(
          typeof message.code === "string" ? message.code : "send_failed",
          typeof message.client_id === "string" ? message.client_id : null
        );
        break;
      default:
        break;
    }
  };

  const scheduleReconnect = () => {
    if (closed || suspended || reconnectTimer !== null) return;
    const wait = Math.min(RECONNECT_MAX_MS, RECONNECT_MIN_MS * RECONNECT_GROWTH ** Math.max(0, failStreak - 1));
    reconnectTimer = setTimer(() => {
      reconnectTimer = null;
      void attempt();
    }, wait + random() * 1_000);
  };

  const attempt = async () => {
    if (closed || suspended || connecting || socket) return;
    connecting = true;
    const startedIn = generation;
    let url: string;
    try {
      const current = await ensureTicket();
      if (startedIn !== generation) {
        // Suspended or renamed while the ticket was on its way: start again under the new state.
        connecting = false;
        if (!closed && !suspended) void attempt();
        return;
      }
      const base = current.wsUrl ?? options.wsUrl;
      if (!base) throw new Error("No comment room address");
      const params: Record<string, string> = { token: current.token };
      if (lastSeq !== null) params.last_seq = String(lastSeq);
      url = withParams(base, params);
    } catch {
      connecting = false;
      failStreak += 1;
      giveUpRenewing();
      scheduleReconnect();
      return;
    }
    connecting = false;
    if (closed || suspended || socket) return;

    attemptStartedAt = now();
    const current = openSocket(url);
    socket = current;
    current.onopen = () => {
      if (socket !== current) return;
      open = true;
      failStreak = 0;
      awaitingHello = true;
      handlers.onConnected?.(true);
      if (pingTimer !== null) clearTimer(pingTimer);
      pingTimer = setTimer(ping, PING_EVERY_MS);
      const waiting = [...waitingActivity, ...waitingComments];
      waitingActivity = [];
      giveUpRenewing();
      for (const frame of waiting) current.send(frame);
    };
    current.onmessage = (event) => {
      if (socket === current) onMessage(event.data);
    };
    current.onerror = () => undefined;
    current.onclose = () => {
      if (socket !== current) return;
      const wasOpen = open;
      socket = null;
      open = false;
      if (pingTimer !== null) clearTimer(pingTimer);
      pingTimer = null;
      if (wasOpen) handlers.onConnected?.(false);
      else {
        failStreak += 1;
        giveUpRenewing();
        // The upgrade's status isn't visible here; a stale ticket is the likeliest repeat failure.
        if (failStreak % 2 === 0) ticket = null;
      }
      scheduleReconnect();
    };
  };

  const dropSocket = (reason: string) => {
    const current = socket;
    socket = null;
    const wasOpen = open;
    open = false;
    if (current) {
      current.onopen = current.onclose = current.onerror = current.onmessage = null;
      try {
        current.close(1000, reason);
      } catch {
        // Already closing.
      }
    }
    if (wasOpen) handlers.onConnected?.(false);
  };

  return {
    connect: () => {
      if (closed) return;
      void attempt();
    },
    suspend: () => {
      if (closed || suspended) return;
      suspended = true;
      generation += 1;
      // A comment held for a new name is dropped with the socket: its send settles as not sent.
      giveUpRenewing();
      stopTimers();
      dropSocket("suspended");
    },
    resume: () => {
      if (closed || !suspended) return;
      suspended = false;
      failStreak = 0;
      void attempt();
    },
    renewIdentity: () => {
      if (closed) return;
      ticket = null;
      generation += 1;
      renewing = !suspended;
      stopTimers();
      dropSocket("renew");
      if (!suspended) void attempt();
    },
    sendComment: (text, clientId) => {
      if (closed) return false;
      const frame = JSON.stringify({ type: "comment", text, client_id: clientId });
      if (open && socket?.readyState === OPEN) {
        socket.send(frame);
        return true;
      }
      if (!renewing) return false;
      waitingComments = [...waitingComments, frame].slice(-MAX_WAITING_COMMENTS);
      return true;
    },
    // Hearts only on an open socket: a heart held through a reconnect would land seconds late.
    sendHearts: (count, reactions) => {
      const payload = heartPayload(count, reactions);
      if (closed || !payload || !open || socket?.readyState !== OPEN) return;
      socket.send(JSON.stringify({ type: "heart", ...payload }));
    },
    // An add waits for the socket (a reconnect is a second or two): the room still shows it to everyone.
    sendActivity: (activity) => {
      const payload = cartActivityPayload(activity);
      if (closed || !payload) return;
      const frame = JSON.stringify({ type: "activity", kind: "cart_add", ...payload });
      if (open && socket?.readyState === OPEN) socket.send(frame);
      else waitingActivity = [...waitingActivity, frame].slice(-MAX_WAITING_ACTIVITY);
    },
    close: () => {
      if (closed) return;
      closed = true;
      waitingActivity = [];
      giveUpRenewing();
      stopTimers();
      dropSocket("closed");
    },
  };
}
