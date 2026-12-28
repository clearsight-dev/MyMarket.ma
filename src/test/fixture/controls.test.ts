import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { Linking } from "react-native";
import appJson from "../../../app.json";
import { controlOf, install, recorder, register, reset, uninstall } from "./index";

// The `…/fixtures/<family>/<transition>` controls (workspace specs/fixture-layer.md decision 7, DEL-3531): in fixture
// mode a device's link runs the fake's transition; one the fakes don't know is a miss. The navigator ignores the links
// (src/navigation `filter`).

const [SCHEME, OTHER_SCHEME] = appJson.expo.scheme as string[];
let fire: (url: string) => void = () => undefined;
/** What the links ran: a family of this test's own, as none of this app's fakes has a transition (the live-selling base's Cart Hold has). */
let ran: string[] = [];
const registerSale = () =>
  register("sale", {
    reset() {},
    seed() {},
    handle: async () => new Response("{}"),
    transition(name) {
      if (name !== "end") throw new TypeError(`no transition ${name}`);
      ran.push(name);
    },
  });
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
  ran = [];
  registerSale();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("fixture control links", () => {
  test("`<scheme>://fixtures/<family>/<transition>` runs that fake's transition", () => {
    fire(`${SCHEME}://fixtures/sale/end`);
    expect(ran).toEqual(["end"]);
    expect(recorder().misses).toEqual([]);
  });

  test("the launch link is read too, whenever it arrives", async () => {
    uninstall();
    let launch: (url: string | null) => void = () => undefined;
    jest.spyOn(Linking, "getInitialURL").mockReturnValue(new Promise((resolve) => (launch = resolve)));
    install({ on: true });
    await reset();
    registerSale();
    expect(ran).toEqual([]);
    launch(`${OTHER_SCHEME}://fixtures/sale/end`);
    await settle();
    expect(ran).toEqual(["end"]);
  });

  test("an unknown control is a miss, not silence; a link that isn't a control is left alone", () => {
    fire(`${SCHEME}://fixtures/sale/start`);
    fire(`${SCHEME}://products/fixtures-tee`);
    expect(recorder().misses).toEqual([{ class: "deny", family: "sale", method: "LINK", url: "fixtures/sale/start" }]);
  });

  test("controlOf reads a device link and the web seat's path, nothing else", () => {
    expect(controlOf(`${SCHEME}://fixtures/sale/end`)).toEqual({ family: "sale", name: "end" });
    expect(controlOf("/fixtures/sale/end")).toEqual({ family: "sale", name: "end" });
    expect(controlOf(`${SCHEME}://collections/fixtures`)).toBeNull();
    expect(controlOf(null)).toBeNull();
  });
});
