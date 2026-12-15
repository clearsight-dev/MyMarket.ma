import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { Linking } from "react-native";
import appJson from "../../../app.json";
import { controlOf, install, recorder, reset, seedFake, uninstall } from "./index";

// The `…/fixtures/<family>/<transition>` controls (workspace specs/fixture-layer.md decision 7, DEL-3531): in fixture
// mode a device's link runs the fake's transition; one the fakes don't know is a miss. The navigator ignores the links
// (src/navigation `filter`).

const [SCHEME, OTHER_SCHEME] = appJson.expo.scheme as string[];
const RESERVATION = "https://apptile-cart-hold-rtdb-638743550702.us-central1.run.app";
let fire: (url: string) => void = () => undefined;
const claim = () =>
  fetch(`${RESERVATION}/claim`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ variantId: "42", quantity: 1 }) });
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(async () => {
  uninstall();
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  jest.spyOn(Linking, "addEventListener").mockImplementation(((_type: string, handler: (event: { url: string }) => void) => {
    fire = (url) => handler({ url });
    return { remove: () => undefined };
  }) as unknown as typeof Linking.addEventListener);
  install({ on: true });
  await reset();
  seedFake("cartHold", { stock: { "42": 1 } });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("fixture control links", () => {
  test("`<scheme>://fixtures/cartHold/expire` lapses the held unit, so the next claim is held again", async () => {
    expect((await claim()).status).toBe(200);
    expect((await claim()).status).toBe(409);
    fire(`${SCHEME}://fixtures/cartHold/expire`);
    expect((await claim()).status).toBe(200);
    expect(recorder().misses).toEqual([]);
  });

  test("the launch link is read too, whenever it arrives", async () => {
    uninstall();
    let launch: (url: string | null) => void = () => undefined;
    jest.spyOn(Linking, "getInitialURL").mockReturnValue(new Promise((resolve) => (launch = resolve)));
    install({ on: true });
    await reset();
    seedFake("cartHold", { stock: { "42": 1 } });
    await claim();
    expect((await claim()).status).toBe(409);
    launch(`${OTHER_SCHEME}://fixtures/cartHold/expire`);
    await settle();
    expect((await claim()).status).toBe(200);
  });

  test("an unknown control is a miss, not silence; a link that isn't a control is left alone", async () => {
    fire(`${SCHEME}://fixtures/cartHold/end`);
    fire(`${SCHEME}://products/fixtures-tee`);
    expect(recorder().misses).toEqual([{ class: "deny", family: "cartHold", method: "LINK", url: "fixtures/cartHold/end" }]);
  });

  test("controlOf reads a device link and the web seat's path, nothing else", () => {
    expect(controlOf(`${SCHEME}://fixtures/cartHold/expire`)).toEqual({ family: "cartHold", name: "expire" });
    expect(controlOf("/fixtures/cartHold/expire")).toEqual({ family: "cartHold", name: "expire" });
    expect(controlOf(`${SCHEME}://collections/fixtures`)).toBeNull();
    expect(controlOf(null)).toBeNull();
  });
});
