import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { LIVE_SELLING } from "@/config";

// The signed-in shopper's headers (sdk-shopify 0.28), none unless a test sets them.
let mockShopperHeaders: Record<string, string> = {};
jest.mock("@/core/shopper/auth", () => ({ shopperAuthHeaders: async () => mockShopperHeaders }));

import { resetTestPreRecordedApi, setTestPreRecordedRecord } from "@/test/stand-ins/preRecordedApi";

import {
  createHeartBatcher,
  mergeActivity,
  cartActivityPayload,
  clampHeartCount,
  heartPayload,
  heartsToAnimate,
  reactionKeyForUrl,
  reactionKeyOf,
  reactionsToDraw,
  roomReactionsOf,
  variantLabelOf,
  type ActivityItem,
} from "./liveData";
import { announcePreRecordedAdd, cartActivityOf, checkShow, knownShow, resetPreRecordedRegistry, setWatchedRoom } from "./registry";
import { activeSegmentAt, bareProductId, productTimeline } from "./schedule";
import { offsetFromSample, resetServerClock, serverNow, syncServerClock } from "./serverClock";
import { isPreRecordedRecord, toPreRecordedShow } from "./show";
import { canSeekTo, driftAction, expectedPositionS, preRecordedPhase } from "./sync";

/** A pre-recorded show's record as the gateway hands it to viewers (apptile-live-selling §2). */
const RECORD = {
  streaming_id: "mpl14ch7su",
  room_id: "room-1",
  streaming_name: "Autumn edit",
  streaming_thumbnail: "https://cdn.example/poster.jpg",
  streaming_status: 2,
  broadcast_mode: "pre_recorded",
  start_time_unix: 1_800_000_000,
  actual_start_time_unix: 1_800_000_000,
  pre_recorded: {
    bunny_video_id: "guid",
    playback_url: "https://live.apptile.io/guid/playlist.m3u8",
    duration_ms: 600_000,
    video_status: "ready",
  },
  comments: { ws_url: "wss://comments.apptile.io/rooms/mpl14ch7su/ws", feed_url: "https://comments.apptile.io/rooms/mpl14ch7su/feed" },
  product_info: [
    { product_id: "8059474968891", sell_id: "262", product_name: "Jacket" },
    { store_product_id: "gid://shopify/Product/8059434303803", sell_id: 231 },
    { product_id: "8059474968891" },
  ],
  product_segments: [],
  meta: {
    viewMultiplier: 3,
    product_schedule: [
      { product_id: "8059434303803", start_time: 30_000, end_time: 90_000 },
      { product_id: "8059474968891", start_time: 0, end_time: 30_000 },
      { product_id: "bad", start_time: 50, end_time: 10 },
    ],
  },
};

describe("the server's clock", () => {
  beforeEach(() => resetServerClock());

  test("the offset is the server's time against the midpoint of the round trip", () => {
    expect(offsetFromSample(10_500, 1_000, 2_000)).toBe(9_000);
  });

  test("the tightest round trip wins; a looser one within 100 ms still updates; nonsense is ignored", () => {
    jest.spyOn(Date, "now").mockReturnValue(5_000);
    syncServerClock(20_000, 1_000, 1_400); // rtt 400: offset 18 800
    expect(serverNow()).toBe(23_800);
    syncServerClock(30_000, 2_000, 3_000); // rtt 1 000: looser by far, ignored
    expect(serverNow()).toBe(23_800);
    syncServerClock(21_000, 2_000, 2_450); // rtt 450: within the slack, taken
    expect(serverNow()).toBe(5_000 + 21_000 - 2_225);
    syncServerClock("soon", 0, 0);
    syncServerClock(-1, 0, 0);
    expect(serverNow()).toBe(5_000 + 21_000 - 2_225);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
});

describe("keeping to the shared timeline", () => {
  test("under half a second is left alone; up to 3 s is played faster or slower; beyond, a seek", () => {
    expect(driftAction(0.3, false)).toEqual({ kind: "none" });
    expect(driftAction(-1.2, false)).toEqual({ kind: "rate", rate: 1.05 });
    expect(driftAction(2, false)).toEqual({ kind: "rate", rate: 0.95 });
    expect(driftAction(-4, false)).toEqual({ kind: "seek" });
  });

  test("a correction under way runs on until within a quarter second", () => {
    expect(driftAction(-0.4, true)).toEqual({ kind: "rate", rate: 1.05 });
    expect(driftAction(0.1, true)).toEqual({ kind: "settle" });
  });

  test("too far behind to seek to yet: plays on at normal speed", () => {
    expect(driftAction(-25, true, false)).toEqual({ kind: "settle" });
  });

  test("a seek is worth it once the moment has loaded, or when very far behind", () => {
    expect(canSeekTo(100, 80, 95)).toBe(false);
    expect(canSeekTo(100, 80, 101)).toBe(true);
    expect(canSeekTo(100, 30, 45)).toBe(true);
  });

  test("everyone is at the server's time since the start", () => {
    expect(expectedPositionS(1_000_090_500, 1_000_000_000)).toBe(90.5);
  });

  test("the phase: the clock decides, except a show ended early", () => {
    expect(preRecordedPhase(10_000, 5_000, 9_999, 1)).toBe("upcoming");
    expect(preRecordedPhase(10_000, 5_000, 10_000, 1)).toBe("live");
    expect(preRecordedPhase(10_000, 5_000, 14_999, 2)).toBe("live");
    expect(preRecordedPhase(10_000, 5_000, 15_000, 2)).toBe("ended");
    expect(preRecordedPhase(10_000, 5_000, 12_000, 3)).toBe("ended");
    // A length not known yet never ends it by the clock.
    expect(preRecordedPhase(10_000, 0, 99_000, 2)).toBe("live");
  });
});

describe("the product on screen", () => {
  test("the merchant's schedule, in start order, without segments that can't be placed", () => {
    const timeline = productTimeline(RECORD.meta, RECORD.product_segments);
    expect(timeline).toEqual([
      { productId: "8059474968891", startMs: 0, endMs: 30_000 },
      { productId: "8059434303803", startMs: 30_000, endMs: 90_000 },
    ]);
    expect(activeSegmentAt(timeline, 0)?.productId).toBe("8059474968891");
    expect(activeSegmentAt(timeline, 30_000)?.productId).toBe("8059434303803");
    expect(activeSegmentAt(timeline, 90_000)).toBeNull();
  });

  test("no schedule: the record's segments that have both ends", () => {
    const segments = [
      { product_id: "gid://shopify/Product/42", start_time: 5_000, end_time: 9_000 },
      { product_id: "7", start_time: 1_000, sequence: 1 },
    ];
    expect(productTimeline({}, segments)).toEqual([{ productId: "42", startMs: 5_000, endMs: 9_000 }]);
    expect(productTimeline(null, null)).toEqual([]);
  });

  test("a product's id as one spelling", () => {
    expect(bareProductId("gid://shopify/Product/123")).toBe("123");
    expect(bareProductId(" 123 ")).toBe("123");
    expect(bareProductId(123)).toBe("123");
    expect(bareProductId(null)).toBe("");
  });
});

describe("the record", () => {
  test("a pre-recorded show's fields, read off the gateway's record", () => {
    const show = toPreRecordedShow(RECORD);
    expect(show).toEqual({
      streamingId: "mpl14ch7su",
      title: "Autumn edit",
      posterUrl: "https://cdn.example/poster.jpg",
      status: 2,
      startMs: 1_800_000_000_000,
      durationMs: 600_000,
      playbackUrl: "https://live.apptile.io/guid/playlist.m3u8",
      videoReady: true,
      wsUrl: "wss://comments.apptile.io/rooms/mpl14ch7su/ws",
      productIds: ["8059474968891", "8059434303803"],
      lotNumbers: { "8059474968891": "262", "8059434303803": "231" },
      schedule: productTimeline(RECORD.meta, []),
      viewerMultiplier: 3,
      replayFeedId: null,
    });
  });

  test("a Zego show's record, or one with no video to play, is no pre-recorded show", () => {
    expect(isPreRecordedRecord({ ...RECORD, broadcast_mode: undefined })).toBe(false);
    expect(toPreRecordedShow({ ...RECORD, broadcast_mode: "live" })).toBeNull();
    expect(toPreRecordedShow({ ...RECORD, pre_recorded: { playback_url: "http://insecure/x.m3u8" } })).toBeNull();
    expect(toPreRecordedShow({ ...RECORD, start_time_unix: null, actual_start_time_unix: null })).toBeNull();
    expect(toPreRecordedShow(null)).toBeNull();
  });

  test("a video still encoding is known, not ready", () => {
    const show = toPreRecordedShow({ ...RECORD, pre_recorded: { ...RECORD.pre_recorded, video_status: "processing" } });
    expect(show?.videoReady).toBe(false);
  });
});

describe("live data", () => {
  const item = (id: string, uid: string, ts: number): ActivityItem => ({
    id,
    kind: "cart_add",
    uid,
    name: "Angie Cole",
    product_id: "1",
    product_name: "Cap",
    ts,
  });

  test("activity: valid adds only, not this phone's own, no repeats, oldest first; hello replaces", () => {
    const first = mergeActivity([], [item("b", "v:x", 2), item("a", "v:x", 1), item("own", "v:me", 3), { kind: "nope" }], "me", false);
    expect(first.map((i) => i.id)).toEqual(["a", "b"]);
    expect(mergeActivity(first, [item("a", "v:x", 1)], "me", false)).toEqual(first);
    expect(mergeActivity(first, [], "me", false)).toBe(first);
    expect(mergeActivity(first, [item("c", "v:y", 4)], "me", true).map((i) => i.id)).toEqual(["c"]);
  });

  test("what the room is told: trimmed, and nothing without a product", () => {
    expect(cartActivityPayload({ product_id: "1", product_name: "  Cap ", variant_label: " " })).toEqual({ product_id: "1", product_name: "Cap" });
    expect(cartActivityPayload({ product_id: "", product_name: "Cap" })).toBeNull();
    expect(variantLabelOf("Default Title")).toBeUndefined();
    expect(variantLabelOf("Indigo / M")).toBe("Indigo / M");
    expect(cartActivityOf({ id: "gid://shopify/Product/9", title: "Cap" }, { title: "Black" })).toEqual({
      product_id: "9",
      product_name: "Cap",
      variant_label: "Black",
    });
  });

  test("hearts: 0 to 20 a message, at most 10 drawn a frame", () => {
    expect(clampHeartCount(25)).toBe(20);
    expect(clampHeartCount(-2)).toBe(0);
    expect(heartsToAnimate(14)).toBe(10);
  });

  /** A batcher on a clock the test moves (`at`): `sent` is each message, as [count, reactions]. */
  function batcherOnAClock() {
    let clock = 0;
    const timers: { run: () => void; at: number }[] = [];
    const sent: [number, Record<string, number>][] = [];
    const batcher = createHeartBatcher((count, reactions) => sent.push([count, reactions]), {
      now: () => clock,
      setTimer: (run, ms) => timers.push({ run, at: clock + ms }),
      clearTimer: () => undefined,
    });
    const at = (ms: number) => {
      clock = ms;
      while (timers.length && timers[0].at <= clock) timers.shift()?.run();
    };
    return { batcher, sent, at };
  }

  test("taps go at most every 500 ms, the first at once, past 20 in the next message", () => {
    const { batcher, sent, at } = batcherOnAClock();
    batcher.tap("❤️");
    at(0);
    expect(sent).toEqual([[1, { "❤️": 1 }]]);
    batcher.tap("❤️", 25);
    at(0);
    expect(sent).toHaveLength(1);
    at(500);
    expect(sent[1]).toEqual([20, { "❤️": 20 }]);
    at(1_000);
    expect(sent[2]).toEqual([5, { "❤️": 5 }]);
  });

  test("a message says which reactions its taps were, in the order first tapped, and counts their sum", () => {
    const { batcher, sent, at } = batcherOnAClock();
    batcher.tap("🔥");
    at(0);
    batcher.tap("😍");
    batcher.tap("🔥", 2);
    batcher.tap("reaction5");
    at(500);
    expect(sent).toEqual([
      [1, { "🔥": 1 }],
      [4, { "😍": 1, "🔥": 2, reaction5: 1 }],
    ]);
    expect(Object.keys(sent[1][1])).toEqual(["😍", "🔥", "reaction5"]);
    // Past 20 in all, or past 8 reactions: the rest go in the next message.
    batcher.tap("🔥", 18);
    batcher.tap("❤️", 4);
    at(1_000);
    expect(sent[2]).toEqual([20, { "🔥": 18, "❤️": 2 }]);
    "abcdefghij".split("").forEach((key) => batcher.tap(key));
    at(1_500);
    expect(sent[3]).toEqual([9, { "❤️": 2, a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1 }]);
    at(2_000);
    expect(sent[4]).toEqual([3, { h: 1, i: 1, j: 1 }]);
    // Nothing for no taps, and nothing after dispose.
    batcher.tap("🔥", 0);
    batcher.tap("", 1);
    at(2_500);
    batcher.tap("🔥");
    batcher.dispose();
    at(5_000);
    expect(sent).toHaveLength(5);
  });

  const HEART = "https://cdn/heart.png";
  const FIRE = "https://cdn/fire.png";
  const EYES = "https://cdn/eyes.png";
  const STAR = "https://cdn/star.png";
  /** A tray with a picture-only reaction (slot 5). */
  const CHOICES = [
    { id: "reaction1", emoji: "❤️", reactionUrl: HEART },
    { id: "reaction2", emoji: "🔥", reactionUrl: FIRE },
    { id: "reaction3", emoji: "😍", reactionUrl: EYES },
    { id: "reaction5", emoji: "", reactionUrl: STAR },
  ];

  test("a reaction's key: its emoji; its slot id when it has none, or one too long to be a key", () => {
    expect(reactionKeyOf({ id: "reaction2", emoji: " 🔥 ", reactionUrl: FIRE })).toBe("🔥");
    expect(reactionKeyOf({ id: "reaction5", emoji: "", reactionUrl: STAR })).toBe("reaction5");
    expect(reactionKeyOf({ id: "reaction5", reactionUrl: STAR })).toBe("reaction5");
    // A family is 11 UTF-16 units: a key. Words in the emoji's place (17) aren't.
    expect(reactionKeyOf({ id: "reaction4", emoji: "👨‍👩‍👧‍👦", reactionUrl: STAR })).toBe("👨‍👩‍👧‍👦");
    expect(reactionKeyOf({ id: "reaction6", emoji: "Love it so much!!", reactionUrl: STAR })).toBe("reaction6");
    // A tap, by the picture the tray hands over: that reaction's; a picture not offered, the first one's.
    expect(reactionKeyForUrl(CHOICES, FIRE)).toBe("🔥");
    expect(reactionKeyForUrl(CHOICES, STAR)).toBe("reaction5");
    expect(reactionKeyForUrl(CHOICES, "https://cdn/other.png")).toBe("❤️");
    expect(reactionKeyForUrl([], FIRE)).toBe("❤️");
  });

  test("a heart message: up to 8 reactions, 1 to 20 in all, count their sum; without, the count alone", () => {
    expect(heartPayload(3, { "🔥": 2, "❤️": 1 })).toEqual({ count: 3, reactions: { "🔥": 2, "❤️": 1 } });
    expect(heartPayload(99, { "🔥": 15, "❤️": 9 })).toEqual({ count: 20, reactions: { "🔥": 15, "❤️": 5 } });
    expect(heartPayload(4, { "": 1, "this is far too long": 1, "😍": 0, "🤯": 2.7 })).toEqual({ count: 2, reactions: { "🤯": 2 } });
    const nine = Object.fromEntries("abcdefghi".split("").map((key) => [key, 1]));
    expect(heartPayload(9, nine)).toEqual({ count: 8, reactions: Object.fromEntries("abcdefgh".split("").map((key) => [key, 1])) });
    expect(heartPayload(5)).toEqual({ count: 5 });
    expect(heartPayload(25, { "": 3 })).toEqual({ count: 20 });
    expect(heartPayload(0)).toBeNull();
  });

  test("a live frame's reactions: whole counts and totals; none from a room that doesn't say", () => {
    expect(roomReactionsOf({ counts: { "🔥": 2, "❤️": 0, x: "3", y: 1.5 }, totals: { "🔥": 10, "❤️": 4 } })).toEqual({
      counts: { "🔥": 2, y: 1 },
      totals: { "🔥": 10, "❤️": 4 },
    });
    expect(roomReactionsOf({ counts: {} })).toEqual({ counts: {}, totals: {} });
    expect(roomReactionsOf(undefined)).toBeNull();
    expect(roomReactionsOf(null)).toBeNull();
    expect(roomReactionsOf({ totals: { "🔥": 1 } })).toBeNull();
    expect(roomReactionsOf({ counts: [1, 2] })).toBeNull();
  });

  test("others' reactions: each in its own picture, mixed; unknown and unnamed in the first's; 10 at most", () => {
    // Named: each in its own picture (the picture-only one by its slot id), a round of each at a time.
    expect(reactionsToDraw(CHOICES, 4, { "🔥": 2, "😍": 1, reaction5: 1 })).toEqual([FIRE, EYES, STAR, FIRE]);
    // One this tray doesn't offer, in the first's; the web's ❤ (no variation selector) is this tray's ❤️.
    expect(reactionsToDraw(CHOICES, 2, { "🦄": 1, "❤": 1 })).toEqual([HEART, HEART]);
    // Hearts the room counts but doesn't name (an older app's): in the first's.
    expect(reactionsToDraw(CHOICES, 3, { "🔥": 1 })).toEqual([FIRE, HEART, HEART]);
    // An older room names none: all in the first's, 10 at most, as before.
    expect(reactionsToDraw(CHOICES, 14)).toEqual(Array(10).fill(HEART));
    expect(reactionsToDraw(CHOICES, 0, {})).toEqual([]);
    // A busy frame: 10 in all, every kind shown, the rest by how many each had.
    const busy = reactionsToDraw(CHOICES, 52, { "🔥": 40, "😍": 10, reaction5: 1, "❤️": 1 });
    const tally = (urls: string[]) => urls.reduce<Record<string, number>>((all, url) => ({ ...all, [url]: (all[url] ?? 0) + 1 }), {});
    expect(tally(busy)).toEqual({ [FIRE]: 6, [EYES]: 2, [STAR]: 1, [HEART]: 1 });
    expect(busy.slice(0, 4)).toEqual([FIRE, EYES, STAR, HEART]);
    // No reactions offered: nothing to draw them in.
    expect(reactionsToDraw([], 3, { "🔥": 3 })).toEqual([]);
  });
});

describe("the registry", () => {
  beforeEach(() => {
    resetPreRecordedRegistry();
    resetTestPreRecordedApi();
  });

  test("a show is read once; a show that isn't pre-recorded is never read again", async () => {
    setTestPreRecordedRecord("mpl14ch7su", RECORD);
    expect(knownShow("mpl14ch7su")).toBeUndefined();
    const show = await checkShow("mpl14ch7su");
    expect(show?.streamingId).toBe("mpl14ch7su");
    expect(knownShow("mpl14ch7su")).toBe(show);

    setTestPreRecordedRecord("zego-1", { ...RECORD, streaming_id: "zego-1", broadcast_mode: undefined });
    expect(await checkShow("zego-1")).toBeNull();
    setTestPreRecordedRecord("zego-1", { ...RECORD, streaming_id: "zego-1" });
    expect(await checkShow("zego-1", 0)).toBeNull();
  });

  test("a failed read throws when nothing is known, and keeps what is", async () => {
    setTestPreRecordedRecord("x", new Error("offline"));
    await expect(checkShow("x")).rejects.toThrow("offline");
    setTestPreRecordedRecord("y", RECORD);
    const kept = await checkShow("y");
    setTestPreRecordedRecord("y", new Error("offline"));
    expect(await checkShow("y", 0)).toBe(kept);
  });

  test("an add with a live show's credit reaches that show's room, and no other", () => {
    const announce = jest.fn();
    const release = setWatchedRoom({ streamingId: "mpl14ch7su", announce });
    const cap = { id: "gid://shopify/Product/8059434303803", title: "Cap" };
    announcePreRecordedAdd({ streamType: "live-stream", streamId: "mpl14ch7su" }, cap, { title: "Indigo" });
    announcePreRecordedAdd({ streamType: "live-stream", streamId: "other" }, cap, null);
    announcePreRecordedAdd({ streamType: "replay", streamId: "mpl14ch7su" }, cap, null);
    announcePreRecordedAdd(undefined, cap, null);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith({ product_id: "8059434303803", product_name: "Cap", variant_label: "Indigo" });
    release();
    announcePreRecordedAdd({ streamType: "live-stream", streamId: "mpl14ch7su" }, cap, null);
    expect(announce).toHaveBeenCalledTimes(1);
  });
});

describe("the gateway calls", () => {
  const actual = jest.requireActual<typeof import("./api")>("./api");
  const realFetch = global.fetch;
  let calls: { url: string; init: RequestInit }[];

  beforeEach(() => {
    resetServerClock();
    calls = [];
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  const answer = (status: number, body: unknown) => {
    global.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return { ok: status < 400, status, json: async () => body } as Response;
    }) as typeof fetch;
  };

  test("the record is asked as the SDK asks, and its server time sets the clock", async () => {
    answer(200, { server_time_ms: 1_900_000_000_000, data: RECORD });
    const show = await actual.readPreRecordedShow("mpl14ch7su");
    expect(show?.playbackUrl).toBe(RECORD.pre_recorded.playback_url);
    expect(calls[0].url).toBe(`${LIVE_SELLING.apiUrl}/live-streaming/plugin/stream-info/mpl14ch7su`);
    // The app's own live-selling company (app.json), so the test holds in every app made from this one.
    expect((calls[0].init.headers as Record<string, string>)["x-company-id"]).toBe(LIVE_SELLING.companyId);
    expect(Math.abs(serverNow() - 1_900_000_000_000)).toBeLessThan(1_000);
  });

  test("a ticket: the viewer and the name it comments under; a refusal throws with its status", async () => {
    answer(200, { token: "t", expires_at: 123, ws_url: "wss://comments.apptile.io/rooms/s/ws", feed_url: "x" });
    expect(await actual.fetchCommentsTicket("s", "viewer-1", "Riley")).toEqual({
      token: "t",
      expiresAt: 123,
      wsUrl: "wss://comments.apptile.io/rooms/s/ws",
    });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ streaming_id: "s", viewer_id: "viewer-1", name: "Riley" });
    answer(410, { message: "This show has ended" });
    await expect(actual.fetchCommentsTicket("s", "viewer-1", "Riley")).rejects.toMatchObject({ status: 410 });
  });

  test("a signed-in shopper's headers go with the ticket request (so it carries their photo); the gateway's own win", async () => {
    mockShopperHeaders = { "X-Shopper-Token": "shopper-token", "X-Shopper-Token-Kind": "storefront", "x-company-id": "not-this" };
    answer(200, { token: "t", expires_at: 123, ws_url: "wss://comments.apptile.io/rooms/s/ws" });
    await actual.fetchCommentsTicket("s", "viewer-1", "Riley");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["X-Shopper-Token"]).toBe("shopper-token");
    expect(headers["X-Shopper-Token-Kind"]).toBe("storefront");
    expect(headers["x-company-id"]).toBe(LIVE_SELLING.companyId);
    mockShopperHeaders = {};
  });
});
