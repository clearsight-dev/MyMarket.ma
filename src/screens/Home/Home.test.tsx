import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type { RefreshControlProps } from "react-native";
import { renderTile, type HostElement } from "@/test/renderTile";
import Home from "./index";

// Home, "Classic D2C" (decided 2026-10-26, docs/D2C.md): one scrolling page of tiles, each wired as its
// wiring.json says. The tiles have tests of their own, so here they draw nothing and keep what the screen
// gave them.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => true,
}));
/** Each product row's collection reads, in the order the screen asked for them. */
const mockCollectionReads: { handle?: string; pageSize?: number }[] = [];
const mockRefreshes = [jest.fn(), jest.fn(), jest.fn()];
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCollectionProducts: (options: { handle?: string; pageSize?: number }) => {
    const row = mockCollectionReads.length % 3;
    mockCollectionReads.push({ handle: options.handle, pageSize: options.pageSize });
    return { products: [], loading: false, error: false, retry: jest.fn(), loadMore: jest.fn(), refresh: mockRefreshes[row] };
  },
  useRecentlyViewed: () => ({ products: [], loading: false, error: false }),
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
}));
// What the store published for this screen's tiles (its Live Layer).
const mockPublished: Record<string, object> = {
  "home.tile8": { title: "New Arrivals", collectionHandle: "new-arrivals", productCount: 6 },
  "home.tile10": { title: "Best Sellers", collectionHandle: "best-sellers" },
  "home.tile12": { title: "Trending", collectionHandle: "trending", productCount: 20 },
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));
/** Every tile drawn, in the page's order, with the props the screen gave it. */
let mockDrawn: { tile: string; props: Record<string, unknown> }[] = [];
jest.mock("@/components/modules", () => {
  const recorder = (tile: string) => (props: Record<string, unknown>) => {
    mockDrawn.push({ tile, props });
    return null;
  };
  return {
    BannerCarousel01: recorder("BannerCarousel01"),
    CollectionsCarousel01: recorder("CollectionsCarousel01"),
    ProductCarousel01: recorder("ProductCarousel01"),
    ImageBanner01: recorder("ImageBanner01"),
    CollectionsGrid01: recorder("CollectionsGrid01"),
    VideoBanner01: recorder("VideoBanner01"),
    ProductGridSection01: recorder("ProductGridSection01"),
    RecentlyViewed01: recorder("RecentlyViewed01"),
    SocialLinks01: recorder("SocialLinks01"),
  };
});

/** The last props a tile instance was given. */
const propsOf = (llPath: string) => [...mockDrawn].reverse().find((drawn) => drawn.props.llPath === llPath)?.props ?? {};

/** Every scroller drawn, as the host renders it. */
function scrollers(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "RCTScrollView") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDrawn = [];
  mockCollectionReads.length = 0;
});

describe("Home, Classic D2C", () => {
  test("one page, its tiles in the decided order, each with its own llPath", async () => {
    await renderTile(<Home />);
    const firstRender = mockDrawn.slice(0, 10).map(({ tile, props }) => `${tile} ${String(props.llPath)}`);
    expect(firstRender).toEqual([
      "BannerCarousel01 home.tile6",
      "CollectionsCarousel01 home.tile7",
      "ProductCarousel01 home.tile8",
      "ImageBanner01 home.tile9",
      "ProductCarousel01 home.tile10",
      "CollectionsGrid01 home.tile5",
      "VideoBanner01 home.tile11",
      "ProductGridSection01 home.tile12",
      "RecentlyViewed01 home.tile13",
      "SocialLinks01 home.tile14",
    ]);
    expect(scrollers()).toHaveLength(1);
  });

  test("each product row reads its own collection, as many products as it shows (2–12, 8 unset)", async () => {
    await renderTile(<Home />);
    expect(mockCollectionReads.slice(0, 3)).toEqual([
      { handle: "new-arrivals", pageSize: 6 },
      { handle: "best-sellers", pageSize: 8 },
      { handle: "trending", pageSize: 12 },
    ]);
  });

  test("the product tiles take the app's wishlist hearts and words (Common Buttons)", async () => {
    await renderTile(<Home />);
    for (const llPath of ["home.tile8", "home.tile10", "home.tile12", "home.tile13"]) {
      expect(propsOf(llPath)).toMatchObject({
        favoriteSavedIcon: "heart",
        favoriteNotSavedIcon: "heart-outline",
        addFavoriteLabel: "Add to wishlist",
        removeFavoriteLabel: "Remove from wishlist",
      });
    }
  });

  test("taps open a collection, a product, or a row's whole collection", async () => {
    await renderTile(<Home />);
    (propsOf("home.tile7").onPress as (handle: string) => void)("shoes");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Collection", { handle: "shoes" });
    (propsOf("home.tile6").onOpenProduct as (handle: string) => void)("linen-shirt");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Product", { handle: "linen-shirt" });
    (propsOf("home.tile10").onPressViewAll as () => void)();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Collection", { handle: "best-sellers" });
    (propsOf("home.tile12").onPressProduct as (product: { handle: string }) => void)({ handle: "tote" });
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Product", { handle: "tote" });
  });

  test("the banners play while Home is on show", async () => {
    await renderTile(<Home />);
    expect(propsOf("home.tile6").playing).toBe(true);
    expect(propsOf("home.tile11").playing).toBe(true);
  });

  test("a pull reads the three product rows again", async () => {
    await renderTile(<Home />);
    const pull = scrollers()[0].props.refreshControl as ReactElement<RefreshControlProps>;
    await act(async () => pull.props.onRefresh?.());
    for (const refresh of mockRefreshes) expect(refresh).toHaveBeenCalled();
  });
});
