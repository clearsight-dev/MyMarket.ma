import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";
import appJson from "../../../app.json";
import { LiveLayerProvider, useLL, type LiveLayerSnapshot } from "@/core/providers/LiveLayerProvider";
import liveLayerSnapshot from "@/config/liveLayerSnapshot.json";
import { LIVE_LAYER_CATEGORY } from "@/config";
import { install, recorder, reset, uninstall } from "./index";

// Fixture mode's `config` class (workspace specs/fixture-layer.md decisions 2, 7): the Live Layer's manifest and file
// fetches are refused, so the app runs on its committed snapshot, exactly. Only on fresh storage: a
// cached manifest newer than the bundled one wins (the provider's warm start), so `reset()` clears it.

const ENDPOINT: string = appJson.expo.extra.tile.liveLayerEndpoint;
const APP_ID: string = appJson.expo.extra.tile.appId;
// The environment the committed snapshot holds: prod, or dev for a base whose prod was never published (D2C).
const ENV = liveLayerSnapshot.prod ? "prod" : "dev";
const SNAPSHOT = liveLayerSnapshot[ENV] as unknown as LiveLayerSnapshot;
// The layer this app launches on, by name: the manifest lists its layers in no fixed order.
const LAYERS = SNAPSHOT.manifest?.layers ?? {};
const BLOB_KEY = (LAYERS[LIVE_LAYER_CATEGORY || ""] ?? LAYERS[""])?.blobKey ?? "";
const network = jest.fn(async () => new Response("real network"));

/** The config as the app reads it, key by key (`useLL([])` is the editor's unsaved layer, not the config). */
const KEYS = Object.keys((SNAPSHOT.files ?? {})[BLOB_KEY] ?? {});
let seen: Record<string, unknown> = {};
function WholeConfig() {
  seen = Object.fromEntries(KEYS.map((k) => [k, useLL([k])]));
  return null;
}

/** The warm start (AsyncStorage) and the refused fetches have run and their state has landed. */
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 50)));

async function launch() {
  await render(
    <LiveLayerProvider
      endpoint={ENDPOINT}
      appId={APP_ID}
      env={ENV}
      pollIntervalMs={0}
      snapshot={SNAPSHOT}
      // As App.tsx: an app with its own category (app.json) reads that layer, so its snapshot holds only it.
      initialCats={LIVE_LAYER_CATEGORY ? [LIVE_LAYER_CATEGORY, "default"] : undefined}
    >
      <WholeConfig />
    </LiveLayerProvider>,
  );
}

beforeEach(async () => {
  uninstall();
  globalThis.fetch = network as unknown as typeof fetch;
  network.mockClear();
  install({ on: true });
  await AsyncStorage.clear();
  seen = {};
});

afterEach(() => {
  uninstall();
});

test("fresh storage, both fetches refused: the config is the committed snapshot's", async () => {
  expect(KEYS.length).toBeGreaterThan(10);
  await launch();
  await settle();
  expect(seen).toEqual(SNAPSHOT.files?.[BLOB_KEY]);
  expect(recorder().misses).toEqual([]);
  expect(network).not.toHaveBeenCalled();
});

test("a newer manifest cached on the phone is cleared by reset(), so the snapshot still wins", async () => {
  const newer = "2099-01-01T00:00:00.000Z";
  const cachedKey = `live-layer/${APP_ID}/${ENV}/default/default/config-999.json`;
  await AsyncStorage.multiSet([
    [`liveLayer.manifest.${APP_ID}.${ENV}`, JSON.stringify({ generatedAt: newer, layers: { "": { version: 999, blobKey: cachedKey, updatedAt: newer } } })],
    [`liveLayer.blob.${APP_ID}.${ENV}`, JSON.stringify({ layerKey: "default/default", url: `${ENDPOINT}/${cachedKey}`, config: { home: { cached: true } } })],
  ]);
  await reset();
  await launch();
  await settle();
  expect(seen).toEqual(SNAPSHOT.files?.[BLOB_KEY]);
  expect(network).not.toHaveBeenCalled();
});
