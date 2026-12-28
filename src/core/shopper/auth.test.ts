import { beforeEach, describe, expect, jest, test } from "@jest/globals";

// sdk-shopify 0.28's getShopperAuthHeaders, as the helper finds it.
const mockGetHeaders = jest.fn<() => Promise<Record<string, string> | null>>();
jest.mock("@tiledev/sdk-shopify", () => ({ getShopperAuthHeaders: () => mockGetHeaders() }));

import { shopperAuthHeaders } from "./auth";

beforeEach(() => {
  mockGetHeaders.mockReset();
});

describe("the shopper's headers for Apptile's services", () => {
  test("signed in: the SDK's headers", async () => {
    mockGetHeaders.mockResolvedValue({ "X-Shopper-Token": "t", "X-Shopper-Token-Kind": "storefront" });
    await expect(shopperAuthHeaders()).resolves.toEqual({ "X-Shopper-Token": "t", "X-Shopper-Token-Kind": "storefront" });
  });

  test("signed out, a failure, or too slow: none, so the request goes as before", async () => {
    mockGetHeaders.mockResolvedValue(null);
    await expect(shopperAuthHeaders()).resolves.toEqual({});
    mockGetHeaders.mockRejectedValue(new Error("offline"));
    await expect(shopperAuthHeaders()).resolves.toEqual({});
    mockGetHeaders.mockReturnValue(new Promise(() => undefined));
    await expect(shopperAuthHeaders(10)).resolves.toEqual({});
  });
});
