// sdkMock:fixture-code:7c41e9
// The boot set's empty states (workspace specs/fixture-layer.md decision 1, slice DEL-3529): the calls a cold start makes
// to families whose fakes land later answer "nothing here" — no live show, no shoppable feeds, no notification sent —
// so the app boots to Home with zero misses. Any other call to these families is still a miss. The live fakes
// (slices 8/9) and a notification-history family replace these.
import type { Fake } from "./index";
import { parse } from "./routes";

type Answer = (path: string) => unknown | undefined;

function emptyFake(family: string, answer: Answer, onMiss: (family: string, req: Request) => never): Fake {
  return {
    reset() {},
    seed() {},
    async handle(req: Request) {
      const path = parse(req.url)?.path ?? "";
      const body = req.method.toUpperCase() === "GET" ? answer(path) : undefined;
      if (body === undefined) onMiss(family, req);
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    },
  };
}

/** live-selling: the Live tab's shoppable feeds (`clips.recent`), the company's streams (`streams.list`), a PDP's
 *  featured clip (`clips.featuredForProduct`: no row ranked 1 → none; DEL-3536, the first fixtures-on flow to a PDP), and
 *  Home's clips rail (`clips.list`, the app's video collection: no clips, so no rail; DEL-3205). */
export const liveSellingBoot = (onMiss: (family: string, req: Request) => never) =>
  emptyFake("liveSelling", (path) => {
    if (path === "/widget/plugin/shoppable-feeds/app") return { data: { feeds: [] } };
    if (/^\/widget\/plugin\/video-collections\/[^/]+$/.test(path)) return { data: { items: [] } };
    if (path === "/shoppable-feeds/product/v2") return { data: [] };
    if (/^\/live-streaming\/plugin\/[^/]+$/.test(path)) return { data: [] };
    return undefined;
  }, onMiss);

/** The store's sent notifications (`fetchNotificationHistory`): none sent yet. */
export const notificationHistoryBoot = (onMiss: (family: string, req: Request) => never) =>
  emptyFake("notificationHistory", (path) => (/^\/assets\/notification-history\/[^/]+\.json$/.test(path) ? [] : undefined), onMiss);
