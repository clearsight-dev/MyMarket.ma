import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, render, renderHook, waitFor } from "@testing-library/react-native";
import { AppState } from "react-native";
import {
  ShopifyCartSyncHost,
  requestCartSync,
  useMarkCartCheckedOut,
  type CartSyncClient,
  type SyncCartArgs,
} from "@tiledev/sdk-apptile-cart-sync";
import { CART_SYNC, SHOPIFY } from "@/config";
import { cartSync, showCartSyncMessage } from "./cartSync";

/**
 * Cart Assist as the app wires it (SDK move 3, 2026-10-06): the SDK's `ShopifyCartSyncHost` with the
 * app's client and toast. The readiness gate and the cart adapters are the SDK's now, tested there
 * (`test/shopify.test.mjs`, which has the two tests this file used to hold); these render the host
 * the way App.tsx mounts it, on React Native's test renderer, which the SDK has no test of.
 */

// Jest lets a mock factory read only names that start with "mock".
const PHONE_CART = "gid://shopify/Cart/phone-token?key=1";
const SHOPPER = { id: "gid://shopify/Customer/77", email: "jess@example.com" };
const mockRequest = jest.fn(async (_query: string, _variables?: Record<string, unknown>): Promise<unknown> => ({
  // The account's pointer names the phone's own cart: nothing to adopt, the cart is reported.
  customer: { metafields: [{ key: "smart_cart_id", value: "phone-token?key=1" }, null] },
}));
const mockGetAccessToken = jest.fn(async () => "token-77");
const signedIn = (sessionKind: "shopify" | "password") => ({
  loggedIn: true,
  restoring: false,
  sessionKind,
  customer: SHOPPER,
  request: mockRequest,
  getAccessToken: mockGetAccessToken,
});
let mockCustomer: Record<string, unknown> = signedIn("shopify");
let mockCartLoaded = true;
const mockCart = {
  cart: { id: PHONE_CART },
  adopt: jest.fn(async (id: string) => ({ id })),
  refresh: jest.fn(async () => null),
  reset: jest.fn(async () => undefined),
};
/** The host's listener for sdk-shopify's events (`cart:viewed` syncs, cart-sync 0.7). */
let mockShopifyEventListener: ((event: { type: string }) => void) | null = null;
// Tests Cart Assist itself, whether or not this store has it on (app.json's `extra.cartAssist.enabled`).
jest.mock("@/config", () => {
  const config = jest.requireActual<typeof import("@/config")>("@/config");
  return { ...config, CART_SYNC: { ...config.CART_SYNC, enabled: true } };
});
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
  useShopify: () => ({ ready: mockCartLoaded }),
  useCart: () => mockCart,
  useShopifyEvents: (listener: (event: { type: string }) => void) => {
    mockShopifyEventListener = listener;
  },
}));
const mockShowToast = jest.fn();
jest.mock("@/core/providers", () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));

/** A client that only records its syncs. */
function recordingClient() {
  const sync = jest.fn(async (_args: SyncCartArgs) => undefined);
  return { client: { sync } as unknown as CartSyncClient, sync };
}

/** The app-state listener the host added, to play "the app came back" through it. */
function appStateListener(): (state: string) => void {
  const spy = AppState.addEventListener as unknown as jest.Mock;
  const call = spy.mock.calls.filter(([type]) => type === "change").at(-1);
  if (!call) throw new Error("the host added no app-state listener");
  return call[1] as (state: string) => void;
}

beforeEach(() => {
  mockCustomer = signedIn("shopify");
  mockCartLoaded = true;
  jest.spyOn(AppState, "addEventListener").mockImplementation(() => ({ remove: jest.fn() }) as never);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("Cart Assist, as App.tsx mounts it", () => {
  test("waits for the stored cart, then syncs a Shopify sign-in with the phone's cart and the shopper's id", async () => {
    // The iPhone bug (2026-10-05): a sync before the stored cart loaded saw no cart on the phone.
    mockCartLoaded = false;
    const { client, sync } = recordingClient();
    const { rerender } = await render(<ShopifyCartSyncHost client={client} notify={showCartSyncMessage} />);
    expect(sync).not.toHaveBeenCalled();

    mockCartLoaded = true;
    await rerender(<ShopifyCartSyncHost client={client} notify={showCartSyncMessage} />);
    expect(sync).toHaveBeenCalledTimes(1);
    const args = sync.mock.calls[0][0];
    expect(typeof args.cartId === "function" ? args.cartId() : args.cartId).toBe(PHONE_CART);
    await expect(args.resolveCustomerId()).resolves.toBe("77");
    // The adapters that read and write any cart by id, for the merge-or-copy decision.
    expect(args.readLines).toBeDefined();
    expect(args.addLines).toBeDefined();
    expect(args.readAttributes).toBeDefined();
    expect(args.writeAttributes).toBeDefined();
  });

  test("waits for the profile too: before it there is no customer id to key the shopper by", async () => {
    mockCustomer = { ...signedIn("shopify"), customer: null };
    const { client, sync } = recordingClient();
    await render(<ShopifyCartSyncHost client={client} />);
    expect(sync).not.toHaveBeenCalled();
  });

  test("an email-and-password sign-in never syncs: its pointer is on the Customer Account API", async () => {
    mockCustomer = signedIn("password");
    const { client, sync } = recordingClient();
    await render(<ShopifyCartSyncHost client={client} />);
    requestCartSync();
    await act(async () => appStateListener()("active"));
    expect(sync).not.toHaveBeenCalled();
  });

  test("syncs again each time the Cart shows and when the app comes back, and stops when unmounted", async () => {
    const { client, sync } = recordingClient();
    const { unmount } = await render(<ShopifyCartSyncHost client={client} />);
    expect(sync).toHaveBeenCalledTimes(1);

    // The Cart, each time it shows: sdk-shopify's `cart:viewed` (cart-sync 0.7), or a screen's request.
    await act(async () => mockShopifyEventListener?.({ type: "cart:viewed" }));
    expect(sync).toHaveBeenCalledTimes(2);
    await act(async () => mockShopifyEventListener?.({ type: "cart:add" }));
    expect(sync).toHaveBeenCalledTimes(2);
    requestCartSync();
    expect(sync).toHaveBeenCalledTimes(3);
    await act(async () => mockShopifyEventListener?.({ type: "cart:viewed" }));
    expect(sync).toHaveBeenCalledTimes(4);

    await act(async () => appStateListener()("background"));
    expect(sync).toHaveBeenCalledTimes(4);
    await act(async () => appStateListener()("active"));
    expect(sync).toHaveBeenCalledTimes(5);

    await unmount();
    requestCartSync();
    expect(sync).toHaveBeenCalledTimes(5);
  });

  test("the app's client reads the shared cart as the signed-in shopper and reports with their token", async () => {
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, status: 200, text: async () => "{}" }));
    jest.spyOn(globalThis, "fetch").mockImplementation(fetchMock as never);
    await render(<ShopifyCartSyncHost client={cartSync} notify={showCartSyncMessage} />);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(mockRequest).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${CART_SYNC.apiUrl}/update`);
    expect((init?.headers as Record<string, string>)["x-shopify-customer-access-token"]).toBe("token-77");
    expect(JSON.parse(String(init?.body))).toMatchObject({ cartId: "phone-token?key=1", customerId: "77" });
    // Same cart on both sides: read again in place, nothing adopted, nothing said.
    expect(mockCart.refresh).toHaveBeenCalled();
    expect(mockCart.adopt).not.toHaveBeenCalled();
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  test("checkout marks the cart spent for the signed-in shopper", async () => {
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => ({ ok: true, status: 200, text: async () => "{}" }));
    jest.spyOn(globalThis, "fetch").mockImplementation(fetchMock as never);
    const { result } = await renderHook(() => useMarkCartCheckedOut(cartSync));

    await result.current(PHONE_CART);
    const clear = fetchMock.mock.calls.map(([url]) => url).filter((url) => url.includes("/clear?"));
    expect(clear).toEqual([`${CART_SYNC.apiUrl}/clear?cid=77&shop=${encodeURIComponent(SHOPIFY.storeDomain)}`]);
  });

  test("the shopper is told in a toast", () => {
    showCartSyncMessage("We found your saved cart and synced it.");
    expect(mockShowToast).toHaveBeenCalledWith("We found your saved cart and synced it.");
  });
});
