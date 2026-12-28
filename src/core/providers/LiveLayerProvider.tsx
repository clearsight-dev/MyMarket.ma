import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import { trDeep } from "@/core/language/appText";

/** `[cat1, cat2]`, the two-level taxonomy. `["default", "default"]` is the base layer. */
export type Cats = [string, string];

export interface ManifestLayer {
  version: number;
  blobKey: string;
  updatedAt: string;
}

export interface Manifest {
  generatedAt: string;
  layers: Record<string, ManifestLayer>;
}

interface ConfigBlob {
  config: Record<string, unknown>;
}

type Config = Record<string, unknown>;

/**
 * A copy of the app's published Live Layer for one environment, bundled into the build and each
 * over-the-air update (`npm run live-layer:snapshot`, src/config/liveLayerSnapshot.json): what a launch
 * shows before the network answers, so a first launch, or one offline, has the app's own values rather
 * than the tiles' neutral defaults (decided 2026-10-16, Head of Engineering, "B").
 */
export interface LiveLayerSnapshot {
  /** When it was fetched (ISO). */
  fetchedAt: string;
  manifest: Manifest;
  /** Each layer's published values, by its file's key (`ManifestLayer.blobKey`). */
  files: Record<string, Config>;
}

/** The resolved file as persisted, tagged with the taxonomy it was resolved for. */
interface CachedFile {
  layerKey: string;
  url: string;
  config: Config;
}

interface LiveLayerContextValue {
  /** The one taxonomy file this device reads. Files are never merged across tiers. */
  config: Config;
  /** Unpublished edits pushed by the dashboard editor into the web preview. */
  dirty: Config;
  cats: Cats;
  setCats: (cats: Cats) => void;
  refresh: () => Promise<void>;
}

const BASE_CATS: Cats = ["default", "default"];
const EMPTY: Config = {};

const LiveLayerContext = createContext<LiveLayerContextValue | null>(null);

/**
 * Which Live Layer the app reads: `dev` (the dashboard's preview, the web preview and dev-channel builds,
 * where a PM sets things up) or `prod` (what shoppers' store builds read). Outside a provider (a tile's
 * own tests): `prod`, so nothing meant only for a PM ever shows by mistake.
 */
export type LiveLayerEnvironment = "dev" | "prod";

/** Exported for tests, which set the environment a tile draws in; the app sets it through `LiveLayerProvider`. */
export const LiveLayerEnvironmentContext = createContext<LiveLayerEnvironment>("prod");

/** Most specific first. The first layer the manifest actually has is the only one read. */
function layerFor(manifest: Manifest, [cat1, cat2]: Cats): ManifestLayer | undefined {
  const chain = [cat1 && cat2 ? `${cat1}/${cat2}` : null, cat1 || null, ""];
  for (const key of chain) {
    if (key !== null && manifest.layers?.[key]) return manifest.layers[key];
  }
  return undefined;
}

function layerKeyFor([cat1, cat2]: Cats): string {
  return `${cat1}/${cat2}`;
}

function getIn(root: unknown, path: readonly string[]): unknown {
  let node = root;
  for (const key of path) {
    if (node == null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

/** Where the phone keeps a taxonomy's file: one each, so every language opens on its own content offline. */
function blobKeyFor(appId: string, env: string, cats: Cats): string {
  const base = `liveLayer.blob.${appId}.${env}`;
  return layerKeyFor(cats) === layerKeyFor(BASE_CATS) ? base : `${base}.${layerKeyFor(cats)}`;
}

async function fetchJson<T>(url: string, timeoutMs: number): Promise<T> {
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: abortController.signal });
    if (!response.ok) throw new Error(`Live Layer ${response.status} for ${url}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface LiveLayerProviderProps {
  endpoint: string;
  appId: string;
  env: string;
  children: ReactNode;
  /** Manifest poll while the app is in the foreground. `0` disables polling. */
  pollIntervalMs?: number;
  /** Minimum gap between refreshes triggered by returning to the foreground. */
  foregroundMinIntervalMs?: number;
  requestTimeoutMs?: number;
  initialCats?: Cats;
  /** The bundled copy of what is published for this `env`; null when nothing was. */
  snapshot?: LiveLayerSnapshot | null;
}

/** The bundled copy's file for the taxonomy a launch starts on: shown on the first render. */
function startFromSnapshot(snapshot: LiveLayerSnapshot | null | undefined, endpoint: string, cats: Cats) {
  if (!snapshot?.manifest) return null;
  const layer = layerFor(snapshot.manifest, cats);
  const file = layer ? snapshot.files?.[layer.blobKey] : undefined;
  return { manifest: snapshot.manifest, config: file ?? EMPTY, url: layer && file ? `${endpoint}/${layer.blobKey}` : null };
}

/** Whether manifest `a` was published after `b`. */
function isNewer(a: Manifest, b: Manifest): boolean {
  return Date.parse(a.generatedAt) > Date.parse(b.generatedAt);
}

export function LiveLayerProvider({
  endpoint,
  appId,
  env,
  children,
  pollIntervalMs = 45_000,
  foregroundMinIntervalMs = 15_000,
  requestTimeoutMs = 10_000,
  initialCats = BASE_CATS,
  snapshot,
}: LiveLayerProviderProps) {
  // The bundled copy, read once: the first render already has the app's own values.
  const [start] = useState(() => startFromSnapshot(snapshot, endpoint, initialCats));
  const [manifest, setManifest] = useState<Manifest | null>(start?.manifest ?? null);
  const [config, setConfig] = useState<Config>(start?.config ?? EMPTY);
  const [dirty, setDirty] = useState<Config>(EMPTY);
  const [cats, setCatsState] = useState<Cats>(initialCats);

  const manifestKey = `liveLayer.manifest.${appId}.${env}`;
  const blobKey = blobKeyFor(appId, env, cats);
  /** The file of the taxonomy this launch starts on. */
  const startBlobKey = useRef(blobKeyFor(appId, env, initialCats)).current;

  const manifestJson = useRef<string | null>(start ? JSON.stringify(start.manifest) : null);
  const blobUrl = useRef<string | null>(start?.url ?? null);
  /** The network has answered: nothing cached may replace what it gave. */
  const networkAnswered = useRef(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const lastFetchAt = useRef(0);
  /** The taxonomy this launch starts on; the warm-start cache is only used if it matches. */
  const startLayerKey = useRef(layerKeyFor(initialCats)).current;

  // Warm start: the last-known manifest and file render before the network answers.
  useEffect(() => {
    let stillMounted = true;
    (async () => {
      try {
        const [rawManifest, rawBlob] = await Promise.all([
          AsyncStorage.getItem(manifestKey),
          AsyncStorage.getItem(startBlobKey),
        ]);
        if (!stillMounted || networkAnswered.current) return;
        const cachedManifest = rawManifest ? (JSON.parse(rawManifest) as Manifest) : null;
        // The phone's copy unless the bundled one is newer (an update brought a later copy).
        const cacheWins = !!cachedManifest && (!start || isNewer(cachedManifest, start.manifest));
        if (!cacheWins || !cachedManifest || !rawManifest) return;
        manifestJson.current = rawManifest;
        setManifest(cachedManifest);
        if (rawBlob) {
          const cached = JSON.parse(rawBlob) as CachedFile;
          // Only a file cached for the taxonomy this launch starts on.
          if (cached.layerKey === startLayerKey) {
            blobUrl.current = cached.url;
            setConfig(cached.config);
          }
        }
      } catch {
        // A corrupt cache is refilled by the network path.
      }
    })();
    return () => {
      stillMounted = false;
    };
  }, [manifestKey, startBlobKey, startLayerKey, start]);

  const refresh = useCallback((): Promise<void> => {
    if (inFlight.current) return inFlight.current;
    const run = (async () => {
      lastFetchAt.current = Date.now();
      try {
        // Cache-busted: the manifest is the one pointer that changes in place.
        const next = await fetchJson<Manifest>(
          `${endpoint}/live-layer/${appId}/${env}/manifest.json?t=${Date.now()}`,
          requestTimeoutMs,
        );
        networkAnswered.current = true;
        const serialized = JSON.stringify(next);
        if (serialized === manifestJson.current) return;
        manifestJson.current = serialized;
        setManifest(next);
        AsyncStorage.setItem(manifestKey, serialized).catch(() => undefined);
      } catch {
        // Keep whatever is already showing; the next poll retries.
      }
    })().finally(() => {
      inFlight.current = null;
    });
    inFlight.current = run;
    return run;
  }, [endpoint, appId, env, requestTimeoutMs, manifestKey]);

  // Resolve the manifest + taxonomy to exactly one file. Blobs are immutable per URL.
  useEffect(() => {
    if (!manifest) return;
    const layer = layerFor(manifest, cats);
    if (!layer) {
      blobUrl.current = null;
      setConfig(EMPTY);
      return;
    }
    const url = `${endpoint}/${layer.blobKey}`;
    if (url === blobUrl.current) return;
    // A file never changes once published, so the build's copy, then the phone's, is as good as the network's and
    // shows at once: how a language switch has its content straight away, offline too.
    const bundled = snapshot?.files?.[layer.blobKey];
    if (bundled) {
      blobUrl.current = url;
      setConfig(bundled);
      return;
    }
    let stillMounted = true;
    AsyncStorage.getItem(blobKey)
      .then((raw) => {
        const kept = raw ? (JSON.parse(raw) as CachedFile) : null;
        return kept?.url === url ? kept.config : null;
      })
      .catch(() => null)
      .then((kept): ConfigBlob | Promise<ConfigBlob> => (kept ? { config: kept } : fetchJson<ConfigBlob>(url, requestTimeoutMs)))
      .then((blob) => {
        if (!stillMounted) return;
        blobUrl.current = url;
        setConfig(blob.config ?? EMPTY);
        const cached: CachedFile = { layerKey: layerKeyFor(cats), url, config: blob.config ?? EMPTY };
        AsyncStorage.setItem(blobKey, JSON.stringify(cached)).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      stillMounted = false;
    };
  }, [manifest, cats, endpoint, requestTimeoutMs, blobKey, snapshot]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Poll only while the app is in the foreground.
  useEffect(() => {
    if (pollIntervalMs <= 0) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, pollIntervalMs);
    return () => clearInterval(timer);
  }, [refresh, pollIntervalMs]);

  // A shopper returning to the app is the one most likely to be looking at stale config.
  useEffect(() => {
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (Date.now() - lastFetchAt.current < foregroundMinIntervalMs) return;
      void refresh();
    });
    return () => appStateSubscription.remove();
  }, [refresh, foregroundMinIntervalMs]);

  // Dashboard editor → web preview: `{ type: "LL_DIRTY_BODY", body }` renders edits unpublished.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onMessage = (event: MessageEvent) => {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type !== "LL_DIRTY_BODY") return;
        setDirty(data.body && typeof data.body === "object" ? data.body : EMPTY);
      } catch {
        // Not ours.
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const setCats = useCallback((next: Cats) => {
    setCatsState((prev) => (prev[0] === next[0] && prev[1] === next[1] ? prev : next));
  }, []);

  const value = useMemo<LiveLayerContextValue>(
    () => ({ config, dirty, cats, setCats, refresh }),
    [config, dirty, cats, setCats, refresh],
  );

  // Any environment but prod is dev, as the channel rule says (docs/ARCHITECTURE.md §7.2).
  return (
    <LiveLayerEnvironmentContext.Provider value={env === "prod" ? "prod" : "dev"}>
      <LiveLayerContext.Provider value={value}>{children}</LiveLayerContext.Provider>
    </LiveLayerEnvironmentContext.Provider>
  );
}

/**
 * Which Live Layer the app reads, `dev` or `prod` (2026-10-19). Tiles may read it, through `@/core/providers`:
 * the one thing it decides today is whether a tile with nothing to show draws `EmptyTilePlaceholder` (dev)
 * or nothing (prod).
 */
export function useLiveLayerEnvironment(): LiveLayerEnvironment {
  return useContext(LiveLayerEnvironmentContext);
}

/**
 * One leaf. `undefined` until published, so every call site pairs with a fallback:
 * `useLL<TText>(["home", "hero", "title"]) ?? "New Arrivals"`.
 */
export function useLL<T = unknown>(path: readonly string[]): T | undefined {
  const context = useContext(LiveLayerContext);
  if (!context) return undefined;
  const edited = getIn(context.dirty, path);
  if (edited !== undefined) return edited as T;
  return getIn(context.config, path) as T | undefined;
}

/**
 * One tile instance's props: every value published under `path`, laid over `defaults`.
 * Editor edits win over published values; `null`/`undefined` never overwrite a default.
 * Hoist `defaults` to module scope so the result stays referentially stable.
 *
 * `defaults` is optional (2026-10-16): without it the result is only what is published, and the tile
 * fills every prop left unset with its own default, as a tile dropped in the dashboard is wired
 * (`useLLGroup<CollectionsGrid01Props>(["shop", "tile40"])`: the type is named, as nothing infers it). An
 * app's own values then come from its published Live Layer, not from the screen.
 *
 * `appSettings` (optional) are the app-wide values this instance takes unless it has its own: the
 * Settings panel's values (`useAppSettings`), under the tile's own prop names, passed explicitly at
 * the call site. Order, lowest first: the tile's built-in default, `appSettings`, the screen's
 * `defaults`, the instance's published value, the editor's unsaved edit. An inline object is fine: it
 * is compared by its values, not its identity.
 */
export function useLLGroup<T extends object>(path: readonly string[], defaults?: T, appSettings?: Partial<T>): T {
  const context = useContext(LiveLayerContext);
  const config = context?.config ?? EMPTY;
  const dirty = context?.dirty ?? EMPTY;
  // Keyed on the path's content so an inline `["home", "hero"]` literal doesn't defeat the memo.
  const pathKey = path.join(".");
  // The same for a wiring's inline `{ cartIcon: app.buttons.cartIcon }`.
  const settings = useSameValues(appSettings);
  return useMemo(() => {
    const segments = pathKey.split(".");
    // The screen's own words in the app's language; what is published goes over them.
    const out = { ...settings, ...trDeep(defaults) } as Record<string, unknown>;
    for (const source of [config, dirty]) {
      const node = getIn(source, segments);
      if (node == null || typeof node !== "object") continue;
      for (const [key, value] of Object.entries(node)) {
        if (value != null) out[key] = value;
      }
    }
    // A tile's props are all optional, so without defaults the published values are still a `T`.
    return out as T;
  }, [config, dirty, defaults, settings, pathKey]);
}

/** The same object back while its values are the same, so a caller's inline literal keeps a memo stable. */
function useSameValues<T extends object | undefined>(value: T): T {
  const kept = useRef(value);
  if (!sameValues(kept.current, value)) kept.current = value;
  return kept.current;
}

function sameValues(a: object | undefined, b: object | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.is(left[key], right[key]));
}

/**
 * The Settings panel's app-wide values: `app.buttons` (Common Buttons, decided 2026-10-04) and
 * `app.productPhotos` (2026-10-08; Swipe Photos 2026-10-22). Set once for the whole app and changed
 * rarely. Each value is checked here once by its kind, so a bad one reads as unset and the tile keeps its
 * own: words that aren't empty, an icon the app can draw, a photo shape or fit the cards offer, a switch.
 *
 * A wiring passes what its tile takes, under the tile's own prop names, as `useLLGroup`'s
 * `appSettings`; a tile instance's own published value still wins:
 * `useLLGroup<StoreHeader01Props>(["home", "tile3"], undefined, { cartIcon: app.buttons.cartIcon })`.
 * It replaced `useCommonButtons` and its per-tile bundles (2026-10-21): the wiring says which settings
 * its tile takes, so the app keeps no list of tiles.
 */
export interface AppSettings {
  buttons: {
    addToCartLabel?: string;
    /** The wishlist heart's screen-reader labels. Shoppers see the Wishlist here (the D2C base, 2026-10-26). */
    addToWishlistLabel?: string;
    removeFromWishlistLabel?: string;
    cartIcon?: string;
    wishlistSavedIcon?: string;
    wishlistNotSavedIcon?: string;
    /** Product cards show an Add to Cart button under the price. */
    allowQuickAdd?: boolean;
  };
  productPhotos: {
    /** "W:H", from the dashboard's aspect-ratio control (1:2 to 3:1). */
    aspectRatio?: string;
    fit?: "cover" | "contain";
    /**
     * "Swipe Photos" (ENG-958, decided 2026-10-22, Head of Engineering: "an app setting that
     * enables/disables the carousel in product cards, OFF by default"): product cards show more than one
     * photo, swiped sideways. Only a published `true` turns it on.
     */
    swipe: boolean;
    /**
     * How many photos a card shows, for the cards that can swipe theirs (`ProductGrid01`): 1 while Swipe
     * Photos is off (one photo, no swipe, no dots); unset while it is on, so each card keeps its own.
     */
    photosPerCard?: number;
  };
}

export function useAppSettings(): AppSettings {
  const buttons = useLL<Record<string, unknown>>(["app", "buttons"]);
  const photos = useLL<Record<string, unknown>>(["app", "productPhotos"]);
  return useMemo(
    () => ({
      buttons: {
        addToCartLabel: words(buttons?.addToCartLabel),
        addToWishlistLabel: words(buttons?.addToWishlistLabel) ?? WISHLIST.addLabel,
        removeFromWishlistLabel: words(buttons?.removeFromWishlistLabel) ?? WISHLIST.removeLabel,
        cartIcon: icon(buttons?.cartIcon),
        wishlistSavedIcon: icon(buttons?.wishlistSavedIcon) ?? WISHLIST.savedIcon,
        wishlistNotSavedIcon: icon(buttons?.wishlistNotSavedIcon) ?? WISHLIST.notSavedIcon,
        allowQuickAdd: typeof buttons?.allowQuickAdd === "boolean" ? buttons.allowQuickAdd : undefined,
      },
      productPhotos: {
        aspectRatio: photoShape(photos?.aspectRatio),
        fit: PHOTO_FITS.find((fit) => fit === photos?.fit),
        swipe: photos?.swipe === true,
        photosPerCard: photos?.swipe === true ? undefined : ONE_PHOTO,
      },
    }),
    [buttons, photos],
  );
}

/**
 * The D2C base's wishlist (decided 2026-10-26, Head of Engineering: "heart icons for wishlist and call it
 * wishlist only"): hearts and its words wherever nothing is published, so every tile's own star never shows.
 */
export const WISHLIST = {
  savedIcon: "heart",
  notSavedIcon: "heart-outline",
  addLabel: "Add to wishlist",
  removeLabel: "Remove from wishlist",
} as const;

/** A photo shape the aspect-ratio control makes ("W:H", 1:2 to 3:1, its custom ratios too); anything else isn't set. */
function photoShape(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const [width, height] = value.split(":").map(Number);
  return width > 0 && height > 0 && width / height >= 0.5 && width / height <= 3 ? value : undefined;
}
const PHOTO_FITS = ["cover", "contain"] as const;
/** A card's photos while Swipe Photos is off: the first alone. */
const ONE_PHOTO = 1;

/** Words the PM typed; empty or not text means "not set", so the tile keeps its own. */
const words = (value: unknown) => (typeof value === "string" && value.trim() ? value : undefined);
/** An icon the app can draw; anything else means "not set". */
const icon = (value: unknown) =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, value) ? value : undefined;

/** The active taxonomy and its setter. Changing it re-resolves every read in the tree. */
export function useLLCats(): [Cats, (cats: Cats) => void] {
  const context = useContext(LiveLayerContext);
  return context ? [context.cats, context.setCats] : [BASE_CATS, () => undefined];
}

/** What the dashboard's editor is pushing at `path`, unpublished: never the published value. */
export function useLLEdited<T = unknown>(path: readonly string[]): T | undefined {
  const context = useContext(LiveLayerContext);
  return context ? (getIn(context.dirty, path) as T | undefined) : undefined;
}

/** Re-read the manifest now, outside the poll (pull-to-refresh, a PM watching a publish). */
export function useLLRefresh(): () => Promise<void> {
  return useContext(LiveLayerContext)?.refresh ?? (async () => undefined);
}
