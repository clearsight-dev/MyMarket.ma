import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { renderTile, type HostElement } from "@/test/renderTile";
import { CartTabBar } from "./CartTabBar";

// The Cart's top bar (navigation code): one row by default, or two (`barLayout: "twoRows"`), the count on
// the Cart tab or on the title, and back.

// Jest lets a mock factory read only names that start with "mock".
let mockCartQuantity = 0;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ cart: { totalQuantity: mockCartQuantity } }),
}));

const ROUTES = [
  { key: "cart-tab", name: "CartItems", params: undefined },
  { key: "won-tab", name: "ItemsYouWon", params: undefined },
];

/** What the navigator hands the Cart's bar: its two tabs, the Cart open, and the stack it was pushed on. */
function tabBarProps({ canGoBack = true } = {}) {
  const stack = { canGoBack: jest.fn(() => canGoBack), goBack: jest.fn(), navigate: jest.fn() };
  const props = {
    state: { index: 0, routes: ROUTES },
    descriptors: { "cart-tab": { options: { title: "Cart" } }, "won-tab": { options: { title: "Items You Won" } } },
    navigation: { emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn(), getParent: () => stack },
  } as unknown as MaterialTopTabBarProps;
  return { props, stack };
}

/** The strip around the tabs: the tabs' row's holder. */
const stripOf = (label: string) => (screen.getByRole("tab", { name: label }).parent as HostElement).parent as HostElement;

beforeEach(() => {
  mockCartQuantity = 0;
});

describe("CartTabBar, one row (the default)", () => {
  test("back, then the two tabs, with no title", async () => {
    const { props } = tabBarProps();
    await renderTile(<CartTabBar {...props} />);
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Cart" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Items You Won" })).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("the Cart tab carries the count once there is something in the cart", async () => {
    mockCartQuantity = 2;
    const { props } = tabBarProps();
    await renderTile(<CartTabBar {...props} />);
    expect(screen.getByRole("tab", { name: "Cart (2)" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Items You Won" })).toBeOnTheScreen();
  });

  test("one hairline runs under the back button and the tabs, which share the rest of the row", async () => {
    const { props } = tabBarProps();
    await renderTile(<CartTabBar {...props} />);
    const bar = screen.getByRole("button", { name: "Go back" }).parent as HostElement;
    expect(bar).toHaveStyle({ flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth });
    expect(stripOf("Cart")).not.toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
    expect(screen.getByRole("tab", { name: "Cart" })).toHaveStyle({ flex: 1, paddingHorizontal: 0, paddingTop: 10 });
  });
});

describe("CartTabBar, two rows", () => {
  test("back and the title, \"Your Cart\" unless the navigator gives its own, then the tabs", async () => {
    const { props } = tabBarProps();
    await renderTile(<CartTabBar {...props} barLayout="twoRows" />);
    expect(screen.getByRole("header", { name: "Your Cart" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Go back" }).parent).toContainElement(screen.getByRole("header", { name: "Your Cart" }));
    await renderTile(<CartTabBar {...props} barLayout="twoRows" title="Shopping Bag" />);
    expect(screen.getByRole("header", { name: "Shopping Bag" })).toBeOnTheScreen();
  });

  test("the count goes on the title, so the tab keeps its own words", async () => {
    mockCartQuantity = 3;
    const { props } = tabBarProps();
    await renderTile(<CartTabBar {...props} barLayout="twoRows" />);
    expect(screen.getByRole("header", { name: "Your Cart (3)" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Cart" })).toBeOnTheScreen();
  });

  test("the line runs under the tabs, as thick as the navigator asks, and the tabs take the strip's spacing", async () => {
    const { props } = tabBarProps();
    await renderTile(<CartTabBar {...props} barLayout="twoRows" />);
    expect(stripOf("Cart")).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
    await renderTile(<CartTabBar {...props} barLayout="twoRows" bottomLineWidth={1} tabSidePadding={18} tabTopPadding={16} underlineGap={12} />);
    expect(stripOf("Cart")).toHaveStyle({ borderBottomWidth: 1 });
    const tab = screen.getByRole("tab", { name: "Items You Won" });
    expect(tab).toHaveStyle({ flex: 1, paddingHorizontal: 18, paddingTop: 16 });
    expect(tab.children[1] as HostElement).toHaveStyle({ marginTop: 12 });
  });
});

describe("CartTabBar, back", () => {
  test("returns to where the shopper was, or Home when there is nothing behind", async () => {
    const user = userEvent.setup();
    const withSomethingBehind = tabBarProps();
    await renderTile(<CartTabBar {...withSomethingBehind.props} barLayout="twoRows" />);
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(withSomethingBehind.stack.goBack).toHaveBeenCalledTimes(1);

    const openedFromALink = tabBarProps({ canGoBack: false });
    await renderTile(<CartTabBar {...openedFromALink.props} />);
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(openedFromALink.stack.navigate).toHaveBeenCalledWith("Tabs", { screen: "Home" });
  });
});
