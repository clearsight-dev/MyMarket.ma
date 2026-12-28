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
 * RewardsBubble01 is `others` and `smile`; StoreCreditBalance01 only `storeCredit`.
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
 * `ShopifyResourcePicker` has had it since 2026-08, tile-web-v2-shopify 91d6ad0). `layout` is the tile's
 * Layout, a radio group of picture cards (decided 2026-10-20, Head of Engineering): each option one of the
 * designs in the record's `layouts`, which the generator writes into the field (rule 16, `layoutProblems`).
 * `radio` is a choice of up to 5 drawn as a row of buttons, `enum` a longer one in a dropdown (decided
 * 2026-10-20, Head of Engineering: "drop-down UI is not the best one"; same `options`). `alignment` is a
 * choice of left, center and right, drawn as the alignment icons (decided the same day: "use alignment
 * control in dashboard"): its `options` are `{ value }` alone, some of "left", "center", "right" in that
 * order, and only on a field that lines things up (`align`, `…Align`; `alignmentProblems`).
 */
/** A shape as the aspect-ratio control keeps it: "W:H", from 1:2 to 3:1 (its custom ratio's range). */
function isRatio(value) {
  if (typeof value !== "string" || !/^\d+(\.\d+)?:\d+(\.\d+)?$/.test(value)) return false;
  const [width, height] = value.split(":").map(Number);
  return width > 0 && height > 0 && width / height >= 0.5 && width / height <= 3;
}
const FIELD_TYPES = new Set([
  "text", "textarea", "boolean", "color", "typography", "spacing", "slider", "number", "enum", "radio", "alignment", "icon", "url", "image", "video", "layout", "aspectRatio",
  "link", "shopifyCollectionHandle", "shopifyProductHandle", "shopifyBlogHandle", "shopifyCollectionList", "shopifyProductList", "shopifyResourceList", "list",
]);
/**
 * The type a Shopify field's prop is written with (`@tiledev/types` 0.2.0). The dashboard picks a control
 * from the prop's type as well as from `meta.json`, so the two must agree (found 2026-10-18: three tiles
 * typed a handle `TShopifyCollection`, which the dashboard reads as the whole record).
 */
const PROP_TYPE_OF_FIELD = {
  // The dashboard's picture picker (upload or pick an asset), which keeps a plain https URL; a link to
  // anything else is `url`. Until 2026-10-21 every picture was a `url` field, a text box for an address.
  image: "TImage",
  // The dashboard's Bunny Stream picker, which keeps the video's HLS address (`https://<pull zone>/<id>/playlist.m3u8`,
  // tile-web-v2-shopify `BunnyStreamEditor` in URL mode): the tile plays a URL, so its prop is a TUrl. Not TVideo, which
  // the dashboard reads as the bare Bunny id (its `bunnyStream` field) that a tile can't play. Until 2026-10-21 a
  // video was a `url` field, a text box for an address.
  video: "TUrl",
  // The dashboard's aspect-ratio control (`AspectRatioControl`): Square, Landscape and Portrait buttons and a custom
  // ratio, kept as "W:H". A shape the PM picks is one of these, never a list of ratios to choose from (asked
  // 2026-10-21: "we need to use aspectratio control").
  aspectRatio: "TAspectRatio",
  // The dashboard's link control (`LinkInput`, tile-web-v2-shopify a72b33e): Collection · Product · Page · Screen ·
  // Nothing, then that kind's picker; one destination, or null for no tap (`@tiledev/types` 0.3.0, decided
  // 2026-10-27: "A typed object"). It replaces a tile's collection, product and page fields, of which one
  // silently overrode the others.
  link: "TLink",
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
 * switch: filled, it would take the store's first collections from the tile's other collection fields.
 * Its one user, ProductSection01's collection tabs (2026-10-18), went with that tile's split (2026-10-20):
 * ProductTabs01's tabs are its content, filled on a drop.
 */
const LIST_FIELD_TYPES = new Set(["shopifyCollectionList", "shopifyProductList", "shopifyResourceList", "list"]);
/**
 * The dashboard's Shopify list pickers (`ShopifyResourceListPicker`): each needs `max`, and may say
 * `"cardImage": false` when its tile draws no picture, so the panel offers none and a drop fills it with
 * any collection, not only one with a picture (tile-web-v2-shopify 67259a6 for `shopifyResourceList`).
 */
const SHOPIFY_LIST_TYPES = new Set(["shopifyCollectionList", "shopifyProductList", "shopifyResourceList"]);
/**
 * What a list's column can be: the dashboard's list editor draws these in a row (`ListEditorControl`; its
 * Shopify pickers are `SHOPIFY_FIELD_TYPES`, the product picker among them: a slide that opens a product,
 * 2026-10-20).
 */
const LIST_CELL_TYPES = new Set(["text", "url", "image", "video", "number", "boolean", "color", "enum", "radio", "icon", "link", "shopifyCollectionHandle", "shopifyProductHandle"]);
/** The most choices a `radio` takes, and the fewest an `enum` (a dropdown) may: more buttons than fit a row are a dropdown's. */
const MOST_RADIO_OPTIONS = 5;
/** What an alignment chooses from, in its order. */
const ALIGNMENTS = ["left", "center", "right"];
/** The most rows a list field may declare: lists are drawn without recycling, so 15 by §6.4's list rule; 20 here, as MyMarket has 16 categories on Home. */
const LIST_MAX_ITEMS = 20;
const FIELD_GROUPS = ["basic", "settings", "style"];
const DESCRIPTION_MAX = 160;
/**
 * The most characters a field's label, or a choice's, may show in the panel: two lines of its label
 * column, which fits about 18 (decided 2026-10-20, Head of Engineering: "Labels getting cut off"; the
 * dashboard's measure, tile-web-v2-shopify docs/live-layer-field-types.md). Aim for one line, 18; what
 * explains the field goes in its `help`.
 */
export const MOST_LABEL_CHARACTERS = 36;
const SEPARATORS = /^[\s:—–\-·|/]+/;
/**
 * A field's label as the panel shows it: its group's name trimmed off the front ("View All Border
 * Color" under "View All" reads "Border Color"), as the dashboard's `labelWithinGroup` does.
 */
export function shownLabel(label, groupLabel) {
  const clean = String(label ?? "").trim();
  const group = String(groupLabel ?? "").trim();
  if (!clean || !group || !clean.toLowerCase().startsWith(group.toLowerCase())) return clean;
  const rest = clean.slice(group.length);
  if (rest && !SEPARATORS.test(rest)) return clean;
  const stripped = rest.replace(SEPARATORS, "");
  return stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : clean;
}
/** A label too long for the panel, and the choices too long for their buttons, as messages. */
export function labelProblems(id, field, groupLabel) {
  const problems = [];
  const shown = shownLabel(field.label, groupLabel);
  if (shown.length > MOST_LABEL_CHARACTERS) {
    problems.push(`${id}: "${shown}" is ${shown.length} characters; a label is at most ${MOST_LABEL_CHARACTERS} (two lines of the panel), 18 at best: plain words, and what explains it in "help"`);
  }
  for (const option of field.options ?? []) {
    if (typeof option?.label === "string" && option.label.length > MOST_LABEL_CHARACTERS) {
      problems.push(`${id}: the choice "${option.label}" is ${option.label.length} characters; at most ${MOST_LABEL_CHARACTERS}, 18 at best`);
    }
  }
  return problems;
}
/**
 * The most layouts a tile has (decided 2026-10-18, Head of Engineering): more is refused, and a 6th
 * layout is a new tile. A card's style (its photo's place, its button) stays an option.
 */
const MOST_LAYOUTS = 5;
/**
 * What a layout never sets: what the PM types or picks as content (words, links, pictures, collections,
 * lists). A layout is only look (decided 2026-10-20, Head of Engineering).
 */
const CONTENT_FIELD_TYPES = new Set([
  "text", "textarea", "url", "image", "video", "link", "shopifyCollectionHandle", "shopifyProductHandle", "shopifyBlogHandle", ...LIST_FIELD_TYPES,
]);
/** What a PM fine-tunes, under Advanced (rule 18, decided 2026-10-20): a number, a spacing box, a typography. */
const FINE_TUNING_TYPES = new Set(["slider", "number", "spacing", "typography"]);
/** A layout's own keys: its id, the words over its picture, the picture's address and what it sets. */
const LAYOUT_KEYS = new Set(["id", "label", "picture", "values"]);
/** A spacing box's sides (`TSpacing`), and what a typography value may hold (`TTypography`). */
const SPACING_SIDES = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginRight", "marginBottom", "marginLeft"];
const TEXT_TRANSFORMS = new Set(["none", "uppercase", "lowercase", "capitalize"]);
/** A colour written out (`#…`, `rgb(…)`, `rgba(…)`, `transparent`) or a theme colour (`colors.primary`). */
const COLOUR = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\([^)]*\)|transparent|colors\.\w+)$/i;
/**
 * `showWhen` (decided 2026-10-18, Head of Engineering): on a field, or on a section (every field in it),
 * `{ "<another field of this tile>": <condition>, … }`, every key holding. A condition is a value
 * (`true`, `"grid"`, `2`), a list of values (any of them), or `{ "filled": true }` / `{ "filled": false }`
 * (has a value / hasn't). The panel shows the field only then, judging each named field by its value,
 * else its `default`; a hidden field keeps its value. The dashboard's style props use the same name and
 * meaning (tile-web-v2-shopify `component-schemas/shared/types.ts`). A value or a list names a choice,
 * an on/off or a number; `filled` names words, a link or a list.
 */
const VALUE_FIELD_TYPES = new Set(["enum", "radio", "alignment", "layout", "boolean", "slider", "number", "aspectRatio"]);
const FILLABLE_FIELD_TYPES = new Set(["text", "textarea", "url", "image", "video", "link", ...LIST_FIELD_TYPES]);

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

/**
 * The keys of a list prop's item type with each one's type as written (`items?: TList<CollectionsGridItem>`
 * → title: "TText", collectionHandle: "TShopifyCollectionHandle", …).
 */
function listItemTypesOf(tile, prop) {
  const itemType = propTypesOf(tile)[prop]?.match(/^TList<(\w+)>$/)?.[1];
  if (!itemType) return null;
  const source = fs.readFileSync(path.join(ROOT, MODULES, tile, "index.tsx"), "utf8");
  const body = source.match(new RegExp(`export interface ${itemType} \\{([\\s\\S]*?)\\n\\}`))?.[1];
  return body ? new Map([...body.matchAll(/^ {2}(\w+)\??:\s*([^;]+);/gm)].map((match) => [match[1], match[2].trim()])) : null;
}

/**
 * A control the PM can't push out of bounds: text has a length, numbers a range, choices options; and
 * `cardImage` only on a Shopify list, `fillOnDrop` only on a list, each true or false.
 */
export function fieldBoundsProblems(id, field) {
  const problems = [];
  if ((field.type === "text" || field.type === "textarea") && !field.maxLength) problems.push(`${id}: text needs maxLength`);
  if ((field.type === "slider" || field.type === "number") && (field.min == null || field.max == null)) problems.push(`${id}: ${field.type} needs min and max`);
  if ((field.type === "enum" || field.type === "radio") && !field.options?.length) problems.push(`${id}: ${field.type} needs options`);
  if (field.type === "radio" && field.options?.length > MOST_RADIO_OPTIONS) {
    problems.push(`${id}: ${field.options.length} choices are a dropdown's: "enum" (a radio has at most ${MOST_RADIO_OPTIONS})`);
  }
  if (field.type === "alignment") {
    const values = (field.options ?? []).map((option) => option?.value);
    const inOrder = ALIGNMENTS.filter((value) => values.includes(value));
    if (values.length < 2 || values.some((value) => !ALIGNMENTS.includes(value)) || values.join() !== inOrder.join()) {
      problems.push(`${id}: an alignment's options are 2 or 3 of ${ALIGNMENTS.map((value) => `{ "value": "${value}" }`).join(", ")}, in that order, each once`);
    }
  }
  // A shape is the aspect-ratio control: its three buttons (`presets`, "W:H" for Square, Landscape and Portrait,
  // in that order, each optional) and a custom ratio, not a list of ratios.
  if ((field.type === "enum" || field.type === "radio") && field.options?.length && field.options.every((option) => isRatio(option?.value))) {
    problems.push(`${id}: a choice of shapes is an "aspectRatio" field (the dashboard's aspect-ratio control), its prop a TAspectRatio`);
  }
  if (field.type === "aspectRatio" && field.options) problems.push(`${id}: an aspectRatio field has no options; its buttons are "presets"`);
  if ("presets" in field && (field.type !== "aspectRatio" || !Array.isArray(field.presets) || field.presets.length > 3 || !field.presets.every(isRatio))) {
    problems.push(`${id}: "presets" is an aspectRatio field's, at most 3 "W:H" shapes (Square, Landscape, Portrait), 1:2 to 3:1`);
  }
  if (field.type === "enum" && field.options?.length && field.options.length <= MOST_RADIO_OPTIONS) {
    problems.push(`${id}: ${field.options.length} choices are buttons: "radio", not a dropdown (decided 2026-10-20, Head of Engineering: "drop-down UI is not the best one")`);
  }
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

/**
 * Whether a field lines things up along their line: its prop is `align` or ends in `Align` (`textAlign`,
 * `titleAlign`, `wordsAlign`, `dotsAlign`, `labelAlign`). Only these are alignments; a side choice that
 * happens to take "left" and "right" (`picturePosition`, `statusPlacement`: which side a part sits on) is
 * a radio with its words, "Left" and "Right" (decided 2026-10-20, Head of Engineering: side choices
 * aren't text alignment).
 */
const isAlignmentProp = (prop) => typeof prop === "string" && /^(align|\w+Align)$/.test(prop);

/**
 * The tabs (decided 2026-10-27, Head of Engineering: "Basic should have all essentials only like what
 * collection, what product, lists, or other essential properties"; the old Apptile tiles' Properties held
 * about two fields each). Basic: the layout, what the tile shows, where a tap goes and its main words.
 * Settings: what shows and how much, how it behaves, every other word, extra pictures and icons. Style:
 * the look. What this checks is the part a field's type and name settle; a switch, a choice or a number
 * goes to Settings or Style by what it does, and is only kept out of Basic.
 */
const BASIC_ONLY_TYPES = new Set(["layout", "url", "link", "shopifyCollectionHandle", "shopifyProductHandle", "shopifyBlogHandle", ...LIST_FIELD_TYPES]);
const STYLE_ONLY_TYPES = new Set(["color", "typography", "spacing", "aspectRatio", "alignment"]);
const CHOICE_TYPES = new Set(["boolean", "radio", "enum", "slider", "number"]);
/** The words a tile is about (its heading, its button); every other word (a badge, a state, a message) is Settings'. */
const MAIN_WORDS = new Set(["heading", "title", "subheading", "subtitle", "body", "caption", "description", "buttonLabel", "label", "text", "message", "name"]);
/** A picture beside the one the tile shows (a logo on a tag, a placeholder): Settings'. */
const EXTRA_PICTURE = /(logo|placeholder|badge|icon|fallback|poster)/i;
function tabProblems(id, field, group) {
  const tab = { basic: "Basic", settings: "Settings", style: "Style" };
  const wrong = (right, why) => (group === right ? [] : [`${id}: ${why}, so its tab is ${tab[right]}, not ${tab[group]} (the tabs' rule of 2026-10-27)`]);
  if (BASIC_ONLY_TYPES.has(field.type)) return wrong("basic", `a ${field.type} field is what the tile shows or where a tap goes`);
  if (STYLE_ONLY_TYPES.has(field.type)) return wrong("style", `a ${field.type} field is the look`);
  if (field.type === "icon") return wrong("settings", "an icon is which glyph a part shows");
  if (field.type === "text" || field.type === "textarea") {
    return MAIN_WORDS.has(field.prop) ? wrong("basic", `"${field.prop}" is the tile's main words`) : wrong("settings", `"${field.prop}" is words beside the tile's main ones`);
  }
  if (field.type === "image" || field.type === "video") {
    return EXTRA_PICTURE.test(field.prop) ? wrong("settings", `"${field.prop}" is a picture beside the one the tile shows`) : wrong("basic", `"${field.prop}" is what the tile shows`);
  }
  if (CHOICE_TYPES.has(field.type) && group === "basic") return [`${id}: a ${field.type} is a setting or a look, never an essential: Settings or Style (the tabs' rule of 2026-10-27)`];
  return [];
}

/**
 * An alignment written as a plain choice, or a plain choice written as an alignment (decided 2026-10-20):
 * an `…Align` field choosing only among left, center and right is an alignment, drawn as the dashboard's
 * alignment icons; any other field isn't one. `prop` is the field's prop, else the last part of its id.
 */
export function alignmentProblems(id, field) {
  const prop = field.prop ?? String(field.id ?? id).replace(/"/g, "").split(".").pop();
  if (field.type === "alignment" && !isAlignmentProp(prop)) {
    return [`${id}: only a field that lines up words, a heading, a label or dots (its prop "align" or "…Align") is an alignment; a side choice such as "${prop}" is a "radio" with its words, "Left" and "Right" (decided 2026-10-20, Head of Engineering)`];
  }
  if (field.type !== "enum" && field.type !== "radio") return [];
  if (!isAlignmentProp(prop)) return [];
  if (!field.options?.length || !field.options.every((option) => ALIGNMENTS.includes(option?.value))) return [];
  return [`${id}: a choice of ${field.options.map((option) => option.value).join(", ")} is an alignment: "type": "alignment" (decided 2026-10-20, Head of Engineering: "use alignment control in dashboard")`];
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
  const codeDefaults = codeDefaultsOf(tile);
  problems.push(...layoutProblems(tile, meta, propTypes));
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
        if (propTypes[field.prop] === "TAspectRatio" && field.type !== "aspectRatio") {
          problems.push(`"${id}": a TAspectRatio prop is an "aspectRatio" field (the dashboard's aspect-ratio control), not "${field.type}"`);
        }
        // A shape a PM picks as a proportion is the aspect-ratio control (decided 2026-10-21: "we need to use
        // aspectratio control"); eight shapes stayed number sliders until 2026-10-27 ("Picture Shape should be
        // aspectratio control rather than a slider"). An outline (a circle, an arch, a pill) is a choice.
        const numberShape = /\bshape\b/i.test(field.label ?? "") && (field.type === "slider" || field.type === "number");
        if ((/aspectratio$/i.test(field.prop) || numberShape) && field.type !== "aspectRatio") {
          problems.push(`"${id}": a shape is an "aspectRatio" field (the dashboard's aspect-ratio control, a TAspectRatio prop), not "${field.type}"`);
        }
        if (propTypes[field.prop] === "TLink" && field.type !== "link") {
          problems.push(`"${id}": a TLink prop is a "link" field (the dashboard's link control), not "${field.type}"`);
        }
        if (propTypes[field.prop] === "TImage" && field.type !== "image") {
          problems.push(`"${id}": a TImage prop is an "image" field (the dashboard's picture picker), not "${field.type}"`);
        }
        if (!FIELD_TYPES.has(field.type)) {
          const hint = field.type === "shopifyCollection" ? ": it stores the collection's whole record; a handle is shopifyCollectionHandle" : "";
          problems.push(`"${id}": type "${field.type}" is not a PM control (${[...FIELD_TYPES].join(", ")})${hint}`);
        }
        if (typeof field.label !== "string" || !field.label) problems.push(`"${id}" needs a "label"`);
        else problems.push(...labelProblems(`"${id}"`, field, section.label));
        problems.push(...alignmentProblems(`"${id}"`, field));
        problems.push(...tabProblems(`"${id}"`, field, group));
        if (field.type === "alignment" && !("default" in field)) {
          const code = codeDefaults.get(field.prop);
          if (code && "value" in code) problems.push(`"${id}": an alignment names its default, the code's: "default": ${JSON.stringify(code.value)}`);
        }
        if (FINE_TUNING_TYPES.has(field.type) && field.advanced !== true) {
          problems.push(`"${id}": a ${field.type} is fine-tuning, behind "Show advanced": "advanced": true (rule 18: a PM sees the Layout, the content and a few switches first)`);
        }
        problems.push(...fieldBoundsProblems(`"${id}"`, field));
        if (field.type === "list") problems.push(...listColumnProblems(tile, id, field));
        // A part's look (a sheet's, a toolbar's, a card's) is a plain choice called "… Style" (rule 16).
        if (field.prop !== "layout" && (field.type === "enum" || field.type === "radio") && typeof field.label === "string" && /\blayout\b/i.test(field.label)) {
          problems.push(`"${id}": "${field.label}": only the tile's own Layout is called a layout; a part's look is "… Style" ("Sort Sheet Style"), a plain choice (rule 16)`);
        }
      }
    }
  }
  problems.push(...showWhenProblems(tile, withLayoutOptions(sections, meta.layouts)));
  return problems;
}

/**
 * The record's sections with the Layout field's options filled in from `layouts`, as the generator writes
 * them, so a `showWhen` or a `default` naming a layout is checked against the layouts there are.
 */
function withLayoutOptions(sections, layouts) {
  if (!Array.isArray(layouts)) return sections;
  const options = layouts.filter((layout) => layout && typeof layout === "object").map((layout) => ({ value: layout.id, label: layout.label }));
  return Object.fromEntries(
    Object.entries(sections).map(([key, section]) => [
      key,
      section && typeof section === "object"
        ? Object.fromEntries(
            Object.entries(section).map(([group, fields]) => [
              group,
              FIELD_GROUPS.includes(group) && Array.isArray(fields)
                ? fields.map((field) => (field?.type === "layout" ? { ...field, options } : field))
                : fields,
            ]),
          )
        : section,
    ]),
  );
}

/** The literal values of a `TEnum<"a" | "b">` prop, as written in the tile's props; null for another type. */
const enumValuesOf = (propType) => (/^TEnum<[^>]+>$/.test(propType ?? "") ? [...propType.matchAll(/"([^"]+)"/g)].map((match) => match[1]) : null);

/**
 * Whether a layout can set `field` to `value`: what the field's control can hold. A choice one of its
 * options, an on/off, a number in range, a colour written out or a theme colour, an icon's name, a spacing
 * box of sides of 0 or more, a typography value of its own keys. Never content, never another Layout.
 */
function layoutCanSet(field, value) {
  const isObject = value !== null && typeof value === "object" && !Array.isArray(value);
  switch (field.type) {
    case "enum":
    case "radio":
    case "alignment":
    case "boolean":
    case "slider":
    case "number":
    case "aspectRatio":
      return canTake(field, value) === true;
    case "color":
      return typeof value === "string" && COLOUR.test(value.trim());
    case "icon":
      return typeof value === "string" && value.trim() !== "";
    case "spacing":
      return isObject && Object.entries(value).every(([side, size]) => SPACING_SIDES.includes(side) && typeof size === "number" && Number.isFinite(size) && size >= 0);
    case "typography":
      return (
        isObject &&
        Object.entries(value).every(([key, part]) => {
          if (key === "fontSize" || key === "lineHeight") return typeof part === "number" && part > 0;
          if (key === "letterSpacing") return typeof part === "number" && part >= -1 && part <= 3;
          if (key === "fontWeight") return typeof part === "string" && /^([1-9]00|normal|bold)$/.test(part);
          if (key === "textTransform") return TEXT_TRANSFORMS.has(part);
          if (key === "fontFamily") return typeof part === "string" && part.trim() !== "";
          return false;
        })
      );
    default:
      return false;
  }
}

/**
 * The Layout (rule 16, decided 2026-10-20, Head of Engineering: "Layout means a set of design: 1 layout
 * changes 10 things, so you show 1 layout option, not 10 options to achieve 1 view"). A tile that has a
 * `layout` names its designs in the record's `layouts`, 2 to 5, each `{ id, label, picture, values }`:
 * its id is one of the prop's `TEnum` values (what the tile already draws), its picture an https address,
 * and `values` every field it sets, which the dashboard writes into the tile when the PM picks it,
 * over what the PM had set. So:
 * - every layout sets the same fields (picking one resets all another may have set), each named by its
 *   prop (no dots: the dashboard writes it at `<llPath>.<prop>`), never `layout` itself, never content,
 *   never a field the Common Buttons fill (a tile's own value would hide the app-wide one), each to a
 *   value its control can hold; a spacing box or a typography is written whole, so it names every side
 *   or key the design means, and a side left out is the tile's own;
 * - the first is the tile's own defaults: a drop with nothing set looks like it (each value the field's
 *   `default` or the code's; a spacing box or a typography the code gives none is `{}`, which draws the
 *   tile's own). `src/test/layouts.test.tsx` checks it draws exactly as nothing set;
 * - the field is `{ prop: "layout", label: "Layout", type: "layout", default: <the first's id> }`, the
 *   first field of the first section's Basic, always shown. The generator fills in its options.
 */
function layoutProblems(tile, meta, propTypes) {
  const problems = [];
  const sections = meta.liveLayer;
  const fields = fieldsByPropOf(sections);
  const field = fields.get("layout");
  const layouts = meta.layouts;
  for (const { id, field: other } of fields.values()) {
    if (other.type === "layout" && other.prop !== "layout") problems.push(`"${id}": only the "layout" prop is a Layout; a part's look is a plain choice called "… Style"`);
  }
  if (!field && layouts === undefined) return problems;
  if (!field) return [...problems, `"layouts": ${tile} has no "layout" field to pick them with (liveLayer, the first field of the first section's basic)`];
  if (field.field.type !== "layout") {
    return [...problems, `"${field.id}": a tile's layout is a set of designs: type "layout", its designs in the record's "layouts" (rule 16), not ${field.field.type}`];
  }
  if (!Array.isArray(layouts)) return [...problems, `"layouts" is missing: ${tile}'s designs, [{ id, label, picture, values }] (rule 16)`];

  const [firstKey, firstSection] = Object.entries(sections)[0] ?? [];
  if (firstSection?.basic?.[0]?.prop !== "layout") {
    problems.push(`"${field.id}": the Layout is the first field of the first section's basic (liveLayer.${firstKey}.basic[0])`);
  }
  if (field.field.label !== "Layout") problems.push(`"${field.id}": the Layout field's label is "Layout"`);
  if (effectiveShowWhen(field.section, field.field)) problems.push(`"${field.id}": the Layout always shows: no showWhen on it or its section`);
  if (layouts.length > MOST_LAYOUTS) {
    problems.push(
      `"layouts": ${layouts.length} layouts; a tile has at most ${MOST_LAYOUTS} (decided 2026-10-18, Head of Engineering). A 6th layout is a new tile (${nextTileName(tile)}); a card's style stays an option`,
    );
  }
  if (layouts.length < 2) problems.push(`"layouts": ${layouts.length} layout${layouts.length === 1 ? " is" : "s are"} no choice: a tile with a Layout has 2 to ${MOST_LAYOUTS}`);

  const drawn = enumValuesOf(propTypes.layout);
  if (!drawn) problems.push(`"layouts": ${tile}Props' layout is a TEnum of the layouts' ids, not ${propTypes.layout ?? "missing"}`);
  const commonButtons = commonButtonPropsOf(tile);
  const codeDefaults = codeDefaultsOf(tile);
  const seen = new Set();
  let firstKeys = null;
  layouts.forEach((layout, index) => {
    const where = `"layouts[${index}]"`;
    if (!layout || typeof layout !== "object" || Array.isArray(layout)) return void problems.push(`${where}: a layout is { id, label, picture, values }`);
    for (const key of Object.keys(layout)) if (!LAYOUT_KEYS.has(key)) problems.push(`${where}: "${key}" isn't part of a layout (${[...LAYOUT_KEYS].join(", ")})`);
    if (typeof layout.id !== "string" || !layout.id) problems.push(`${where} needs an "id"`);
    else {
      if (seen.has(layout.id)) problems.push(`${where}: id "${layout.id}" twice`);
      seen.add(layout.id);
      if (drawn && !drawn.includes(layout.id)) problems.push(`${where}: "${layout.id}" isn't a layout ${tile} draws (its props' layout takes ${drawn.map((value) => `"${value}"`).join(", ")})`);
    }
    if (typeof layout.label !== "string" || !layout.label.trim()) problems.push(`${where} needs a "label", the words over its picture`);
    else if (layout.label.length > MOST_LABEL_CHARACTERS) problems.push(`${where}: its label is ${layout.label.length} characters; at most ${MOST_LABEL_CHARACTERS}, 18 at best`);
    if (typeof layout.picture !== "string" || !/^https:\/\/\S+$/.test(layout.picture)) {
      problems.push(`${where}: "picture" is the https address of the layout's picture (node scripts/layout-pictures.mjs draws and uploads it)`);
    }
    const values = layout.values;
    if (!values || typeof values !== "object" || Array.isArray(values)) return void problems.push(`${where}: "values" is an object, field → value`);
    const keys = Object.keys(values).sort();
    if (firstKeys === null) firstKeys = keys;
    else if (keys.join() !== firstKeys.join()) {
      const missing = firstKeys.filter((key) => !keys.includes(key));
      const extra = keys.filter((key) => !firstKeys.includes(key));
      problems.push(
        `${where}: every layout sets the same fields, so picking one resets what another set:${missing.length ? ` it leaves out ${missing.join(", ")}` : ""}${extra.length ? ` it sets ${extra.join(", ")}, which layouts[0] doesn't` : ""}`,
      );
    }
    for (const [prop, value] of Object.entries(values)) {
      const at = `${where}.values.${prop}`;
      const named = fields.get(prop)?.field;
      if (prop.includes(".")) problems.push(`${at}: a prop's name, without dots (the dashboard writes each at <llPath>.<prop>)`);
      else if (prop === "layout") problems.push(`${at}: a layout's values never hold the layout itself`);
      else if (!named) problems.push(`${at}: not a field of ${tile} (a layout sets only fields of its own tile)`);
      else if (CONTENT_FIELD_TYPES.has(named.type)) problems.push(`${at}: a ${named.type} field is content the PM gives; a layout sets only look`);
      else if (commonButtons.has(prop)) problems.push(`${at}: the app's Common Buttons fill "${prop}": a layout setting it on the tile would hide the app-wide value`);
      else if (!layoutCanSet(named, value)) problems.push(`${at}: ${JSON.stringify(value)} isn't a value this ${named.type} field holds`);
      else if (index === 0) {
        // The first layout is the tile's own defaults.
        const code = codeDefaults.get(prop);
        if ("default" in named && named.default !== value) problems.push(`${at}: ${JSON.stringify(value)}, but the field's default is ${JSON.stringify(named.default)}: the first layout is the tile's own defaults`);
        else if (code && "value" in code && code.value !== value) problems.push(`${at}: ${JSON.stringify(value)}, but ${tile}'s code uses ${JSON.stringify(code.value)} when "${prop}" is unset: the first layout is the tile's own defaults`);
        else if (!code && (named.type === "spacing" || named.type === "typography") && Object.keys(value).length) {
          problems.push(`${at}: the first layout is the tile's own defaults; a ${named.type} the code gives no default is {}, which draws the tile's own`);
        }
      }
    }
  });
  if (field.field.default !== layouts[0]?.id) problems.push(`"${field.id}.default": the first layout's id, ${JSON.stringify(layouts[0]?.id)}: a drop with nothing set looks like the first layout`);
  return problems;
}

/** The same tile's next number, for a layout that becomes a tile of its own: ProductCarousel01 → ProductCarousel02. */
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

/** Where each kind of `link` keeps its destination (`TLink`). */
const LINK_DESTINATION = { collection: "handle", product: "handle", page: "url", screen: "screen" };

/** A `link` value: null (no tap), or one kind with its destination and nothing else. */
function isLink(value) {
  if (value === null) return true;
  if (typeof value !== "object" || Array.isArray(value)) return false;
  const key = LINK_DESTINATION[value.type];
  return typeof key === "string" && typeof value[key] === "string" && Object.keys(value).length === 2;
}

/**
 * Whether a field can take `value`: one of a choice's options, on or off, a number in its range, words
 * within its length. Null when its type isn't one of those (a colour, a font): not judged here.
 */
function canTake(field, value) {
  switch (field.type) {
    case "enum":
    case "radio":
    case "alignment":
    case "layout":
      return (field.options ?? []).some((option) => option.value === value);
    case "boolean":
      return typeof value === "boolean";
    case "slider":
    case "number":
      return typeof value === "number" && Number.isFinite(value) && value >= field.min && value <= field.max;
    case "text":
    case "textarea":
    case "url":
    case "image":
    case "video":
      return typeof value === "string" && (!field.maxLength || value.length <= field.maxLength);
    case "aspectRatio":
      return isRatio(value);
    case "link":
      return isLink(value);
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
 *
 * A colour's default is the second argument where the tile draws it, `getThemeValue(dividerColor,
 * "#E2E2E2")` (§6.2 rule 19, 2026-10-22): read for a prop with no default in its props, when every such
 * call gives the same plain value (different ones are `{ code }`).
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
  /** A prop with no default in the props, by the name the component reads it with. */
  const withoutDefault = new Map();
  for (const element of props.elements) {
    if (element.dotDotDotToken) continue;
    const prop = (element.propertyName ?? element.name).getText(sourceFile);
    if (!element.initializer) {
      if (ts.isIdentifier(element.name)) withoutDefault.set(element.name.text, prop);
      continue;
    }
    const value = plainValue(element.initializer, constants);
    defaults.set(prop, value === NOT_PLAIN ? { code: element.initializer.getText(sourceFile) } : { value });
  }
  // `getThemeValue(<prop>, <default>)`: a colour's default where the tile draws it.
  const colourDefaults = new Map();
  const visit = (node) => {
    if (ts.isCallExpression(node) && node.arguments.length === 2) {
      const callee = ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression;
      const [value, fallback] = node.arguments;
      if (ts.isIdentifier(callee) && callee.text === "getThemeValue" && ts.isIdentifier(value) && withoutDefault.has(value.text)) {
        const prop = withoutDefault.get(value.text);
        const plain = plainValue(fallback, constants);
        if (!colourDefaults.has(prop)) colourDefaults.set(prop, []);
        colourDefaults.get(prop).push(plain === NOT_PLAIN ? { code: node.getText(sourceFile) } : { value: plain });
      }
    }
    ts.forEachChild(node, visit);
  };
  if (component.body) visit(component.body);
  for (const [prop, found] of colourDefaults) {
    const values = new Set(found.map((one) => ("value" in one ? one.value : NOT_PLAIN)));
    defaults.set(prop, values.size === 1 && !values.has(NOT_PLAIN) ? found[0] : { code: found.find((one) => "code" in one)?.code ?? found.map((one) => JSON.stringify(one.value)).join(" or ") });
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
  const filledBy = (prop) => [...commonButtons.get(prop)].map((setting) => `useAppSettings().${setting}`).join(", ");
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
          problems.push(`"${where}.${key}": "filled" is for words, a link, a picture or a list (${[...FILLABLE_FIELD_TYPES].join(", ")}); "${key}" is ${named.type}: name a value`);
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
          const takes = ["enum", "radio", "alignment", "layout"].includes(named.type) ? `one of ${(named.options ?? []).map((option) => JSON.stringify(option.value)).join(", ")}` : named.type === "boolean" ? "true or false" : `a number, ${named.min}–${named.max}`;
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
  const keys = listItemTypesOf(tile, field.prop);
  if (!keys) return [`"${id}": a list is a TList<Item> prop, with Item an interface in the tile's own file`];
  for (const column of field.itemFields ?? []) {
    const columnId = `${id}.${column.prop}`;
    if (!keys.has(column.prop)) problems.push(`"${columnId}": not a key of the list's item type`);
    // A Shopify picker's column is typed for what it keeps, as a field's prop is.
    const propType = PROP_TYPE_OF_FIELD[column.type];
    if (propType && keys.has(column.prop) && keys.get(column.prop) !== propType) {
      problems.push(`"${columnId}": a ${column.type} column is typed ${propType} in the list's item, not ${keys.get(column.prop)}`);
    }
    if (keys.get(column.prop) === "TImage" && column.type !== "image") {
      problems.push(`"${columnId}": a TImage column is an "image" column (the dashboard's picture picker), not "${column.type}"`);
    }
    if (!LIST_CELL_TYPES.has(column.type)) problems.push(`"${columnId}": a list column is one of ${[...LIST_CELL_TYPES].join(", ")}`);
    if (typeof column.label !== "string" || !column.label) problems.push(`"${columnId}" needs a "label"`);
    else problems.push(...labelProblems(`"${columnId}"`, column, null));
    for (const key of ["showWhen", "default"]) {
      if (key in column) problems.push(`"${columnId}": a list's column has no ${key}: the row's cells show together (${key} is for a field or a section)`);
    }
    problems.push(...fieldBoundsProblems(`"${columnId}"`, column));
  }
  return problems;
}
