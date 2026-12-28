/**
 * A screen built from a tile's `wiring.json` (docs/ARCHITECTURE.md §6.2 rule 14), its placeholders filled
 * in as one drop would: `$screen` "wired", `$tile` "tile1", every other `$name` its name. Shared by
 * scripts/check-wiring.mjs, which compiles them all, and scripts/lib/sdk-symbols.mjs, which reads what
 * each one uses from the @tiledev packages.
 */

/**
 * A node with no sibling on the screen, as the dashboard writes it then: without the attributes that read
 * a `sibling` name (CollectionHeader01's filters, sort and columns, read from the grid beside it). Bound,
 * those attributes are Home's hand-written header, which the app's own type check already covers.
 * shortcut: one attribute per line, as wiring-from-screens writes nodes; parse the JSX if a node ever isn't.
 */
function withoutSibling(node, sibling = []) {
  const reads = (value) => sibling.some((name) => new RegExp(`(?<![.\\w$])${name}(?![\\w$])`).test(value));
  return node
    .split("\n")
    .filter((line) => !reads(line.match(/^\s*\w+=(\{.*\})\s*$/)?.[1] ?? ""))
    .join("\n");
}

/** The screen's code, `Wired<Tile>` its default export. */
export function screenFrom(tile, { imports, rootLevel, classLevel, node, sibling }) {
  const fill = (code) =>
    code
      .replaceAll("$screen.$tile", "wired.tile1")
      .replaceAll('"$screen"', '"wired"')
      .replaceAll('"$tile"', '"tile1"')
      .replace(/\$([A-Za-z_]\w*)/g, "$1");
  const importLines = imports.map(({ from, names = [], types = [] }) => {
    const defaultName = names.find((name) => name.startsWith("default as "))?.slice("default as ".length);
    const named = [...names.filter((name) => !name.startsWith("default as ")), ...types.map((type) => `type ${type}`)];
    const parts = [defaultName, named.length ? `{ ${named.join(", ")} }` : null].filter(Boolean);
    return `import ${parts.join(", ")} from "${from}";`;
  });
  return [
    `// Built by scripts/lib/wired-screen.mjs from src/components/modules/${tile}/wiring.json.`,
    ...importLines,
    "",
    ...rootLevel.map(fill),
    "",
    `export default function Wired${tile}() {`,
    ...classLevel.map((line) => `  ${fill(line)}`),
    `  return (`,
    `    <>`,
    `      ${fill(withoutSibling(node, sibling)).split("\n").join("\n      ")}`,
    `    </>`,
    `  );`,
    `}`,
    "",
  ].join("\n");
}
