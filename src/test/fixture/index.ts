// sdkMock, the fixture layer's `fetch` router (lifted from the fleet's fixture layer). Installed by the gated
// line in App.tsx and by the jest setup; reachable only through them, so a native release bundle carries none of it
// (an `expo export --clear` of a release bundle must not contain SDKMOCK_SENTINEL). Fails closed: nothing it is given reaches the network, ever.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Platform } from "react-native";
import { liveSellingBoot, notificationHistoryBoot } from "./boot";
import { cartHoldFake } from "./cartHold";
import { setClock } from "./clock";
import { customerAccountFake } from "./customerAccount";
import { fixtureSession, sessionKeys } from "./personas";
import { classify, parse, type Route } from "./routes";
import { storefrontFake } from "./storefront";
import { tileCreditFake } from "./tileCredit";

/** The sentinel string every fixture module carries: a release bundle that contains it carries the fixture layer. */
export const SDKMOCK_SENTINEL = "sdkMock:fixture-code:7c41e9";

export { clock, setClock } from "./clock";
export { classify };
export type { HostClass, Route } from "./routes";

/** One verified stateful fake per backend (decision 6); the families register theirs as their slices land. */
export interface Fake {
  reset(): void;
  seed(snapshot: unknown, persona?: unknown): void;
  handle(req: Request): Promise<Response>;
  /** A time-driven state on demand (decision 7, the `…/fixtures/<family>/<transition>` controls); throws on an unknown name. */
  transition?(name: string): void;
}

export interface Miss {
  class: "replay" | "deny";
  family?: string;
  method: string;
  url: string;
}

export interface Sink {
  method: string;
  url: string;
}

export interface Replay {
  family: string;
  method: string;
  url: string;
}

/** What a flow reads before step 1 (`tile eval "__sdkMock.fixtures"`), and the miss-log and sink recorders. */
export interface Recorder {
  sentinel: string;
  fixtures: "on" | "off";
  misses: Miss[];
  sinks: Sink[];
  /** Every request a fake answered, by family: what a flow counts to prove a host was or wasn't called (the `# no-replay:` header). */
  replays: Replay[];
}

const fakes: Record<string, Fake> = {};

/** Gives a `replay` family its fake. */
export function register(family: string, fake: Fake): void {
  fakes[family] = fake;
}

const holder = globalThis as { __sdkMock?: Recorder; fetch: typeof fetch };
let underlying: typeof fetch | null = null;

export function recorder(): Recorder {
  return holder.__sdkMock ?? { sentinel: SDKMOCK_SENTINEL, fixtures: "off", misses: [], sinks: [], replays: [] };
}

/** Segment's CDN settings: a body its client parses (Segment reads `integrations`). */
const SEGMENT_SETTINGS = { integrations: { "Segment.io": {} }, plan: {}, edgeFunction: {} };

/** A sink's body by host and path: what keeps its client on the happy path (decision 2). Default `{}`. */
function sinkBody(host: string, path: string): unknown {
  if (/(^|\.)cdn-settings\.segment\.com$/.test(host)) return SEGMENT_SETTINGS;
  if (host === "ota.tile.dev" && path.startsWith("/api/check-update/")) return { candidates: [] }; // no update
  if (host === "ota.tile.dev" && path.startsWith("/api/update-gate/")) return { enabled: false }; // no gate
  return {};
}

/** A `replay` family's fake that has no answer for this request: a miss, as if the family had no fake. */
function unrecorded(family: string, req: Request): never {
  const bare = parse(req.url)?.bare ?? req.url.split("?")[0];
  const method = req.method.toUpperCase();
  recorder().misses.push({ class: "replay", family, method, url: bare });
  throw new TypeError(`sdkMock unrecorded: replay/${family} ${method} ${bare}`);
}

/** The families with a fake today: Storefront (seeded from the snapshot on its first request), Customer Account and
 *  tile-credit (the signed-in persona), cart-hold and the boot set. */
function registerDefaults(): void {
  register("storefront", storefrontFake());
  register("customerAccount", customerAccountFake(unrecorded));
  register("cartHold", cartHoldFake(unrecorded));
  register("tileCredit", tileCreditFake(unrecorded));
  register("liveSelling", liveSellingBoot(unrecorded));
  register("notificationHistory", notificationHistoryBoot(unrecorded));
}

function requestOf(input: RequestInfo | URL, init?: RequestInit): { url: string; method: string } {
  const url = typeof input === "string" ? input : "href" in input ? input.href : input.url;
  const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : undefined) ?? "GET").toUpperCase();
  return { url, method };
}

/** Hands one fake its snapshot and/or a persona (a harness's own, by name) without installing anything: the seam a test
 *  harness uses to let unanswered requests fall through to the fakes. Unregistered families are ignored. */
export function seedFake(family: string, snapshot: unknown, persona?: unknown): void {
  fakes[family]?.seed(snapshot, persona);
}

/** Moves one fake to a declared time-driven state (`cartHold/expire`): what a `…/fixtures/<family>/<transition>` control
 *  runs. Fails closed: a family with no fake, or a fake with no such transition, throws. */
export function transition(family: string, name: string): void {
  const fake = fakes[family];
  if (!fake?.transition) throw new TypeError(`sdkMock: no transition ${family}/${name}`);
  fake.transition(name);
}

/** A control link's family and transition: `<scheme>://fixtures/<family>/<transition>` on a device, the path
 *  `/fixtures/<family>/<transition>` on the web seat (the flow runner's `# link:`). Anything else is not a control. */
export function controlOf(url: string | null | undefined): { family: string; name: string } | null {
  const m = /(?:^|:\/\/|^\/)fixtures\/([A-Za-z]+)\/([A-Za-z]+)\/?(?:[?#]|$)/.exec(url ?? "");
  return m ? { family: m[1], name: m[2] } : null;
}

/** Runs a control link; one the fakes don't know is a miss (a flow refuses on it), never silence. */
function control(url: string | null | undefined): void {
  const at = controlOf(url);
  if (!at) return;
  try {
    transition(at.family, at.name);
  } catch {
    recorder().misses.push({ class: "deny", family: at.family, method: "LINK", url: `fixtures/${at.family}/${at.name}` });
  }
}

let unlisten: (() => void) | null = null;

/** The `…/fixtures/<family>/<transition>` controls (decision 7): the launch link and every later one on a device, the
 *  runner's history push on the web seat. The navigator ignores these links (src/navigation `filter`). */
function listenForControls(): void {
  if (Platform.OS === "web") {
    const w = globalThis as { addEventListener?: Function; removeEventListener?: Function; location?: { pathname?: string } };
    if (!w.addEventListener) return;
    const onPop = () => control(w.location?.pathname);
    w.addEventListener("popstate", onPop);
    unlisten = () => w.removeEventListener?.("popstate", onPop);
    return;
  }
  Linking.getInitialURL()
    .then(control)
    .catch(() => undefined);
  const subscription = Linking.addEventListener("url", ({ url }) => control(url));
  unlisten = () => subscription.remove();
}

/** The fetch router itself, for a harness that answers some requests itself and routes the rest here. Fails closed as `fetch` does. */
export async function handle(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return route(input, init);
}

async function route(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const { url, method } = requestOf(input, init);
  const at: Route = classify(url);
  const bare = parse(url)?.bare ?? url.split("?")[0];
  const rec = recorder();
  if (at.class === "sink") {
    rec.sinks.push({ method, url: bare });
    const at = parse(url);
    const body = sinkBody(at?.host ?? "", at?.path ?? "");
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }
  if (at.class === "config") {
    throw new TypeError(`sdkMock config refused: ${method} ${bare}`);
  }
  if (at.class === "replay") {
    const fake = fakes[at.family];
    if (fake) rec.replays.push({ family: at.family, method, url: bare });
    if (fake) return fake.handle(typeof input === "object" && "url" in input ? (input as Request) : new Request(url, init));
    rec.misses.push({ class: "replay", family: at.family, method, url: bare });
    throw new TypeError(`sdkMock unrecorded: replay/${at.family} ${method} ${bare}`);
  }
  rec.misses.push({ class: "deny", method, url: bare });
  throw new TypeError(`sdkMock unrecorded: deny ${method} ${bare}`);
}

/** The preview's switch (decision 8): Tile's `tile override --fixtures on|off`, or `?fixtures=`; default off. */
export function fixturesSwitch(overrides: { fixtures?: unknown } | undefined, search: string): boolean {
  const o = overrides?.fixtures;
  if (o !== undefined && o !== null) return o === true || o === "on" || o === 1 || o === "1";
  return /[?&]fixtures=(on|true|1)(&|$)/.test(search);
}

/** The preview's persona (decision 4): its stored-token keys go where the app's ShopifyProvider reads them on web (AsyncStorage,
 *  i.e. `localStorage`), before the provider mounts and restores. Native seats get theirs with the device slice. */
function seedSession(): void {
  const w = globalThis as { __tileOverrides?: { fixtureSession?: unknown }; location?: { search?: string }; localStorage?: Storage };
  const name = fixtureSession(w.__tileOverrides, w.location?.search ?? "");
  if (!name || Platform.OS !== "web" || !w.localStorage) return;
  for (const [k, v] of Object.entries(sessionKeys(name, Date.now()))) w.localStorage.setItem(k, v);
}

function switchedOn(): boolean {
  if (process.env.EXPO_PUBLIC_FIXTURES === "1") return true;
  if (Platform.OS !== "web") return false;
  const w = globalThis as { __tileOverrides?: { fixtures?: unknown }; location?: { search?: string } };
  return fixturesSwitch(w.__tileOverrides, w.location?.search ?? "");
}

/**
 * Turns fixture mode on (jest, the E2E env, the preview when switched on) or leaves `fetch` alone and the recorder
 * reading `off`. Idempotent: the first install wins (jest's setup runs before App.tsx's line).
 */
export function install(options: { on?: boolean } = {}): Recorder {
  if (holder.__sdkMock) return holder.__sdkMock;
  const on = options.on ?? switchedOn();
  const rec: Recorder = { sentinel: SDKMOCK_SENTINEL, fixtures: on ? "on" : "off", misses: [], sinks: [], replays: [] };
  holder.__sdkMock = rec;
  if (on) {
    registerDefaults();
    seedSession();
    listenForControls();
    underlying = holder.fetch;
    holder.fetch = route as typeof fetch;
  }
  return rec;
}

/** Tests only: puts back the `fetch` that was there before `install`. */
export function uninstall(): void {
  if (holder.__sdkMock?.fixtures === "on" && underlying) holder.fetch = underlying;
  unlisten?.();
  unlisten = null;
  underlying = null;
  delete holder.__sdkMock;
}

/** A fresh start (decision 7): fakes, recorders, and the Live Layer's cached manifest and file (a cached manifest
 * newer than the bundled one would beat the committed snapshot). */
export async function reset(): Promise<void> {
  // Everything up to the first `await` runs synchronously, so a harness may `void reset()` and rely on it.
  setClock(null);
  const rec = recorder();
  rec.misses.length = 0;
  rec.sinks.length = 0;
  rec.replays.length = 0;
  for (const fake of Object.values(fakes)) fake.reset();
  const keys = await AsyncStorage.getAllKeys();
  const cached = keys.filter((k) => k.startsWith("liveLayer.manifest.") || k.startsWith("liveLayer.blob."));
  if (cached.length) await AsyncStorage.multiRemove(cached);
}
