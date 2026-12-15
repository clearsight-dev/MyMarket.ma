// The snapshot's content hash (workspace specs/fixture-layer.md decisions 11, 12c): sha256 over every file in the
// snapshot directory, sorted by name, as `name NUL bytes NUL`. Capture writes it into testdata.json; tier 0 recomputes it.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const SENTINEL = "sdkMock:fixture-code:7c41e9";

export function contentHash(dir) {
  const hash = createHash("sha256");
  let bytes = 0;
  const names = readdirSync(dir).filter((n) => statSync(join(dir, n)).isFile()).sort();
  for (const name of names) {
    const body = readFileSync(join(dir, name));
    bytes += body.length;
    hash.update(name).update("\0").update(body).update("\0");
  }
  return { hash: `sha256:${hash.digest("hex")}`, bytes, files: names.length };
}
