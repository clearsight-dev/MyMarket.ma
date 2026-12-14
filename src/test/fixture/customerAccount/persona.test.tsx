// Persona restore (workspace specs/fixture-layer.md AC "Persona restore", decision 4, slice DEL-3530): a persona's stored-token
// keys sign it in through sdk-shopify's own restore path, and the Customer Account fake answers the profile load; with none,
// the shopper is signed out. Real ShopifyProvider, real SDK, fixture `fetch`; only the keychain is in memory.
import { beforeEach, describe, expect, it } from "@jest/globals";
import { renderHook, waitFor } from "@testing-library/react-native";
import { ShopifyProvider, useCustomer } from "@tiledev/sdk-shopify/react";
import type { ReactNode } from "react";
import appJson from "../../../../app.json";
import { install, recorder, reset } from "../index";
import { persona, sessionKeys } from "../personas";

// The fake never reads the ids, but the provider refuses sign-in without them; a store with no customer-account client
// yet runs these against a placeholder.
const { shopId, clientId: appClientId } = appJson.expo.extra.customerAccount;
const clientId = appClientId || "fixture-client-id";

function keychain(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    store,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
}

function signedInAs(stored: Record<string, string>) {
  const chain = keychain(stored);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ShopifyProvider
      config={{ storeDomain: "fixture.myshopify.com", storefrontAccessToken: "public" }}
      storage={chain}
      auth={{ method: "shopify", customerAccount: { shopId, clientId }, secureStorage: chain } as never}
    >
      {children}
    </ShopifyProvider>
  );
  return renderHook(() => useCustomer(), { wrapper });
}

describe("fixture personas: restore", () => {
  beforeEach(async () => {
    install({ on: true });
    await reset();
  });

  it("fixtureSession=shopper.new → signed in with the persona's name, zero misses", async () => {
    const shopper = persona("shopper.new");
    const { result } = await signedInAs(sessionKeys("shopper.new", Date.now()));
    await waitFor(() => expect(result.current.customer?.firstName).toBe(shopper.customer.firstName));
    expect(result.current.loggedIn).toBe(true);
    expect(result.current.sessionKind).toBe("shopify");
    expect(result.current.customer?.lastName).toBe(shopper.customer.lastName);
    expect(result.current.customer?.email).toBe(shopper.customer.emailAddress.emailAddress);
    expect(recorder().misses).toEqual([]);
  });

  it("no persona → signed out, zero misses", async () => {
    const { result } = await signedInAs({});
    await waitFor(() => expect(result.current.restoring).toBe(false));
    expect(result.current.loggedIn).toBe(false);
    expect(result.current.customer).toBeNull();
    expect(recorder().misses).toEqual([]);
  });

  it("an unknown persona name is refused, not signed out", () => {
    expect(() => sessionKeys("shopper.nobody", Date.now())).toThrow(/no persona "shopper.nobody"/);
  });
});
