// The base's routing table (workspace specs/fixture-layer.md decision 2): every host the base's SDKs call, and its class.
// `replay` hosts are answered by their family's fake (none yet: an empty family answers "unrecorded"); `sink` hosts get a
// synthetic 2xx and a recorder row; `config` hosts are refused, so the app stays on what it was built with; anything
// else is `deny`. Matched on the parsed host and path, never by substring of the whole URL.
/** The release-sentinel string every fixture module carries (decision 9). */
export const SENTINEL = "sdkMock:fixture-code:7c41e9";

export type HostClass = "replay" | "sink" | "config" | "deny";
export type Route = { class: "replay"; family: string } | { class: Exclude<HostClass, "replay"> };

interface Rule {
  host: RegExp;
  path?: RegExp;
  route: Route;
}

const replay = (family: string): Route => ({ class: "replay", family });
const SINK: Route = { class: "sink" };
const CONFIG: Route = { class: "config" };

const RULES: Rule[] = [
  // Shopify: the Storefront API, and customer accounts (sign-in token + Customer Account API).
  { host: /^[a-z0-9-]+\.myshopify\.com$/, path: /^\/api\//, route: replay("storefront") },
  { host: /^shopify\.com$/, path: /^\/authentication\//, route: replay("customerAccount") },
  { host: /^shopify\.com$/, path: /^\/\d+\/account\/customer\/api\//, route: replay("customerAccount") },
  // Apptile services.
  { host: /^tile-credit\.apptile\.io$/, route: replay("tileCredit") },
  { host: /^api\.apptile\.io$/, path: /^\/carthold(\/|$)/, route: replay("cartHold") },
  { host: /^apptile-cart-hold-rtdb-[a-z0-9.-]+\.run\.app$/, route: replay("cartHold") },
  { host: /^api\.apptile\.io$/, path: /^\/shopify-app-proxy\/cart-sync(\/|$)/, route: replay("cartSync") },
  { host: /^apptile-carthold-merge-[a-z0-9.-]+\.run\.app$/, route: replay("cartSync") },
  { host: /^auction\.apptile\.io$/, route: replay("auctions") },
  { host: /^cdn\.apptile\.io$/, path: /^\/assets\/live-replay-comments\//, route: replay("replays") },
  { host: /^live-selling\.apptile\.io$/, route: replay("liveSelling") },
  { host: /^cdn\.apptile\.io$/, path: /^\/assets\/notification-history\//, route: replay("notificationHistory") },
  // Analytics, the app-user registry, crash and session reporting.
  { host: /^events-api\.apptile\.io$/, route: SINK },
  { host: /^api\.apptile\.io$/, path: /^\/registry\//, route: SINK },
  { host: /^api\.segment\.io$/, route: SINK },
  { host: /^cdn-settings\.segment\.com$/, route: SINK },
  { host: /(^|\.)sentry\.io$/, route: SINK },
  { host: /(^|\.)(lr-ingest\.io|lr-ingest\.com|lr-in\.com|lr-in-prod\.com|logrocket\.io|logrocket\.com)$/, route: SINK },
  // Tile: the Live Layer (manifest and files) is refused; the OTA update check and gate answer "no update" (a sink).
  // Any other tile.dev call is denied, so a zero-miss boot sees it.
  { host: /(^|\.)tile\.dev$/, path: /^\/live-layer\//, route: CONFIG },
  { host: /^ota\.tile\.dev$/, path: /^\/api\/(check-update|update-gate)\//, route: SINK },
];

/** The URL's host and path, without its query (a tokened URL never reaches a recorder). RN's URL can't parse hosts. */
export function parse(url: string): { host: string; path: string; bare: string } | null {
  const m = /^([a-z][a-z0-9+.-]*):\/\/(?:[^@/?#]*@)?([^/?#:]+)(?::\d+)?([^?#]*)/i.exec(url);
  if (!m) return null;
  const host = m[2].toLowerCase();
  const path = m[3] || "/";
  return { host, path, bare: `${m[1].toLowerCase()}://${host}${m[3]}` };
}

export function classify(url: string): Route {
  const at = parse(url);
  if (!at) return { class: "deny" };
  const rule = RULES.find((r) => r.host.test(at.host) && (!r.path || r.path.test(at.path)));
  return rule ? rule.route : { class: "deny" };
}
