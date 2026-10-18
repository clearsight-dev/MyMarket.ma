/**
 * A tile's record, `src/components/modules/<Tile>/meta.json` (docs/ARCHITECTURE.md §6.2): its name, a
 * one-sentence description, its categories, the packages it imports, and its Live Layer fields.
 * scripts/gen-live-layer-schema.mjs builds the PM panel from the fields; scripts/check-tiles.mjs checks
 * the whole record with `checkTileMeta`.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./ast.mjs";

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
 * is the product picker that stores a handle (a banner that opens a product, 2026-10-18).
 */
const FIELD_TYPES = new Set([
  "text", "textarea", "boolean", "color", "typography", "spacing", "slider", "number", "enum", "icon", "url",
  "shopifyCollectionHandle", "shopifyProductHandle", "shopifyCollectionList", "shopifyProductList", "shopifyResourceList", "list",
]);
/**
 * The type a Shopify field's prop is written with (`@tiledev/types` 0.2.0). The dashboard picks a control
 * from the prop's type as well as from `meta.json`, so the two must agree (found 2026-10-18: three tiles
 * typed a handle `TShopifyCollection`, which the dashboard reads as the whole record).
 */
const PROP_TYPE_OF_FIELD = {
  shopifyCollectionHandle: "TShopifyCollectionHandle",
  shopifyProductHandle: "TShopifyProductHandle",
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
      if (extra !== "label" && !FIELD_GROUPS.includes(extra)) problems.push(`"liveLayer.${key}.${extra}": a section has only label, basic, settings and style`);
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
      }
    }
  }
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
    problems.push(...fieldBoundsProblems(`"${columnId}"`, column));
  }
  return problems;
}
