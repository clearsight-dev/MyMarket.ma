import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import type { RefreshControlProps } from "react-native";
import { renderTile, type HostElement } from "@/test/renderTile";
import Home from "./index";

// Home, in the live MyMarket app's order: one scrolling page of tiles. The tiles have tests of their own, so here
// they draw nothing and keep what the screen gave them.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn() };
let mockItemCount = 0;
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
  useIsFocused: () => true,
}));
/** Each product row's collection reads, in the order the screen asked for them. */
const mockCollectionReads: { handle?: string; pageSize?: number }[] = [];
const mockRefreshes = [jest.fn(), jest.fn(), jest.fn(), jest.fn()];
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCollectionProducts: (options: { handle?: string; pageSize?: number }) => {
    const row = mockCollectionReads.length % 4;
    mockCollectionReads.push({ handle: options.handle, pageSize: options.pageSize });
    return { products: [], loading: false, error: false, retry: jest.fn(), loadMore: jest.fn(), refresh: mockRefreshes[row] };
  },
  useWishlist: () => ({ ids: [], toggle: jest.fn() }),
  useQuickAdd: () => ({ add: jest.fn(), addingProductIds: [] }),
  useCart: () => ({ itemCount: mockItemCount, cart: null, updateLine: jest.fn(), removeLine: jest.fn() }),
}));
// What the store published for this screen's tiles (its Live Layer).
const mockPublished: Record<string, object> = {
  "home.tile8": { title: "New Arrivals", collectionHandle: "new-arrivals", productCount: 6 },
  "home.tile10": { title: "Best Sellers", collectionHandle: "best-sellers" },
  "home.tile18": { title: "Trending", collectionHandle: "trending", productCount: 20 },
  "home.tile19": { title: "Deals", collectionHandle: "promo", productCount: 6 },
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
    AnnouncementBar01: recorder("AnnouncementBar01"),
    BannerCarousel01: recorder("BannerCarousel01"),
    CategoryGrid01: recorder("CategoryGrid01"),
    ImageBanner01: recorder("ImageBanner01"),
    ProductCarousel01: recorder("ProductCarousel01"),
    UspList01: recorder("UspList01"),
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

describe("Home", () => {
  test("one page, its tiles in the decided order, each with its own llPath", async () => {
    await renderTile(<Home />);
    const firstRender = mockDrawn.slice(0, 11).map(({ tile, props }) => `${tile} ${String(props.llPath)}`);
    expect(firstRender).toEqual([
      "AnnouncementBar01 home.tile15",
      "BannerCarousel01 home.tile6",
      "CategoryGrid01 home.tile5",
      "ImageBanner01 home.tile9",
      "ProductCarousel01 home.tile8",
      "ProductCarousel01 home.tile10",
      "CategoryGrid01 home.tile16",
      "ImageBanner01 home.tile17",
      "ProductCarousel01 home.tile18",
      "ProductCarousel01 home.tile19",
      "UspList01 home.tile20",
    ]);
    expect(scrollers()).toHaveLength(1);
  });

  test("room under the last section for the View Cart bubble, only while something is in the cart", async () => {
    await renderTile(<Home />);
    expect(screen.getByTestId("home-scroll")).toHaveProp("contentContainerStyle", { paddingBottom: 0 });
    mockItemCount = 1;
    await renderTile(<Home />);
    expect(screen.getByTestId("home-scroll")).toHaveProp("contentContainerStyle", { paddingBottom: 88 });
    mockItemCount = 0;
  });

  test("each product row reads its own collection, as many products as it shows (2–12, 8 unset)", async () => {
    await renderTile(<Home />);
    expect(mockCollectionReads.slice(0, 4)).toEqual([
      { handle: "new-arrivals", pageSize: 6 },
      { handle: "best-sellers", pageSize: 8 },
      { handle: "trending", pageSize: 12 },
      { handle: "promo", pageSize: 6 },
    ]);
  });

  test("the product tiles take the app's wishlist hearts and words (Common Buttons)", async () => {
    await renderTile(<Home />);
    for (const llPath of ["home.tile8", "home.tile10", "home.tile18", "home.tile19"]) {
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
    (propsOf("home.tile5").onPress as (handle: string) => void)("shoes");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Collection", { handle: "shoes" });
    (propsOf("home.tile6").onOpenProduct as (handle: string) => void)("linen-shirt");
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Product", { handle: "linen-shirt" });
    (propsOf("home.tile10").onPressViewAll as () => void)();
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Collection", { handle: "best-sellers" });
    (propsOf("home.tile18").onPressProduct as (product: { handle: string }) => void)({ handle: "tote" });
    expect(mockNav.navigate).toHaveBeenLastCalledWith("Product", { handle: "tote" });
  });

  test("the banners play while Home is on show", async () => {
    await renderTile(<Home />);
    expect(propsOf("home.tile6").playing).toBe(true);
  });

  test("a pull reads the four product rows again", async () => {
    await renderTile(<Home />);
    const pull = scrollers()[0].props.refreshControl as ReactElement<RefreshControlProps>;
    await act(async () => pull.props.onRefresh?.());
    for (const refresh of mockRefreshes) expect(refresh).toHaveBeenCalled();
  });
});
