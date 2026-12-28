// fixture-secrets, tier 0 (workspace specs/fixture-layer.md decision 5): nothing real is recorded. Scans every committed
// snapshot and persona file, and `testdata.json`, for personal data (email, phone, street address) and secrets (Shopify `shpat_`/`shpca_`/
// `shcat_`/`shpss_` tokens, JWTs, long hex). There is no scrub transform and no allow-list: a hit is fixed by narrowing
// the capture's allowlist or the persona, never by editing the file.
//
//   node src/test/fixture/checks/secrets.mjs            (FIXTURE_DIR overrides fixtures/snapshot — the red-proof seam)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const SENTINEL = "sdkMock:fixture-code:7c41e9";

const PATTERNS = [
  // Personas' fabricated identities live at the reserved `@example.test` (decision 16); every other address is a hit.
  ["email", /[A-Za-z0-9._%+-]+@(?!example\.test\b)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g],
  ["phone", /(?<![\w/.=-])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?![\w])/g],
  ["street address", /\b\d{1,6}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Highway|Hwy)\b\.?/g],
  ["shopify token", /\bsh(?:pat|pca|cat|pss|ppa)_[A-Za-z0-9]{16,}/g],
  ["jwt", /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g],
  ["long hex", /(?<![A-Za-z0-9])[0-9a-fA-F]{32,}(?![A-Za-z0-9])/g],
];

// A Shopify CDN media path names its asset by a content hash (video `…/cdn/shop/videos/c/vp/<hex32>/…`, preview images
// `…/files/preview_images/<hex32>…`): public, and the declared live media lane (decision 15). Only the PATH is masked
// for the long-hex pattern, and only on Shopify's CDN (`cdn.shopify.com/s/files/`) or the store's own web domains
// (`app.json` `expo.extra.shopify.webDomains`, `/cdn/shop/`); the query string, where a tokened URL
// carries its token, is still scanned.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const webDomains = existsSync("app.json") ? JSON.parse(readFileSync("app.json", "utf8")).expo?.extra?.shopify?.webDomains ?? [] : [];
const storeCdn = webDomains.map((d) => `${escape(d.toLowerCase())}\\/cdn\\/shop\\/`);
const CDN_PATH = new RegExp(`https:\\/\\/(?:${["cdn\\.shopify\\.com\\/s\\/files\\/", ...storeCdn].join("|")})[^"?\\s]*`, "g");
// testdata.json's snapshot stamp is a sha256 of the snapshot's own bytes (coverage.mjs recomputes it): masked for long hex,
// only as the exact `"contentHash": "sha256:<64 hex>"` pair (DEL-3529).
const STAMP = /"contentHash": "sha256:[0-9a-f]{64}"/g;
const forPattern = (kind, line) => (kind === "long hex" ? line.replace(CDN_PATH, "<cdn-path>").replace(STAMP, "<stamp>") : line);

const roots = [process.env.FIXTURE_DIR ?? "fixtures/snapshot", process.env.PERSONA_DIR ?? "fixtures/personas"];

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

// testdata.json carries the capture's picks (titles, handles, ids) beside the snapshot, so it is scanned with it (DEL-3528 audit).
const testdata = process.env.TESTDATA ?? "testdata.json";
const scanned = [...roots.flatMap(files), ...(existsSync(testdata) ? [testdata] : [])];
if (!existsSync(roots[0]) || scanned.length === 0) {
  console.log(`FAIL no snapshot files under ${roots[0]}`);
  process.exit(1);
}

let hits = 0;
let bytes = 0;
for (const file of scanned) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    bytes += line.length + 1;
    for (const [kind, re] of PATTERNS) {
      for (const m of forPattern(kind, line).matchAll(re)) {
        hits++;
        // Never echo a whole match: it may be the secret.
        const shown = m[0].length > 8 ? `${m[0].slice(0, 4)}…(${m[0].length})` : m[0];
        if (hits <= 20) console.log(`FAIL ${file}:${i + 1} ${kind} ${shown}`);
      }
    }
  });
}
if (hits) {
  console.log(`FAIL ${hits} hit(s) in ${scanned.length} file(s)`);
  process.exit(1);
}
console.log(`ok files=${scanned.length} bytes=${bytes}`);
