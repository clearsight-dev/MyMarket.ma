/**
 * The bottom bar: a tab pressed again goes back to its first screen (Home from a collection tab to Featured),
 * and a tab already on its first screen navigates nowhere. Lifted from the fleet apps (RtS DEL-3677 / ENG-1048).
 */
import { describe, expect, jest, test } from "@jest/globals";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { StyleSheet, type StyleProp, type TextStyle } from "react-native";
import { screen, userEvent } from "@testing-library/react-native";
import { renderTile } from "@/test/renderTile";
import { TabBar } from "./TabBar";

const ROUTES = ["Home", "Shop", "LiveTab"].map((name) => ({ key: `${name}-key`, name, params: undefined }));

function renderBar(index = 0, routes: object[] = ROUTES, defaultPrevented = false, activeColor?: string) {
  const navigate = jest.fn();
  const props = {
    state: { index, routes },
    navigation: { emit: jest.fn(() => ({ defaultPrevented })), navigate },
  } as unknown as BottomTabBarProps;
  return { navigate, ready: renderTile(<TabBar {...props} activeColor={activeColor} />) };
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

/** Every colour drawn inside a tab (icon `color`, label style `color`): compared between renders, never read as a value. */
type Node = { props?: { color?: unknown; style?: unknown }; children?: (Node | string)[] | null };
/** A tab by its place in the bar (ROUTES order), not its words: a fleet app may rename its tabs. */
function coloursIn(place: number): unknown[] {
  const walk = (node: Node | string): unknown[] =>
    typeof node === "string"
      ? []
      : [node.props?.color, (StyleSheet.flatten(node.props?.style as StyleProp<TextStyle>) as TextStyle | undefined)?.color, ...(node.children ?? []).flatMap(walk)];
  return walk(screen.getAllByRole("tab")[place] as unknown as Node).filter((colour) => colour !== undefined);
}

async function drawn(activeColor?: string) {
  await renderBar(0, ROUTES, false, activeColor).ready;
  return { home: coloursIn(0), shop: coloursIn(1), tree: JSON.stringify(screen.toJSON()) };
}

describe("the bottom bar's activeColor (fleet-lift-2 B, a free look prop: asserted by comparison, never by colour)", () => {
  test("set, it reaches the active tab and only the active tab", async () => {
    const unset = await drawn();
    // A token that is not ink in any theme (the base theme draws primary, accent and onBackground alike).
    const set = await drawn("colors.background");
    expect(unset.home.length).toBeGreaterThan(0);
    expect(set.home).not.toEqual(unset.home);
    expect(set.shop).toEqual(unset.shop);
  });

  test("unset, the bar draws as it did before the prop (the default token, colors.onBackground)", async () => {
    const unset = await drawn();
    const asBefore = await drawn("colors.onBackground");
    expect(unset.tree).toBe(asBefore.tree);
  });
});
