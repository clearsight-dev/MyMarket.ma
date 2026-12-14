// sdkMock:fixture-code:7c41e9
// fixture-boundary, tier 0 (workspace specs/fixture-layer.md decision 8; slice DEL-3529): the release-sentinel check
// can only see fixture code that carries the sentinel, and fixture code reaches a bundle only through an import. So:
// every non-test file under src/test/fixture/, fixtures/snapshot/ and fixtures/personas/ carries the sentinel, and nothing outside src/test/fixture/
// but the two install points, test files and the jest harnesses under src/test/ imports it.
//
//   node src/test/fixture/checks/boundary.mjs        (FIXTURE_ROOT overrides "." — the red-proof seam)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SENTINEL = "sdkMock:fixture-code:7c41e9"; // = secrets.mjs SENTINEL, release-sentinel.sh's needle

const root = process.env.FIXTURE_ROOT ?? ".";
const IMPORTERS = new Set(["App.tsx", "src/test/setup.ts"]);
const SKIP = new Set(["node_modules", ".git", ".expo", "dist", "web-build", "ios", "android", ".tile"]);
const isTest = (p) => /\.test\.[jt]sx?$/.test(p);

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    if (SKIP.has(n)) return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

const fails = [];
const fixtureFiles = ["src/test/fixture", "fixtures/snapshot", "fixtures/personas"].flatMap((d) => files(join(root, d))).filter((p) => !isTest(p));
if (fixtureFiles.length === 0) fails.push(`no fixture files under ${root}`);
for (const p of fixtureFiles) if (!readFileSync(p, "utf8").includes(SENTINEL)) fails.push(`${relative(root, p)}: no sentinel`);

// An import of the fixture layer: the `@/test/fixture` alias, or a relative path that lands in src/test/fixture.
const SPEC = /(?:from\s+|require\(\s*|import\(\s*)["']([^"']+)["']/g;
const sources = files(root).filter((p) => /\.[jt]sx?$/.test(p) && !relative(root, p).startsWith("src/test/fixture/"));
for (const p of sources) {
  const rel = relative(root, p);
  for (const m of readFileSync(p, "utf8").matchAll(SPEC)) {
    const spec = m[1];
    const lands = (dir) => spec === `@/${dir}` || spec.startsWith(`@/${dir}/`) || (spec.startsWith(".") && relative(root, join(p, "..", spec)).startsWith(`src/${dir}`));
    const harness = rel.startsWith("src/test/"); // jest harnesses beside the characterisation tests (src/test/<area>/)
    if (lands("test/fixture") && !IMPORTERS.has(rel) && !isTest(rel) && !harness) fails.push(`${rel}: imports ${spec}`);
  }
}

if (fails.length) {
  for (const f of fails.slice(0, 20)) console.log(`FAIL ${f}`);
  console.log(`FAIL ${fails.length} boundary breach(es)`);
  process.exit(1);
}
console.log(`ok fixture-files=${fixtureFiles.length} sources=${sources.length}`);
