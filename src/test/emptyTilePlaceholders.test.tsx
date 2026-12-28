import { describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import type { ComponentType } from "react";
import { EmptyTilePlaceholder, THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";

/**
 * A tile with nothing to show (an empty list a PM fills, no picture or video, no words) draws a placeholder
 * on the dev Live Layer, where a PM sets the store up, and nothing on prod, which shoppers read (decided
 * 2026-10-19, Head of Engineering: "Placeholder in dev env and not in prod"). A tile with something to
 * show never draws it, and neither does a tile the PM hid.
 */

// The stand-ins the tiles' own tests use for native modules.
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: () => undefined };
});
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  __esModule: true,
  getCurrencyCode: () => "USD",
}));

describe("EmptyTilePlaceholder", () => {
  test("on the dev Live Layer: a dashed outline at the tile's height, its name and what to do", async () => {
    await renderTile(<EmptyTilePlaceholder tileName="CollectionsGrid01" height={360} />, { liveLayerEnvironment: "dev" });
    const placeholder = screen.getByLabelText("CollectionsGrid01: Add items in the dashboard");
    expect(placeholder).toHaveStyle({ minHeight: 360, borderStyle: "dashed", borderWidth: 1.5, borderColor: "#707070" });
    expect(screen.getByText("CollectionsGrid01")).toBeOnTheScreen();
    expect(screen.getByText("Add items in the dashboard")).toBeOnTheScreen();
  });

  test("on prod, and outside the app's Live Layer: nothing", async () => {
    await renderTile(<EmptyTilePlaceholder tileName="CollectionsGrid01" />, { liveLayerEnvironment: "prod" });
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<EmptyTilePlaceholder tileName="CollectionsGrid01" />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

/** Each tile that draws the placeholder: its props with nothing to show, and a fixture with something. */
const TILES: [tile: string, empty: Record<string, unknown>, filled: string][] = [
  ["CollectionsGrid01", { title: "SHOP ALL:", items: [] }, "shopAll"],
  ["CollectionGroups01", { firstGroupName: "Women" }, "twoGroups"],
  ["CollectionsCarousel01", { title: "Shop by Collections", items: [] }, "byCollections"],
  ["SuggestionPills01", { title: "Shop by category", items: [] }, "byCategory"],
  ["BannerCarousel01", { slides: [] }, "wordsOver"],
  ["IconList01", { title: "OUR PROMISE", items: [] }, "promisePills"],
  ["MenuAccordion01", { items: [] }, "linksOutlined"],
  ["CategoryAccordion01", { items: [] }, "closed"],
  ["CategoryGrid01", { items: [] }, "grid"],
  ["SocialLinks01", { title: "Follow Us" }, "spreadOnBand"],
  ["VideoGrid01", { videos: [] }, "row"],
  ["ImageBanner01", { heading: "The workshop" }, "picture"],
  ["ImageBanner02", { heading: "Pet Food" }, "circles"],
  ["VideoBanner01", { caption: "MADE IN OUR WORKSHOP" }, "banner"],
  ["ProductRecommendations01", { products: [] }, "recommendations"],
  ["ProductTabs01", { tabCollections: [] }, "row"],
  ["BlogSection01", { articles: [] }, "default"],
  ["TextBlock01", {}, "words"],
  ["CollectionLink01", { title: "New Arrivals" }, "newArrivals"],
];

const TILES_THAT_HIDE = new Set(["CollectionsGrid01", "CollectionGroups01", "SuggestionPills01", "BannerCarousel01", "VideoGrid01", "ImageBanner01", "ImageBanner02", "VideoBanner01", "ProductRecommendations01", "BlogSection01", "TextBlock01", "ProductTabs01"]);

describe.each(TILES)("%s with nothing to show", (tile, empty, filled) => {
  const Tile = (require(`../components/modules/${tile}`) as { default: ComponentType<Record<string, unknown>> }).default;
  const { fixtures } = require(`../components/modules/${tile}/fixtures`) as { fixtures: Record<string, Record<string, unknown>> };
  const placeholderName = new RegExp(`^${tile}: `);

  test("dev: its placeholder", async () => {
    await renderTile(<Tile {...empty} />, { liveLayerEnvironment: "dev" });
    expect(screen.getByLabelText(placeholderName)).toBeOnTheScreen();
  });

  test("prod: nothing", async () => {
    await renderTile(<Tile {...empty} />, { liveLayerEnvironment: "prod" });
    expect(drawnByTile()).toHaveLength(0);
  });

  // Only the tiles with a Hide field: the others have no way to be hidden but to be left empty.
  if (TILES_THAT_HIDE.has(tile)) {
    test("dev, hidden by the PM: nothing", async () => {
      await renderTile(<Tile {...empty} hide />, { liveLayerEnvironment: "dev" });
      expect(screen.queryByLabelText(placeholderName)).not.toBeOnTheScreen();
    });
  }

  test("dev, with something to show: never the placeholder", async () => {
    await renderTile(<Tile {...fixtures[filled]} />, { liveLayerEnvironment: "dev" });
    expect(screen.queryByLabelText(placeholderName)).not.toBeOnTheScreen();
    expect(drawnByTile().length).toBeGreaterThan(0);
  });
});
