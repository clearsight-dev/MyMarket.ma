/**
 * A screen built from a tile's `wiring.json` (docs/ARCHITECTURE.md §6.2 rule 14), its placeholders filled
 * in as one drop would: `$screen` "wired", `$tile` "tile1", every other `$name` its name. Shared by
 * scripts/check-wiring.mjs, which compiles them all, and scripts/lib/sdk-symbols.mjs, which reads what
 * each one uses from the @tiledev packages.
 */

/** The screen's code, `Wired<Tile>` its default export. */
export function screenFrom(tile, { imports, rootLevel, classLevel, node }) {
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
    `      ${fill(node).split("\n").join("\n      ")}`,
    `    </>`,
    `  );`,
    `}`,
    "",
  ].join("\n");
}
