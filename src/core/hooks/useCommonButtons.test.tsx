import { describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react-native";
import { useLLGroup } from "@/core/providers";
import { useCommonButtons } from "./useCommonButtons";

// What the Settings panel published under `app.buttons` and `app.productPhotos`, per test (Jest lets a mock
// read only names starting "mock").
let mockPublishedSettings: Record<string, unknown> | undefined;
let mockPhotoSettings: Record<string, unknown> | undefined;
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<typeof import("@/core/providers")>("@/core/providers"),
  useLL: (path: readonly string[]) => (path[1] === "productPhotos" ? mockPhotoSettings : mockPublishedSettings),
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
    expect(result.current.productRecommendations).toEqual({ addToCartLabel: "Add to Bag", cartIcon: "bag-handle-outline", showQuickAdd: true, ...favorites });
    expect(result.current.productPageBottomBar).toEqual({ addToCartLabel: "Add to Bag", waitlistLabel: "Notify Me When Back", cartIcon: "bag-handle-outline" });
    expect(result.current.productPageControls).toEqual({ cartIcon: "bag-handle-outline", ...favorites });
    expect(result.current.waitlistCards).toEqual({ addToCartLabel: "Add to Bag", ...favorites });
    // RepeatOrders01's cards have no Add to Cart and no favourite: the buttons reach none of them.
    expect(result.current.buyAgainCards).toEqual({});
    expect(result.current.favoriteStars).toEqual(favorites);
    expect(result.current.showProductCards).toEqual(favorites);
    expect(result.current.headers).toEqual({ cartIcon: "bag-handle-outline" });
    // The store header's Favorites button: the not-saved icon, as the Favorites tab's while it's closed (ENG-682).
    expect(result.current.storeHeader).toEqual({ cartIcon: "bag-handle-outline", wishlistIcon: "heart-outline" });
    expect(result.current.settingsHeader).toEqual({ cartIcon: "bag-handle-outline", favoritesIcon: "heart-outline" });
    expect(result.current.floatingCartButton).toEqual({ icon: "bag-handle-outline" });
    expect(result.current.favoritesTab).toEqual({ favoriteSavedIcon: "heart", favoriteNotSavedIcon: "heart-outline" });
  });

  test("ignores what a bad publish could send: empty words, unknown icons, a word for the switch", async () => {
    mockPublishedSettings = { addToCartLabel: "   ", cartIcon: "shopping-trolley", wishlistSavedIcon: "constructor", allowQuickAdd: "yes" };
    const { result } = await renderHook(() => useCommonButtons());
    expect(result.current.productCards).toEqual({});
    expect(result.current.headers).toEqual({});
    expect(result.current.storeHeader).toEqual({});
    expect(result.current.settingsHeader).toEqual({});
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

  // Asked for by the Head of Engineering, 2026-10-08: one shape and fit for every product card's photo.
  describe("Product Photos", () => {
    test("unset: no card is told a shape or a fit, so each keeps its own", async () => {
      mockPublishedSettings = undefined;
      mockPhotoSettings = undefined;
      const { result } = await renderHook(() => useCommonButtons());
      expect(result.current.productCards).toEqual({});
      expect(result.current.showProductCards).toEqual({});
    });

    test("set: every product card takes both; the shows' single cards, whose square is fixed, the fit only", async () => {
      mockPublishedSettings = undefined;
      mockPhotoSettings = { aspectRatio: "2:3", fit: "contain" };
      const { result } = await renderHook(() => useCommonButtons());
      const photos = { imageAspectRatio: "2:3", imageFit: "contain" };
      expect(result.current.productCards).toEqual(photos);
      expect(result.current.productRecommendations).toEqual(photos);
      expect(result.current.waitlistCards).toEqual(photos);
      expect(result.current.buyAgainCards).toEqual(photos);
      expect(result.current.showProductCards).toEqual({ imageFit: "contain" });
      // Not product cards: the variant page's title and the headers.
      expect(result.current.favoriteStars).toEqual({});
      expect(result.current.headers).toEqual({});
      expect(result.current.storeHeader).toEqual({});
      expect(result.current.settingsHeader).toEqual({});
    });

    test("a shape or fit no card offers is ignored", async () => {
      mockPhotoSettings = { aspectRatio: "16:9", fit: "stretch" };
      const { result } = await renderHook(() => useCommonButtons());
      expect(result.current.productCards).toEqual({});
    });

    test("on the Collection page, the app's fit beats the page's whole-photo default; unset, the page keeps it", async () => {
      mockPhotoSettings = { fit: "cover" };
      const { result: buttons } = await renderHook(() => useCommonButtons());
      const { result } = await renderHook(() => useLLGroup(["collection", "tile2"], {}, { imageFit: "contain", ...buttons.current.productCards }));
      expect(result.current).toMatchObject({ imageFit: "cover" });
      mockPhotoSettings = undefined;
      const { result: unset } = await renderHook(() => useCommonButtons());
      const { result: page } = await renderHook(() => useLLGroup(["collection", "tile2"], {}, { imageFit: "contain", ...unset.current.productCards }));
      expect(page.current).toMatchObject({ imageFit: "contain" });
    });
  });
});
