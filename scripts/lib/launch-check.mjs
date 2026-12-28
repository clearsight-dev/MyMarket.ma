/**
 * What a store's published Live Layer still lacks before it ships (ENG-928, 2026-10-19): the base's code
 * carries no store's values, so a build or update whose Live Layer lacks them shows the neutral base
 * (docs/ARCHITECTURE.md §7.4). Read by scripts/live-layer-launch-check.mjs; it only warns (decided by the
 * Head of Engineering: never fails a build or update).
 */
import { COLOUR_NAMES } from "./six-colours.mjs";

/** The field types that pick from the store's catalogue: a grid's collection, a list of collections. */
export const CATALOGUE_TYPES = new Set([
  "shopifyCollectionHandle",
  "shopifyCollectionList",
  "shopifyResourceList",
  "shopifyProductList",
  "shopifyBlogHandle",
]);

const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

/** The value at a dotted path in the published config, or undefined. */
function valueAt(config, id) {
  let node = config;
  for (const key of id.split(".")) {
    if (!isObject(node) || !(key in node)) return undefined;
    node = node[key];
  }
  return node;
}

/** Whether a published value says something: words that aren't blank, a list that isn't empty. */
function filled(value) {
  if (value == null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

const SIX = new Set(COLOUR_NAMES);

/**
 * What a store published under the colour names dropped on 2026-10-22 (docs/ARCHITECTURE.md §7.3.1),
 * which a build of six colours ignores: a value naming one (`"colors.muted"`: no colour, so its tile
 * draws its own default) and a theme colour of another name (`app.theme.colors.muted`).
 */
function oldColourWarnings(config) {
  const warnings = [];
  const visit = (node, at) => {
    for (const [key, value] of Object.entries(node)) {
      const id = [...at, key].join(".");
      if (isObject(value)) visit(value, [...at, key]);
      const isThemeColour = ["app.theme.colors", "brand.colors"].includes(at.join("."));
      if (isThemeColour && !SIX.has(key)) {
        warnings.push(
          key === "text" && !filled(valueAt(config, "app.theme.colors.onBackground"))
            ? `${id}: the theme's text colour is onBackground now; publish it as app.theme.colors.onBackground`
            : `${id}: the theme has six colours now, so this one is ignored`,
        );
      }
      const named = typeof value === "string" ? /^\s*colors\.(\w+)\s*$/.exec(value) : null;
      if (named && !SIX.has(named[1])) {
        warnings.push(`${id}: "${value.trim()}" is no colour now, so the tile draws its own default; publish ${named[1] === "text" ? '"colors.onBackground"' : "its colour written out"} (docs/six-colours-recipe.md)`);
      }
    }
  };
  visit(config, []);
  return warnings;
}

/**
 * The warnings for one environment's published base layer (`config`, null when nothing is published),
 * against the schema's fields (live-layer.schema.json):
 * - nothing published at all;
 * - no logo (`brand.logo.uri`) or no primary colour (`brand.colors.primary`);
 * - every catalogue field (a tile placed on a screen picking a collection or list) with nothing picked;
 * - every value naming a colour outside the six, and every theme colour of another name (2026-10-22).
 * And, to read beside them, the tile instances with nothing published at all (`unpublishedInstances`).
 */
export function launchWarnings(schema, config) {
  if (!isObject(config)) {
    return { warnings: ["nothing is published: every screen shows the base's neutral tiles and theme"], unpublishedInstances: [] };
  }
  const warnings = [];
  if (!filled(valueAt(config, "brand.logo.uri"))) warnings.push("brand.logo: no logo (the Theme panel's): the header shows the store's name");
  if (!filled(valueAt(config, "brand.colors.primary"))) warnings.push("brand.colors.primary: no primary colour (the Theme panel's): the base's ink");
  const instances = new Set();
  for (const group of schema) {
    if (group.type === "app") continue;
    for (const field of group.fields ?? []) {
      instances.add(field.id.split(".").slice(0, 2).join("."));
      if (CATALOGUE_TYPES.has(field.type) && !filled(valueAt(config, field.id))) {
        warnings.push(`${field.id}: nothing picked ("${field.label}"), so the tile shows nothing of the store's`);
      }
    }
  }
  warnings.push(...oldColourWarnings(config));
  const unpublishedInstances = [...instances].filter((instance) => !isObject(valueAt(config, instance))).sort();
  return { warnings, unpublishedInstances };
}
