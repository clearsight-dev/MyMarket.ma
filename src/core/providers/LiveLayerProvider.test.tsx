import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, waitFor } from "@testing-library/react-native";
import { LiveLayerProvider, useLLGroup } from "./LiveLayerProvider";

// The Live Layer as a shopper's app reads it: the manifest, then the one file for the taxonomy, answered
// here by a stand-in for `fetch`.

const ENDPOINT = "https://live-layer.example.com";

/** What the store's Live Layer has published, per screen and tile instance. */
let published: Record<string, unknown> = {};

const fetchMock = jest.fn(async (url: string) => {
  const body = url.includes("/manifest.json")
    ? { generatedAt: "2026-10-16T00:00:00Z", layers: { "": { version: 1, blobKey: "files/base.json", updatedAt: "2026-10-16T00:00:00Z" } } }
    : { config: published };
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
});

beforeEach(async () => {
  published = {};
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

async function renderInLiveLayer(screen: React.ReactElement) {
  await render(
    <LiveLayerProvider endpoint={ENDPOINT} appId="app-1" env="prod" pollIntervalMs={0}>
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
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(`${ENDPOINT}/files/base.json`, expect.anything()));
    expect(given).toEqual({});
  });
});
