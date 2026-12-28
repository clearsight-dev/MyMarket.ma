import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { NativeStackHeaderProps } from "@react-navigation/native-stack";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { renderTile, type HostElement } from "@/test/renderTile";
import { CartHeader } from "./CartHeader";
import { tabPage } from "./tabPage";

// The Cart's top bar (navigation code): back, then the title with the cart's count.

// Jest lets a mock factory read only names that start with "mock".
let mockCartQuantity = 0;
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCart: () => ({ cart: { totalQuantity: mockCartQuantity } }),
}));

/** What the stack hands the Cart's header: its navigation, and the route's options. */
function headerProps({ canGoBack = true, title }: { canGoBack?: boolean; title?: string } = {}) {
  const navigation = { canGoBack: jest.fn(() => canGoBack), goBack: jest.fn(), navigate: jest.fn() };
  const props = { navigation, options: title === undefined ? {} : { title }, route: { key: "cart", name: "Cart" } } as unknown as NativeStackHeaderProps;
  return { props, navigation };
}

beforeEach(() => {
  mockCartQuantity = 0;
});

describe("CartHeader", () => {
  test("back, then the title: \"Your Cart\" unless the navigator gives its own; no tabs", async () => {
    await renderTile(<CartHeader {...headerProps().props} />);
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Your Cart" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab")).not.toBeOnTheScreen();
    await renderTile(<CartHeader {...headerProps({ title: "Shopping Bag" }).props} />);
    expect(screen.getByRole("header", { name: "Shopping Bag" })).toBeOnTheScreen();
  });

  test("the title carries the count once there is something in the cart", async () => {
    mockCartQuantity = 3;
    await renderTile(<CartHeader {...headerProps().props} />);
    expect(screen.getByRole("header", { name: "Your Cart (3)" })).toBeOnTheScreen();
  });

  test("one hairline runs under the back button and the title, in one row", async () => {
    await renderTile(<CartHeader {...headerProps().props} />);
    const bar = screen.getByRole("button", { name: "Go back" }).parent as HostElement;
    expect(bar).toHaveStyle({ flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#E2E2E2" });
    expect(bar).toContainElement(screen.getByRole("header", { name: "Your Cart" }));
  });

  test("back returns to where the shopper was, or Home when there is nothing behind", async () => {
    const user = userEvent.setup();
    const withSomethingBehind = headerProps();
    await renderTile(<CartHeader {...withSomethingBehind.props} />);
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(withSomethingBehind.navigation.goBack).toHaveBeenCalledTimes(1);

    const openedFromALink = headerProps({ canGoBack: false });
    await renderTile(<CartHeader {...openedFromALink.props} />);
    await user.press(screen.getByRole("button", { name: "Go back" }));
    expect(openedFromALink.navigation.navigate).toHaveBeenCalledWith("Tabs", tabPage("Home"));
  });
});
