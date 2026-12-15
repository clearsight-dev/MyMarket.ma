// The snapshot's on-disk entity format (workspace specs/fixture-layer.md decision 11), shared by capture and the base
// generator (decision 17) so both write the same bytes for the same rows.
export const SENTINEL = "sdkMock:fixture-code:7c41e9";

/** One entity per line: a recapture diffs by product, and the files stay greppable. */
export function entityFile(key, rows, extra = {}) {
  const head = JSON.stringify({ sdkMock: SENTINEL, ...extra }).slice(0, -1);
  return `${head},\n"${key}": [\n${rows.map((r) => JSON.stringify(r)).join(",\n")}\n]}\n`;
}
