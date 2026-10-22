import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import CollectionGroups01 from "./index";

const { colors } = THEME;

const tab = (name: string) => screen.getByRole("tab", { name });
const card = (name: string) => screen.getByRole("link", { name });
const cardNames = () => screen.queryAllByRole("link").map((link) => link.props.accessibilityLabel);
/** A card's cell: its share of the row, and the room round it that makes the gap. */
const cellOf = (name: string) => card(name).parent as HostElement;
const styleOf = (element: HostElement) => StyleSheet.flatten(element.props.style);

describe("CollectionGroups01", () => {
  test("the old Grouped Collection Grid: a tab per group across the top, the first open, its cards two to a line", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.twoGroups} />);
    expect(screen.getByTestId("collection-groups-tabs")).toHaveStyle({ flexDirection: "row", borderRadius: 4, overflow: "hidden", marginBottom: 20 });
    expect(tab("Women")).toHaveStyle({ flex: 1, minHeight: 44, backgroundColor: colors.onBackground.light });
    expect(tab("Women")).toBeSelected();
    expect(tab("Men")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(tab("Men")).not.toBeSelected();
    expect(screen.getByText("Women")).toHaveStyle({ color: colors.background.light, fontSize: 14, fontWeight: "700", textTransform: "uppercase" });
    expect(screen.getByText("Men")).toHaveStyle({ color: colors.onBackground.light });
    expect(cardNames()).toEqual(["Skin Care", "Bath Care", "Lip Care", "Kuoca"]);
    // Two to a line, 12 apart: each cell half the row with 6 round it, the row 6 out on every side.
    expect(cellOf("Skin Care")).toHaveStyle({ width: "50%", padding: 6 });
    expect(cellOf("Skin Care").parent as HostElement).toHaveStyle({ flexDirection: "row", flexWrap: "wrap", margin: -6 });
    // A square photo at the card's left, the name beside it, in a hairline frame.
    expect(card("Skin Care")).toHaveStyle({ flexDirection: "row", borderWidth: StyleSheet.hairlineWidth, borderColor: "#E2E2E2", borderRadius: 4, backgroundColor: colors.background.light });
    const photo = card("Skin Care").children[0] as HostElement;
    expect(photo).toHaveProp("source", { uri: "https://cdn.example.com/collections/skin-care.jpg" });
    expect(photo).toHaveStyle({ width: 56, aspectRatio: 1 });
    expect(screen.getByText("Skin Care")).toHaveStyle({ fontSize: 14, color: colors.onBackground.light, paddingHorizontal: 12 });
    expect(screen.getByText("Skin Care")).toHaveProp("numberOfLines", 2);
    expect(drawnByTile()[0]).toHaveStyle({ paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16 });
  });

  test("a tap on a tab opens its group; a tap on a card reports its collection", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<CollectionGroups01 {...fixtures.twoGroups} onPress={onPress} />);
    await user.press(tab("Men"));
    expect(tab("Men")).toBeSelected();
    expect(tab("Women")).not.toBeSelected();
    expect(cardNames()).toEqual(["Face Care", "Hair Care", "Aromatica", "Barulab"]);
    await user.press(card("Barulab"));
    expect(onPress).toHaveBeenCalledWith("barulab");
  });

  test("one column: a card per line", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.oneColumn} />);
    expect(cellOf("Skin Care")).toHaveStyle({ width: "100%" });
  });

  test("up to four groups; a group without a name is called by its number", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.fourGroups} />);
    expect(screen.getAllByRole("tab").map((element) => element.props.accessibilityLabel)).toEqual(["Women", "Men", "Group 3", "Sale"]);
  });

  test("a group with no collection is left out, and with one group left there are no tabs", async () => {
    const user = userEvent.setup();
    await renderTile(<CollectionGroups01 {...fixtures.someGroupsEmpty} />);
    expect(screen.getAllByRole("tab").map((element) => element.props.accessibilityLabel)).toEqual(["Women", "Kids"]);
    await user.press(tab("Kids"));
    expect(cardNames()).toEqual(["Kids Care"]);
    await renderTile(<CollectionGroups01 {...fixtures.oneGroup} />);
    expect(screen.queryByTestId("collection-groups-tabs")).not.toBeOnTheScreen();
    expect(cardNames()).toEqual(["Skin Care", "Bath Care", "Lip Care", "Kuoca"]);
  });

  test("a group that goes away while open: the first opens", async () => {
    const user = userEvent.setup();
    const shown = await renderTile(<CollectionGroups01 {...fixtures.fourGroups} />);
    await user.press(tab("Sale"));
    expect(cardNames()).toEqual(["Sale"]);
    await shown.rerender(<CollectionGroups01 {...fixtures.twoGroups} />);
    expect(tab("Women")).toBeSelected();
    expect(cardNames()).toEqual(["Skin Care", "Bath Care", "Lip Care", "Kuoca"]);
  });

  test("a card without a photo is a plain square; one without words or a handle is left out", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.photoAndCardFallbacks} />);
    expect(cardNames()).toEqual(["New In"]);
    const square = card("New In").children[0] as HostElement;
    expect(square.props.source).toBeUndefined();
    expect(square).toHaveStyle({ width: 56, aspectRatio: 1, backgroundColor: "#F1F1F1" });
  });

  test("the PM's look: tabs, cards, names and spacing", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.restyled} />);
    expect(screen.getByTestId("collection-groups-tabs")).toHaveStyle({ borderRadius: 20 });
    expect(tab("Women")).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(tab("Men")).toHaveStyle({ backgroundColor: "#E8F5E9" });
    expect(screen.getByText("Women")).toHaveStyle({ color: "#FFFFFF", fontSize: 16, textTransform: "none" });
    expect(screen.getByText("Men")).toHaveStyle({ color: "#1B5E20" });
    expect(card("Skin Care")).toHaveStyle({ backgroundColor: "#FAFAFA", borderColor: "#C8E6C9", borderRadius: 12 });
    expect(card("Skin Care").children[0] as HostElement).toHaveStyle({ width: 80 });
    expect(cellOf("Skin Care")).toHaveStyle({ padding: 4 });
    expect(screen.getByText("Skin Care")).toHaveStyle({ color: "#1B5E20", fontSize: 16, fontWeight: "600" });
    expect(drawnByTile()[0]).toHaveStyle({ paddingTop: 0, marginTop: 24, paddingLeft: 16 });
  });
});

describe("CollectionGroups01 with nothing to show", () => {
  test("hidden, or no group with a collection: nothing on prod, a placeholder on dev", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.hidden} />, { liveLayerEnvironment: "dev" });
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionGroups01 {...fixtures.noGroups} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<CollectionGroups01 {...fixtures.noGroups} />, { liveLayerEnvironment: "dev" });
    expect(screen.getByLabelText("CollectionGroups01: Add collections to a group in the dashboard")).toBeOnTheScreen();
  });
});

describe("CollectionGroups01 on a bad publish", () => {
  test("a list that isn't one is no group, at most 12 cards, numbers held to their ranges, cleared colours the defaults", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.badLiveLayerValues} />);
    // The second group's list isn't a list: no tabs.
    expect(screen.queryByTestId("collection-groups-tabs")).not.toBeOnTheScreen();
    expect(cardNames()).toHaveLength(12);
    // An unknown layout is two to a line; a gap past 24 is 24; corners under 0 are 0; a width in words the default.
    expect(cellOf("Collection 1")).toHaveStyle({ width: "50%", padding: 12 });
    expect(card("Collection 1")).toHaveStyle({ borderRadius: 0, backgroundColor: colors.background.light });
    expect(card("Collection 1").children[0] as HostElement).toHaveStyle({ width: 56 });
    expect(screen.getByText("Collection 1")).toHaveStyle({ color: colors.onBackground.light });
    const frame = styleOf(drawnByTile()[0] as HostElement);
    expect(frame.paddingBottom).toBe(6);
    expect(frame.paddingLeft).toBe(16);
    expect(frame.marginTop).toBeUndefined();
  });
});

describe("CollectionGroups01's colours", () => {
  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.themeColours} />);
    expect(tab("Women")).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Women")).toHaveStyle({ color: colors.onPrimary.light });
    expect(tab("Men")).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("Men")).toHaveStyle({ color: colors.accent.light });
    expect(card("Skin Care")).toHaveStyle({ backgroundColor: colors.accent.light, borderColor: colors.primary.light });
    expect(screen.getByText("Skin Care")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<CollectionGroups01 {...fixtures.badColours} />);
    expect(tab("Women")).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(screen.getByText("Women")).toHaveStyle({ color: colors.background.light });
    expect(tab("Men")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Men")).toHaveStyle({ color: colors.onBackground.light });
    expect(card("Skin Care")).toHaveStyle({ backgroundColor: colors.background.light, borderColor: "#E2E2E2" });
    expect(screen.getByText("Skin Care")).toHaveStyle({ color: colors.onBackground.light });
  });
});
