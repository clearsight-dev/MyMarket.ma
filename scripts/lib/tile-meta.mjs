/**
 * A tile's record, `src/components/modules/<Tile>/meta.json` (docs/ARCHITECTURE.md §6.2): its name, a
 * one-sentence description, its categories, the packages it imports, and its Live Layer fields, each
 * shown always or only when it matters (`showWhen`, with the `default` of each field a condition names).
 * scripts/gen-live-layer-schema.mjs builds the PM panel from the fields; scripts/check-tiles.mjs checks
 * the whole record with `checkTileMeta`.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { ROOT, parse } from "./ast.mjs";
import { commonButtonPropsOf } from "./common-buttons.mjs";

export const MODULES = "src/components/modules";

/**
 * The categories a tile can have, with what each covers: the old Apptile tile library's tags, spelt as
 * there (`api.apptile.io/api/tiles`, its theme tags left out), so the dashboard groups old and new tiles
 * alike. A tile has one or more (decided 2026-10-04, Head of Engineering). An integration tile is categorised by its integration's code from Apptile's
 * integration list (`INTEGRATION_CODES`), exactly as written, with or without a category of its own:
 * LiveBanner01 is `image-banner` and `lively`; StoreCreditBalance01 only `storeCredit`.
 */
export const TILE_CATEGORIES = {
  products: "Products: product carousels and grids",
  // The old library's blog tiles' own tag (2026-10-18, BlogSection01).
  blogs: "Blogs: a blog's articles",
  collections: "Collections: collection carousels and grids",
  "video-banner": "Video Banners: video banners and reels",
  "image-banner": "Image Banners: image and text banners",
  PDP: "PDP: the product page's tiles",
  PLP: "PLP: a collection's product listing page",
  search: "Search: the search screen and its results",
  cart: "Cart: the cart's tiles",
  menu: "Menu: account and menu tiles",
  customerAccount: "Customer Account: the signed-in customer's own pages and sign-in",
  // The old library's `enterprise-tiles`, spelt `internal` here (decided 2026-10-04).
  internal: "Internal: the app's own bars, sheets and settings tiles",
  others: "Others: any other tile, like a web view",
};

/**
 * Apptile's integrations, by `integrationCode`: each is also a tile category, spelt exactly as here
 * (`lively` is Apptile Live Selling, `smile` Smile.io, `storeCredit` Apptile Loyalty & Rewards). From the
 * integration list the Head of Engineering shared on 2026-10-04 (88 published integrations).
 */
export const INTEGRATION_CODES = new Set([
  "aitrillion",
  "appDesignService",
  "appInstallBanner",
  "appleAppClip",
  "appOnlyDiscounts",
  "appstleSubs",
  "apptileAgeVerification",
  "apptileCartUpsell",
  "apptileOrderLimiter",
  "apptilePincodeValidator",
  "apptilePreOrder",
  "apptileProductSwatches",
  "apptileShoppableFeeds",
  "apptileWaitlist",
  "birdPickupDelivery",
  "cartAssist",
  "cartHold",
  "ceremonybrew",
  "cleverTap",
  "clickpostOrderTracking",
  "cloudsearch",
  "contactDetailsPage",
  "discourse",
  "ecoReturns",
  "fera",
  "firebaseAnalytics",
  "flits",
  "giveaway",
  "googleAds",
  "googlePay",
  "gorgias",
  "hautSkinAI",
  "hubspot",
  "inAppPurchases",
  "infiniteProductOptions",
  "Instafeed",
  "joyLoyalty",
  "judgeMe",
  "kiwiSizeChart&Recommender",
  "klaviyo",
  "knoPostPurchaseSurveys",
  "lively",
  "localWishlist",
  "loopReturnAndExchange",
  "loopSubscriptions",
  "loyaltyLion",
  "luxe",
  "metaAds",
  "modhome",
  "moEngage",
  "nativeBlogs",
  "nectorRewards",
  "nosto",
  "okendoReviews",
  "oneSignal",
  "petopia",
  "plantify",
  "preOrderWod",
  "productAssist",
  "productFilterSearch",
  "rechargePayments",
  "recurpay",
  "redo",
  "riseAI",
  "rivo",
  "sealSubscriptions",
  "searchanize",
  "sezzle",
  "shipstation",
  "shopFlo",
  "shopifyInbox",
  "simpler-dark",
  "simplyOtp",
  "smile",
  "socialLogin",
  "stampedReviews",
  "storeCredit",
  "supabase",
  "swatchKing",
  "tidio",
  "tokiLoyalty",
  "track123",
  "wellwise",
  "whatsAppLauncher",
  "wizzySearch",
  "yagiOrderCancellable",
  "yotpoReviews",
  "zapiet",
]);

/**
 * The PM panel's controls (the dashboard renders each; tile-web-v2-shopify's `LiveLayerFieldType`).
 * `list` is a repeater: one row per item, a column per `itemFields` entry (added 2026-10-16: the lists a
 * PM fills, a grid's cards, had no field at all). `shopifyCollectionHandle` is the collection picker that
 * stores a handle; the dashboard's `shopifyCollection` stores the whole record (`{ id, handle, title,
 * image }`), which no tile here takes, so it isn't allowed (fixed 2026-10-16: three fields used it for a
 * handle). `shopifyCollectionList` and `shopifyProductList` are the dashboard's list pickers
 * (tile-web-v2-shopify #73, 2026-10-18): collections or products the PM picks, in order, each
 * `{ type, id, handle, title, image }`. `shopifyResourceList` is the same picker with both, products and
 * collections mixed, each item saying which (SuggestionPills01's pills, 2026-10-18). `shopifyProductHandle`
 * is the product picker that stores a handle (a banner that opens a product, 2026-10-18). `shopifyBlogHandle`
 * is the same picker for the store's blogs, storing a handle (BlogSection01, 2026-10-18; the dashboard's
 * `ShopifyResourcePicker` has had it since 2026-08, tile-web-v2-shopify 91d6ad0).
 */
const FIELD_TYPES = new Set([
  "text", "textarea", "boolean", "color", "typography", "spacing", "slider", "number", "enum", "icon", "url",
  "shopifyCollectionHandle", "shopifyProductHandle", "shopifyBlogHandle", "shopifyCollectionList", "shopifyProductList", "shopifyResourceList", "list",
]);
/**
 * The type a Shopify field's prop is written with (`@tiledev/types` 0.2.0). The dashboard picks a control
 * from the prop's type as well as from `meta.json`, so the two must agree (found 2026-10-18: three tiles
 * typed a handle `TShopifyCollection`, which the dashboard reads as the whole record).
 */
const PROP_TYPE_OF_FIELD = {
  shopifyCollectionHandle: "TShopifyCollectionHandle",
  shopifyProductHandle: "TShopifyProductHandle",
  shopifyBlogHandle: "TShopifyBlogHandle",
  shopifyCollectionList: "TShopifyCollectionList",
  shopifyProductList: "TShopifyProductList",
  shopifyResourceList: "TShopifyResourceList",
};
/**
 * The field types that hold a list. Only these may say `fillOnDrop` (optional, true or false): `false`
 * keeps the list empty when the tile is dropped, where the dashboard otherwise fills an empty collection
 * list with the store's collections (tile-web-v2-shopify `starterValues`). For a list behind an off
 * switch, such as ProductSection01's collection tabs (2026-10-18): filled, it would take the store's
 * first collections from the tile's other collection fields.
 */
const LIST_FIELD_TYPES = new Set(["shopifyCollectionList", "shopifyProductList", "shopifyResourceList", "list"]);
/**
 * The dashboard's Shopify list pickers (`ShopifyResourceListPicker`): each needs `max`, and may say
 * `"cardImage": false` when its tile draws no picture, so the panel offers none and a drop fills it with
 * any collection, not only one with a picture (tile-web-v2-shopify 67259a6 for `shopifyResourceList`).
 */
const SHOPIFY_LIST_TYPES = new Set(["shopifyCollectionList", "shopifyProductList", "shopifyResourceList"]);
/** What a list's column can be: the dashboard's list editor draws these in a row (`ListEditorControl`). */
const LIST_CELL_TYPES = new Set(["text", "url", "number", "boolean", "color", "enum", "icon", "shopifyCollectionHandle"]);
/** The most rows a list field may declare: lists are drawn without recycling, so 15 by §6.4's list rule. */
const LIST_MAX_ITEMS = 15;
const FIELD_GROUPS = ["basic", "settings", "style"];
const DESCRIPTION_MAX = 160;
/**
 * The most layouts a tile has (decided 2026-10-18, Head of Engineering): a `layout` choice of more is
 * refused, and a 6th layout is a new tile. A card's style (its photo's place, its button) stays an option.
 */
const MOST_LAYOUTS = 5;
/**
 * `showWhen` (decided 2026-10-18, Head of Engineering): on a field, or on a section (every field in it),
 * `{ "<another field of this tile>": <condition>, … }`, every key holding. A condition is a value
 * (`true`, `"grid"`, `2`), a list of values (any of them), or `{ "filled": true }` / `{ "filled": false }`
 * (has a value / hasn't). The panel shows the field only then, judging each named field by its value,
 * else its `default`; a hidden field keeps its value. The dashboard's style props use the same name and
 * meaning (tile-web-v2-shopify `component-schemas/shared/types.ts`). A value or a list names a choice,
 * an on/off or a number; `filled` names words, a link or a list.
 */
const VALUE_FIELD_TYPES = new Set(["enum", "boolean", "slider", "number"]);
const FILLABLE_FIELD_TYPES = new Set(["text", "textarea", "url", ...LIST_FIELD_TYPES]);

export const tileNames = () =>
  fs.readdirSync(path.join(ROOT, MODULES), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

export const readTileMeta = (tile) => JSON.parse(fs.readFileSync(path.join(ROOT, MODULES, tile, "meta.json"), "utf8"));

/** The optional props of `<Tile>Props`: what a Live Layer field may set. */
export function propsOf(tile) {
  return new Set(Object.keys(propTypesOf(tile)));
}

/** Each optional prop of `<Tile>Props` with its type as written ("TList<CollectionsGridItem>"). */
function propTypesOf(tile) {
  const source = fs.readFileSync(path.join(ROOT, MODULES, tile, "index.tsx"), "utf8");
  const body = source.match(new RegExp(`export interface ${tile}Props \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? "";
  return Object.fromEntries([...body.matchAll(/^ {2}(\w+)\?:\s*([^;]+);/gm)].map((match) => [match[1], match[2].trim()]));
}

/** The keys of a list prop's item type (`items?: TList<CollectionsGridItem>` → title, collectionHandle, …). */
function listItemKeysOf(tile, prop) {
  const itemType = propTypesOf(tile)[prop]?.match(/^TList<(\w+)>$/)?.[1];
  if (!itemType) return null;
  const source = fs.readFileSync(path.join(ROOT, MODULES, tile, "index.tsx"), "utf8");
  const body = source.match(new RegExp(`export interface ${itemType} \\{([\\s\\S]*?)\\n\\}`))?.[1];
  return body ? new Set([...body.matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1])) : null;
}

/**
 * A control the PM can't push out of bounds: text has a length, numbers a range, choices options; and
 * `cardImage` only on a Shopify list, `fillOnDrop` only on a list, each true or false.
 */
export function fieldBoundsProblems(id, field) {
  const problems = [];
  if ((field.type === "text" || field.type === "textarea") && !field.maxLength) problems.push(`${id}: text needs maxLength`);
  if ((field.type === "slider" || field.type === "number") && (field.min == null || field.max == null)) problems.push(`${id}: ${field.type} needs min and max`);
  if (field.type === "enum" && !field.options?.length) problems.push(`${id}: enum needs options`);
  // The dashboard's collection and product lists read `max` (ShopifyResourceListPicker); a list's rows `maxItems`.
  if (SHOPIFY_LIST_TYPES.has(field.type) && (!Number.isInteger(field.max) || field.max < 1 || field.max > LIST_MAX_ITEMS)) {
    problems.push(`${id}: ${field.type} needs max, 1–${LIST_MAX_ITEMS} (the tile draws no more)`);
  }
  if ("cardImage" in field) {
    if (!SHOPIFY_LIST_TYPES.has(field.type)) problems.push(`${id}: cardImage is for the Shopify list fields only (${[...SHOPIFY_LIST_TYPES].join(", ")})`);
    else if (typeof field.cardImage !== "boolean") problems.push(`${id}: cardImage is true or false`);
  }
  if ("fillOnDrop" in field) {
    if (!LIST_FIELD_TYPES.has(field.type)) problems.push(`${id}: fillOnDrop is for list fields only (${[...LIST_FIELD_TYPES].join(", ")})`);
    else if (typeof field.fillOnDrop !== "boolean") problems.push(`${id}: fillOnDrop is true or false`);
  }
  if (field.type === "list") {
    if (!Number.isInteger(field.maxItems) || field.maxItems < 1 || field.maxItems > LIST_MAX_ITEMS) {
      problems.push(`${id}: list needs maxItems, 1–${LIST_MAX_ITEMS} (the tile draws no more)`);
    }
    if (!Array.isArray(field.itemFields) || field.itemFields.length === 0) problems.push(`${id}: list needs itemFields, a column each`);
  }
  return problems;
}

/** Everything wrong with a tile's record, as messages (empty when it's right). */
export function checkTileMeta(tile, meta) {
  const problems = [];
  if (meta.name !== tile) problems.push(`"name" must be "${tile}", the folder's name`);

  const description = meta.description;
  if (typeof description !== "string" || !description.trim()) problems.push(`"description" is missing: one sentence saying what the tile is`);
  else {
    if (description.length > DESCRIPTION_MAX) problems.push(`"description" is ${description.length} characters; keep it to one sentence of ${DESCRIPTION_MAX} or fewer`);
    if (/\n/.test(description) || !/[.!?]["”)]?$/.test(description.trim())) problems.push(`"description" must be one sentence, ending with a full stop`);
  }

  const categories = meta.categories;
  if (!Array.isArray(categories) || categories.length === 0) problems.push(`"categories" is missing: one or more of ${Object.keys(TILE_CATEGORIES).join(", ")}, or an integration's code`);
  else {
    for (const category of categories) {
      if (!(category in TILE_CATEGORIES) && !INTEGRATION_CODES.has(category)) {
        problems.push(`"categories": "${category}" is neither one of ${Object.keys(TILE_CATEGORIES).join(", ")} nor an integration's code (INTEGRATION_CODES)`);
      }
    }
    if (new Set(categories).size !== categories.length) problems.push(`"categories" lists one twice`);
  }

  if (!meta.dependencies || typeof meta.dependencies !== "object" || Array.isArray(meta.dependencies)) problems.push(`"dependencies" must be an object (empty when the tile imports no package)`);

  const sections = meta.liveLayer;
  if (!sections || typeof sections !== "object" || Array.isArray(sections)) {
    problems.push(`"liveLayer" is missing: the tile's PM fields, section → { label, basic, settings, style }`);
    return problems;
  }
  const props = propsOf(tile);
  const propTypes = propTypesOf(tile);
  for (const [key, section] of Object.entries(sections)) {
    if (typeof section?.label !== "string" || !section.label) problems.push(`"liveLayer.${key}" needs a "label"`);
    for (const extra of Object.keys(section ?? {})) {
      if (extra !== "label" && extra !== "showWhen" && !FIELD_GROUPS.includes(extra)) {
        problems.push(`"liveLayer.${key}.${extra}": a section has only label, showWhen, basic, settings and style`);
      }
    }
    for (const group of FIELD_GROUPS) {
      for (const field of section?.[group] ?? []) {
        const id = `liveLayer.${key}.${group}.${field.prop}`;
        if (!props.has(field.prop)) problems.push(`"${id}": not a prop of ${tile}Props`);
        const propType = PROP_TYPE_OF_FIELD[field.type];
        if (propType && props.has(field.prop) && propTypes[field.prop] !== propType) {
          problems.push(`"${id}": a ${field.type} field's prop is typed ${propType}, not ${propTypes[field.prop]}`);
        }
        if (!FIELD_TYPES.has(field.type)) {
          const hint = field.type === "shopifyCollection" ? ": it stores the collection's whole record; a handle is shopifyCollectionHandle" : "";
          problems.push(`"${id}": type "${field.type}" is not a PM control (${[...FIELD_TYPES].join(", ")})${hint}`);
        }
        if (typeof field.label !== "string" || !field.label) problems.push(`"${id}" needs a "label"`);
        problems.push(...fieldBoundsProblems(`"${id}"`, field));
        if (field.type === "list") problems.push(...listColumnProblems(tile, id, field));
        if (field.prop === "layout" && field.type === "enum" && (field.options?.length ?? 0) > MOST_LAYOUTS) {
          problems.push(
            `"${id}": ${field.options.length} layouts; a tile has at most ${MOST_LAYOUTS} (decided 2026-10-18, Head of Engineering). A 6th layout is a new tile (${nextTileName(tile)}); a card's style stays an option`,
          );
        }
      }
    }
  }
  problems.push(...showWhenProblems(tile, sections));
  return problems;
}

/** The same tile's next number, for a layout that becomes a tile of its own: ProductSection01 → ProductSection02. */
const nextTileName = (tile) => tile.replace(/(\d{2})$/, (number) => String(Number(number) + 1).padStart(2, "0"));

/** Each field of a tile's record, by its prop: where it is (`liveLayer.<section>.<group>.<prop>`), its section and itself. */
function fieldsByPropOf(sections) {
  const fields = new Map();
  for (const [key, section] of Object.entries(sections)) {
    for (const group of FIELD_GROUPS) {
      for (const field of section?.[group] ?? []) {
        if (typeof field?.prop === "string") fields.set(field.prop, { id: `liveLayer.${key}.${group}.${field.prop}`, section, field });
      }
    }
  }
  return fields;
}

/** A condition's kind: `value` (equal), `list` (any of), or `filled` (has a value, or hasn't). */
const conditionKind = (condition) => (Array.isArray(condition) ? "list" : condition !== null && typeof condition === "object" ? "filled" : "value");

/** What a condition lets through, to compare two: its values, or "filled"/"empty". */
const conditionAllows = (condition) => {
  const kind = conditionKind(condition);
  if (kind === "filled") return new Set([condition.filled === true ? "filled" : "empty"]);
  return new Set(kind === "list" ? condition : [condition]);
};
const isWithin = (inner, outer) => [...conditionAllows(inner)].every((allowed) => conditionAllows(outer).has(allowed));

/**
 * Whether a field can take `value`: one of a choice's options, on or off, a number in its range, words
 * within its length. Null when its type isn't one of those (a colour, a font): not judged here.
 */
function canTake(field, value) {
  switch (field.type) {
    case "enum":
      return (field.options ?? []).some((option) => option.value === value);
    case "boolean":
      return typeof value === "boolean";
    case "slider":
    case "number":
      return typeof value === "number" && Number.isFinite(value) && value >= field.min && value <= field.max;
    case "text":
    case "textarea":
    case "url":
      return typeof value === "string" && (!field.maxLength || value.length <= field.maxLength);
    default:
      return null;
  }
}

/**
 * A field's `showWhen` with its section's: every key of both must hold. A key in both keeps the field's,
 * which must let through only what the section's does (stricter), or the two can't be one condition.
 */
export function effectiveShowWhen(section, field) {
  const isConditions = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const fromSection = isConditions(section?.showWhen) ? section.showWhen : {};
  const own = isConditions(field?.showWhen) ? field.showWhen : {};
  const conditions = { ...fromSection, ...own };
  return Object.keys(conditions).length ? conditions : null;
}

/** A code default that isn't a plain value (a list, a sum, a call): the panel can't be told it. */
const NOT_PLAIN = Symbol("not a plain value");

/** A literal's value, following module constants and `DEFAULTS.x`; NOT_PLAIN for anything else (a list, a sum, a call). */
function plainValue(expression, constants, depth = 0) {
  let node = expression;
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  if (!node || depth > 5) return NOT_PLAIN;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) return -Number(node.operand.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isIdentifier(node)) return constants.has(node.text) ? plainValue(constants.get(node.text), constants, depth + 1) : NOT_PLAIN;
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && constants.has(node.expression.text)) {
    let object = constants.get(node.expression.text);
    while (object && (ts.isParenthesizedExpression(object) || ts.isAsExpression(object) || ts.isSatisfiesExpression(object))) object = object.expression;
    const property = object && ts.isObjectLiteralExpression(object)
      ? object.properties.find((candidate) => ts.isPropertyAssignment(candidate) && candidate.name.getText() === node.name.text)
      : undefined;
    return property ? plainValue(property.initializer, constants, depth + 1) : NOT_PLAIN;
  }
  return NOT_PLAIN;
}

/**
 * What the tile uses for each prop left unset: the defaults written in its component's props
 * (`layout = "row"`, `emptyLabel = DEFAULTS.emptyLabel`), read with the TypeScript compiler. prop →
 * `{ value }`, or `{ code }` when the default isn't a plain value. A prop without one isn't in the map.
 */
export function codeDefaultsOf(tile) {
  const sourceFile = parse(`${MODULES}/${tile}/index.tsx`);
  const constants = new Map();
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) constants.set(declaration.name.text, declaration.initializer);
    }
  }
  const component = sourceFile.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === tile);
  const props = component?.parameters[0]?.name;
  const defaults = new Map();
  if (!props || !ts.isObjectBindingPattern(props)) return defaults;
  for (const element of props.elements) {
    if (element.dotDotDotToken || !element.initializer) continue;
    const prop = (element.propertyName ?? element.name).getText(sourceFile);
    const value = plainValue(element.initializer, constants);
    defaults.set(prop, value === NOT_PLAIN ? { code: element.initializer.getText(sourceFile) } : { value });
  }
  return defaults;
}

/**
 * The `showWhen` and `default` rules: each key a field of this tile; each value or list one the named
 * field can take, `filled` only on words, a link or a list; a field named with a value or a list has a
 * `default`, the same as the tile's own code; no field hides behind itself, directly or round a loop; a
 * field behind a field that hides carries that field's conditions too; and nothing the app's Common
 * Buttons fill hides, or decides what hides (the panel can't see their app-wide values).
 */
function showWhenProblems(tile, sections) {
  const problems = [];
  const fields = fieldsByPropOf(sections);
  const codeDefaults = codeDefaultsOf(tile);
  const commonButtons = commonButtonPropsOf(tile);
  const filledBy = (prop) => [...commonButtons.get(prop)].map((bundle) => `useCommonButtons().${bundle}`).join(", ");
  const namedWithValue = new Map();

  // Each showWhen where it is written: a section's, or a field's.
  const written = [];
  for (const [key, section] of Object.entries(sections)) {
    if (section && "showWhen" in section) written.push({ where: `liveLayer.${key}.showWhen`, showWhen: section.showWhen });
  }
  for (const { id, field } of fields.values()) if ("showWhen" in field) written.push({ where: `${id}.showWhen`, showWhen: field.showWhen });
  for (const { where, showWhen } of written) {
    if (!showWhen || typeof showWhen !== "object" || Array.isArray(showWhen) || Object.keys(showWhen).length === 0) {
      problems.push(`"${where}": an object of conditions, { "<field>": <condition> }; leave it out to always show`);
      continue;
    }
    for (const [key, condition] of Object.entries(showWhen)) {
      const named = fields.get(key)?.field;
      if (!named) {
        problems.push(`"${where}": "${key}" is not a field of ${tile} (a showWhen names fields of its own tile)`);
        continue;
      }
      if (commonButtons.has(key)) {
        problems.push(`"${where}": names "${key}", which the app's Common Buttons fill (${filledBy(key)}): the panel can't see that app-wide value per tile, so it would judge "${key}" wrong`);
      }
      const kind = conditionKind(condition);
      if (kind === "filled") {
        if (Object.keys(condition).length !== 1 || typeof condition.filled !== "boolean") {
          problems.push(`"${where}.${key}": a condition is a value, a list of values, or { "filled": true } / { "filled": false }`);
        } else if (!FILLABLE_FIELD_TYPES.has(named.type)) {
          problems.push(`"${where}.${key}": "filled" is for words, a link or a list (${[...FILLABLE_FIELD_TYPES].join(", ")}); "${key}" is ${named.type}: name a value`);
        }
        continue;
      }
      const values = kind === "list" ? condition : [condition];
      if (values.length === 0) problems.push(`"${where}.${key}": an empty list lets nothing through`);
      if (!VALUE_FIELD_TYPES.has(named.type)) {
        problems.push(`"${where}.${key}": a value or a list names a choice, an on/off or a number (${[...VALUE_FIELD_TYPES].join(", ")}); "${key}" is ${named.type}: use { "filled": true }`);
        continue;
      }
      for (const value of values) {
        if (!canTake(named, value)) {
          const takes = named.type === "enum" ? `one of ${named.options.map((option) => JSON.stringify(option.value)).join(", ")}` : named.type === "boolean" ? "true or false" : `a number, ${named.min}–${named.max}`;
          problems.push(`"${where}.${key}": "${key}" can't be ${JSON.stringify(value)} (it takes ${takes})`);
        }
      }
      if (!namedWithValue.has(key)) namedWithValue.set(key, where);
    }
  }

  // A field named with a value or a list is judged by its default while unset, so it needs one.
  for (const [key, where] of namedWithValue) {
    const named = fields.get(key);
    if ("default" in named.field) continue;
    const code = codeDefaults.get(key);
    const hint = code && "value" in code ? `: ${JSON.stringify(code.value)}, as ${tile}'s code` : "";
    problems.push(`"${named.id}": "${where}" names it with a value, so it needs a "default" (what ${tile} uses while it's unset${hint})`);
  }

  // Each default is the tile's own: what its code uses for the prop left unset.
  for (const { id, field } of fields.values()) {
    if (!("default" in field)) continue;
    const taken = canTake(field, field.default);
    if (taken === false) problems.push(`"${id}.default": ${JSON.stringify(field.default)} isn't a value this ${field.type} field takes`);
    const code = codeDefaults.get(field.prop);
    if (!code) {
      problems.push(`"${id}.default": ${tile}'s code gives "${field.prop}" no default (\`${field.prop} = …\` in its props), so the panel and the tile can't be checked to agree on unset: give it one there, or leave "default" out`);
    } else if (!("value" in code)) {
      problems.push(`"${id}.default": ${tile}'s code default for "${field.prop}" is \`${code.code}\`, not a plain value, so "default" can't be checked against it`);
    } else if (code.value !== field.default) {
      problems.push(`"${id}.default": ${JSON.stringify(field.default)}, but ${tile}'s code uses ${JSON.stringify(code.value)} when "${field.prop}" is unset`);
    }
  }

  // Each field's own conditions, with its section's.
  const conditionsOf = new Map();
  for (const [key, section] of Object.entries(sections)) {
    for (const group of FIELD_GROUPS) {
      for (const field of section?.[group] ?? []) {
        const id = `liveLayer.${key}.${group}.${field.prop}`;
        const own = field.showWhen && typeof field.showWhen === "object" && !Array.isArray(field.showWhen) ? field.showWhen : {};
        const fromSection = section.showWhen && typeof section.showWhen === "object" && !Array.isArray(section.showWhen) ? section.showWhen : {};
        for (const [name, condition] of Object.entries(own)) {
          if (name in fromSection && !isWithin(condition, fromSection[name])) {
            problems.push(`"${id}.showWhen.${name}": its section's showWhen names "${name}" too, and this lets through what that doesn't: name it once, or narrow it here`);
          }
        }
        const conditions = effectiveShowWhen(section, field);
        if (!conditions) continue;
        conditionsOf.set(field.prop, { id, conditions });
        if (commonButtons.has(field.prop)) {
          const from = Object.keys(own).length === 0 ? " (its section's: give the section's other fields their own instead)" : "";
          problems.push(`"${id}": the app's Common Buttons fill "${field.prop}" (${filledBy(field.prop)}), which the panel can't see per tile, so it never hides: take off its showWhen${from}`);
        }
      }
    }
  }

  // A field behind another that hides carries that one's conditions too: the panel doesn't hide a field
  // because the one it names is hidden, so without them it would show alone.
  for (const [prop, { id, conditions }] of conditionsOf) {
    for (const name of Object.keys(conditions)) {
      const behind = conditionsOf.get(name);
      if (!behind || name === prop) continue;
      for (const [outer, outerCondition] of Object.entries(behind.conditions)) {
        if (outer === prop) continue;
        if (!(outer in conditions) || !isWithin(conditions[outer], outerCondition)) {
          problems.push(`"${id}": names "${name}", which shows only when "${outer}" is ${JSON.stringify(outerCondition)}: add that here too, or this shows while "${name}" is hidden`);
        }
      }
    }
  }

  // No loops: a field hidden behind itself, directly or through others.
  const state = new Map();
  const reported = new Set();
  const visit = (prop, trail) => {
    if (state.get(prop) === "done") return;
    if (state.get(prop) === "visiting") {
      const loop = [...trail.slice(trail.indexOf(prop)), prop];
      const key = [...loop].sort().join(",");
      if (!reported.has(key)) {
        reported.add(key);
        problems.push(`"${conditionsOf.get(prop).id}": showWhen goes round in a loop (${loop.join(" → ")}): one of them must show on its own`);
      }
      return;
    }
    state.set(prop, "visiting");
    for (const name of Object.keys(conditionsOf.get(prop)?.conditions ?? {})) if (conditionsOf.has(name)) visit(name, [...trail, prop]);
    state.set(prop, "done");
  };
  for (const prop of conditionsOf.keys()) visit(prop, []);
  return problems;
}

/** A list's columns: each a key of the item type, a control the list editor draws, labelled and bounded. */
function listColumnProblems(tile, id, field) {
  const problems = [];
  const keys = listItemKeysOf(tile, field.prop);
  if (!keys) return [`"${id}": a list is a TList<Item> prop, with Item an interface in the tile's own file`];
  for (const column of field.itemFields ?? []) {
    const columnId = `${id}.${column.prop}`;
    if (!keys.has(column.prop)) problems.push(`"${columnId}": not a key of the list's item type`);
    if (!LIST_CELL_TYPES.has(column.type)) problems.push(`"${columnId}": a list column is one of ${[...LIST_CELL_TYPES].join(", ")}`);
    if (typeof column.label !== "string" || !column.label) problems.push(`"${columnId}" needs a "label"`);
    for (const key of ["showWhen", "default"]) {
      if (key in column) problems.push(`"${columnId}": a list's column has no ${key}: the row's cells show together (${key} is for a field or a section)`);
    }
    problems.push(...fieldBoundsProblems(`"${columnId}"`, column));
  }
  return problems;
}
