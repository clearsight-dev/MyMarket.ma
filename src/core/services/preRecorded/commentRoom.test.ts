import { beforeEach, describe, expect, jest, test } from "@jest/globals";

import type { CommentsTicket } from "./api";
import { createCommentRoom, PING_EVERY_MS, type CommentRoomHandlers, type SocketLike } from "./commentRoom";
import { resetServerClock, serverNow } from "./serverClock";

/** A WebSocket the test drives: `open()`, `receive(frame)`, `drop()`. */
class FakeSocket implements SocketLike {
  readyState = 0;
  onopen: SocketLike["onopen"] = null;
  onclose: SocketLike["onclose"] = null;
  onerror: SocketLike["onerror"] = null;
  onmessage: SocketLike["onmessage"] = null;
  sent: string[] = [];
  closedWith: number | null = null;
  constructor(readonly url: string) {}
  send(data: string) {
    this.sent.push(data);
  }
  close(code?: number) {
    this.closedWith = code ?? 1000;
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(frame: unknown) {
    this.onmessage?.({ data: typeof frame === "string" ? frame : JSON.stringify(frame) });
  }
  drop() {
    this.readyState = 3;
    this.onclose?.({});
  }
  frames() {
    return this.sent.filter((data) => data !== "ping").map((data) => JSON.parse(data));
  }
}

const comment = (seq: number, id: string, extra: Record<string, unknown> = {}) => ({
  seq,
  type: "comment",
  id,
  uid: "v:other",
  name: "Angie Cole",
  text: `comment ${id}`,
  role: "viewer",
  ts: 1_000 + seq,
  offset_ms: 0,
  ...extra,
});

let clock: number;
let timers: { run: () => void; at: number; id: number }[];
let sockets: FakeSocket[];
let tickets: string[];
let ticketNames: string[];
let handlers: { [K in keyof CommentRoomHandlers]-?: jest.Mock };
let name: string;

function makeRoom() {
  return createCommentRoom({
    streamingId: "show-1",
    viewerId: "me",
    name: () => name,
    wsUrl: "wss://comments.apptile.io/rooms/show-1/ws",
    handlers: handlers as unknown as CommentRoomHandlers,
    fetchTicket: async (_sid, _viewer, asName): Promise<CommentsTicket> => {
      ticketNames.push(asName);
      const token = `t${tickets.length + 1}`;
      tickets.push(token);
      return { token, expiresAt: clock + 6 * 60 * 60_000, wsUrl: null };
    },
    openSocket: (url) => {
      const socket = new FakeSocket(url);
      sockets.push(socket);
      return socket;
    },
    now: () => clock,
    setTimer: (run, ms) => {
      const timer = { run, at: clock + ms, id: Math.random() };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      timers = timers.filter((t) => t !== timer);
    },
    random: () => 0,
  });
}

/** Moves the clock on, running each timer that comes due. */
async function advance(ms: number) {
  const until = clock + ms;
  for (;;) {
    timers.sort((a, b) => a.at - b.at);
    const due = timers[0];
    if (!due || due.at > until) break;
    timers.shift();
    clock = due.at;
    due.run();
    await flush();
  }
  clock = until;
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
const lastSocket = () => sockets[sockets.length - 1];

beforeEach(() => {
  resetServerClock();
  clock = 1_000_000;
  timers = [];
  sockets = [];
  tickets = [];
  ticketNames = [];
  name = "Riley Remote";
  handlers = {
    onComments: jest.fn(),
    onPinned: jest.fn(),
    onEnded: jest.fn(),
    onViewers: jest.fn(),
    onHearts: jest.fn(),
    onActivity: jest.fn(),
    onError: jest.fn(),
    onConnected: jest.fn(),
  };
});

describe("joining", () => {
  test("a ticket under the shopper's name, then the room's address with it", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    expect(ticketNames).toEqual(["Riley Remote"]);
    expect(lastSocket().url).toBe("wss://comments.apptile.io/rooms/show-1/ws?token=t1");
    room.close();
  });

  test("hello: the comments, the pinned one, the live data, and the server's clock", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    expect(handlers.onConnected).toHaveBeenCalledWith(true);
    lastSocket().receive({
      type: "hello",
      server_time: 5_000_000,
      last_seq: 7,
      reset: true,
      events: [comment(6, "a"), comment(7, "b", { role: "host", uid: "h:1" })],
      pinned: comment(6, "a"),
      ended: false,
      viewers: 4,
      hearts_total: 12,
      activity: [{ id: "x" }],
    });
    expect(handlers.onComments).toHaveBeenCalledWith({
      reset: true,
      added: [
        expect.objectContaining({ id: "a", name: "Angie Cole", role: "viewer", uid: "v:other" }),
        expect.objectContaining({ id: "b", role: "host" }),
      ],
      deletedIds: [],
      removedPics: [],
    });
    expect(handlers.onPinned).toHaveBeenLastCalledWith(expect.objectContaining({ id: "a" }));
    expect(handlers.onViewers).toHaveBeenCalledWith(4);
    expect(handlers.onHearts).toHaveBeenCalledWith(0, 12);
    expect(handlers.onActivity).toHaveBeenCalledWith([{ id: "x" }], true);
    expect(handlers.onEnded).not.toHaveBeenCalled();
    // The room stamped hello between the attempt and now, both at `clock`.
    expect(Math.abs(serverNow() - (Date.now() + 5_000_000 - clock))).toBeLessThan(50);
    room.close();
  });

  test("events: new comments, deletions, pins and the end; live frames: viewers, hearts and adds", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    lastSocket().receive({ type: "hello", last_seq: 0, events: [] });
    lastSocket().receive({
      type: "events",
      last_seq: 3,
      items: [comment(1, "a"), { seq: 2, type: "delete", id: "a", ts: 1 }, { seq: 3, type: "unpin", ts: 1 }],
    });
    expect(handlers.onComments).toHaveBeenLastCalledWith({ reset: false, added: [], deletedIds: ["a"], removedPics: [] });
    expect(handlers.onPinned).toHaveBeenLastCalledWith(null);
    // Staff removed a shopper's photo: a frame of its own is still told.
    lastSocket().receive({ type: "events", last_seq: 3, items: [{ seq: 3, type: "photo_removed", pic: "1/2/abcd1234", ts: 1 }] });
    expect(handlers.onComments).toHaveBeenLastCalledWith({ reset: false, added: [], deletedIds: [], removedPics: ["1/2/abcd1234"] });
    lastSocket().receive({ type: "events", last_seq: 4, items: [{ seq: 4, type: "ended", ts: 2 }] });
    expect(handlers.onEnded).toHaveBeenCalled();
    lastSocket().receive({ type: "live", viewers: 9, hearts: { count: 3, total: 40 }, activity: [{ id: "y" }] });
    expect(handlers.onViewers).toHaveBeenLastCalledWith(9);
    expect(handlers.onHearts).toHaveBeenLastCalledWith(3, 40);
    expect(handlers.onActivity).toHaveBeenLastCalledWith([{ id: "y" }], false);
    lastSocket().receive("pong");
    lastSocket().receive("not json");
    room.close();
  });

  test("live frames from a room that says which reactions: the hearts, with others' by emoji and the totals", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    lastSocket().receive({
      type: "live",
      hearts: { count: 3, total: 40 },
      reactions: { counts: { "🔥": 2, reaction5: 1 }, totals: { "🔥": 30, "❤️": 9, reaction5: 1 } },
    });
    expect(handlers.onHearts).toHaveBeenLastCalledWith(3, 40, {
      counts: { "🔥": 2, reaction5: 1 },
      totals: { "🔥": 30, "❤️": 9, reaction5: 1 },
    });
    // A `reactions` the app can't read is as if the room hadn't said: the hearts alone, as from an older room.
    lastSocket().receive({ type: "live", hearts: { count: 1, total: 41 }, reactions: { counts: "lots" } });
    expect(handlers.onHearts).toHaveBeenLastCalledWith(1, 41);
    room.close();
  });
});

describe("staying up", () => {
  test("a comment's author photo (pic) comes through when valid; anything else is none", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    lastSocket().receive({ type: "hello", last_seq: 0, events: [] });
    lastSocket().receive({
      type: "events",
      last_seq: 2,
      items: [
        { ...comment(1, "p"), pic: "72983904343/8423956545617/k3x9p2m1qz" },
        { ...comment(2, "q"), pic: "https://evil.example/x.png" },
      ],
    });
    const added = (handlers.onComments.mock.calls.at(-1)?.[0] as { added: { id: string; pic: string | null }[] }).added;
    expect(added.map((line) => [line.id, line.pic])).toEqual([
      ["p", "72983904343/8423956545617/k3x9p2m1qz"],
      ["q", null],
    ]);
    room.close();
  });

  test("a dropped socket comes back, asking from the last comment seen", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    lastSocket().receive({ type: "hello", last_seq: 12, events: [] });
    lastSocket().drop();
    expect(handlers.onConnected).toHaveBeenLastCalledWith(false);
    expect(sockets).toHaveLength(1);
    await advance(1_000);
    expect(sockets).toHaveLength(2);
    expect(lastSocket().url).toBe("wss://comments.apptile.io/rooms/show-1/ws?token=t1&last_seq=12");
    room.close();
  });

  test("failed attempts wait longer each time, and the second in a row takes a new ticket", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().drop(); // never opened: 1 failure
    await advance(1_000);
    expect(sockets).toHaveLength(2);
    lastSocket().drop(); // 2 failures: the ticket is dropped
    await advance(1_000);
    expect(sockets).toHaveLength(2);
    await advance(500);
    expect(sockets).toHaveLength(3);
    expect(tickets).toEqual(["t1", "t2"]);
    room.close();
  });

  test("ping every 30 s while open", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    await advance(PING_EVERY_MS);
    await advance(PING_EVERY_MS);
    expect(lastSocket().sent.filter((data) => data === "ping")).toHaveLength(2);
    room.close();
  });

  test("put away: closed, nothing reconnects; back: at once, from the last comment", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    lastSocket().receive({ type: "hello", last_seq: 5, events: [] });
    room.suspend();
    expect(sockets[0].closedWith).toBe(1000);
    await advance(60_000);
    expect(sockets).toHaveLength(1);
    room.resume();
    await flush();
    expect(sockets).toHaveLength(2);
    expect(lastSocket().url).toContain("last_seq=5");
    room.close();
  });

  test("a new name: a new ticket under it, and a reconnect", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    name = "Riley R.";
    room.renewIdentity();
    await flush();
    expect(ticketNames).toEqual(["Riley Remote", "Riley R."]);
    expect(sockets[0].closedWith).toBe(1000);
    expect(lastSocket().url).toContain("token=t2");
    room.close();
  });

  test("closed: the socket goes, and nothing comes back", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    room.close();
    await advance(60_000);
    expect(sockets).toHaveLength(1);
    expect(timers).toHaveLength(0);
  });
});

describe("sending", () => {
  test("a comment goes only on an open socket", async () => {
    const room = makeRoom();
    expect(room.sendComment("hi", "c1")).toBe(false);
    room.connect();
    await flush();
    lastSocket().open();
    expect(room.sendComment("hi", "c1")).toBe(true);
    expect(lastSocket().frames()).toEqual([{ type: "comment", text: "hi", client_id: "c1" }]);
    lastSocket().receive({ type: "error", code: "rate_limited", client_id: "c1" });
    expect(handlers.onError).toHaveBeenCalledWith("rate_limited", "c1");
    room.close();
  });

  test("a comment sent as a new name is saved waits for the socket under it, never the old one", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    const before = lastSocket();
    before.open();
    // The box sends the comment that waited for the name as soon as the name is saved.
    name = "Morgan Sim";
    room.renewIdentity();
    expect(room.sendComment("hello", "c1")).toBe(true);
    expect(before.frames()).toEqual([]);
    await flush();
    expect(ticketNames).toEqual(["Riley Remote", "Morgan Sim"]);
    const after = lastSocket();
    expect(after).not.toBe(before);
    expect(after.frames()).toEqual([]);
    after.open();
    expect(after.frames()).toEqual([{ type: "comment", text: "hello", client_id: "c1" }]);
    // Once it's up, comments go at once, and a dropped socket is "try again" as before.
    expect(room.sendComment("again", "c2")).toBe(true);
    after.drop();
    expect(room.sendComment("lost", "c3")).toBe(false);
    room.close();
  });

  test("a new name's reconnect that fails drops what waited for it, so it can't land later", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    room.renewIdentity();
    expect(room.sendComment("hello", "c1")).toBe(true);
    await flush();
    lastSocket().drop();
    expect(room.sendComment("next", "c2")).toBe(false);
    await advance(10_000);
    lastSocket().open();
    expect(lastSocket().frames()).toEqual([]);
    room.close();
  });

  test("hearts only on an open socket, 1 to 20; an add waits for the socket", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    room.sendHearts(3);
    room.sendActivity({ product_id: "1", product_name: "Cap", variant_label: "Black" });
    lastSocket().open();
    room.sendHearts(40);
    room.sendHearts(0);
    expect(lastSocket().frames()).toEqual([
      { type: "activity", kind: "cart_add", product_id: "1", product_name: "Cap", variant_label: "Black" },
      { type: "heart", count: 20 },
    ]);
    room.close();
  });

  test("hearts say which reactions they were: count is their sum, trimmed to what the room takes", async () => {
    const room = makeRoom();
    room.connect();
    await flush();
    lastSocket().open();
    room.sendHearts(3, { "🔥": 2, reaction5: 1 });
    room.sendHearts(30, { "❤️": 25, "😍": 5 });
    room.sendHearts(2, { "a key far too long": 2 });
    expect(lastSocket().frames()).toEqual([
      { type: "heart", count: 3, reactions: { "🔥": 2, reaction5: 1 } },
      { type: "heart", count: 20, reactions: { "❤️": 20 } },
      { type: "heart", count: 2 },
    ]);
    room.close();
  });
});
