import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { useShopifyAlerts } from "./useShopifyAlerts";

// The Settings panel's alerts as App.tsx hands them to ShopifyProvider: here the toast every SDK event
// raises, in that event's own tone (Jest lets a mock read only names that start with "mock").
const mockShowToast = jest.fn();
/** What the store published under `settings.alerts` (none unless a test sets it). */
let mockPublishedAlerts: unknown;
jest.mock("./LiveLayerProvider", () => ({ useLL: (path: string[]) => (path.join(".") === "settings.alerts" ? mockPublishedAlerts : undefined) }));
jest.mock("./ToastProvider", () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));

beforeEach(() => {
  mockShowToast.mockClear();
  mockPublishedAlerts = undefined;
});

describe("the SDK's alerts", () => {
  test("an SDK alert is a toast in its own tone (info: news, not an error)", async () => {
    const { result } = await renderHook(() => useShopifyAlerts());
    result.current.onEvent({
      type: "orders:boughtAgainPartly",
      severity: "info",
      message: "2 items went back in your cart; 1 isn't available.",
      messageKey: "orders.boughtAgainPartly",
    });
    expect(mockShowToast).toHaveBeenCalledWith("2 items went back in your cart; 1 isn't available.", "info");
  });
});

// The D2C base calls the list the Wishlist (decided 2026-10-26): its toasts say so, where sdk-shopify's own
// say "favorites", under anything the store publishes.
describe("the wishlist's toasts", () => {
  test("with nothing published, the Wishlist's words", async () => {
    const { result } = await renderHook(() => useShopifyAlerts());
    expect(result.current.messages).toMatchObject({
      "wishlist.added": "Saved to your wishlist",
      "wishlist.removed": "Removed from your wishlist",
      "wishlist.empty": "Your wishlist is empty",
    });
  });

  test("the store's own words win, and a cleared one still silences its toast", async () => {
    mockPublishedAlerts = { wishlist: { added: "Hearted!", removed: "" }, cart: { added: "In your bag" } };
    const { result } = await renderHook(() => useShopifyAlerts());
    expect(result.current.messages).toMatchObject({ "wishlist.added": "Hearted!", "wishlist.empty": "Your wishlist is empty", "cart.added": "In your bag" });
    expect(result.current.messages["wishlist.removed"]).toBeUndefined();
    result.current.onEvent({ type: "wishlist:remove", severity: "success", message: "Removed from favorites", messageKey: "wishlist.removed" });
    expect(mockShowToast).not.toHaveBeenCalled();
  });
});
