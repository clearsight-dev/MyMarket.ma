import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, waitFor } from "@testing-library/react-native";
import { LiveLayerProvider, useAppSettings, useLLGroup, type AppSettings, type LiveLayerSnapshot } from "./LiveLayerProvider";

// The Live Layer as a shopper's app reads it: the manifest, then the one file for the taxonomy, answered
// here by a stand-in for `fetch`.

const ENDPOINT = "https://live-layer.example.com";

/** What the store's Live Layer has published, per screen and tile instance, and when. */
let published: Record<string, unknown> = {};
let publishedAt = "2026-10-16T00:00:00Z";
/** While true, the network never answers: a launch offline, or before the answer. */
let offline = false;

const manifestAt = (generatedAt: string, blobKey = "files/base.json") => ({
  generatedAt,
  layers: { "": { version: 1, blobKey, updatedAt: generatedAt } },
});

const fetchMock = jest.fn(async (url: string) => {
  if (offline) return new Promise<Response>(() => undefined);
  const body = url.includes("/manifest.json") ? manifestAt(publishedAt, `files/${publishedAt}.json`) : { config: published };
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
});

beforeEach(async () => {
  published = {};
  publishedAt = "2026-10-16T00:00:00Z";
  offline = false;
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

interface CardProps {
  title?: string;
  columns?: number;
  showTitle?: boolean;
}

/** What a tile instance would be given: the last value of `useLLGroup`, as the screen spreads it. */
let given: Partial<CardProps> = {};

function ScreenWithDefaults({ defaults, appSettings }: { defaults: CardProps; appSettings?: Partial<CardProps> }) {
  given = useLLGroup<CardProps>(["shop", "tile38"], defaults, appSettings);
  return null;
}

function ScreenWithoutDefaults() {
  given = useLLGroup<CardProps>(["shop", "tile38"]);
  return null;
}

async function renderInLiveLayer(screen: React.ReactElement, snapshot?: LiveLayerSnapshot) {
  await render(
    <LiveLayerProvider endpoint={ENDPOINT} appId="app-1" env="prod" pollIntervalMs={0} snapshot={snapshot}>
      {screen}
    </LiveLayerProvider>,
  );
}

describe("useLLGroup", () => {
  test("lays what's published over the screen's defaults, which are over the app's settings", async () => {
    published = { shop: { tile38: { title: "Shop All", showTitle: null } } };
    const defaults = { title: "Collections", columns: 2, showTitle: true };
    await renderInLiveLayer(<ScreenWithDefaults defaults={defaults} appSettings={{ columns: 3, showTitle: false }} />);
    await waitFor(() => expect(given.title).toBe("Shop All"));
    // A published null never overwrites; the screen's default wins over the app's setting.
    expect(given).toEqual({ title: "Shop All", columns: 2, showTitle: true });
  });

  test("without defaults: only what's published, and the tile fills the rest (a dropped tile, 2026-10-16)", async () => {
    published = { shop: { tile38: { title: "Shop All" } } };
    await renderInLiveLayer(<ScreenWithoutDefaults />);
    await waitFor(() => expect(given).toEqual({ title: "Shop All" }));
    expect(given).not.toHaveProperty("columns");
  });

  test("without defaults and nothing published: nothing, so the tile shows its own defaults", async () => {
    await renderInLiveLayer(<ScreenWithoutDefaults />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/2026-10-16T00:00:00Z.json`, expect.anything()));
    expect(given).toEqual({});
  });
});

// The copy of what is published, bundled into the build (2026-10-16, "B"): a first launch, or one
// offline, shows the app's own values from its first render.
describe("the bundled copy", () => {
  const BUNDLED: LiveLayerSnapshot = {
    fetchedAt: "2026-10-15T12:00:00Z",
    manifest: manifestAt("2026-10-15T12:00:00Z", "files/bundled.json"),
    files: { "files/bundled.json": { shop: { tile38: { title: "From the build" } } } },
  };

  /** What a phone that ran the app before has kept: the manifest and the file it last read. */
  async function phoneKept(generatedAt: string, title: string) {
    await AsyncStorage.setItem("liveLayer.manifest.app-1.prod", JSON.stringify(manifestAt(generatedAt, "files/kept.json")));
    await AsyncStorage.setItem(
      "liveLayer.blob.app-1.prod",
      JSON.stringify({ layerKey: "default/default", url: `${ENDPOINT}/files/kept.json`, config: { shop: { tile38: { title } } } }),
    );
  }

  test("a first launch offline shows it from the first render", async () => {
    offline = true;
    await renderInLiveLayer(<ScreenWithoutDefaults />, BUNDLED);
    expect(given).toEqual({ title: "From the build" });
  });

  test("the network's answer replaces it", async () => {
    published = { shop: { tile38: { title: "Just published" } } };
    publishedAt = "2026-10-16T09:00:00Z";
    await renderInLiveLayer(<ScreenWithoutDefaults />, BUNDLED);
    await waitFor(() => expect(given).toEqual({ title: "Just published" }));
  });

  test("a copy the phone kept wins when it's newer, and doesn't when it's older (an update brought a later one)", async () => {
    offline = true;
    await phoneKept("2026-10-15T18:00:00Z", "Kept, newer");
    await renderInLiveLayer(<ScreenWithoutDefaults />, BUNDLED);
    await waitFor(() => expect(given).toEqual({ title: "Kept, newer" }));

    await AsyncStorage.clear();
    await phoneKept("2026-10-14T18:00:00Z", "Kept, older");
    await renderInLiveLayer(<ScreenWithoutDefaults />, BUNDLED);
    // Give the phone's copy its chance to load: it must not replace the newer bundled one.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(given).toEqual({ title: "From the build" });
  });

  test("without one (nothing published when the build was made), the phone's copy shows as before", async () => {
    offline = true;
    await phoneKept("2026-10-14T18:00:00Z", "Kept");
    await renderInLiveLayer(<ScreenWithoutDefaults />);
    await waitFor(() => expect(given).toEqual({ title: "Kept" }));
  });
});

// A store's own category (`extra.tile.liveLayerCategory`, 2026-10-26): the app starts on `[category,
// "default"]`, so it reads what is published under its category, and the base layer "" while nothing is.
describe("a store's own category", () => {
  /** A manifest with the base layer, and the store's own category when `withCategory`. */
  function publishLayers(withCategory: boolean) {
    const layers: Record<string, { version: number; blobKey: string; updatedAt: string }> = {
      "": { version: 1, blobKey: "files/base.json", updatedAt: publishedAt },
    };
    if (withCategory) layers["store-a"] = { version: 1, blobKey: "files/store-a.json", updatedAt: publishedAt };
    const files: Record<string, unknown> = {
      [`${ENDPOINT}/files/base.json`]: { config: { shop: { tile38: { title: "The base layer's" } } } },
      [`${ENDPOINT}/files/store-a.json`]: { config: { shop: { tile38: { title: "The store's own" } } } },
    };
    global.fetch = jest.fn(async (url: string) => {
      const body = url.includes("/manifest.json") ? { generatedAt: publishedAt, layers } : files[url];
      return { ok: true, status: 200, json: async () => body } as unknown as Response;
    }) as unknown as typeof fetch;
  }

  async function renderOnCategory() {
    await render(
      <LiveLayerProvider endpoint={ENDPOINT} appId="app-1" env="prod" pollIntervalMs={0} initialCats={["store-a", "default"]}>
        <ScreenWithoutDefaults />
      </LiveLayerProvider>,
    );
  }

  test("reads what is published under its category", async () => {
    publishLayers(true);
    await renderOnCategory();
    await waitFor(() => expect(given).toEqual({ title: "The store's own" }));
  });

  test("with nothing published there, the base layer", async () => {
    publishLayers(false);
    await renderOnCategory();
    await waitFor(() => expect(given).toEqual({ title: "The base layer's" }));
  });
});

// The Settings panel's app-wide values (`app.buttons`, `app.productPhotos`), read by every wiring that
// passes them to its tile (2026-10-21, replacing `useCommonButtons`'s per-tile bundles).
describe("useAppSettings", () => {
  let settings: AppSettings | undefined;
  function ReadsSettings() {
    settings = useAppSettings();
    return null;
  }

  test("with nothing published, every value is unset, so each tile keeps its own; the wishlist's are the base's hearts and words", async () => {
    await renderInLiveLayer(<ReadsSettings />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/2026-10-16T00:00:00Z.json`, expect.anything()));
    // The D2C base's Wishlist (2026-10-26): hearts and its words, so no tile's own star or "favorites" shows.
    expect(settings!.buttons).toEqual({
      addToCartLabel: undefined,
      addToWishlistLabel: "Add to wishlist",
      removeFromWishlistLabel: "Remove from wishlist",
      cartIcon: undefined,
      wishlistSavedIcon: "heart",
      wishlistNotSavedIcon: "heart-outline",
      allowQuickAdd: undefined,
    });
    // Swipe Photos is off by default (ENG-958): one photo a card.
    expect(settings!.productPhotos).toEqual({ aspectRatio: undefined, fit: undefined, swipe: false, photosPerCard: 1 });
  });

  test("reads what the Settings panel published", async () => {
    published = {
      app: {
        buttons: {
          addToCartLabel: "Add to Bag",
          addToWishlistLabel: "Save for later",
          removeFromWishlistLabel: "Remove from saved",
          cartIcon: "bag-handle-outline",
          wishlistSavedIcon: "heart",
          wishlistNotSavedIcon: "heart-outline",
          allowQuickAdd: false,
        },
        productPhotos: { aspectRatio: "2:3", fit: "contain", swipe: true },
      },
    };
    await renderInLiveLayer(<ReadsSettings />);
    await waitFor(() => expect(settings!.buttons.addToCartLabel).toBe("Add to Bag"));
    expect(settings!.buttons).toEqual({
      addToCartLabel: "Add to Bag",
      addToWishlistLabel: "Save for later",
      removeFromWishlistLabel: "Remove from saved",
      cartIcon: "bag-handle-outline",
      wishlistSavedIcon: "heart",
      wishlistNotSavedIcon: "heart-outline",
      // Switched off on purpose: false, not unset.
      allowQuickAdd: false,
    });
    // Swipe Photos on: each card keeps its own count of photos.
    expect(settings!.productPhotos).toEqual({ aspectRatio: "2:3", fit: "contain", swipe: true, photosPerCard: undefined });
  });

  test("Swipe Photos switched off on purpose: one photo a card, as with nothing published", async () => {
    published = { app: { productPhotos: { swipe: false } } };
    await renderInLiveLayer(<ReadsSettings />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/2026-10-16T00:00:00Z.json`, expect.anything()));
    expect(settings!.productPhotos).toMatchObject({ swipe: false, photosPerCard: 1 });
  });

  test("ignores what a bad publish could send: empty words, unknown icons, a word for the switch, a shape that is no ratio", async () => {
    published = {
      app: {
        buttons: { addToCartLabel: "   ", cartIcon: "shopping-trolley", wishlistSavedIcon: "constructor", allowQuickAdd: "yes" },
        productPhotos: { aspectRatio: "tall", fit: "stretch", swipe: "yes" },
      },
    };
    await renderInLiveLayer(<ReadsSettings />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/2026-10-16T00:00:00Z.json`, expect.anything()));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(settings!.buttons).toMatchObject({ addToCartLabel: undefined, cartIcon: undefined, wishlistSavedIcon: "heart", allowQuickAdd: undefined });
    // Only a published true turns Swipe Photos on.
    expect(settings!.productPhotos).toEqual({ aspectRatio: undefined, fit: undefined, swipe: false, photosPerCard: 1 });
  });

  test("an app setting under a tile's own prop name fills what the screen's defaults leave unset, and loses to them", async () => {
    published = { app: { buttons: { cartIcon: "bag-handle-outline" } } };
    let header: { cartIcon?: string; title?: string } = {};
    function Header() {
      const app = useAppSettings();
      header = useLLGroup<{ cartIcon?: string; title?: string }>(["shop", "tile1"], { title: "Shop" }, { cartIcon: app.buttons.cartIcon, title: "From the app" });
      return null;
    }
    await renderInLiveLayer(<Header />);
    await waitFor(() => expect(header.cartIcon).toBe("bag-handle-outline"));
    expect(header.title).toBe("Shop");
  });

  describe("Swipe Photos feeds a grid's photos per card (ENG-958)", () => {
    let grid: { photosPerCard?: number } = {};
    function Grid() {
      const app = useAppSettings();
      grid = useLLGroup<{ photosPerCard?: number }>(["home", "tile2"], undefined, { photosPerCard: app.productPhotos.photosPerCard });
      return null;
    }

    test("off, as with nothing published: one photo", async () => {
      await renderInLiveLayer(<Grid />);
      await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/2026-10-16T00:00:00Z.json`, expect.anything()));
      expect(grid.photosPerCard).toBe(1);
    });

    test("on: the tile's own", async () => {
      published = { app: { productPhotos: { swipe: true } } };
      await renderInLiveLayer(<Grid />);
      await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/2026-10-16T00:00:00Z.json`, expect.anything()));
      await waitFor(() => expect(grid).not.toHaveProperty("photosPerCard", 1));
      expect(grid.photosPerCard).toBeUndefined();
    });

    test("off, with the instance's own value published: the instance's wins", async () => {
      published = { app: { productPhotos: { swipe: false } }, home: { tile2: { photosPerCard: 4 } } };
      await renderInLiveLayer(<Grid />);
      await waitFor(() => expect(grid.photosPerCard).toBe(4));
    });
  });

  test("an inline settings object keeps the tile's props the same object between renders", async () => {
    const seen: object[] = [];
    function Rerenders({ tick }: { tick: number }) {
      seen.push(useLLGroup<CardProps>(["shop", "tile38"], undefined, { columns: 3 }));
      return tick >= 0 ? null : null;
    }
    const screen = await render(
      <LiveLayerProvider endpoint={ENDPOINT} appId="app-1" env="prod" pollIntervalMs={0}>
        <Rerenders tick={0} />
      </LiveLayerProvider>,
    );
    await screen.rerender(
      <LiveLayerProvider endpoint={ENDPOINT} appId="app-1" env="prod" pollIntervalMs={0}>
        <Rerenders tick={1} />
      </LiveLayerProvider>,
    );
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.at(-1)).toBe(seen.at(-2));
  });
});
