import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import appJson from "../../../app.json";
import { classify, fixturesSwitch, install, recorder, reset, uninstall } from "./index";

// The fixture layer's router (workspace specs/fixture-layer.md decisions 1, 2, 7, 8, 9): every host the base calls is
// classed, nothing reaches the network. `network` stands for the real `fetch` underneath: it must never be called.

const network = jest.fn(async () => new Response("real network"));

beforeEach(() => {
  uninstall();
  globalThis.fetch = network as unknown as typeof fetch;
  network.mockClear();
});

afterEach(() => {
  uninstall();
});

const STORE = `https://${appJson.expo.extra.shopify.storeDomain}/api/${appJson.expo.extra.shopify.apiVersion}/graphql.json`;

describe("fail closed", () => {
  test("an unclassed host gets the unrecorded error and a miss row; nothing reaches the network", async () => {
    install({ on: true });
    await expect(fetch("https://example.org/anything?token=x")).rejects.toThrow(/sdkMock unrecorded: deny/);
    expect(recorder().misses).toEqual([
      expect.objectContaining({ class: "deny", method: "GET", url: "https://example.org/anything" }),
    ]);
    expect(network).not.toHaveBeenCalled();
  });

  test("a replay family with no data gets the unrecorded error and a miss row", async () => {
    install({ on: true });
    // tile-credit has no fake until DEL-3532 (storefront got one in DEL-3529).
    const credit = "https://tile-credit.apptile.io/credit";
    await expect(fetch(credit, { method: "POST", body: "{}" })).rejects.toThrow(/sdkMock unrecorded: replay\/tileCredit/);
    expect(recorder().misses).toEqual([
      expect.objectContaining({ class: "replay", family: "tileCredit", method: "POST", url: credit }),
    ]);
    expect(network).not.toHaveBeenCalled();
  });

  test("a Request object is routed by its own url and method", async () => {
    install({ on: true });
    await expect(fetch(new Request("https://example.org/r", { method: "PUT" }))).rejects.toThrow(/unrecorded/);
    expect(recorder().misses[0]).toEqual(expect.objectContaining({ method: "PUT", url: "https://example.org/r" }));
    expect(network).not.toHaveBeenCalled();
  });
});

test("a URL object and a relative URL fail closed too", async () => {
  install({ on: true });
  await expect(fetch(new URL("https://example.org/u"))).rejects.toThrow(/sdkMock unrecorded: deny/);
  await expect(fetch("/relative")).rejects.toThrow(/sdkMock unrecorded: deny/);
  expect(recorder().misses).toHaveLength(2);
  expect(network).not.toHaveBeenCalled();
});

describe("host classes", () => {
  test("sink: a synthetic 2xx and a recorder row, no miss", async () => {
    install({ on: true });
    const res = await fetch("https://events-api.apptile.io/event", { method: "POST", body: "{}" });
    expect(res.status).toBe(200);
    expect(recorder().sinks).toEqual([expect.objectContaining({ method: "POST", url: "https://events-api.apptile.io/event" })]);
    expect(recorder().misses).toEqual([]);
    expect(network).not.toHaveBeenCalled();
  });

  test("sink: Segment's settings answer parses as settings", async () => {
    install({ on: true });
    const res = await fetch("https://cdn-settings.segment.com/v1/projects/key/settings");
    expect(res.ok).toBe(true);
    expect(await res.json()).toEqual(expect.objectContaining({ integrations: expect.any(Object) }));
  });

  test("config: the Live Layer is refused and that is not a miss", async () => {
    install({ on: true });
    await expect(fetch("https://cdn-demo.tile.dev/live-layer/app/prod/manifest.json?t=1")).rejects.toThrow(/sdkMock config refused/);
    expect(recorder().misses).toEqual([]);
    expect(network).not.toHaveBeenCalled();
  });

  // Every host the base's SDKs and this app's config name, with its class: a host added to the base without a
  // route fails here as `deny`.
  const extra = appJson.expo.extra as Record<string, any>;
  const table: [string, string, string?][] = [
    [STORE, "replay", "storefront"],
    ["https://shopify.com/authentication/1234/oauth/token", "replay", "customerAccount"],
    ["https://shopify.com/1234/account/customer/api/2025-07/graphql", "replay", "customerAccount"],
    // An app with store credit off has no `extra.storeCredit`, so the base's tile-credit host stands in.
    [`${extra.storeCredit?.tileCreditBaseUrl ?? "https://tile-credit.apptile.io"}/credit`, "replay", "tileCredit"],
    [`${extra.cartHold.managerUrl}/hold`, "replay", "cartHold"],
    [`${extra.cartHold.reservationUrl}/reserve`, "replay", "cartHold"],
    [`${extra.cartAssist.apiUrl}/sync`, "replay", "cartSync"],
    [`${extra.cartAssist.mergeApiUrl}/merge`, "replay", "cartSync"],
    ["https://auction.apptile.io/lots", "replay", "auctions"],
    ["https://cdn.apptile.io/assets/live-replay-comments/show.json", "replay", "replays"],
    [`${extra.liveSelling.apiUrl}/stream-info`, "replay", "liveSelling"],
    [`${extra.notifications.historyCdnUrl}app.json`, "replay", "notificationHistory"],
    ["https://events-api.apptile.io/analytics", "sink"],
    ["https://api.apptile.io/registry/users/register", "sink"],
    ["https://api.segment.io/v1/b", "sink"],
    ["https://cdn-settings.segment.com/v1/projects/k/settings", "sink"],
    [extra.sentry.dsn.replace(/\/\/[^@]*@/, "//"), "sink"],
    ["https://r.lr-ingest.io/i", "sink"],
    [`${extra.tile.liveLayerEndpoint}/live-layer/a/prod/manifest.json`, "config"],
    [`${extra.tile.liveLayerEndpoint}/live-layer/a/prod/default/default/config-6.json`, "config"],
    [`${extra.tile.otaApiUrl}/api/check-update/v2/t/app`, "sink"],
    [`${extra.tile.otaApiUrl}/api/update-gate/v1/app.json`, "sink"],
    [`${extra.tile.liveLayerEndpoint}/anything-else`, "deny"],
    ["https://example.org/", "deny"],
    ["https://evil.myshopify.com.example.org/api/x", "deny"],
  ];
  test.each(table.map(([u, c, f]) => [u, c, f ?? ""]))("%s is %s %s", (url, hostClass, family) => {
    expect(classify(url)).toEqual(family ? { class: hostClass, family } : { class: hostClass });
  });
});

describe("the switch and its recorder", () => {
  test("installed on: fetch is the router and the recorder reads on", () => {
    install({ on: true });
    expect(globalThis.fetch).not.toBe(network);
    expect(recorder().fixtures).toBe("on");
  });

  test("installed off: fetch is untouched and the recorder reads off", () => {
    install({ on: false });
    expect(globalThis.fetch).toBe(network);
    expect(recorder().fixtures).toBe("off");
  });

  test("with no options on a phone and no EXPO_PUBLIC_FIXTURES (a dev client): off, fetch untouched", () => {
    expect(process.env.EXPO_PUBLIC_FIXTURES).toBeUndefined();
    install();
    expect(globalThis.fetch).toBe(network);
    expect(recorder().fixtures).toBe("off");
  });

  test("a second install changes nothing (App.tsx after the test setup)", async () => {
    install({ on: true });
    const router = globalThis.fetch;
    install({ on: false });
    expect(globalThis.fetch).toBe(router);
    expect(recorder().fixtures).toBe("on");
  });

  test("on the web preview: Tile's override or ?fixtures= turns it on, default off", () => {
    expect(fixturesSwitch({ fixtures: "on" }, "")).toBe(true);
    expect(fixturesSwitch({ fixtures: true }, "")).toBe(true);
    expect(fixturesSwitch(undefined, "?fixtures=on")).toBe(true);
    expect(fixturesSwitch(undefined, "?a=b&fixtures=true")).toBe(true);
    expect(fixturesSwitch(undefined, "?fixtures=0")).toBe(false);
    expect(fixturesSwitch({ fixtures: "off" }, "?fixtures=on")).toBe(false);
    expect(fixturesSwitch(undefined, "")).toBe(false);
    expect(fixturesSwitch({ fixtures: "off" }, "")).toBe(false);
  });
});

describe("reset", () => {
  test("clears the recorders and the Live Layer's cached keys, nothing else", async () => {
    install({ on: true });
    await fetch("https://example.org/").catch(() => undefined);
    await fetch("https://events-api.apptile.io/event").catch(() => undefined);
    await AsyncStorage.multiSet([
      ["liveLayer.manifest.app.prod", "{}"],
      ["liveLayer.blob.app.prod", "{}"],
      ["cart.id", "keep"],
    ]);
    await reset();
    expect(recorder().misses).toEqual([]);
    expect(recorder().sinks).toEqual([]);
    expect(await AsyncStorage.getAllKeys()).toEqual(["cart.id"]);
  });
});
