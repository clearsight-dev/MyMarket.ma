import { ScrollView, StyleSheet } from "react-native";
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures, links, products } from "./fixtures";
import ReplayShopBar01 from "./index";

const bar = (name = "Shop this show") => screen.getByRole("button", { name });
const root = () => drawnByTile()[0] as HostElement;
function allOfType(type: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** Where the open sheet's list was last told to scroll to (React Native's test ScrollView only records it). */
function lastScrolledTo() {
  const { scrollTo } = ScrollView.prototype as unknown as { scrollTo: jest.Mock<(to: { y: number }) => void> };
  return scrollTo.mock.lastCall?.[0].y;
}
/** The sheet's own layer: only there while the sheet is open. */
const sheetModal = () => allOfType("Modal")[0];
/** Opens the sheet from the bar. */
async function openSheet(name?: string) {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(bar(name));
  return user;
}
/** iOS says when the sheet has gone, through the layer the sheet was drawn in. */
async function sheetGone(sheet: HostElement) {
  await act(async () => {
    sheet.props.onDismiss?.();
  });
}

describe("ReplayShopBar01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("a bar on the show that opens the sheet of everything the host tagged", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    expect(sheetModal()).toBeUndefined();
    await openSheet();
    expect(sheetModal()).toHaveProp("visible", true);
    expect(screen.getByRole("header", { name: "All Products" })).toBeOnTheScreen();
    for (const words of ["Brushed Knit Cardigan", "Everyday Crew Tee", "Ribbed Midi Skirt", "Leather Tote", "$24.00"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
  });

  test("the product on screen now is marked ON SCREEN, on the card and in its name", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    await openSheet();
    expect(screen.getAllByText("ON SCREEN")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, ON SCREEN" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00" })).toBeOnTheScreen();
  });

  test("picking a product closes the sheet, and hands it to the screen once the sheet has gone", async () => {
    const onPressProduct = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} onPressProduct={onPressProduct} />);
    const user = await openSheet();
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, ON SCREEN" }));
    expect(sheetModal()).toBeUndefined();
    expect(onPressProduct).not.toHaveBeenCalled();
    await sheetGone(sheet);
    expect(onPressProduct).toHaveBeenCalledTimes(1);
    expect(onPressProduct).toHaveBeenCalledWith(products.tee);
  });

  test("if the sheet never says it has gone, the product is handed over half a second later anyway", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const onPressProduct = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} onPressProduct={onPressProduct} />);
    const user = await openSheet();
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00" }));
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(onPressProduct).toHaveBeenCalledWith(products.cardigan);
    // And only once, when the sheet then does say so.
    await sheetGone(sheet);
    expect(onPressProduct).toHaveBeenCalledTimes(1);
  });

  test("the star toggles a favourite without closing the sheet", async () => {
    const onToggleFavorite = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} onToggleFavorite={onToggleFavorite} />);
    const user = await openSheet();
    const saved = screen.getByRole("button", { name: "Remove from favorites" });
    expect(saved).toHaveProp("accessibilityState", { selected: true });
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(3);
    await user.press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.cardigan);
    expect(sheetModal()).toHaveProp("visible", true);
  });

  test("the close button and the backdrop close the sheet", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    let user = await openSheet();
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(sheetModal()).toBeUndefined();
    user = await openSheet();
    await user.press(screen.getByTestId("shop-sheet-backdrop", { includeHiddenElements: true }));
    expect(sheetModal()).toBeUndefined();
  });

  test("the sheet's Close is the only Close a screen reader finds: the backdrop is no button to it", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    await openSheet();
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = screen.getByTestId("shop-sheet-backdrop", { includeHiddenElements: true });
    expect(backdrop).toHaveProp("accessible", false);
    expect(backdrop).toHaveProp("importantForAccessibility", "no");
    expect(backdrop.props.accessibilityLabel).toBeUndefined();
  });

  test("no control sits inside another", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.quickAdd} />);
    await openSheet();
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
  });

  test("Quick Add: Add to Cart under each card, off for a sold-out product and one in an auction", async () => {
    const onQuickAdd = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
    const user = await openSheet();
    expect(screen.getByRole("button", { name: "Add to Cart, Brushed Knit Cardigan" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sold out, Ribbed Midi Skirt" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Being Auctioned, Leather Tote" })).toBeDisabled();
    // Like a pick: the sheet closes first, so a variant page opens over the show.
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Add to Cart, Everyday Crew Tee" }));
    expect(sheetModal()).toBeUndefined();
    await sheetGone(sheet);
    expect(onQuickAdd).toHaveBeenCalledWith(products.tee);
  });

  test("each card fills its cell, so a row's Add to Cart buttons line up whatever the titles' length (ENG-1004)", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.quickAdd} />);
    await openSheet();
    const button = screen.getByRole("button", { name: "Add to Cart, Everyday Crew Tee" });
    expect(button).toHaveStyle({ marginTop: "auto" });
    const card = button.parent as HostElement;
    expect(card).toHaveStyle({ flex: 1 });
    expect(card.parent).toHaveStyle({ flex: 1 });
  });

  test("Add to Cart is on unless the PM turns it off; a product being added shows a labelled spinner", async () => {
    // On every product card (§6.2 rule 15, 2026-10-22); what a tap does is the app's Quick Add setting.
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    await openSheet();
    expect(screen.getByRole("button", { name: "Add to Cart, Everyday Crew Tee" })).toBeEnabled();
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} showQuickAdd={false} />);
    await openSheet();
    expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
    await renderTile(<ReplayShopBar01 {...fixtures.adding} />);
    await openSheet();
    expect(spinners()).toHaveLength(1);
    expect(screen.getByLabelText("Adding to cart")).toHaveProp("accessibilityRole", "progressbar");
  });

  test("Sold out's and Being Auctioned's words and cart icon in the PM's colour; unset, muted as before (§6.2 rule 17)", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.quickAdd} {...fixtures.ownTextColors} />);
    await openSheet();
    for (const [name, words] of [["Sold out, Ribbed Midi Skirt", "Sold out"], ["Being Auctioned, Leather Tote", "Being Auctioned"]]) {
      const button = screen.getByRole("button", { name });
      expect(within(button).getByText(words)).toHaveStyle({ color: "#101010" });
      expect(within(button).getByTestId("icon:cart-outline")).toHaveProp("color", "#101010");
    }
    // Add to Cart keeps the accent.
    expect(within(screen.getByRole("button", { name: "Add to Cart, Brushed Knit Cardigan" })).getByText("Add to Cart")).toHaveStyle({ color: THEME.colors.primary.light });
    await renderTile(<ReplayShopBar01 {...fixtures.quickAdd} />);
    await openSheet();
    const soldOut = screen.getByRole("button", { name: "Sold out, Ribbed Midi Skirt" });
    expect(within(soldOut).getByText("Sold out")).toHaveStyle({ color: "#707070" });
    expect(within(soldOut).getByTestId("icon:cart-outline")).toHaveProp("color", "#707070");
  });

  test("the stars can be turned off; a product with no photo keeps its place", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.noFavorites} />);
    await openSheet();
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
    await renderTile(<ReplayShopBar01 {...fixtures.noPhoto} />);
    await openSheet();
    expect(screen.getByText("Silk Scarf")).toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
  });

  test("nothing tagged, or hidden by the screen: no bar", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.nothingTagged} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ReplayShopBar01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with reduce motion on, the sheet appears without sliding", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    await openSheet();
    expect(sheetModal()).toHaveProp("animationType", "none");
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    await openSheet();
    expect(sheetModal()).toHaveProp("animationType", "slide");
  });

  test("takes its words and icons from the Live Layer", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.relabelled} />);
    expect(screen.getByTestId("icon:pricetags-outline")).toBeOnTheScreen();
    await openSheet("Shop the live");
    expect(screen.getByRole("header", { name: "Featured" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, NOW" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Bag Brushed Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gone Ribbed Midi Skirt" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "On auction Leather Tote" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:bag-outline").length).toBeGreaterThan(0);
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.wordsCleared} />);
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    await openSheet();
    expect(screen.getByRole("header", { name: "All Products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, ON SCREEN" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart, Brushed Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out, Ribbed Midi Skirt" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Being Auctioned, Leather Tote" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:cart-outline").length).toBeGreaterThan(0);
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.restyled} />);
    expect(bar()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Shop this show")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(root()).toHaveStyle({ paddingLeft: 20, paddingRight: 12, marginBottom: 4 });
    await openSheet();
    expect(screen.getByText("ON SCREEN").parent).toHaveStyle({ backgroundColor: "#F599B3" });
    expect(screen.getByText("ON SCREEN")).toHaveStyle({ color: "#1C1714" });
    expect(screen.getByRole("header", { name: "All Products" }).parent?.parent).toHaveStyle({ height: "70%" });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    expect(bar()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(root()).toHaveStyle({ paddingLeft: 12, marginBottom: 6 });
    await openSheet();
    expect(screen.getByRole("header", { name: "All Products" }).parent?.parent).toHaveStyle({ height: "52%" });
  });

  test("a sheet height out of range is held to 90%", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.sheetTooTall} />);
    await openSheet();
    expect(screen.getByRole("header", { name: "All Products" }).parent?.parent).toHaveStyle({ height: "90%" });
  });
});

// Every product card's photo follows the app's Product Photos unless its own field says otherwise (2026-10-08):
// the tile takes the fit and the shape.
describe("ReplayShopBar01's product photos", () => {
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  /** How each product photo on screen fills its frame. */
  const photoFits = () =>
    screen.container
      .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
      .map((element) => element.props.resizeMode as string);

  test("cover by default; the fit it's given, and anything else as the default", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} />);
    await openSheet();
    expect(photoFits().length).toBeGreaterThan(0);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} imageFit="contain" />);
    await openSheet();
    expect(photoFits()).toContain("contain");
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} imageFit={"stretch" as "cover"} />);
    await openSheet();
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    // The 2:3 shape, on the photo's frame.
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} imageAspectRatio="2:3" />);
    await openSheet();
    expect(screen.container.queryAll((element) => element.props.style && StyleSheet.flatten(element.props.style)?.aspectRatio === 2 / 3).length).toBeGreaterThan(0);
  });
});

// 2026-10-19: Replay dropped the links the host added; they are cards among the products now.
describe("ReplayShopBar01: links the host added", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("a link is a card among the products: its photo, title, price and ON SCREEN; no star, no Add to Cart", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.withLinks} />);
    await openSheet();
    const card = screen.getByRole("button", { name: "Gold Hoops, $45.00, ON SCREEN" });
    expect(within(card).getByText("$45.00")).toBeOnTheScreen();
    expect(within(card).getByText("ON SCREEN")).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /^Add to Cart, / })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /favorites$/ })).toHaveLength(2);
  });

  test("picking a link closes the sheet, and hands it to the screen once the sheet has gone", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.withLinks} onOpenLink={onOpenLink} />);
    const user = await openSheet();
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Gold Hoops, $45.00, ON SCREEN" }));
    expect(sheetModal()).toBeUndefined();
    await sheetGone(sheet);
    expect(onOpenLink).toHaveBeenCalledWith(links.hoops);
  });

  test("a link the app can't open is words, not a button; with no price none is shown", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.withLinks} onOpenLink={onOpenLink} />);
    const user = await openSheet();
    expect(screen.queryByRole("button", { name: /Old Page/ })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Old Page")).toBeOnTheScreen();
    await user.press(screen.getByText("Old Page"));
    expect(onOpenLink).not.toHaveBeenCalled();
  });

  test("a show of links only still has its bar", async () => {
    await renderTile(<ReplayShopBar01 products={[links.hoops]} />);
    await openSheet();
    expect(screen.getByRole("button", { name: "Gold Hoops, $45.00" })).toBeOnTheScreen();
  });
});

describe("ReplayShopBar01, a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", () => {
  test("the bar, the sheet, the cards, their badge, stars, Add to Cart and Sold out", async () => {
    await renderTile(<ReplayShopBar01 {...fixtures.badColours} />);
    expect(bar()).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("Shop this show")).toHaveStyle({ color: "#FFFFFF" });
    await openSheet();
    const title = screen.getByRole("header", { name: "All Products" });
    expect(title).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(title.parent?.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("ON SCREEN").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("ON SCREEN")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("$24.00")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(within(screen.getByRole("button", { name: "Add to Cart, Brushed Knit Cardigan" })).getByText("Add to Cart")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(within(screen.getByRole("button", { name: "Sold out, Ribbed Midi Skirt" })).getByText("Sold out")).toHaveStyle({ color: "#707070" });
    expect(within(screen.getByRole("button", { name: "Remove from favorites" })).getByTestId("icon:star")).toHaveProp("color", THEME.colors.primary.light);
  });
});

// The Replay screen holds whether the sheet is open (ENG-1000, as Live's ENG-971), so it can open it again
// when the shopper comes back from a product with the variant page's ←.
describe("ReplayShopBar01: open as the screen says", () => {
  test("closed and opened again (back from a product), the sheet's list is where the shopper left it, not at the top (SUP-979)", async () => {
    const many = Array.from({ length: 40 }, (_, n) => ({ ...products.tee, id: `gid://shopify/Product/90${n}`, title: `Tee ${n}` }));
    const { rerender } = await renderTile(<ReplayShopBar01 products={many} sheetOpen />);
    expect(screen.getByText("Tee 0")).toBeOnTheScreen();
    // Down the list (the test list's rows are 100 pt): row 10, products 20 and 21, at the top.
    await fireEvent.scroll(allOfType("RCTScrollView")[0], {
      nativeEvent: { contentOffset: { x: 0, y: 1000 }, contentSize: { width: 400, height: 2000 }, layoutMeasurement: { width: 400, height: 900 } },
    });
    await waitForFrame();
    await rerender(<ReplayShopBar01 products={many} sheetOpen={false} />);
    await rerender(<ReplayShopBar01 products={many} sheetOpen />);
    await waitForFrame();
    expect(screen.getByText("Tee 20")).toBeOnTheScreen();
    expect(screen.queryByText("Tee 0")).not.toBeOnTheScreen();
  });

  test.each([30, 1030])("opened again, the list is at the exact place it was left (%i), not at the start of a row", async (y) => {
    const many = Array.from({ length: 40 }, (_, n) => ({ ...products.tee, id: `gid://shopify/Product/90${n}`, title: `Tee ${n}` }));
    const { rerender } = await renderTile(<ReplayShopBar01 products={many} sheetOpen />);
    await fireEvent.scroll(allOfType("RCTScrollView")[0], {
      nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 400, height: 2000 }, layoutMeasurement: { width: 400, height: 900 } },
    });
    await waitForFrame();
    await rerender(<ReplayShopBar01 products={many} sheetOpen={false} />);
    await rerender(<ReplayShopBar01 products={many} sheetOpen />);
    await waitForFrame();
    expect(lastScrolledTo()).toBe(y);
  });

  test("the screen's sheetOpen opens and closes it; the tile's bar and ✕ ask the screen", async () => {
    const onSheetOpenChange = jest.fn();
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} sheetOpen={false} onSheetOpenChange={onSheetOpenChange} />);
    expect(sheetModal()).toBeUndefined();
    await openSheet();
    expect(onSheetOpenChange).toHaveBeenLastCalledWith(true);
    // Still closed: the screen hasn't said so.
    expect(sheetModal()?.props.visible ?? false).toBe(false);
    await renderTile(<ReplayShopBar01 {...fixtures.tagged} sheetOpen onSheetOpenChange={onSheetOpenChange} />);
    expect(sheetModal()).toHaveProp("visible", true);
    const user = userEvent.setup();
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(onSheetOpenChange).toHaveBeenLastCalledWith(false);
  });
});
