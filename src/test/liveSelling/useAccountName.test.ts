/**
 * These test sdk-apptile-live-selling's page hooks inside the base app (here `useAccountName`, the Live
 * screen's name on the shopper's account): ported from the app's own tests
 * (src/core/hooks/useAccountName.test.ts, eng928) on 2026-10-21, when the code moved to the SDK (0.15.0),
 * until the SDK has a React Native test setup. The blocked names are `LiveSellingProvider`'s, as App.tsx
 * passes them (`blockedNamesFrom` the Settings panel's list, here unpublished: Host and Moderator).
 */
import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { createElement, type ReactNode } from "react";
import { memoryStorage } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/client";
import { LiveSellingProvider } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/LiveSellingProvider";
import { useAccountName } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/react/useAccountName";
import { blockedNamesFrom } from "../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/showNames";

// Jest lets a mock factory read only names that start with "mock".
const mockCustomer = {
  loggedIn: false,
  restoring: false,
  customer: null as { firstName: string | null; lastName: string | null } | null,
  updateProfile: jest.fn(async (_changes: { firstName?: string; lastName?: string }) => true),
};
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockCustomer,
}));
// The gateway's client, which the provider configures as it mounts: nothing to reach here.
jest.mock("../../../node_modules/@tiledev/sdk-apptile-live-selling/dist/liveSelling", () => ({ liveSelling: { configure: () => undefined } }));

/** The app's `LiveSellingProvider`, with nothing published for its blocked names. */
const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(LiveSellingProvider, {
    config: { apiUrl: "https://live-selling.test", companyId: "test", storage: memoryStorage() },
    blockedNames: blockedNamesFrom(undefined),
    children,
  });

const accountName = async () => (await renderHook(() => useAccountName(), { wrapper })).result.current;

describe("the signed-in shopper's name on their account (ENG-686)", () => {
  beforeEach(() => {
    mockCustomer.loggedIn = false;
    mockCustomer.restoring = false;
    mockCustomer.customer = null;
    mockCustomer.updateProfile = jest.fn(async (_changes: { firstName?: string; lastName?: string }) => true);
  });

  test("signed out: nothing to load or complete (a guest's name stays on the phone)", async () => {
    expect(await accountName()).toMatchObject({ accountLoading: false, nameToComplete: null });
  });

  test("a stored sign-in being read, or signed in a moment ago with no profile yet: loading, nothing asked", async () => {
    mockCustomer.restoring = true;
    expect(await accountName()).toMatchObject({ accountLoading: true, nameToComplete: null });
    mockCustomer.restoring = false;
    mockCustomer.loggedIn = true;
    expect(await accountName()).toMatchObject({ accountLoading: true, nameToComplete: null });
  });

  test("read with no first name (none, blank or spaces): the name to complete, starting from what it has", async () => {
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { firstName: null, lastName: null };
    expect(await accountName()).toMatchObject({ accountLoading: false, nameToComplete: { firstName: "", lastName: "" } });
    mockCustomer.customer = { firstName: "   ", lastName: " Doe " };
    expect((await accountName()).nameToComplete).toEqual({ firstName: "", lastName: "Doe" });
  });

  test("read with a first name: nothing to complete, a last name or not", async () => {
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { firstName: "Jane", lastName: null };
    expect((await accountName()).nameToComplete).toBeNull();
    mockCustomer.customer = { firstName: "Jane", lastName: "Doe" };
    expect((await accountName()).nameToComplete).toBeNull();
  });

  // Decided 2026-10-19 (Head of Engineering): nobody watching goes by the show's team's names.
  test("an account named as the show's team is completed like one with no name, and a team name never goes on it", async () => {
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { firstName: "Host", lastName: null };
    const { nameToComplete, saveNameToAccount } = await accountName();
    expect(nameToComplete).toEqual({ firstName: "Host", lastName: "" });
    await act(async () => expect(await saveNameToAccount("Mod-erator", "")).toBeNull());
    expect(mockCustomer.updateProfile).not.toHaveBeenCalled();
    // A real name with the word in it is a name.
    mockCustomer.customer = { firstName: "Host", lastName: "Smith" };
    expect((await accountName()).nameToComplete).toBeNull();
  });

  test("saving: tidied, on the account, and the name as it went on; nothing without a first name or when Shopify says no", async () => {
    mockCustomer.loggedIn = true;
    mockCustomer.customer = { firstName: null, lastName: null };
    const { saveNameToAccount } = await accountName();
    await act(async () => expect(await saveNameToAccount("  Jane   Mary ", " Doe ")).toBe("Jane Mary Doe"));
    expect(mockCustomer.updateProfile).toHaveBeenLastCalledWith({ firstName: "Jane Mary", lastName: "Doe" });
    await act(async () => expect(await saveNameToAccount("Jane", "  ")).toBe("Jane"));
    expect(mockCustomer.updateProfile).toHaveBeenLastCalledWith({ firstName: "Jane", lastName: "" });
    await act(async () => expect(await saveNameToAccount("   ", "Doe")).toBeNull());
    expect(mockCustomer.updateProfile).toHaveBeenCalledTimes(2);
    mockCustomer.updateProfile.mockResolvedValueOnce(false);
    await act(async () => expect(await saveNameToAccount("Jane", "Doe")).toBeNull());
  });
});
