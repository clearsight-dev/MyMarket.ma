import { describe, expect, jest, test } from "@jest/globals";

// Sentry TILE-MOBILE-APPS-89 (2026-10-09): 13.0.2 died at launch because Segment's ids need
// `crypto.getRandomValues`, which React Native's Hermes doesn't have.
describe("crypto.getRandomValues for Segment", () => {
  const holder = globalThis as { crypto?: unknown };
  const original = holder.crypto;

  test("installed from expo-crypto when the runtime has none, keeping what crypto already had", () => {
    const fill = jest.fn((array: Uint8Array) => array.fill(7));
    jest.isolateModules(() => {
      jest.doMock("expo-crypto", () => ({ getRandomValues: fill }));
      holder.crypto = { randomUUID: () => "kept" };
      require("./randomValues");
    });
    const crypto = holder.crypto as { getRandomValues: (array: Uint8Array) => Uint8Array; randomUUID: () => string };
    expect(crypto.getRandomValues(new Uint8Array(4))).toEqual(new Uint8Array([7, 7, 7, 7]));
    expect(crypto.randomUUID()).toBe("kept");
    // What Segment's ids use (its uuid 14, ESM only, so not loadable here): 16 random bytes.
    expect(crypto.getRandomValues(new Uint8Array(16))).toHaveLength(16);
    holder.crypto = original;
  });

  test("a runtime's own getRandomValues (the web preview's browser) is left alone", () => {
    const own = jest.fn();
    jest.isolateModules(() => {
      jest.doMock("expo-crypto", () => ({ getRandomValues: jest.fn() }));
      holder.crypto = { getRandomValues: own };
      require("./randomValues");
    });
    expect((holder.crypto as { getRandomValues: unknown }).getRandomValues).toBe(own);
    holder.crypto = original;
  });
});
