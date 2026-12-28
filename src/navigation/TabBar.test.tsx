import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { screen } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { TabBar } from "./TabBar";
import { openScreenByName, tabPage } from "./tabPage";

// Jest lets a mock factory read only names that start with "mock".
let mockItemCount = 0;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ itemCount: mockItemCount }),
}));

const props = {
  state: { index: 0, routes: ["HomeTab", "CollectionsListTab", "CartTab", "AccountTab"].map((name) => ({ key: name, name })) },
  navigation: { emit: jest.fn(), navigate: jest.fn(), dispatch: jest.fn() },
} as unknown as BottomTabBarProps;

beforeEach(() => {
  mockItemCount = 0;
});

describe("TabBar, the cart's count", () => {
  test("on the Cart tab once there is something in the cart, 99+ past 99", async () => {
    await renderTile(<TabBar {...props} />);
    expect(screen.getByRole("tab", { name: "CART" })).toBeOnTheScreen();
    mockItemCount = 3;
    await renderTile(<TabBar {...props} />);
    expect(screen.getByRole("tab", { name: "CART, 3" })).toBeOnTheScreen();
    expect(screen.getAllByText("3")).toHaveLength(1);
    mockItemCount = 120;
    await renderTile(<TabBar {...props} />);
    expect(screen.getByText("99+")).toBeOnTheScreen();
  });
});

test("the tabs keep their order in Arabic: the row is always laid out left to right", async () => {
  await renderTile(<TabBar {...props} />);
  expect(screen.getByRole("tab", { name: "HOME" }).parent).toHaveStyle({ flexDirection: "row", direction: "ltr" });
});

describe("a screen a link names", () => {
  test("a tab's own page opens in its tab; any other in the tab the shopper is in", () => {
    const nav = { navigate: jest.fn() } as unknown as Parameters<typeof openScreenByName>[0];
    openScreenByName(nav, "CollectionsList");
    expect(nav.navigate).toHaveBeenLastCalledWith("Tabs", tabPage("CollectionsList"));
    openScreenByName(nav, "OrderHistory");
    expect(nav.navigate).toHaveBeenLastCalledWith("OrderHistory");
  });
});
