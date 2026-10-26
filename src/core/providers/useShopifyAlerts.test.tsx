import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { useShopifyAlerts } from "./useShopifyAlerts";

// The Settings panel's alerts as App.tsx hands them to ShopifyProvider: here the toast every SDK event
// raises, in that event's own tone (Jest lets a mock read only names that start with "mock").
const mockShowToast = jest.fn();
jest.mock("./LiveLayerProvider", () => ({ useLL: () => undefined }));
jest.mock("./ToastProvider", () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));

beforeEach(() => {
  mockShowToast.mockClear();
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
