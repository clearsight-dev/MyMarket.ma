import { describe, expect, jest, test } from "@jest/globals";
import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { renderTile, type HostElement } from "@/test/renderTile";
import { TopTabBar, type TabStripLook } from "./TopTabBar";

// The top-tab strip (navigation code): its tabs, and its spacing options (`TabStripLook`), which keep
// the base's look when an app leaves them out.

const ROUTES = [
  { key: "first-tab", name: "NewIn", params: undefined },
  { key: "second-tab", name: "Dresses", params: undefined },
];
const TITLES = { "first-tab": "New In", "second-tab": "Dresses" };

/** What the navigator hands its tab bar: two tabs, the first open. */
function tabBarProps() {
  const navigation = { emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() };
  const props = {
    state: { index: 0, routes: ROUTES },
    descriptors: Object.fromEntries(Object.entries(TITLES).map(([key, title]) => [key, { options: { title } }])),
    navigation,
  } as unknown as MaterialTopTabBarProps;
  return { props, navigation };
}

/**
 * A tab's parts: the tab itself, its underline, the room at the ends of the row holding the tabs, and the
 * strip around them.
 */
function partsOf(label: string) {
  const tab = screen.getByRole("tab", { name: label });
  const underline = tab.children[1] as HostElement;
  const row = tab.parent as HostElement;
  // A scrolling row sits in its scroller, which pads its content; a row of equal tabs is straight in the strip.
  const scroller = row.parent?.type === "RCTScrollView" ? row.parent : null;
  const rowEnds = StyleSheet.flatten(scroller ? scroller.props.contentContainerStyle : row.props.style);
  const strip = (scroller ? scroller.parent : row.parent) as HostElement;
  return { tab, underline, rowEnds, strip };
}

/** An app's own spacing: every option set. */
const OWN_LOOK: TabStripLook = { tabSidePadding: 18, tabTopPadding: 16, underlineGap: 12, bottomLineWidth: 1, stripSidePadding: 4 };

describe("TopTabBar, the tabs", () => {
  test("labels each tab with its screen's title, the open one selected", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} />);
    expect(screen.getByRole("tab", { name: "New In" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Dresses" })).not.toBeSelected();
  });

  test("a tap on another tab opens it", async () => {
    const { props, navigation } = tabBarProps();
    const user = userEvent.setup();
    await renderTile(<TopTabBar {...props} />);
    await user.press(screen.getByRole("tab", { name: "Dresses" }));
    expect(navigation.navigate).toHaveBeenCalledWith("Dresses", undefined);
  });

  test("labelOf changes a tab's words", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} labelOf={(routeName, title) => (routeName === "NewIn" ? `${title} (2)` : title)} />);
    expect(screen.getByRole("tab", { name: "New In (2)" })).toBeOnTheScreen();
    expect(screen.getByRole("tab", { name: "Dresses" })).toBeOnTheScreen();
  });
});

describe("TopTabBar, the spacing an app leaves out", () => {
  test("a scrolling strip: 12 at a label's sides and 10 above, the underline 8 below, a hairline under the strip", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} />);
    const { tab, underline, rowEnds, strip } = partsOf("New In");
    expect(tab).toHaveStyle({ paddingHorizontal: 12, paddingTop: 10 });
    expect(underline).toHaveStyle({ marginTop: 8, height: 3 });
    expect(rowEnds).toMatchObject({ paddingHorizontal: 0 });
    expect(strip).toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
  });

  test("equal widths: the tabs share the width, the underline across the whole tab", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} equalWidths />);
    const { tab, underline } = partsOf("Dresses");
    expect(tab).toHaveStyle({ flex: 1, paddingHorizontal: 0, paddingTop: 10 });
    expect(underline).toHaveStyle({ marginTop: 8 });
  });

  test("bordered off leaves the line to whatever holds the strip", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} bordered={false} />);
    expect(partsOf("New In").strip).not.toHaveStyle({ borderBottomWidth: StyleSheet.hairlineWidth });
  });
});

describe("TopTabBar, an app's own spacing", () => {
  test("a scrolling strip takes every option: the sides and top of a tab, the underline's gap, the line, the strip's ends", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} {...OWN_LOOK} />);
    const { tab, underline, rowEnds, strip } = partsOf("New In");
    expect(tab).toHaveStyle({ paddingHorizontal: 18, paddingTop: 16 });
    expect(underline).toHaveStyle({ marginTop: 12 });
    expect(rowEnds).toMatchObject({ paddingHorizontal: 4 });
    expect(strip).toHaveStyle({ borderBottomWidth: 1 });
  });

  test("equal widths take them too, so the underline sits in from the tab's sides", async () => {
    const { props } = tabBarProps();
    await renderTile(<TopTabBar {...props} equalWidths {...OWN_LOOK} />);
    const { tab, underline, rowEnds, strip } = partsOf("Dresses");
    expect(tab).toHaveStyle({ flex: 1, paddingHorizontal: 18, paddingTop: 16 });
    expect(underline).toHaveStyle({ marginTop: 12 });
    expect(rowEnds).toMatchObject({ paddingHorizontal: 4 });
    expect(strip).toHaveStyle({ borderBottomWidth: 1 });
  });
});
