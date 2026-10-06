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

/** The PM panel's controls (the dashboard renders each). */
const FIELD_TYPES = new Set([
  "text", "textarea", "boolean", "color", "typography", "spacing", "slider", "number", "enum", "icon", "url", "shopifyCollection",
]);
const FIELD_GROUPS = ["basic", "settings", "style"];
const DESCRIPTION_MAX = 160;

export const tileNames = () =>
  fs.readdirSync(path.join(ROOT, MODULES), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

export const readTileMeta = (tile) => JSON.parse(fs.readFileSync(path.join(ROOT, MODULES, tile, "meta.json"), "utf8"));

/** The optional props of `<Tile>Props`: what a Live Layer field may set. */
export function propsOf(tile) {
  const source = fs.readFileSync(path.join(ROOT, MODULES, tile, "index.tsx"), "utf8");
  const body = source.match(new RegExp(`export interface ${tile}Props \\{([\\s\\S]*?)\\n\\}`))?.[1] ?? "";
  return new Set([...body.matchAll(/^ {2}(\w+)\?:/gm)].map((match) => match[1]));
}

/** A control the PM can't push out of bounds: text has a length, numbers a range, choices options. */
export function fieldBoundsProblems(id, field) {
  const problems = [];
  if ((field.type === "text" || field.type === "textarea") && !field.maxLength) problems.push(`${id}: text needs maxLength`);
  if ((field.type === "slider" || field.type === "number") && (field.min == null || field.max == null)) problems.push(`${id}: ${field.type} needs min and max`);
  if (field.type === "enum" && !field.options?.length) problems.push(`${id}: enum needs options`);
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
  for (const [key, section] of Object.entries(sections)) {
    if (typeof section?.label !== "string" || !section.label) problems.push(`"liveLayer.${key}" needs a "label"`);
    for (const extra of Object.keys(section ?? {})) {
      if (extra !== "label" && !FIELD_GROUPS.includes(extra)) problems.push(`"liveLayer.${key}.${extra}": a section has only label, basic, settings and style`);
    }
    for (const group of FIELD_GROUPS) {
      for (const field of section?.[group] ?? []) {
        const id = `liveLayer.${key}.${group}.${field.prop}`;
        if (!props.has(field.prop)) problems.push(`"${id}": not a prop of ${tile}Props`);
        if (!FIELD_TYPES.has(field.type)) problems.push(`"${id}": type "${field.type}" is not a PM control (${[...FIELD_TYPES].join(", ")})`);
        if (typeof field.label !== "string" || !field.label) problems.push(`"${id}" needs a "label"`);
        problems.push(...fieldBoundsProblems(`"${id}"`, field));
      }
    }
  }
  return problems;
}
