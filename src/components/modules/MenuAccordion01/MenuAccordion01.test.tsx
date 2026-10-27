import type { MenuAccordionItem } from "./index";
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import MenuAccordion01 from "./index";

const { colors } = THEME;

/** An element's own style, every layer flattened into one. */
const styleOf = (element: HostElement) => StyleSheet.flatten(element.props.style);

/** The view holding the group (always there, even closed). */
const group = () => screen.getByTestId("menu-accordion-group", { includeHiddenElements: true });
/** What clips the group to its height while it slides, and to none while closed. */
const groupClip = () => group().parent as HostElement;
/** The group's box: its lines, fill and corners. */
const box = () => groupClip().parent as HostElement;

/** Every picture the tile drew, in order. */
function pictures(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** The heading's button. */
const headingButton = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("MenuAccordion01", () => {
  test("starts closed: the heading is a button that says collapsed, and its rows are out of reach", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.closed} />);
    expect(headingButton("Help & Policies")).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.getByText("Help & Policies")).toBeOnTheScreen();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getAllByRole("link", { includeHiddenElements: true })).toHaveLength(3);
    expect(groupClip()).toHaveStyle({ height: 0 });
  });

  test("a tap on the heading opens the group and another closes it; it says expanded while open", async () => {
    const user = userEvent.setup();
    await renderTile(<MenuAccordion01 {...fixtures.closed} />);
    await user.press(headingButton("Help & Policies"));
    expect(headingButton("Help & Policies")).toHaveProp("accessibilityState", { expanded: true });
    expect(screen.getAllByRole("link").map((link) => link.props.accessibilityLabel)).toEqual(["Shipping Policy", "Returns & Exchanges", "Privacy Policy"]);
    expect(screen.getAllByTestId("icon:chevron-forward")).toHaveLength(3);

    await user.press(headingButton("Help & Policies"));
    expect(headingButton("Help & Policies")).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  test("a row reports its page, else its collection, for the screen to open; a page wins over a collection", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuAccordion01 {...fixtures.linksOutlined} onPress={onPress} onPressUrl={onPressUrl} />);
    await user.press(screen.getByRole("link", { name: "Returns & Exchanges" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://www.example.com/pages/returns");

    await renderTile(<MenuAccordion01 {...fixtures.linksFilled} onPress={onPress} onPressUrl={onPressUrl} />);
    await user.press(screen.getByRole("link", { name: "Tops" }));
    expect(onPress).toHaveBeenCalledWith("tops");

    onPress.mockClear();
    await renderTile(<MenuAccordion01 {...fixtures.pageAndCollection} accordionStartsOpen onPress={onPress} onPressUrl={onPressUrl} />);
    await user.press(screen.getByRole("link", { name: "Sale Terms" }));
    expect(onPressUrl).toHaveBeenLastCalledWith("https://www.example.com/pages/sale-terms");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("outlined: a rounded border round the whole group and a line under the open heading", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.linksOutlined} />);
    expect(headingButton("Help & Policies")).toHaveProp("accessibilityState", { expanded: true });
    expect(box()).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2", borderRadius: 8 });
    expect(group()).toHaveStyle({ borderTopWidth: 1, borderTopColor: "#E2E2E2" });
    expect(styleOf(groupClip()).height).toBeUndefined();
  });

  test("by default the group is divided: a line under it, no fill, square corners, no icon", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.closed} />);
    expect(box()).toHaveStyle({ borderBottomWidth: 1, borderBottomColor: "#E2E2E2", borderRadius: 0 });
    expect(styleOf(box()).backgroundColor).toBeUndefined();
    expect(styleOf(box()).borderWidth).toBeUndefined();
    expect(screen.queryByTestId("icon:list-outline")).not.toBeOnTheScreen();
    expect(screen.getByText("Help & Policies")).toHaveStyle({ color: colors.onBackground.light });
  });

  test("filled: the group on a fill, its rows without arrows", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.linksFilled} />);
    expect(box()).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
    // The heading's own arrow stays.
    expect(screen.getByTestId("icon:chevron-down")).toBeOnTheScreen();
  });

  test("no fill by default, and \"transparent\" (a layout's none) or an emptied colour is none", async () => {
    const fillOf = () => StyleSheet.flatten(box().props.style).backgroundColor;
    await renderTile(<MenuAccordion01 {...fixtures.closed} />);
    expect(fillOf()).toBeUndefined();
    await renderTile(<MenuAccordion01 {...fixtures.closed} rowColor="transparent" />);
    expect(fillOf()).toBeUndefined();
    await renderTile(<MenuAccordion01 {...fixtures.closed} rowColor="  " />);
    expect(fillOf()).toBeUndefined();
  });

  test("cards: a sideways row of square photos, each over its name, a fifth of the screen wide; a tap reports the collection", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuAccordion01 {...fixtures.cards} onPress={onPress} />);
    expect(pictures().map((image) => image.props.source.uri)).toEqual(fixtures.cards.items.map((item) => item.imageUrl));
    // 0.2 of the 390-wide phone.
    expect(pictures()[0]).toHaveStyle({ width: 78, aspectRatio: 1, borderRadius: 8, backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Skirts")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:chevron-forward")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Shoes" }));
    expect(onPress).toHaveBeenCalledWith("shoes");
  });

  test("a picture heading: the words and arrow on a pill at its lower left, and a tap on the picture closes the group", async () => {
    const user = userEvent.setup();
    await renderTile(<MenuAccordion01 {...fixtures.pictureHeading} />);
    const [heading] = pictures();
    expect(heading.props.source.uri).toBe("https://cdn.example.com/collections/new-arrivals.jpg");
    expect(heading).toHaveStyle({ width: "100%", aspectRatio: 2 });
    const pill = screen.getByText("New Arrivals").parent as HostElement;
    expect(pill).toHaveStyle({ backgroundColor: colors.background.light });
    expect(pill.parent).toHaveStyle({ justifyContent: "flex-end", alignItems: "flex-start" });
    // No lines: none under the group, none under the heading.
    expect(box()).toHaveStyle({ borderBottomWidth: 0 });
    expect(group()).toHaveStyle({ borderTopWidth: 0 });

    await user.press(headingButton("New Arrivals"));
    expect(headingButton("New Arrivals")).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  test("the picture's pill can sit in its middle", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.pictureHeadingCentred} />);
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 2.5 });
    expect((screen.getByText("Beauty").parent as HostElement).parent).toHaveStyle({ justifyContent: "center", alignItems: "center" });
  });

  test("a picture above the heading: the picture on its own, then the plain heading row, which opens and closes the group", async () => {
    const user = userEvent.setup();
    await renderTile(<MenuAccordion01 {...fixtures.pictureAboveHeading} />);
    const [above] = pictures();
    expect(above.props.source.uri).toBe("https://cdn.example.com/collections/summer-edit.jpg");
    expect(above).toHaveStyle({ width: "100%", aspectRatio: 2.5 });
    // Inside the group's rounded outline, before the heading's button, and not part of it.
    expect(above.parent).toBe(box());
    expect(box().children.indexOf(above)).toBe(0);
    const button = headingButton("Summer Edit");
    expect(screen.getByText("Summer Edit")).toHaveStyle({ flex: 1 });
    expect(screen.getByTestId("icon:sunny-outline")).toBeOnTheScreen();
    expect(button).toHaveStyle({ flexDirection: "row", paddingTop: 18, paddingLeft: 16 });
    // No pill: the words sit straight in the heading row.
    expect(screen.getByText("Summer Edit").parent).toBe(button);
    expect(box()).toHaveStyle({ borderWidth: 1, borderRadius: 12 });

    await user.press(button);
    expect(headingButton("Summer Edit")).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    // The picture stays, the group closed under the heading.
    expect(pictures()).toHaveLength(1);
  });

  test("a placement that isn't one of the choices keeps the picture in the heading's place", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("Help & Policies").parent).toHaveStyle({ backgroundColor: colors.background.light });
  });

  test("the Account page's group: an icon before the heading, closed", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.accountGroup} />);
    expect(screen.getByTestId("icon:diamond-outline")).toBeOnTheScreen();
    expect(headingButton("VIP Rewards")).toHaveProp("accessibilityState", { expanded: false });
  });

  test("opens with a short slide to the group's own height, then lets it size itself", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<MenuAccordion01 {...fixtures.closed} />);
    await fireEvent(group(), "layout", { nativeEvent: { layout: { width: 390, height: 160 } } });
    await fireEvent.press(headingButton("Help & Policies"));
    await act(async () => {
      jest.advanceTimersByTime(80);
    });
    const midway = Number(styleOf(groupClip()).height);
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(160);
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(styleOf(groupClip()).height).toBeUndefined();

    // And closes the same way, down to nothing.
    await fireEvent.press(headingButton("Help & Policies"));
    await act(async () => {
      jest.advanceTimersByTime(80);
    });
    expect(Number(styleOf(groupClip()).height)).toBeGreaterThan(0);
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(groupClip()).toHaveStyle({ height: 0 });
  });

  test("with Reduce Motion on, it opens and closes at once", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<MenuAccordion01 {...fixtures.closed} />);
    await waitForFrame();
    await fireEvent(group(), "layout", { nativeEvent: { layout: { width: 390, height: 160 } } });
    await fireEvent.press(headingButton("Help & Policies"));
    expect(styleOf(groupClip()).height).toBeUndefined();
    await fireEvent.press(headingButton("Help & Policies"));
    expect(groupClip()).toHaveStyle({ height: 0 });
  });

  test("leaves out items that aren't items, words without anywhere to go and pages that aren't https; a card without a picture is a plain square", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<MenuAccordion01 {...fixtures.badItems} onPress={onPress} onPressUrl={onPressUrl} />);
    expect(screen.getAllByRole("link").map((link) => link.props.accessibilityLabel)).toEqual(["Kept", "No Picture"]);
    expect(pictures()).toHaveLength(0);
    await user.press(screen.getByRole("link", { name: "Kept" }));
    expect(onPressUrl).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledWith("kept");
  });

  test("draws at most 15 items", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.tooManyItems} />);
    expect(screen.getAllByRole("link")).toHaveLength(15);
  });

  test("draws nothing without a heading or an item that goes somewhere", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.noTitle} />);
    expect(drawnByTile()).toEqual([]);
    await renderTile(<MenuAccordion01 {...fixtures.noItems} />);
    expect(drawnByTile()).toEqual([]);
    await renderTile(<MenuAccordion01 {...fixtures.itemsGoNowhere} />);
    expect(drawnByTile()).toEqual([]);
  });

  test("bad Live Layer values fall back to the defaults", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.badLiveLayerValues} />);
    expect(headingButton("Help & Policies")).toHaveProp("accessibilityState", { expanded: false });
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 2 });
    // Rows, not cards; divided, its corners at most 16.
    expect(screen.getAllByRole("link", { includeHiddenElements: true })).toHaveLength(3);
    expect(box()).toHaveStyle({ borderBottomWidth: 1, borderRadius: 16 });
    expect(box().parent).toHaveStyle({ paddingBottom: 6 });
    expect(styleOf(box().parent as HostElement).marginTop).toBeUndefined();
  });
});

describe("MenuAccordion01's colours", () => {
  test("by default: words and arrows in the theme's onBackground, light grey lines", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.openCollections} />);
    expect(screen.getByText("Shop by Category")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", colors.onBackground.light);
    expect(box()).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(group()).toHaveStyle({ borderTopColor: "#E2E2E2" });
  });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.ownColours} />);
    expect(screen.getByText("Shop by Category")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: "#37474F" });
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", colors.accent.light);
    expect(box()).toHaveStyle({ borderBottomColor: "rgba(0,0,0,0.3)", backgroundColor: colors.background.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<MenuAccordion01 {...fixtures.badColours} />);
    expect(screen.getByText("Shop by Category")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Dresses")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", colors.onBackground.light);
    expect(box()).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(group()).toHaveStyle({ borderTopColor: "#E2E2E2" });
    expect(styleOf(box()).backgroundColor).toBeUndefined();
    await renderTile(<MenuAccordion01 {...fixtures.badCardColours} />);
    expect(pictures()[0]).toHaveStyle({ backgroundColor: "#F1F1F1" });
    await renderTile(<MenuAccordion01 {...fixtures.badPillColour} />);
    expect(screen.getByText("New Arrivals").parent).toHaveStyle({ backgroundColor: colors.background.light });
  });
});

describe("MenuAccordion01's item links (2026-10-27): one destination per item, through the callback for its kind", () => {
  test("each kind opens through its own callback; an item's link wins over its old fields; one with nowhere to go is left out", async () => {
    const open = { onPress: jest.fn(), onOpenProduct: jest.fn(), onPressUrl: jest.fn(), onOpenScreen: jest.fn() };
    const user = userEvent.setup();
    const items = [
      { title: "Tops", link: { type: "collection", handle: "tops" }, linkUrl: "https://example.com/pages/old" },
      { title: "The Charm Set", link: { type: "product", handle: "charm-set" } },
      { title: "Returns", link: { type: "page", url: "https://example.com/pages/returns" } },
      { title: "My Account", link: { type: "screen", screen: "Account" } },
      { title: "Nowhere", link: null, collectionHandle: "sale" },
      { title: "Empty Product", link: { type: "product", handle: " " } },
    ] as MenuAccordionItem[];
    await renderTile(<MenuAccordion01 title="Shop" items={items} accordionStartsOpen {...open} />);
    await user.press(screen.getByRole("link", { name: "Tops" }));
    await user.press(screen.getByRole("link", { name: "The Charm Set" }));
    await user.press(screen.getByRole("link", { name: "Returns" }));
    await user.press(screen.getByRole("link", { name: "My Account" }));
    expect(open.onPress.mock.calls).toEqual([["tops"]]);
    expect(open.onOpenProduct.mock.calls).toEqual([["charm-set"]]);
    expect(open.onPressUrl.mock.calls).toEqual([["https://example.com/pages/returns"]]);
    expect(open.onOpenScreen.mock.calls).toEqual([["Account"]]);
    expect(screen.queryByText("Nowhere")).not.toBeOnTheScreen();
    expect(screen.queryByText("Empty Product")).not.toBeOnTheScreen();
  });
});
