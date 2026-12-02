#!/usr/bin/env node
/**
 * Draws the picture of each tile's every layout (`layouts` in its meta.json, docs/ARCHITECTURE.md §6.2
 * rule 16), the card the dashboard's Layout radio group shows, and uploads it.
 *
 *   node scripts/layout-pictures.mjs [Tile …]           draw them into store/layout-pictures/<Tile>/<id>.jpg
 *   TILE_API_URL=https://demo.tile.dev TILE_USER_TOKEN=<your login token> \
 *     node scripts/layout-pictures.mjs --upload [Tile …] and upload each that changed, writing its address
 *                                                       into the layout's `picture` in meta.json
 *
 * No tile names = every tile with layouts. Needs Node 22 or later (its WebSocket) and Google Chrome.
 *
 * A picture is what a PM gets on picking the layout: the tile drawn in the web preview from its picture
 * fixture's content (PICTURES below: its words, lists and data, its look fields left out), with the
 * layout's values and id over it, and real photos from the test store in place of the fixtures' made-up
 * addresses. A square, 344 px a side (the panel's card is 172 points, drawn at twice that), JPEG at
 * quality 85: the tile drawn at a phone's width (390 points), then shrunk to fit the square, in its middle
 * on white, so a design's whole look shows (the words under a picture too).
 *
 * How: it adds a page that draws one tile (`src/screens/LayoutPictures`, and its route) for the length of
 * the run and takes both out again after, starts its own headless preview of this folder (`--port`, 4790
 * by default), and drives a Chrome of its own over the DevTools protocol on the preview's capture page
 * (`?capture=1`, which never takes another window's place). It stops both when done.
 *
 * Uploading: tile-asset-uploader's `POST /api/assets` (multipart `appId` and `file`, the dashboard's own
 * image picker's upload), which keeps the file on the CDN and answers its address (`originalUrl`,
 * `https://cdn-demo.tile.dev/assets/<appId>/<assetId>/original.jpg`). A picture that looks the same as the
 * one kept in store/layout-pictures (a photo may land a shade apart) and already has its address is
 * neither written nor uploaded again. The token
 * is your own (the dashboard's `tile_session`), passed in by you; this script never reads a credentials
 * file. Uploading is outward-facing (the address is public), so it is asked for first.
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "./lib/ast.mjs";
import { MODULES, readTileMeta, tileNames } from "./lib/tile-meta.mjs";

/**
 * Each tile's picture: the fixture whose content it is drawn with (another for a layout that needs other
 * content, `byLayout`), what it needs set to show its look (`withProps`: an accordion opened, four
 * products), and the callbacks without which a button isn't drawn (`callbacks`, each one that does nothing).
 */
const PICTURES = {
  AccountProfile01: { fixture: "cardSignedOut" },
  BannerCarousel01: { fixture: "wordsOver", byLayout: { peekingCards: "peekingCards", twoSideBySide: "twoSideBySide" } },
  BlogSection01: { fixture: "default", byLayout: { listWordsOverPhoto: "listWordsOverPhoto" } },
  CollectionGroups01: { fixture: "twoGroups" },
  CollectionsGrid01: { fixture: "bento" },
  IconList01: { fixture: "promisePills", byLayout: { roundedCards: "roundedCards" } },
  ImageBanner01: { fixture: "wordsBelow" },
  ImageBanner02: { fixture: "circles", byLayout: { sideBySide: "sideBySide" } },
  LiveBanner01: { fixture: "storeWording" },
  LiveNowCard01: { fixture: "banner" },
  LiveSalesRail01: { fixture: "liveAndReplays" },
  MenuAccordion01: { fixture: "cards", byLayout: { linksOutlined: "linksOutlined", linksFilled: "linksFilled" }, withProps: { accordionStartsOpen: true } },
  // The product sections: Add to Cart on (each card's default since 2026-10-22), so each design's button shows; four
  // products in the grids, so a grid fits the square.
  ProductCarousel01: { fixture: "cards", byLayout: { overPicture: "overPicture" }, withProps: { showQuickAdd: true } },
  ProductDescription01: { fixture: "paragraphsAndBullets" },
  ProductGridSection01: { fixture: "grid", byLayout: { list: "list" }, withProps: { showQuickAdd: true, productCount: 4 } },
  ProductPageBottomBar01: { fixture: "buy", byLayout: { twoButtons: "twoButtonsSomeInCart" } },
  SuggestionPills01: { fixture: "byCategory", byLayout: { blockRow: "trendingBlockInRow", blockColumns: "trendingBlockInColumns" } },
  VideoBanner01: { fixture: "banner", byLayout: { pictureBeside: "pictureBeside", captionBox: "captionBox", headingAbove: "headingAbove" }, callbacks: ["onPress"] },
  ProductTabs01: { fixture: "row", withProps: { showQuickAdd: true, showFavorites: true, showSaleBadge: true, productCount: 4 } },
  VideoGrid01: { fixture: "row" },
  // One show this evening, full width, with its bell or Remind me (notifications off).
  UpcomingLiveStrip01: { fixture: "picture", callbacks: ["onTurnOnPush"] },
};
/** The tiles drawn with the test store's collection photos (a banner's, a menu's); the others take its product photos. */
const COLLECTION_PHOTO_TILES = ["AccountProfile01", "BannerCarousel01", "BlogSection01", "CollectionGroups01", "CollectionsGrid01", "ImageBanner01", "ImageBanner02", "MenuAccordion01", "VideoBanner01", "VideoGrid01"];
/** Real photos from the test store, as the Store's pictures use: the fixtures point at made-up addresses, which draw nothing. */
const SHOP = "https://cdn.shopify.com/s/files/1/0689/7818/0411";
const COLLECTION_PHOTOS = [
  "collections/3e3cf1dd13f1417180d1bc31dc89ac63.jpg?v=1736408155", "collections/4ac3d61330c249a9bb00d2bb655a492a-Max.jpg?v=1736408094",
  "collections/f81dced40bda4ab4b792bfee4428f2aa-Max.jpg?v=1736408138", "collections/9bdffc40d8c5405ebbc459cd60d61df6-Max.jpg?v=1736408171",
  "collections/817c28bdb7dc4671891af6ab2c031916-Max.jpg?v=1736408125", "collections/autumn-photographer-taking-picture.jpg?v=1736408064",
  "collections/efa2b98d44fd4fe98d01eb9a8a53d9cf-Max.jpg?v=1767876142",
].map((file) => `${SHOP}/${file}`);
const PRODUCT_PHOTOS = [
  "products/649fe4436c334b949147b3c4e74519d0-Max.jpg?v=1671011974", "products/e976b344758247f4aa77ecb6c5c0b8af-Max.jpg?v=1671019160",
  "products/6d9c6e13b21e468ba443bbe9859b853d-Max.jpg?v=1671019450", "products/bb7c16337067467e93d33c2ff266a445-Max.jpg?v=1671019470",
  "products/993d98f4e84241e3aaede25bed32ca56-Max.jpg?v=1671019500", "products/43586ed892f040728b901cfe6e9fe675-Max.jpg?v=1671019600",
  "products/7cb87d01fe0b4866b2f8f4623c30f6ff-Max.jpg?v=1671019644", "products/0e528b9cb0c44ffdbeceaa9dd61a7139-Max.jpg?v=1671019846",
  "products/b93ad8583ea54524bf07323b07d20057-Max.jpg?v=1671019956", "products/c404cff579d54e4f9571540ae67694be-Max.jpg?v=1671020010",
  "products/28743ed63cd84d5bb9ab8c866e03573f-Max.jpg?v=1671020140", "products/f8940461ffff4b529e2bb4ad14c8a26d.jpg?v=1671020754",
].map((file) => `${SHOP}/${file}`);
/** The field types that hold content (what the PM types or picks), kept from the fixture; every other field is look, left out. */
const CONTENT_TYPES = new Set(["text", "textarea", "url", "shopifyCollectionHandle", "shopifyProductHandle", "shopifyBlogHandle", "shopifyCollectionList", "shopifyProductList", "shopifyResourceList", "list"]);
/** The tile is drawn at a phone's width, twice as sharp as the picture needs; the picture is a square of 344 px, twice the panel's 172-point card. */
const WIDTH_POINTS = 390;
const DRAWN_SCALE = 2;
const SQUARE_PIXELS = 344;
const QUALITY = 85;
const OUT = path.join(ROOT, "store/layout-pictures");
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
/** What this run started (the preview, its Chrome), and the navigation file before the page went in. */
const children = [];
let navigationBefore = null;

const argument = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const upload = process.argv.includes("--upload");
const port = Number(argument("--port") ?? 4790);
const named = process.argv.slice(2).filter((arg, index, all) => !arg.startsWith("--") && all[index - 1] !== "--port");
const withLayouts = tileNames().filter((tile) => (readTileMeta(tile).layouts ?? []).length);
const unknown = named.filter((tile) => !withLayouts.includes(tile));
if (unknown.length) fail(`no layouts for: ${unknown.join(", ")} (tiles with layouts: ${withLayouts.join(", ")})`);
const tiles = named.length ? named : withLayouts;
const unpictured = tiles.filter((tile) => !PICTURES[tile]);
if (unpictured.length) fail(`no picture fixture for ${unpictured.join(", ")}: add it to PICTURES`);
if (typeof WebSocket !== "function") fail("needs Node 22 or later (its WebSocket): nvm use 22");
const apiUrl = (process.env.TILE_API_URL ?? "https://demo.tile.dev").replace(/\/$/, "");
const token = process.env.TILE_USER_TOKEN;
if (upload && !token) fail("--upload needs TILE_USER_TOKEN (your dashboard login token)");

function fail(message) {
  console.error(`layout-pictures: ${message}`);
  stopAll();
  process.exit(1);
}

// ─── The page that draws one tile, for the length of the run ──────────────────────────────────────
const SCREEN_DIR = path.join(ROOT, "src/screens/LayoutPictures");
const NAVIGATION = path.join(ROOT, "src/navigation/index.tsx");
const screenSource = () => `// Written by scripts/layout-pictures.mjs for the length of a run, and taken out after: never committed.
import { useEffect, useState, type ComponentType } from "react";
import { View } from "react-native";
import * as modules from "@/components/modules";
${tiles.map((tile) => `import { fixtures as ${tile}Fixtures } from "@/components/modules/${tile}/fixtures";`).join("\n")}

const FIXTURES: Record<string, Record<string, Record<string, unknown>>> = {
${tiles.map((tile) => `  ${tile}: ${tile}Fixtures as unknown as Record<string, Record<string, unknown>>,`).join("\n")}
};
const COLLECTION_PHOTO_TILES = new Set(${JSON.stringify(COLLECTION_PHOTO_TILES)});
const COLLECTION_PHOTOS = ${JSON.stringify(COLLECTION_PHOTOS)};
const PRODUCT_PHOTOS = ${JSON.stringify(PRODUCT_PHOTOS)};

/** What to draw: the tile, its fixture, the look fields to leave out, what goes over the rest, and the callbacks it needs. */
interface Picture { tile: string; fixture: string; lookFields: string[]; props: Record<string, unknown>; callbacks: string[] }

/** Every picture address swapped for a real photo, in order; videos kept. */
function withRealPhotos(tile: string, props: unknown): unknown {
  const photos = COLLECTION_PHOTO_TILES.has(tile) ? COLLECTION_PHOTOS : PRODUCT_PHOTOS;
  let next = 0;
  const swap = (value: unknown): unknown => {
    if (typeof value === "string") {
      const isPicture = /^https?:\\/\\//.test(value) && !/\\.(m3u8|mp4|mov)(\\?|$)/i.test(value) && /(example\\.com|cdn\\.shopify\\.com)/.test(value);
      return isPicture ? photos[next++ % photos.length] : value;
    }
    if (Array.isArray(value)) return value.map(swap);
    if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, swap(inner)]));
    }
    return value;
  };
  return swap(props);
}

export default function LayoutPictures() {
  const read = () => (globalThis as { __layoutPicture?: Picture }).__layoutPicture ?? null;
  const [picture, setPicture] = useState(read);
  useEffect(() => {
    const onPicture = () => setPicture(read());
    window.addEventListener("layout-picture", onPicture);
    return () => window.removeEventListener("layout-picture", onPicture);
  }, []);
  const Tile = picture ? (modules as unknown as Record<string, ComponentType<Record<string, unknown>>>)[picture.tile] : null;
  const fixture = picture ? (FIXTURES[picture.tile]?.[picture.fixture] ?? {}) : {};
  const content = Object.fromEntries(Object.entries(fixture).filter(([key]) => !picture?.lookFields.includes(key)));
  const callbacks = Object.fromEntries((picture?.callbacks ?? []).map((name) => [name, () => undefined]));
  const props = picture ? { ...(withRealPhotos(picture.tile, { ...content, ...picture.props }) as Record<string, unknown>), ...callbacks } : {};
  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View collapsable={false} testID="layout-picture">
        {Tile && picture ? <Tile key={JSON.stringify(picture)} {...props} /> : null}
      </View>
    </View>
  );
}
`;

const ROUTE_IMPORT = 'import LayoutPictures from "@/screens/LayoutPictures";';
function addPage() {
  navigationBefore = fs.readFileSync(NAVIGATION, "utf8");
  const stackAt = navigationBefore.indexOf("export const RootStack = createNativeStackNavigator({");
  const screensAt = navigationBefore.indexOf("  screens: {\n", stackAt);
  const lastScreenImport = [...navigationBefore.matchAll(/^import \w+ from "@\/screens\/\w+";$/gm)].pop();
  if (stackAt < 0 || screensAt < 0 || !lastScreenImport) fail("can't find where to add the page in src/navigation/index.tsx (RootStack's screens, the screens' imports)");
  const importEnd = lastScreenImport.index + lastScreenImport[0].length;
  const screensEnd = screensAt + "  screens: {\n".length;
  const withPage =
    navigationBefore.slice(0, importEnd) + `\n${ROUTE_IMPORT}` + navigationBefore.slice(importEnd, screensEnd) + "    LayoutPictures,\n" + navigationBefore.slice(screensEnd);
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  fs.writeFileSync(path.join(SCREEN_DIR, "index.tsx"), screenSource());
  fs.writeFileSync(NAVIGATION, withPage);
}
function takePageOut() {
  if (navigationBefore === null) return;
  fs.writeFileSync(NAVIGATION, navigationBefore);
  fs.rmSync(SCREEN_DIR, { recursive: true, force: true });
  navigationBefore = null;
}

// ─── The preview and a Chrome of its own ──────────────────────────────────────────────────────────
/** Stops what this run started and takes its page out again: on the way out, whatever the way. */
function stopAll() {
  for (const child of children.splice(0).reverse()) if (child.exitCode === null) child.kill("SIGTERM");
  takePageOut();
}
process.on("SIGINT", () => {
  stopAll();
  process.exit(130);
});
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function startPreview() {
  const preview = spawn(process.env.TILE_CLI ?? "tile", ["preview", "--web", "--headless", "--no-open", "--dir", ROOT, "--port", String(port)], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(preview);
  let log = "";
  preview.stdout.on("data", (chunk) => (log += chunk));
  preview.stderr.on("data", (chunk) => (log += chunk));
  for (let second = 0; second < 120; second++) {
    if (preview.exitCode !== null) fail(`the preview stopped:\n${log}`);
    const answered = await fetch(`http://127.0.0.1:${port}/`).then((response) => response.ok, () => false);
    if (answered) return;
    await pause(1000);
  }
  fail(`the preview didn't answer on port ${port}:\n${log}`);
}

/** A headless Chrome on the capture page, and a DevTools session on it. */
async function openCapturePage() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "layout-pictures-"));
  const devtoolsPort = port + 1;
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
    `--user-data-dir=${profile}`, `--remote-debugging-port=${devtoolsPort}`, `--window-size=${WIDTH_POINTS},1600`,
    `http://127.0.0.1:${port}/?capture=1`,
  ], { stdio: "ignore" });
  children.push(chrome);
  chrome.on("exit", () => fs.rmSync(profile, { recursive: true, force: true }));
  let target = null;
  for (let second = 0; second < 30 && !target; second++) {
    await pause(1000);
    const targets = await fetch(`http://127.0.0.1:${devtoolsPort}/json/list`).then((response) => response.json(), () => []);
    target = targets.find((candidate) => candidate.type === "page" && candidate.url.includes(`:${port}/`));
  }
  if (!target) fail("Chrome didn't open the capture page");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let nextId = 1;
  const waiting = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && waiting.has(message.id)) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message}`));
      else resolve(message.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  /** Runs `expression` in the app's frame (the page's `#preview` iframe) and gives back its value. */
  const inApp = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression: `(async () => { const app = document.querySelector("#preview")?.contentWindow; if (!app) return null; return await (${expression})(app); })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  await send("Emulation.setDeviceMetricsOverride", { width: WIDTH_POINTS, height: 1600, deviceScaleFactor: DRAWN_SCALE, mobile: true });
  return { send, inApp };
}

// ─── Drawing ─────────────────────────────────────────────────────────────────────────────────────
const lookFieldsOf = (meta) =>
  Object.values(meta.liveLayer).flatMap((section) => ["basic", "settings", "style"].flatMap((group) => (section[group] ?? []).filter((field) => !CONTENT_TYPES.has(field.type)).map((field) => field.prop)));

async function draw({ send, inApp }, tile, layout, meta) {
  const { fixture, byLayout = {}, withProps = {}, callbacks = [] } = PICTURES[tile];
  const picture = { tile, fixture: byLayout[layout.id] ?? fixture, lookFields: lookFieldsOf(meta), props: { ...withProps, ...layout.values, layout: layout.id }, callbacks };
  await inApp(`(app) => { app.__layoutPicture = ${JSON.stringify(picture)}; app.dispatchEvent(new app.Event("layout-picture")); }`);
  // The tile draws, then its photos load: wait until every picture on the page has, or 15 seconds.
  await pause(1500);
  for (let tries = 0; tries < 30; tries++) {
    const loaded = await inApp(`(app) => [...app.document.images].every((image) => image.complete)`);
    if (loaded) break;
    await pause(500);
  }
  await pause(1500);
  const box = await inApp(`(app) => {
    const frame = document.querySelector("#preview").getBoundingClientRect();
    const drawn = app.document.querySelector('[data-testid="layout-picture"]')?.getBoundingClientRect();
    return drawn ? { x: frame.x + drawn.x, y: frame.y + drawn.y, width: drawn.width, height: drawn.height } : null;
  }`);
  if (!box || box.height < 4) throw new Error(`${tile} ${layout.id} drew nothing`);
  const { data: drawing } = await send("Page.captureScreenshot", { format: "png", clip: { ...box, scale: 1 }, captureBeyondViewport: true });
  // Into the square: the whole drawing, shrunk to fit, in its middle on white (a canvas on the capture page).
  const { result } = await send("Runtime.evaluate", {
    expression: `(async () => {
      const image = new Image();
      image.src = "data:image/png;base64,${drawing}";
      await image.decode();
      const side = ${SQUARE_PIXELS};
      const scale = Math.min(side / image.width, side / image.height);
      const width = Math.round(image.width * scale);
      const height = Math.round(image.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const context = canvas.getContext("2d");
      context.fillStyle = "#FFFFFF";
      context.fillRect(0, 0, side, side);
      context.imageSmoothingQuality = "high";
      context.drawImage(image, Math.round((side - width) / 2), Math.round((side - height) / 2), width, height);
      return canvas.toDataURL("image/jpeg", ${QUALITY / 100}).split(",")[1];
    })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  const data = result.value;
  return Buffer.from(data, "base64");
}

async function uploadPicture(file, bytes, appId) {
  const form = new FormData();
  form.append("appId", appId);
  form.append("file", new Blob([bytes], { type: "image/jpeg" }), path.basename(file));
  const response = await fetch(`${apiUrl}/api/assets`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Cookie: `tile_session=${token}` },
    body: form,
  });
  const text = await response.text();
  if (!response.ok) fail(`uploading ${path.relative(ROOT, file)} was refused: ${response.status} ${text.slice(0, 300)}`);
  const { originalUrl } = JSON.parse(text);
  if (!/^https:\/\//.test(originalUrl ?? "")) fail(`uploading ${path.relative(ROOT, file)} answered no https address: ${text.slice(0, 300)}`);
  return originalUrl;
}

/**
 * Whether two pictures look the same: the same bytes, or so close that no one could tell them apart (on
 * average less than 1 of 255 per colour, compared at a quarter of their size on the capture page). A
 * photo can land a shade apart from one drawing to the next, and that is no reason to upload it again.
 */
async function looksTheSame({ send }, before, after) {
  if (sha256(before) === sha256(after)) return true;
  const { result } = await send("Runtime.evaluate", {
    expression: `(async () => {
      const pixels = async (base64) => {
        const image = new Image();
        image.src = "data:image/jpeg;base64," + base64;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 86;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, 86, 86);
        return context.getImageData(0, 0, 86, 86).data;
      };
      const [a, b] = await Promise.all([pixels("${before.toString("base64")}"), pixels("${after.toString("base64")}")]);
      let difference = 0;
      for (let index = 0; index < a.length; index++) difference += Math.abs(a[index] - b[index]);
      return difference / a.length;
    })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  return result.value < 1;
}
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const appId = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8")).expo.extra.tile.appId;

addPage();
try {
  await startPreview();
  const capture = await openCapturePage();
  // The app has mounted its navigator once the player's ref is ready; then open the page.
  let opened = false;
  for (let second = 0; second < 180 && !opened; second++) {
    await pause(1000);
    opened = await capture.inApp(`(app) => { const ref = app.__tileNavigationRef; if (!ref?.isReady?.()) return false; ref.navigate("LayoutPictures"); return true; }`).catch(() => false);
  }
  if (!opened) fail("the app never mounted in the preview (see tile logs)");
  await pause(3000);
  for (const tile of tiles) {
    const metaFile = path.join(ROOT, MODULES, tile, "meta.json");
    const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
    let changed = false;
    for (const layout of meta.layouts) {
      const file = path.join(OUT, tile, `${layout.id}.jpg`);
      const bytes = await draw(capture, tile, layout, meta);
      const same = fs.existsSync(file) && (await looksTheSame(capture, fs.readFileSync(file), bytes));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (!same) fs.writeFileSync(file, bytes);
      const status = same ? "unchanged" : "drawn";
      if (upload && !(same && layout.picture)) {
        layout.picture = await uploadPicture(file, bytes, appId);
        changed = true;
        console.log(`${tile} ${layout.id}: ${status}, ${Math.round(bytes.length / 1024)} KB, uploaded: ${layout.picture}`);
      } else console.log(`${tile} ${layout.id}: ${status}, ${Math.round(bytes.length / 1024)} KB${layout.picture ? `, ${layout.picture}` : ""}`);
    }
    if (changed) {
      // Each layout's keys in their order: id, label, picture, values.
      meta.layouts = meta.layouts.map(({ id, label, picture, values }) => ({ id, label, picture, values }));
      fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2) + "\n");
    }
  }
} finally {
  stopAll();
}
process.exit(0);
