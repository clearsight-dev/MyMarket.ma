import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";

import { resetPreRecordedRegistry, toPreRecordedShow, type PreRecordedShow } from "@/core/services/preRecorded";
import { resetServerClock } from "@/core/services/preRecorded/serverClock";
import { resetTestPreRecordedApi, setTestCommentsTicket, setTestPreRecordedRecord, testTicketNames } from "@/test/stand-ins/preRecordedApi";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";

import { usePreRecordedPlayback } from "./usePreRecordedPlayback";
import { usePreRecordedRoom } from "./usePreRecordedRoom";
import { usePreRecordedShow } from "./usePreRecordedShow";

// The SDK pieces the room reads: this phone's viewer id and how long hearts and chips stay.
jest.mock("@tiledev/sdk-apptile-live-selling", () => ({
  liveSelling: { viewer: { id: async () => "me" } },
  REACTION_MS: 4_000,
  CART_CARD_MS: 5_000,
  ...jest.requireActual<object>("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/avatars"),
}));

const START_MS = Date.UTC(2026, 11, 2, 12, 0, 0);
const RECORD = {
  streaming_id: "show-1",
  streaming_name: "Autumn edit",
  streaming_status: 2,
  broadcast_mode: "pre_recorded",
  start_time_unix: START_MS / 1000,
  pre_recorded: { playback_url: "https://live.apptile.io/guid/playlist.m3u8", duration_ms: 600_000, video_status: "ready" },
  comments: { ws_url: "wss://comments.apptile.io/rooms/show-1/ws" },
  product_info: [
    { product_id: "11", sell_id: "201" },
    { product_id: "22", sell_id: "202" },
  ],
  meta: {
    viewMultiplier: 2,
    product_schedule: [
      { product_id: "11", start_time: 0, end_time: 60_000 },
      { product_id: "22", start_time: 60_000, end_time: 120_000 },
    ],
  },
};
const SHOW = toPreRecordedShow(RECORD) as PreRecordedShow;

const flush = () => act(async () => undefined);

beforeEach(() => {
  resetPreRecordedRegistry();
  resetTestPreRecordedApi();
  resetServerClock();
});

describe("usePreRecordedShow", () => {
  test("the pre-recorded show the record names", async () => {
    setTestPreRecordedRecord("show-1", RECORD);
    const { result } = await renderHook(() => usePreRecordedShow("show-1"));
    await flush();
    expect(result.current).toEqual({ state: "preRecorded", show: SHOW });
  });

  test("a Zego show's record, or a read that fails, plays the old way", async () => {
    setTestPreRecordedRecord("zego", { ...RECORD, streaming_id: "zego", broadcast_mode: undefined });
    setTestPreRecordedRecord("offline", new Error("offline"));
    const zego = await renderHook(() => usePreRecordedShow("zego"));
    const offline = await renderHook(() => usePreRecordedShow("offline"));
    await flush();
    expect(zego.result.current.state).toBe("other");
    expect(offline.result.current.state).toBe("other");
  });

  test("a show read before answers at once", async () => {
    setTestPreRecordedRecord("show-1", RECORD);
    await renderHook(() => usePreRecordedShow("show-1"));
    await flush();
    const again = await renderHook(() => usePreRecordedShow("show-1"));
    expect(again.result.current.state).toBe("preRecorded");
  });
});

describe("usePreRecordedPlayback", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  const at = (ms: number) => jest.setSystemTime(new Date(START_MS + ms));
  const playerOf = (result: { current: { player: unknown } }) => result.current.player as unknown as TestVideoPlayer & { playbackRate: number };

  test("on air: straight to the moment everyone is at, and the schedule's product", async () => {
    at(90_000);
    const { result } = await renderHook(() => usePreRecordedPlayback(SHOW, { active: true, muted: false }));
    const player = playerOf(result);
    expect(result.current.phase).toBe("live");
    expect(player.playing).toBe(true);
    expect(player.currentTime).toBe(90);
    expect(result.current.scheduledProductId).toBe("22");
    expect(result.current.status).toBe("connecting");
    await act(async () => player.emit("playingChange", { isPlaying: true }));
    expect(result.current.status).toBe("playing");
  });

  /** Runs the once-a-second check as the server's clock reads `ms` into the show. */
  const tickAt = async (ms: number) => {
    at(ms - 1_000);
    await act(async () => jest.advanceTimersByTime(1_000));
  };

  test("behind by a second: played faster until caught up; by more than 3 s: a seek", async () => {
    at(10_000);
    const { result } = await renderHook(() => usePreRecordedPlayback(SHOW, { active: true, muted: false }));
    const player = playerOf(result);
    // The video didn't move for a second (buffering): a second behind, played 5% faster.
    await tickAt(11_000);
    expect(player.playbackRate).toBe(1.05);
    // Caught up: back to normal.
    player.currentTime = 12;
    await tickAt(12_000);
    expect(player.playbackRate).toBe(1);
    // Way behind and the moment not loaded: plays on, as a seek would have to load it first.
    await tickAt(20_000);
    expect(player.currentTime).toBe(12);
    // Loaded: a seek to the moment.
    player.bufferedPosition = 30;
    await tickAt(21_000);
    expect(player.currentTime).toBe(21);
  });

  test("buffering after the start: waited out, with no seek that would start the loading again", async () => {
    at(10_000);
    const { result } = await renderHook(() => usePreRecordedPlayback(SHOW, { active: true, muted: false }));
    const player = playerOf(result);
    expect(player.currentTime).toBe(10);
    player.playing = false;
    await tickAt(14_000);
    expect(player.currentTime).toBe(10);
    expect(player.playing).toBe(true);
  });

  test("not on show: paused; back: at the moment everyone is at now", async () => {
    at(10_000);
    let active = true;
    const { result, rerender } = await renderHook(() => usePreRecordedPlayback(SHOW, { active, muted: false }));
    const player = playerOf(result);
    active = false;
    await rerender({});
    expect(player.playing).toBe(false);
    at(70_000);
    active = true;
    await rerender({});
    expect(player.playing).toBe(true);
    expect(player.currentTime).toBe(70);
  });

  test("before the start, waiting; after its length, ended; the sound follows the header", async () => {
    at(-5_000);
    let muted = false;
    const before = await renderHook(() => usePreRecordedPlayback(SHOW, { active: true, muted }));
    expect(before.result.current.status).toBe("waitingForHost");
    expect(playerOf(before.result).playing).toBe(false);
    muted = true;
    await before.rerender({});
    expect(playerOf(before.result).muted).toBe(true);
    at(600_000);
    await act(async () => jest.advanceTimersByTime(1_000));
    expect(before.result.current.status).toBe("ended");
    expect(playerOf(before.result).playing).toBe(false);
  });

  test("ended early by the brand (the room says so): stopped at once, mid-video, with the ended cover", async () => {
    at(90_000);
    let ended = false;
    const { result, rerender } = await renderHook(() => usePreRecordedPlayback(SHOW, { active: true, muted: false, ended }));
    const player = playerOf(result);
    expect(player.playing).toBe(true);
    ended = true;
    await rerender({});
    expect(player.playing).toBe(false);
    expect(result.current.phase).toBe("ended");
    expect(result.current.status).toBe("ended");
    // And it stays stopped: the clock alone would still say the video has minutes to go.
    await act(async () => jest.advanceTimersByTime(3_000));
    expect(player.playing).toBe(false);
  });
});

/** The room's socket, as the test drives it. */
class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  sent: string[] = [];
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.({});
  }
  receive(frame: unknown) {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
  frames() {
    return this.sent.filter((data) => data !== "ping").map((data) => JSON.parse(data));
  }
}

describe("usePreRecordedRoom", () => {
  const realWebSocket = global.WebSocket;
  beforeEach(() => {
    FakeSocket.all = [];
    global.WebSocket = FakeSocket as unknown as typeof WebSocket;
    setTestCommentsTicket({ token: "t1", expiresAt: Date.now() + 6 * 3_600_000, wsUrl: null });
  });
  afterEach(() => {
    global.WebSocket = realWebSocket;
  });

  /** The tray: the shared heart and fire, and a reaction that is only a picture (slot 5). */
  const CHOICES = [
    { id: "reaction1", emoji: "❤️", reactionUrl: "https://cdn/heart.png" },
    { id: "reaction2", emoji: "🔥", reactionUrl: "https://cdn/fire.png" },
    { id: "reaction5", emoji: "", reactionUrl: "https://cdn/star.png" },
  ];

  async function joined(viewerName: string | null = "Riley Remote") {
    const hook = await renderHook((props: { viewerName: string | null }) =>
      usePreRecordedRoom({ show: SHOW, enabled: true, viewerName: props.viewerName, reactionChoices: CHOICES }),
      { initialProps: { viewerName } }
    );
    await flush();
    const socket = FakeSocket.all[FakeSocket.all.length - 1];
    await act(async () => socket.open());
    return { ...hook, socket };
  }

  test("the chat: the room's comments, this phone's own marked, and the viewer count times the multiplier", async () => {
    const { result, socket } = await joined();
    expect(socket.url).toBe("wss://comments.apptile.io/rooms/show-1/ws?token=t1");
    await act(async () =>
      socket.receive({
        type: "hello",
        last_seq: 2,
        reset: true,
        events: [
          { seq: 1, type: "comment", id: "a", uid: "v:other", name: "Angie Cole", text: "hi", role: "viewer", ts: 1 },
          { seq: 2, type: "comment", id: "b", uid: "v:me", name: "Riley Remote", text: "hello", role: "viewer", ts: 2 },
        ],
        pinned: { id: "a", uid: "h:1", name: "Host", text: "Welcome", role: "host", ts: 1 },
        viewers: 3,
        hearts_total: 0,
        activity: [],
      })
    );
    expect(result.current.comments).toEqual([
      { id: "a", text: "hi", userName: "Angie Cole", source: "USER", isOwn: false },
      { id: "b", text: "hello", userName: "Riley Remote", source: "USER", isOwn: true },
    ]);
    expect(result.current.pinnedComment).toEqual({ id: "a", text: "Welcome" });
    expect(result.current.viewerCount).toBe(6);
  });

  test("a photo staff removed leaves the comments already shown, and the shopper's next one", async () => {
    const { result, socket } = await joined();
    const pic = "1/9/abcd1234";
    const line = (seq: number, id: string) => ({ seq, type: "comment", id, uid: "v:other", name: "Angie Cole", text: "hi", role: "viewer", ts: seq, pic });
    await act(async () => socket.receive({ type: "hello", last_seq: 1, reset: true, events: [line(1, "a")] }));
    expect(result.current.comments[0].avatarUrl).toContain("/profileImages/9/abcd1234/");
    await act(async () => socket.receive({ type: "events", last_seq: 3, items: [{ seq: 2, type: "photo_removed", pic, ts: 2 }, line(3, "b")] }));
    expect(result.current.comments.map((comment) => [comment.id, comment.avatarUrl])).toEqual([["a", undefined], ["b", undefined]]);
  });

  test("a comment settles once the room sends it back", async () => {
    const { result, socket } = await joined();
    let landed: boolean | null = null;
    await act(async () => {
      void result.current.sendComment("so pretty").then((value) => (landed = value));
    });
    const [frame] = socket.frames();
    expect(frame).toMatchObject({ type: "comment", text: "so pretty" });
    await act(async () =>
      socket.receive({
        type: "events",
        last_seq: 1,
        items: [{ seq: 1, type: "comment", id: "c", uid: "v:me", name: "Riley Remote", text: "so pretty", client_id: frame.client_id, ts: 3 }],
      })
    );
    await flush();
    expect(landed).toBe(true);
    expect(result.current.comments.map((comment) => comment.id)).toEqual(["c"]);
  });

  const pictures = (result: { current: { reactions: { reactionUrl: string }[] } }) =>
    result.current.reactions.map((reaction) => reaction.reactionUrl);
  /** The first tap goes on the next turn of the clock (the batcher's timer). */
  const batcherTurn = () => act(async () => new Promise((resolve) => setTimeout(resolve, 10)));

  test("a tap rises here and goes to the room as its own reaction; an older room's hearts rise in the first", async () => {
    const { result, socket } = await joined();
    await act(async () => result.current.react("https://cdn/fire.png"));
    expect(pictures(result)).toEqual(["https://cdn/fire.png"]);
    await batcherTurn();
    expect(socket.frames()).toContainEqual({ type: "heart", count: 1, reactions: { "🔥": 1 } });
    // An older room says how many, not which: in the first reaction, as before.
    await act(async () => socket.receive({ type: "live", hearts: { count: 2, total: 9 } }));
    expect(pictures(result).slice(1)).toEqual(["https://cdn/heart.png", "https://cdn/heart.png"]);
  });

  test("a reaction that is only a picture goes to the room by its slot id", async () => {
    const { result, socket } = await joined();
    await act(async () => result.current.react("https://cdn/star.png"));
    await batcherTurn();
    expect(socket.frames()).toContainEqual({ type: "heart", count: 1, reactions: { reaction5: 1 } });
  });

  test("others' reactions rise each in its own picture; one this tray doesn't offer, in the first", async () => {
    const { result, socket } = await joined();
    await act(async () =>
      socket.receive({
        type: "live",
        hearts: { count: 4, total: 20 },
        reactions: { counts: { "🔥": 2, reaction5: 1, "🦄": 1 }, totals: { "🔥": 12, reaction5: 3, "🦄": 5 } },
      })
    );
    expect(pictures(result)).toEqual(["https://cdn/fire.png", "https://cdn/star.png", "https://cdn/heart.png", "https://cdn/fire.png"]);
    expect(result.current.reactions.every((reaction) => reaction.userName === "")).toBe(true);
  });

  test("adds: others' as chips under their full chat name with the lot, this phone's at once", async () => {
    const { result, socket } = await joined();
    await act(async () =>
      socket.receive({
        type: "live",
        activity: [{ id: "x1", kind: "cart_add", uid: "v:other", name: "Angie Cole", product_id: "22", product_name: "Cap", ts: 5 }],
      })
    );
    expect(result.current.cartChips).toEqual([{ id: "ax1", name: "Angie Cole", productTitle: "Cap", lotNumber: "202" }]);
    await act(async () => result.current.announce({ product_id: "11", product_name: "Jacket", variant_label: "M" }));
    expect(result.current.cartChips[1]).toMatchObject({ name: "Riley Remote", productTitle: "Jacket", lotNumber: "201" });
    expect(socket.frames()).toContainEqual({ type: "activity", kind: "cart_add", product_id: "11", product_name: "Jacket", variant_label: "M" });
  });

  test("a new name: a new ticket and a new socket", async () => {
    const { rerender } = await joined(null);
    expect(FakeSocket.all).toHaveLength(1);
    await rerender({ viewerName: "Riley Remote" });
    await flush();
    expect(FakeSocket.all).toHaveLength(2);
  });

  test("a name just saved goes straight to the room: the comment that waited for it goes under it", async () => {
    const { result, socket, rerender } = await joined(null);
    // As the comment box does: the name's save resolves, then the waiting comment is sent, before the
    // session's new name has come down to the hook.
    await act(async () => {
      result.current.rename("Morgan Sim");
      void result.current.sendComment("hello");
    });
    expect(socket.frames()).toEqual([]);
    await flush();
    expect(testTicketNames()).toEqual(["", "Morgan Sim"]);
    const underNewName = FakeSocket.all[FakeSocket.all.length - 1];
    expect(underNewName).not.toBe(socket);
    await act(async () => underNewName.open());
    expect(underNewName.frames()).toEqual([expect.objectContaining({ type: "comment", text: "hello" })]);
    // The session's name arriving after is the same name: no second reconnect.
    await rerender({ viewerName: "Morgan Sim" });
    await flush();
    expect(FakeSocket.all).toHaveLength(2);
  });

  test("the room says the show is over", async () => {
    const { result, socket } = await joined();
    await act(async () => socket.receive({ type: "events", last_seq: 1, items: [{ seq: 1, type: "ended", ts: 1 }] }));
    expect(result.current.ended).toBe(true);
  });

  test("a comment refused because the room has ended: the show is over", async () => {
    const { result, socket } = await joined();
    await act(async () => socket.receive({ type: "error", code: "ended" }));
    expect(result.current.ended).toBe(true);
  });
});
