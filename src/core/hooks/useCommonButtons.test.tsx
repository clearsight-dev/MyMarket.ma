import { describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { useLLGroup } from "@/core/providers";
import { useCommonButtons } from "./useCommonButtons";

// What the Settings panel published under `app.buttons`, per test (Jest lets a mock read only names starting "mock").
let mockPublishedSettings: Record<string, unknown> | undefined;
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<typeof import("@/core/providers")>("@/core/providers"),
  useLL: () => mockPublishedSettings,
}));

describe("useCommonButtons", () => {
  test("with nothing mockPublishedSettings, sets nothing: every tile keeps its own words and icons", async () => {
    mockPublishedSettings = undefined;
    const { result } = await renderHook(() => useCommonButtons());
    for (const bundle of Object.values(result.current)) expect(bundle).toEqual({});
  });

  test("hands each kind of tile the settings under the names it takes", async () => {
    mockPublishedSettings = {
      addToCartLabel: "Add to Bag",
      addToWaitlistLabel: "Notify Me When Back",
      addToWishlistLabel: "Save for later",
      removeFromWishlistLabel: "Remove from saved",
      cartIcon: "bag-handle-outline",
      wishlistSavedIcon: "heart",
      wishlistNotSavedIcon: "heart-outline",
      allowQuickAdd: true,
    };
    const { result } = await renderHook(() => useCommonButtons());
    const favorites = {
      addFavoriteLabel: "Save for later",
      removeFavoriteLabel: "Remove from saved",
      favoriteSavedIcon: "heart",
      favoriteNotSavedIcon: "heart-outline",
    };
    expect(result.current.productCards).toEqual({ addToCartLabel: "Add to Bag", cartIcon: "bag-handle-outline", showQuickAdd: true, ...favorites });
    expect(result.current.productRecommendations).toEqual({ addToCartLabel: "Add to Bag", cartIcon: "bag-handle-outline", showQuickAdd: true });
    expect(result.current.productPageBottomBar).toEqual({ addToCartLabel: "Add to Bag", waitlistLabel: "Notify Me When Back", cartIcon: "bag-handle-outline" });
    expect(result.current.productPageControls).toEqual({ cartIcon: "bag-handle-outline", ...favorites });
    expect(result.current.waitlistCards).toEqual({ addToCartLabel: "Add to Bag", ...favorites });
    expect(result.current.favoriteStars).toEqual(favorites);
    expect(result.current.headers).toEqual({ cartIcon: "bag-handle-outline" });
    expect(result.current.floatingCartButton).toEqual({ icon: "bag-handle-outline" });
    expect(result.current.favoritesTab).toEqual({ favoriteSavedIcon: "heart", favoriteNotSavedIcon: "heart-outline" });
  });

  test("ignores what a bad publish could send: empty words, unknown icons, a word for the switch", async () => {
    mockPublishedSettings = { addToCartLabel: "   ", cartIcon: "shopping-trolley", wishlistSavedIcon: "constructor", allowQuickAdd: "yes" };
    const { result } = await renderHook(() => useCommonButtons());
    expect(result.current.productCards).toEqual({});
    expect(result.current.headers).toEqual({});
  });

  test("quick add can be switched off on purpose", async () => {
    mockPublishedSettings = { allowQuickAdd: false };
    const { result } = await renderHook(() => useCommonButtons());
    expect(result.current.productCards).toEqual({ showQuickAdd: false });
  });
});

describe("useLLGroup's app settings", () => {
  test("an app setting fills what the screen's defaults leave unset, and loses to them", async () => {
    const screenDefaults = { addToCartLabel: "Add to Bag (this page)" };
    const appSettings = { addToCartLabel: "Add to Bag", cartIcon: "bag-handle-outline" };
    const { result } = await renderHook(() => useLLGroup(["product", "tile12"], screenDefaults, appSettings));
    expect(result.current).toEqual({ addToCartLabel: "Add to Bag (this page)", cartIcon: "bag-handle-outline" });
  });
});
