import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { useShopifyAlerts } from "./useShopifyAlerts";

// The Settings panel's alerts as App.tsx hands them to ShopifyProvider: here the app's own switch for the
// toast when a reservation runs out (ENG-695, 2026-10-19), and that toast's tone. What the panel published
// under `settings.alerts.cart.showReservationExpired`, per test (Jest lets a mock read only names that
// start with "mock").
let mockSwitch: unknown;
const mockShowToast = jest.fn();
jest.mock("./LiveLayerProvider", () => ({
  useLL: (path: readonly string[]) => (path.join(".") === "settings.alerts.cart.showReservationExpired" ? mockSwitch : undefined),
}));
jest.mock("./ToastProvider", () => ({ showToast: (...args: unknown[]) => mockShowToast(...args) }));

beforeEach(() => {
  mockSwitch = undefined;
  mockShowToast.mockClear();
});

describe("the toast when a reservation runs out", () => {
  test("on when the switch was never published", async () => {
    const { result } = await renderHook(() => useShopifyAlerts());
    expect(result.current.reservationExpiredAlert).toEqual({ enabled: true });
  });

  test("off only when the PM turned it off (false)", async () => {
    mockSwitch = false;
    const { result } = await renderHook(() => useShopifyAlerts());
    expect(result.current.reservationExpiredAlert).toEqual({ enabled: false });
  });

  test("on for true, and for anything that isn't false (a stray value never turns it off)", async () => {
    for (const published of [true, "false", 0, null]) {
      mockSwitch = published;
      const { result } = await renderHook(() => useShopifyAlerts());
      expect(result.current.reservationExpiredAlert).toEqual({ enabled: true });
    }
  });

  test("the same object while the switch stays the same", async () => {
    const { result, rerender } = await renderHook(() => useShopifyAlerts());
    const first = result.current.reservationExpiredAlert;
    await rerender({});
    expect(result.current.reservationExpiredAlert).toBe(first);
  });

  test("the SDK's alert is a toast in its own tone (info: news, not an error)", async () => {
    const { result } = await renderHook(() => useShopifyAlerts());
    result.current.onEvent({
      type: "cart:reservationExpired",
      severity: "info",
      message: "Your reservation expired and the item was released.",
      messageKey: "cart.reservationExpired",
    });
    expect(mockShowToast).toHaveBeenCalledWith("Your reservation expired and the item was released.", "info");
  });
});
