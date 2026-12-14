import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { StackActions } from "@react-navigation/native";
import { screen, userEvent } from "@testing-library/react-native";
import { STORE_WEB_HOSTS } from "@/config";
import { renderTile } from "@/test/renderTile";
import Menu from "./index";

// The slide-out menu (fleet-lift-2 story 24: Resort to Style's RtsMenu, e0a2976, named as O'Reilly's did): where
// each row goes, and how the menu closes. RtS's eight cases, less Rewards Club (its own route); its LIVE Shopping case
// is here as a row that links one of the app's screens; its store words are this test's own sentinels, never a tile's defaults.

// Jest lets a mock factory read only names that start with "mock".
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), dispatch: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useNavigation: () => mockNav,
}));
const mockOpenWebPage = jest.fn();
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  openWebPage: (...args: unknown[]) => mockOpenWebPage(...args),
}));

/** A page of the app's own store (its domain from app.json, as `screenForLink` reads it). */
const STORE = `https://${STORE_WEB_HOSTS[0]}`;

// What a store publishes for the menu's rows: a screen sets no values of its own.
const mockPublished: Record<string, object> = {
  "menu.tile1": { closeLabel: "sentinel-close" },
  "menu.tile2": { title: "sentinel-group-a", items: [{ title: "sentinel-row-a", link: { type: "collection", handle: "handle-a" } }] },
  "menu.tile3": { title: "sentinel-group-b", items: [{ title: "sentinel-row-b", link: { type: "collection", handle: "handle-b" } }] },
  "menu.tile4": {
    title: "sentinel-group-c",
    items: [
      { title: "sentinel-row-c", link: { type: "collection", handle: "handle-c" } },
      { title: "sentinel-row-emoji", link: { type: "collection", handle: "🌊-handle-é" } },
    ],
  },
  "menu.tile9": { label: "sentinel-store-collection", url: `${STORE}/collections/handle-d` },
  "menu.tile10": { label: "sentinel-store-page", url: `${STORE}/pages/handle-e` },
  "menu.tile11": { label: "sentinel-product-row", link: { type: "product", handle: "handle-f" } },
  "menu.tile12": { label: "sentinel-screen-row", link: { type: "screen", screen: "Blogs" } },
  // The last of the 17 link slots (ruling 28), so a menu as long as RtS's reaches the screen.
  "menu.tile25": { label: "sentinel-last-row", link: { type: "collection", handle: "handle-g" } },
};
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  useLL: () => undefined,
  useBrandLogo: () => undefined,
  useLLGroup: (path: string[], defaults: object, appDefaults?: object) => ({ ...appDefaults, ...defaults, ...mockPublished[path.join(".")] }),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe("Menu, the slide-out shopping menu", () => {
  test("a group opens in place, and its row replaces the menu with that collection", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    expect(screen.queryByText("sentinel-row-a")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "sentinel-group-a" }));
    await user.press(screen.getByText("sentinel-row-a"));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Collection", { handle: "handle-a" }));
  });

  test("a collection handle is passed as published, to the Collection screen", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("button", { name: "sentinel-group-c" }));
    await user.press(screen.getByText("sentinel-row-emoji"));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Collection", { handle: "🌊-handle-é" }));
  });

  test("several groups, each opening its own collections", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    for (const [group, row, handle] of [
      ["sentinel-group-a", "sentinel-row-a", "handle-a"],
      ["sentinel-group-b", "sentinel-row-b", "handle-b"],
      ["sentinel-group-c", "sentinel-row-c", "handle-c"],
    ]) {
      await user.press(screen.getByRole("button", { name: group }));
      await user.press(screen.getByText(row));
      expect(mockNav.dispatch).toHaveBeenLastCalledWith(StackActions.replace("Collection", { handle }));
    }
  });

  test("a store collection link replaces the menu with that collection", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("link", { name: "sentinel-store-collection" }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Collection", { handle: "handle-d" }));
    expect(mockOpenWebPage).not.toHaveBeenCalled();
  });

  test("a store page opens over the menu, which stays", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("link", { name: "sentinel-store-page" }));
    expect(mockOpenWebPage).toHaveBeenCalledWith(`${STORE}/pages/handle-e`);
    expect(mockNav.dispatch).not.toHaveBeenCalled();
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  test("a product row replaces the menu with that product", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("link", { name: "sentinel-product-row" }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Product", { handle: "handle-f" }));
    expect(mockOpenWebPage).not.toHaveBeenCalled();
  });

  // RtS's "LIVE Shopping opens the Live tab", without its own page: a row linking one of the app's screens opens it.
  test("a row linking one of the app's screens opens that screen", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("link", { name: "sentinel-screen-row" }));
    expect(mockNav.navigate).toHaveBeenCalledWith("Blogs");
    expect(mockOpenWebPage).not.toHaveBeenCalled();
  });

  test("a row in the last link slot, menu.tile25, opens its collection", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("link", { name: "sentinel-last-row" }));
    expect(mockNav.dispatch).toHaveBeenCalledWith(StackActions.replace("Collection", { handle: "handle-g" }));
  });

  test("the × and the dimmed strip each close the menu", async () => {
    const user = userEvent.setup();
    await renderTile(<Menu />);
    await user.press(screen.getByRole("button", { name: "sentinel-close" }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    // Hidden from screen readers (the panel is modal to them), so the query includes hidden elements.
    await user.press(screen.getByTestId("menu-backdrop", { includeHiddenElements: true }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(2);
  });
});
