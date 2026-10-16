import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, waitFor } from "@testing-library/react-native";
import { LiveLayerProvider, useLLGroup, type LiveLayerSnapshot } from "./LiveLayerProvider";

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
