import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { isListedBuild, useShopifyAuth } from "./useShopifyAuth";

// What the Settings panel published under `settings.auth.*`, and this binary's build number, per test
// (Jest lets a mock read only names that start with "mock").
let mockPublished: Record<string, unknown> = {};
let mockBuildNumber: string | null = "210";
jest.mock("./LiveLayerProvider", () => ({
  useLL: (path: readonly string[]) => mockPublished[path.join(".")],
}));
jest.mock("expo-application", () => ({
  get nativeBuildVersion() {
    return mockBuildNumber;
  },
}));

beforeEach(() => {
  mockPublished = {};
  mockBuildNumber = "210";
});

describe("isListedBuild", () => {
  test("a build number among those listed, split by commas or spaces", () => {
    expect(isListedBuild("210", "210")).toBe(true);
    expect(isListedBuild("209, 210", "210")).toBe(true);
    expect(isListedBuild("209 210", "210")).toBe(true);
    expect(isListedBuild(210, "210")).toBe(true);
  });

  test("a whole number only: 2100 or 21 isn't build 210", () => {
    expect(isListedBuild("2100", "210")).toBe(false);
    expect(isListedBuild("21", "210")).toBe(false);
  });

  test("nothing listed, anything else published, or no build number (the web): no", () => {
    for (const builds of [undefined, null, "", true, ["210"], { build: "210" }]) {
      expect(isListedBuild(builds, "210")).toBe(false);
    }
    expect(isListedBuild("210", null)).toBe(false);
  });
});

describe("the sign-in method", () => {
  test("Shopify's sign-in when nothing is published", async () => {
    const { result } = await renderHook(() => useShopifyAuth());
    expect(result.current.method).toBe("shopify");
  });

  test("email and password for every build when the Sign-in Method says so", async () => {
    mockPublished = { "settings.auth.method": "password" };
    const { result } = await renderHook(() => useShopifyAuth());
    expect(result.current.method).toBe("password");
  });

  test("email and password for the build in review only: its number listed (2026-11-11)", async () => {
    mockPublished = { "settings.auth.passwordSignInBuilds": "210" };
    const { result } = await renderHook(() => useShopifyAuth());
    expect(result.current.method).toBe("password");
  });

  test("a live build that isn't listed keeps Shopify's sign-in", async () => {
    mockPublished = { "settings.auth.passwordSignInBuilds": "211" };
    mockBuildNumber = "209";
    const { result } = await renderHook(() => useShopifyAuth());
    expect(result.current.method).toBe("shopify");
  });

  test("the web, which has no build number, keeps Shopify's sign-in whatever is listed", async () => {
    mockPublished = { "settings.auth.passwordSignInBuilds": "210" };
    mockBuildNumber = null;
    const { result } = await renderHook(() => useShopifyAuth());
    expect(result.current.method).toBe("shopify");
  });
});
