#!/usr/bin/env node
/**
 * App links in app.json (docs/00-platform-context.md, "App links: set up per app"):
 *
 * - `extra.shopify.webDomains` lists the store's website domains (the JavaScript's store links).
 * - The app-link domains, iOS `ios.associatedDomains` (`applinks:<host>`) and Android `android.intentFilters`
 *   (an https `VIEW` filter with `autoVerify`), must name the same hosts, each one of the web domains.
 * - An app with no app links passes with a reminder: its https links open in the browser, not the app,
 *   until it sets them up for its production domain (a native change: a new build).
 *
 *   node scripts/check-app-links.mjs     exits 1 with every problem listed
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/ast.mjs";

const TITLE = "check:app-links";
const app = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8")).expo;
const problems = [];

const webDomains = app.extra?.shopify?.webDomains;
if (!Array.isArray(webDomains) || webDomains.length === 0 || !webDomains.every((host) => typeof host === "string" && host.trim())) {
  problems.push("app.json extra.shopify.webDomains: list the store's website domains (e.g. [\"amorefashion.com\"])");
}
const web = new Set((Array.isArray(webDomains) ? webDomains : []).filter((host) => typeof host === "string").map((host) => host.trim().toLowerCase()));

const iosHosts = (app.ios?.associatedDomains ?? [])
  .filter((entry) => typeof entry === "string" && entry.startsWith("applinks:"))
  .map((entry) => entry.slice("applinks:".length).trim().toLowerCase());

const androidHosts = [];
for (const filter of app.android?.intentFilters ?? []) {
  const httpsHosts = (filter.data ?? [])
    .filter((data) => data?.scheme === "https" && typeof data.host === "string")
    .map((data) => data.host.trim().toLowerCase());
  if (httpsHosts.length === 0) continue;
  if (filter.autoVerify !== true) problems.push(`app.json android.intentFilters (${httpsHosts.join(", ")}): an app link needs "autoVerify": true`);
  androidHosts.push(...httpsHosts);
}

const ios = new Set(iosHosts);
const android = new Set(androidHosts);
for (const host of ios) if (!android.has(host)) problems.push(`${host}: in ios.associatedDomains but not in android.intentFilters`);
for (const host of android) if (!ios.has(host)) problems.push(`${host}: in android.intentFilters but not in ios.associatedDomains`);
for (const host of new Set([...ios, ...android])) {
  if (!web.has(host)) problems.push(`${host}: an app-link domain must be one of extra.shopify.webDomains`);
}

if (problems.length > 0) {
  console.error(`${TITLE}: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exitCode = 1;
} else if (ios.size === 0) {
  console.log(
    `${TITLE}: ok, but no app links: https links to ${[...web].join(", ")} open in the browser, not the app. ` +
      'Set them up per app for its production domain (docs/00-platform-context.md, "App links: set up per app").',
  );
} else {
  console.log(`${TITLE}: ok (${[...ios].join(", ")})`);
}
