/**
 * The bottom bar: a tab pressed again goes back to its first screen (Home from a collection tab to Featured),
 * and a tab already on its first screen navigates nowhere. Lifted from the fleet apps (RtS DEL-3677 / ENG-1048).
 */
import { describe, expect, jest, test } from "@jest/globals";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { TabBar } from "./TabBar";

const ROUTES = ["Home", "Shop", "LiveTab"].map((name) => ({ key: `${name}-key`, name, params: undefined }));

function renderBar(index = 0, routes: object[] = ROUTES, defaultPrevented = false) {
  const navigate = jest.fn();
  const props = {
    state: { index, routes },
    navigation: { emit: jest.fn(() => ({ defaultPrevented })), navigate },
  } as unknown as BottomTabBarProps;
  return { navigate, ready: renderTile(<TabBar {...props} />) };
}

const homeOn = (index: number) => ({
  index,
  routeNames: ["Home", "MostPopular", "Sale"],
  routes: [
    { key: "h", name: "Home" },
    { key: "m", name: "MostPopular" },
    { key: "s", name: "Sale" },
  ],
});
const withHome = (state: object) => ROUTES.map((r, i) => (i === 0 ? { ...r, state } : r));

describe("the bottom bar's re-press", () => {
  test("another tab opens its route", async () => {
    const { navigate, ready } = renderBar();
    await ready;
    await userEvent.setup().press(screen.getByLabelText("Shop tab"));
    expect(navigate).toHaveBeenCalledWith("Shop", undefined);
  });

  test("Home pressed while Home shows a collection tab goes back to Featured", async () => {
    const { navigate, ready } = renderBar(0, withHome(homeOn(1)));
    await ready;
    await userEvent.setup().press(screen.getByLabelText("Home tab"));
    expect(navigate).toHaveBeenCalledWith("Home", { screen: "Home" });
  });

  test("Home pressed while Featured already shows navigates nowhere", async () => {
    const { navigate, ready } = renderBar(0, withHome(homeOn(0)));
    await ready;
    await userEvent.setup().press(screen.getByLabelText("Home tab"));
    expect(navigate).not.toHaveBeenCalled();
  });

  test("a screen that prevents the press keeps the bar from navigating", async () => {
    const { navigate, ready } = renderBar(0, withHome(homeOn(1)), true);
    await ready;
    await userEvent.setup().press(screen.getByLabelText("Home tab"));
    expect(navigate).not.toHaveBeenCalled();
  });
});
