import { describe, expect, test } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import IconList01 from "./index";

const { colors } = THEME;

/** An element's own style, every layer flattened into one. */
const styleOf = (element: HostElement) => StyleSheet.flatten(element.props.style);

/** The points as screen readers reach them, in order: one element each. */
const points = () => screen.getAllByLabelText(/./).filter((element) => element.props.accessible === true && element.type === "View");

describe("IconList01", () => {
  test("numbered pills side by side under a centred heading: each its number, words and icon, on light grey", async () => {
    await renderTile(<IconList01 {...fixtures.promisePills} />);
    expect(screen.getByRole("header", { name: "OUR PROMISE" })).toHaveStyle({ textAlign: "center", color: colors.onBackground.light, letterSpacing: 2 });
    expect(points().map((point) => point.props.accessibilityLabel)).toEqual(["1, 100% Guarantee", "2, Full Transparency", "3, Easy returns & exchange"]);
    expect(screen.getByText("2")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByTestId("icon:shield-checkmark-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:swap-horizontal-outline")).toBeOnTheScreen();
    expect(points()[0]).toHaveStyle({ backgroundColor: "#E2E2E2", borderRadius: 999, paddingTop: 24 });
  });

  test("three cards to a line share the row's width, less the gaps", async () => {
    await renderTile(<IconList01 {...fixtures.promisePills} />);
    await fireEvent(screen.getByTestId("icon-list-row"), "layout", { nativeEvent: { layout: { width: 358, height: 200 } } });
    // (358 − 2 gaps of 12) ÷ 3, rounded down.
    expect(points()[0]).toHaveStyle({ width: 111 });
    expect(screen.getByTestId("icon-list-row")).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", gap: 12 });
  });

  test("the Rounded Cards layout: the row's cards, rounded, two to a line, without numbers", async () => {
    await renderTile(<IconList01 {...fixtures.roundedCards} />);
    await fireEvent(screen.getByTestId("icon-list-row"), "layout", { nativeEvent: { layout: { width: 358, height: 400 } } });
    expect(points()).toHaveLength(4);
    expect(points()[0]).toHaveStyle({ width: 173, borderRadius: 12 });
    expect(points()[0].props.accessibilityLabel).toBe("Free shipping over $50");
  });

  test("a list: a line per point, the icon then the words, no card fill, the heading at the left", async () => {
    await renderTile(<IconList01 {...fixtures.list} />);
    expect(screen.getByRole("header", { name: "Why You'll Love It" })).not.toHaveStyle({ textAlign: "center" });
    expect(screen.queryByTestId("icon-list-row")).not.toBeOnTheScreen();
    const [first] = points();
    expect(first).toHaveStyle({ flexDirection: "row" });
    expect(styleOf(first).backgroundColor).toBeUndefined();
    expect(screen.getByTestId("icon:car-outline")).toBeOnTheScreen();
  });

  test("a list on pills: each line on the PM's colour with round ends, its number before the words", async () => {
    await renderTile(<IconList01 {...fixtures.listOnPills} />);
    expect(points()[1]).toHaveStyle({ backgroundColor: "#F1F1F1", borderRadius: 999, paddingLeft: 16 });
    expect(points()[1].props.accessibilityLabel).toBe("2, Full Transparency");
  });

  test("no heading when the PM turns it off or leaves it empty", async () => {
    await renderTile(<IconList01 {...fixtures.noHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(points()).toHaveLength(3);
    await renderTile(<IconList01 {...fixtures.defaultIcons} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("an empty or unknown icon draws the default tick", async () => {
    await renderTile(<IconList01 {...fixtures.defaultIcons} />);
    expect(screen.getAllByTestId("icon:checkmark-circle-outline")).toHaveLength(2);
  });

  test("draws nothing without a point that has words", async () => {
    await renderTile(<IconList01 {...fixtures.noItems} />);
    expect(drawnByTile()).toEqual([]);
    await renderTile(<IconList01 {...fixtures.itemsWithoutWords} />);
    expect(drawnByTile()).toEqual([]);
  });

  test("draws at most 6 points", async () => {
    await renderTile(<IconList01 {...fixtures.tooManyItems} />);
    expect(points()).toHaveLength(6);
  });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<IconList01 {...fixtures.ownColours} />);
    expect(screen.getByRole("header", { name: "OUR PROMISE" })).toHaveStyle({ color: "#6C5444" });
    expect(points()[0]).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("2")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("Full Transparency")).toHaveStyle({ color: colors.onAccent.light });
    expect(screen.getByTestId("icon:shield-checkmark-outline")).toHaveProp("color", colors.onAccent.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<IconList01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "OUR PROMISE" })).toHaveStyle({ color: colors.onBackground.light });
    expect(points()[0]).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByText("2")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Full Transparency")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:shield-checkmark-outline")).toHaveProp("color", colors.primary.light);
    // In a list a bad fill is none, the list's own.
    await renderTile(<IconList01 {...fixtures.badListColour} />);
    expect(styleOf(points()[0]).backgroundColor).toBeUndefined();
  });

  test("bad Live Layer values fall back to the defaults", async () => {
    await renderTile(<IconList01 {...fixtures.badLiveLayerValues} />);
    await fireEvent(screen.getByTestId("icon-list-row"), "layout", { nativeEvent: { layout: { width: 358, height: 200 } } });
    expect(points()).toHaveLength(3);
    // Three to a line, the gap at most 24: (358 − 48) ÷ 3, rounded down; a pill.
    expect(points()[0]).toHaveStyle({ width: 103, borderRadius: 999 });
    expect(screen.getByTestId("icon:shield-checkmark-outline")).toBeOnTheScreen();
    const outer = screen.getByTestId("icon-list-row").parent as HostElement;
    expect(outer).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 6 });
  });
});
