import { ScrollView, StyleSheet } from "react-native";
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME, withAlpha } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures, links, products } from "./fixtures";
import LiveShopButton01 from "./index";

const shopButton = (name = "Shop products from this stream") => screen.getByRole("button", { name });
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
/** Opens the sheet from the button. */
async function openSheet(name?: string) {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await user.press(shopButton(name));
  return user;
}
/** iOS says when the sheet has gone, through the layer the sheet was drawn in. */
async function sheetGone(sheet: HostElement) {
  await act(async () => {
    sheet.props.onDismiss?.();
  });
}

describe("LiveShopButton01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("a Shop button on the show that opens the sheet of everything the host has added", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    expect(screen.getByText("Shop")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    expect(sheetModal()).toBeUndefined();
    await openSheet();
    expect(sheetModal()).toHaveProp("visible", true);
    expect(screen.getByRole("header", { name: "All Products" })).toBeOnTheScreen();
    for (const words of ["Brushed Knit Cardigan", "Everyday Crew Tee", "Ribbed Midi Skirt", "Leather Tote", "$24.00"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
  });

  test("each card carries its lot number, an ink pill on the photo and in its name; one without a number has none", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    let user = await openSheet();
    for (const lot of ["101", "104", "107"]) expect(screen.getByText(lot)).toBeOnTheScreen();
    expect(screen.getByText("104").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 9999, bottom: 5.25, left: 5.25 });
    expect(screen.getByText("104")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 11, fontWeight: "700" });
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00, lot 104" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Ribbed Midi Skirt, $58.00" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Close" }));
    // The Live Layer can turn them off.
    await renderTile(<LiveShopButton01 {...fixtures.lotNumbersOff} />);
    user = await openSheet();
    for (const lot of ["101", "104", "107"]) expect(screen.queryByText(lot)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00" })).toBeOnTheScreen();
  });

  test("the sheet's header: the variant page's grey close disc, and 16 under the title before the cards (ENG-969)", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveStyle({ width: 32, height: 32, borderRadius: 16, backgroundColor: "#F1F1F1" });
    expect(close).toHaveProp("hitSlop", 6);
    expect(screen.getByTestId("icon:close")).toHaveProp("size", 19);
    expect(close.parent).toHaveStyle({ paddingTop: 16, paddingBottom: 16 });
  });

  test("the product the host is featuring is marked LIVE, on the card and in its name, with a heavier border, LIVE red (ENG-969)", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    expect(screen.getAllByText("LIVE")).toHaveLength(1);
    const featured = screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, lot 101, LIVE" });
    expect(featured.parent).toHaveStyle({ borderWidth: 2, borderColor: "#F0323C" });
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00, lot 104" }).parent).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2" });
    // The flag: ink, with a light dot and word.
    expect(screen.getByText("LIVE").parent).toHaveStyle({ backgroundColor: "#F0323C", borderRadius: 9999 });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#FFFFFF", fontSize: 10, fontWeight: "700" });
  });

  test("the look: a white Shop pill, 44 tall; cards with the photo shown whole and an opaque star", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    expect(shopButton()).toHaveStyle({ height: 44, borderRadius: 9999, paddingHorizontal: 14, gap: 6, backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("Shop")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 15, fontWeight: "600" });
    expect(screen.getByTestId("icon:bag-handle-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    await openSheet();
    const card = screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00, lot 104" }).parent as HostElement;
    expect(card).toHaveStyle({ borderRadius: 8, overflow: "hidden", backgroundColor: "#FFFFFF" });
    const photo = allOfType("Image").find((image) => (image.props.source as { uri: string }).uri.includes("product-8059433648443"));
    expect(photo).toHaveProp("resizeMode", "contain");
    expect(photo?.parent).toHaveStyle({ aspectRatio: 1, backgroundColor: THEME.colors.background.light });
    // The star: the card's colour under the outline, so the photo doesn't show through it.
    const star = screen.getByRole("button", { name: "Remove from favorites" });
    expect(star).toHaveStyle({ top: 0, right: 0, width: 36, height: 36 });
    const [fill, outline] = within(star).getAllByTestId("icon:star");
    expect(fill).toHaveProp("color", "#FFFFFF");
    expect(outline).toHaveProp("color", THEME.colors.primary.light);
    expect(within(screen.getAllByRole("button", { name: "Add to favorites" })[0]).getByTestId("icon:star-outline")).toHaveProp("color", THEME.colors.primary.light);
    // 44 to a finger, inside the card: it reaches only down and left.
    const reach = star.props.hitSlop as { top: number; right: number; bottom: number; left: number };
    expect(36 + reach.left + reach.right).toBeGreaterThanOrEqual(44);
    expect(36 + reach.top + reach.bottom).toBeGreaterThanOrEqual(44);
    expect(reach).toMatchObject({ top: 0, right: 0 });
  });

  test("a product on sale shows its old price struck through", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onSale} />);
    await openSheet();
    expect(screen.getByText("$48.00")).toBeOnTheScreen();
    expect(screen.getByText("$64.00")).toHaveStyle({ textDecorationLine: "line-through" });
  });

  test("picking a product closes the sheet, and hands it to the screen once the sheet has gone", async () => {
    const onPressProduct = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} onPressProduct={onPressProduct} />);
    const user = await openSheet();
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00, lot 104" }));
    expect(sheetModal()).toBeUndefined();
    expect(onPressProduct).not.toHaveBeenCalled();
    await sheetGone(sheet);
    expect(onPressProduct).toHaveBeenCalledTimes(1);
    expect(onPressProduct).toHaveBeenCalledWith(products.cardigan);
  });

  test("if the sheet never says it has gone, the product is handed over half a second later anyway", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const onPressProduct = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} onPressProduct={onPressProduct} />);
    const user = await openSheet();
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00, lot 104" }));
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
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} onToggleFavorite={onToggleFavorite} />);
    const user = await openSheet();
    const saved = screen.getByRole("button", { name: "Remove from favorites" });
    expect(saved).toHaveProp("accessibilityState", { selected: true });
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(3);
    await user.press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.cardigan);
    expect(sheetModal()).toHaveProp("visible", true);
  });

  test("the close button and the backdrop close the sheet", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    let user = await openSheet();
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(sheetModal()).toBeUndefined();
    user = await openSheet();
    await user.press(screen.getByTestId("shop-sheet-backdrop", { includeHiddenElements: true }));
    expect(sheetModal()).toBeUndefined();
  });

  test("the sheet's Close is the only Close a screen reader finds: the backdrop is no button to it", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = screen.getByTestId("shop-sheet-backdrop", { includeHiddenElements: true });
    expect(backdrop).toHaveProp("accessible", false);
    expect(backdrop).toHaveProp("importantForAccessibility", "no");
    expect(backdrop.props.accessibilityLabel).toBeUndefined();
  });

  test("no control sits inside another", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.quickAdd} />);
    await openSheet();
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
  });

  test("Quick Add: Add to Cart under each card, off for a sold-out product and one in an auction", async () => {
    const onQuickAdd = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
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

  test("Add to Cart is on unless the PM turns it off; a product being added shows a labelled spinner", async () => {
    // On every product card (§6.2 rule 15, 2026-10-22); what a tap does is the app's Quick Add setting.
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    expect(screen.getByRole("button", { name: "Add to Cart, Everyday Crew Tee" })).toBeEnabled();
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} showQuickAdd={false} />);
    await openSheet();
    expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
    await renderTile(<LiveShopButton01 {...fixtures.adding} />);
    await openSheet();
    expect(spinners()).toHaveLength(1);
    expect(screen.getByLabelText("Adding to cart")).toHaveProp("accessibilityRole", "progressbar");
  });

  test("the stars and the lot numbers can be turned off; a product with no photo keeps its place", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.extrasHidden} />);
    await openSheet();
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
    expect(screen.queryByText("104")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00" })).toBeOnTheScreen();
    await renderTile(<LiveShopButton01 {...fixtures.noPhoto} />);
    await openSheet();
    expect(screen.getByText("Silk Scarf")).toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
  });

  test("before the host adds anything the button stays, and the sheet says so", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.nothingYet} />);
    await openSheet();
    expect(screen.getByText("The host hasn't added any products yet.")).toBeOnTheScreen();
  });

  test("the empty sheet's message takes the PM's colour, products or lots; by default muted (§6.2 rule 17)", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.nothingYet} {...fixtures.ownTextColors} />);
    let user = await openSheet();
    expect(screen.getByText("The host hasn't added any products yet.")).toHaveStyle({ color: "#101010" });
    await renderTile(<LiveShopButton01 {...fixtures.auctionNoLots} {...fixtures.ownTextColors} />);
    await user.press(shopButton());
    expect(screen.getByText("No lots added to this auction yet.")).toHaveStyle({ color: "#101010" });
    await renderTile(<LiveShopButton01 {...fixtures.nothingYet} />);
    user = await openSheet();
    expect(screen.getByText("The host hasn't added any products yet.")).toHaveStyle({ color: "#707070" });
    await renderTile(<LiveShopButton01 {...fixtures.auctionNoLots} />);
    await user.press(shopButton());
    expect(screen.getByText("No lots added to this auction yet.")).toHaveStyle({ color: "#707070" });
  });

  test("hidden by the screen: no button", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with reduce motion on, the sheet appears without sliding", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    expect(sheetModal()).toHaveProp("animationType", "none");
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    expect(sheetModal()).toHaveProp("animationType", "slide");
  });

  test("takes its words and icons from the Live Layer", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.relabelled} />);
    expect(screen.getByText("Shop the live")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:pricetags-outline")).toBeOnTheScreen();
    await openSheet("Everything on this show");
    expect(screen.getByRole("header", { name: "On the show" })).toBeOnTheScreen();
    expect(screen.getByText("#104")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, number 101, NOW" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Bag Brushed Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gone Ribbed Midi Skirt" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "On auction Leather Tote" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:bag-outline").length).toBeGreaterThan(0);
    await renderTile(<LiveShopButton01 {...fixtures.relabelled} products={[]} />);
    await openSheet("Everything on this show");
    expect(screen.getByText("Nothing yet")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Shop")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    await openSheet();
    expect(screen.getByRole("header", { name: "All Products" })).toBeOnTheScreen();
    expect(screen.getByText("104")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, lot 101, LIVE" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart, Brushed Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out, Ribbed Midi Skirt" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Being Auctioned, Leather Tote" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:cart-outline").length).toBeGreaterThan(0);
    await renderTile(<LiveShopButton01 {...fixtures.wordsCleared} products={[]} />);
    await openSheet();
    expect(screen.getByText("The host hasn't added any products yet.")).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.restyled} />);
    expect(shopButton()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Shop")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(root()).toHaveStyle({ marginLeft: 20, marginBottom: 4 });
    await openSheet();
    expect(screen.getByText("LIVE").parent).toHaveStyle({ backgroundColor: "#F599B3" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#1C1714" });
    expect(screen.getByText("104").parent).toHaveStyle({ backgroundColor: "#F5C451" });
    // The featured card's border takes the flag's colour.
    expect(screen.getByRole("button", { name: "Everyday Crew Tee, $24.00, lot 101, LIVE" }).parent).toHaveStyle({ borderColor: "#F599B3" });
    expect(within(screen.getByRole("button", { name: "Remove from favorites" })).getAllByTestId("icon:star")[1]).toHaveProp("color", "#2E7D32");
    expect(screen.getByRole("header", { name: "All Products" }).parent?.parent).toHaveStyle({ height: "70%" });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    expect(shopButton()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(root()).toHaveStyle({ marginBottom: 6 });
    expect(root()).not.toHaveStyle({ marginLeft: -4 });
    await openSheet();
    expect(screen.getByRole("header", { name: "All Products" }).parent?.parent).toHaveStyle({ height: "52%" });
  });

  test("a sheet height out of range is held to 90%", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.sheetTooTall} />);
    await openSheet();
    expect(screen.getByRole("header", { name: "All Products" }).parent?.parent).toHaveStyle({ height: "90%" });
  });

  describe("on an auction show", () => {
    test("the sheet lists the lots: each row's photo, title and where bidding opens, and its state under it", async () => {
      await renderTile(<LiveShopButton01 {...fixtures.auctionLots} />);
      await openSheet();
      await waitForFrame();
      expect(screen.getByLabelText("Leather Tote, Starting Bid: $40.00, Bidding Live")).toBeOnTheScreen();
      expect(screen.getByLabelText("Brushed Knit Cardigan, Starting Bid: $20.00, Bidding Closed")).toBeOnTheScreen();
      expect(screen.getByLabelText("Everyday Crew Tee, Starting Bid: $10.00, Upcoming")).toBeOnTheScreen();
      // A lot the host hasn't priced has no starting bid.
      expect(screen.getByLabelText("Silk Scarf, Upcoming")).toBeOnTheScreen();
      const row = screen.getByLabelText("Leather Tote, Starting Bid: $40.00, Bidding Live");
      expect(row).toHaveStyle({ borderWidth: 1, borderRadius: 6, minHeight: 100, borderColor: "#E2E2E2" });
      expect(screen.getByText("Leather Tote")).toHaveStyle({ fontSize: 15, fontWeight: "600" });
      expect(screen.getByRole("header", { name: "All Products" })).toHaveStyle({ fontSize: 20, fontWeight: "700" });
    });

    test("its state: 'Bidding Live' with a gavel at full strength, the others held back", async () => {
      await renderTile(<LiveShopButton01 {...fixtures.auctionLots} />);
      await openSheet();
      await waitForFrame();
      const live = screen.getByText("Bidding Live", { includeHiddenElements: true });
      expect(live).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 15, fontWeight: "600" });
      expect(screen.getByText("Bidding Closed", { includeHiddenElements: true })).toHaveStyle({ color: withAlpha(THEME.colors.onBackground.light, 0.62) });
      expect(screen.getAllByText("Upcoming", { includeHiddenElements: true })[0]).toHaveStyle({ color: withAlpha(THEME.colors.onBackground.light, 0.45) });
      expect(screen.getAllByTestId("icon:gavel", { includeHiddenElements: true })).toHaveLength(1);
    });

    test("each row is a button that picks the lot: the sheet closes, then the screen gets it to open its details", async () => {
      const onPressProduct = jest.fn();
      await renderTile(<LiveShopButton01 {...fixtures.auctionLots} onPressProduct={onPressProduct} />);
      const user = await openSheet();
      await waitForFrame();
      const sheet = sheetModal();
      await user.press(screen.getByRole("button", { name: "Leather Tote, Starting Bid: $40.00, Bidding Live" }));
      expect(sheetModal()).toBeUndefined();
      expect(onPressProduct).not.toHaveBeenCalled();
      await sheetGone(sheet);
      expect(onPressProduct).toHaveBeenCalledTimes(1);
      expect(onPressProduct).toHaveBeenCalledWith(products.inAuction);
    });

    test("a lot is bid on, not bought: no Add to Cart; the stars sit beside the rows, never inside, and don't close the sheet", async () => {
      const onPressProduct = jest.fn();
      const onToggleFavorite = jest.fn();
      const user = userEvent.setup();
      await renderTile(<LiveShopButton01 {...fixtures.auctionLots} onPressProduct={onPressProduct} onToggleFavorite={onToggleFavorite} />);
      await user.press(shopButton());
      await waitForFrame();
      expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
      for (const name of [
        "Brushed Knit Cardigan, Starting Bid: $20.00, Bidding Closed",
        "Leather Tote, Starting Bid: $40.00, Bidding Live",
        "Everyday Crew Tee, Starting Bid: $10.00, Upcoming",
        "Silk Scarf, Upcoming",
      ]) {
        expect(screen.getByRole("button", { name })).toBeOnTheScreen();
      }
      await user.press(screen.getByRole("button", { name: "Remove from favorites" }));
      expect(onToggleFavorite).toHaveBeenCalledWith(products.cardigan);
      expect(onPressProduct).not.toHaveBeenCalled();
      expect(sheetModal()).toHaveProp("visible", true);
      for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
    });

    test("a bad publish still lists the lots, each row a button named in the default words", async () => {
      const user = userEvent.setup();
      await renderTile(<LiveShopButton01 {...fixtures.auctionBadLiveLayerValues} />);
      await user.press(shopButton());
      await waitForFrame();
      expect(screen.getByRole("button", { name: "Leather Tote, Starting Bid: $40.00, Bidding Live" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Starting Bid: $20.00, Bidding Closed" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Silk Scarf, Upcoming" })).toBeOnTheScreen();
    });

    test("before the host adds a lot, the sheet says so", async () => {
      const user = userEvent.setup();
      await renderTile(<LiveShopButton01 {...fixtures.auctionNoLots} />);
      await user.press(shopButton());
      expect(screen.getByText("No lots added to this auction yet.")).toBeOnTheScreen();
    });

    test("takes its lot words from the Live Layer; cleared words fall back", async () => {
      const user = userEvent.setup();
      await renderTile(<LiveShopButton01 {...fixtures.auctionRelabelled} />);
      await user.press(shopButton());
      await waitForFrame();
      expect(screen.getByLabelText("Leather Tote, Opens at $40.00, On the block")).toBeOnTheScreen();
      expect(screen.getByLabelText("Brushed Knit Cardigan, Opens at $20.00, Sold")).toBeOnTheScreen();
      expect(screen.getByLabelText("Everyday Crew Tee, Opens at $10.00, Coming up")).toBeOnTheScreen();
      await renderTile(<LiveShopButton01 {...fixtures.auctionRelabelled} lots={[]} />);
      await user.press(shopButton());
      expect(screen.getByText("No lots yet")).toBeOnTheScreen();
      await renderTile(<LiveShopButton01 {...fixtures.auctionWordsCleared} />);
      await user.press(shopButton());
      await waitForFrame();
      expect(screen.getByRole("button", { name: "Leather Tote, Starting Bid: $40.00, Bidding Live" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Starting Bid: $20.00, Bidding Closed" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Everyday Crew Tee, Starting Bid: $10.00, Upcoming" })).toBeOnTheScreen();
    });
  });
});

// Every product card's photo follows the app's Product Photos unless its own field says otherwise (2026-10-08):
// the tile takes the fit and the shape.
describe("LiveShopButton01's product photos", () => {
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

  test("contain by default; the fit it's given, and anything else as the default", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    await openSheet();
    expect(photoFits().length).toBeGreaterThan(0);
    expect(new Set(photoFits())).toEqual(new Set(["contain"]));
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} imageFit="cover" />);
    await openSheet();
    expect(photoFits()).toContain("cover");
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} imageFit={"stretch" as "cover"} />);
    await openSheet();
    expect(new Set(photoFits())).toEqual(new Set(["contain"]));
    // The 2:3 shape, on the photo's frame.
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} imageAspectRatio="2:3" />);
    await openSheet();
    expect(screen.container.queryAll((element) => element.props.style && StyleSheet.flatten(element.props.style)?.aspectRatio === 2 / 3).length).toBeGreaterThan(0);
  });
});

describe("LiveShopButton01, the button as a thumbnail", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    jest.useFakeTimers({ advanceTimers: true });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  /** The photos on screen with the sheet closed: only the thumbnail's. */
  const photosOnTheBar = () => allOfType("Image").map((image) => (image.props.source as { uri: string }).uri);

  test("off by default: the pill with its icon and word, no photo", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} />);
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    expect(shopButton()).toHaveStyle({ height: 44, borderRadius: 9999 });
    expect(photosOnTheBar()).toEqual([]);
  });

  test("a 40 round photo of another product in a faint ring, the word under it at 9 in white; it opens the sheet", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.thumbnail} />);
    expect(screen.queryByTestId("icon:bag-handle-outline")).not.toBeOnTheScreen();
    // The featured tee is first: the first other product, never the one on screen.
    expect(photosOnTheBar()).toEqual(["https://cdn.shopify.com/s/files/1/product-8059433648443.jpg"]);
    const circle = allOfType("Image")[0].parent as HostElement;
    expect(circle).toHaveStyle({ width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: "#ffffff66", overflow: "hidden" });
    const word = screen.getByText("Shop All");
    expect(word).toHaveStyle({ color: "#FFFFFF", fontSize: 9, fontWeight: "600", marginTop: 2 });
    expect(word.parent).toBe(circle.parent);
    expect(circle.parent?.children.indexOf(circle)).toBe(0);
    await openSheet();
    expect(sheetModal()).toHaveProp("visible", true);
  });

  test("on an auction show it pictures the lot before the featured one, in the host's order", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.thumbnailAuction} />);
    expect(photosOnTheBar()).toEqual(["https://cdn.shopify.com/s/files/1/product-8059452752187.jpg"]);
    expect(screen.getByText("Shop")).toBeOnTheScreen();
  });

  test("with no other product the circle is drawn empty, and still opens the sheet", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.thumbnailNoOtherLot} />);
    expect(photosOnTheBar()).toEqual([]);
    expect(shopButton()).toBeOnTheScreen();
    await openSheet();
    expect(sheetModal()).toHaveProp("visible", true);
  });

  test("a bad publish still renders: a style it doesn't know is the pill", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.badButtonStyle} />);
    expect(screen.getByTestId("icon:bag-handle-outline")).toBeOnTheScreen();
    expect(photosOnTheBar()).toEqual([]);
  });
});

// 2026-10-19: links the host added were left out of the sheet (a show of links said "The host hasn't added
// any products yet."). They are cards among the products now, opened by the screen.
describe("LiveShopButton01: links the host added", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("a link is a card among the products in the screen's order: its photo, title, price, lot number and LIVE when featured; no star, no Add to Cart", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.withLinks} />);
    await openSheet();
    const card = screen.getByRole("button", { name: "Gold Hoops, $45.00, lot 109, LIVE" });
    expect(within(card).getByText("Gold Hoops")).toBeOnTheScreen();
    expect(within(card).getByText("$45.00")).toBeOnTheScreen();
    expect(within(card).getByText("109")).toBeOnTheScreen();
    expect(within(card).getByText("LIVE")).toBeOnTheScreen();
    // The products keep their stars and Add to Cart; the link has neither.
    expect(screen.getAllByRole("button", { name: /^Add to Cart, / }).map((button) => button.props.accessibilityLabel)).toEqual([
      "Add to Cart, Everyday Crew Tee",
      "Add to Cart, Brushed Knit Cardigan",
    ]);
    expect(screen.getAllByRole("button", { name: /favorites$/ })).toHaveLength(2);
  });

  test("picking a link closes the sheet, and hands it to the screen once the sheet has gone", async () => {
    const onOpenLink = jest.fn();
    const onPressProduct = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.withLinks} onOpenLink={onOpenLink} onPressProduct={onPressProduct} />);
    const user = await openSheet();
    const sheet = sheetModal();
    await user.press(screen.getByRole("button", { name: "Gold Hoops, $45.00, lot 109, LIVE" }));
    expect(sheetModal()).toBeUndefined();
    expect(onOpenLink).not.toHaveBeenCalled();
    await sheetGone(sheet);
    expect(onOpenLink).toHaveBeenCalledWith(links.hoops);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("a link the app can't open is shown as words, not a button", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.withLinks} onOpenLink={onOpenLink} />);
    const user = await openSheet();
    expect(screen.queryByRole("button", { name: /Old Page/ })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Old Page, $12.00")).toBeOnTheScreen();
    await user.press(screen.getByText("Old Page"));
    expect(onOpenLink).not.toHaveBeenCalled();
    expect(sheetModal()).toHaveProp("visible", true);
  });

  test("a show of links only lists them: the sheet doesn't say the host added nothing", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.linksOnly} />);
    await openSheet();
    expect(screen.getByRole("button", { name: "Gold Hoops, $45.00" })).toBeOnTheScreen();
    expect(screen.queryByText("The host hasn't added any products yet.")).not.toBeOnTheScreen();
  });

  test("on an auction show a link is a row among the lots: its price, no star and no state; a pick opens it", async () => {
    const onOpenLink = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.auctionWithLink} onOpenLink={onOpenLink} />);
    const user = await openSheet();
    const row = screen.getByRole("button", { name: "Gold Hoops, $45.00" });
    expect(within(row).getByText("$45.00")).toBeOnTheScreen();
    // The two lots keep their stars; the link has none.
    expect(screen.getAllByRole("button", { name: /favorites$/ })).toHaveLength(2);
    const sheet = sheetModal();
    await user.press(row);
    await sheetGone(sheet);
    expect(onOpenLink).toHaveBeenCalledWith(links.hoops);
  });

  test("the thumbnail button pictures a link with its photo", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.thumbnailLink} />);
    const pictures = allOfType("Image");
    expect(pictures[0]).toHaveProp("source", { uri: "https://cdn.example.com/hoops.jpg" });
  });
});

describe("LiveShopButton01, a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", () => {
  test("the button, the sheet, the cards, their badges, lots, stars and Add to Cart", async () => {
    await renderTile(<LiveShopButton01 {...fixtures.badColours} />);
    expect(shopButton()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("Shop")).toHaveStyle({ color: THEME.colors.onBackground.light });
    await openSheet();
    const title = screen.getByRole("header", { name: "All Products" });
    expect(title).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(title.parent?.parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("LIVE").parent).toHaveStyle({ backgroundColor: "#F0323C" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("104").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("104")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByText("Everyday Crew Tee")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("$24.00")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Add to Cart, Brushed Knit Cardigan" })).toHaveStyle({ borderColor: THEME.colors.primary.light });
    expect(within(screen.getByRole("button", { name: "Remove from favorites" })).getAllByTestId("icon:star")[1]).toHaveProp("color", THEME.colors.primary.light);
    await renderTile(<LiveShopButton01 {...fixtures.badEmptyMessageColour} />);
    await openSheet();
    expect(screen.getByText("The host hasn't added any products yet.")).toHaveStyle({ color: "#707070" });
  });
});

// ENG-971: the Live screen holds whether the sheet is open, so it can open it again when the shopper comes
// back from a product with the variant page's ←.
describe("LiveShopButton01: open as the screen says", () => {
  /** Scrolls the open sheet's list down by `y` (the test list's cards are 100 pt tall). */
  async function scrollSheetTo(y: number) {
    await fireEvent.scroll(allOfType("RCTScrollView")[0], {
      nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 400, height: 4000 }, layoutMeasurement: { width: 400, height: 900 } },
    });
    await waitForFrame();
  }

  test("closed and opened again (back from a product), the products are where the shopper left them, not at the top (SUP-979)", async () => {
    const many = Array.from({ length: 40 }, (_, n) => ({ ...products.tee, id: `gid://shopify/Product/90${n}`, title: `Tee ${n}` }));
    const { rerender } = await renderTile(<LiveShopButton01 products={many} sheetOpen />);
    expect(screen.getByText("Tee 0")).toBeOnTheScreen();
    // Row 10 of the grid, products 20 and 21, at the top.
    await scrollSheetTo(1000);
    await rerender(<LiveShopButton01 products={many} sheetOpen={false} />);
    await rerender(<LiveShopButton01 products={many} sheetOpen />);
    await waitForFrame();
    expect(screen.getByText("Tee 20")).toBeOnTheScreen();
    expect(screen.queryByText("Tee 0")).not.toBeOnTheScreen();
  });

  test.each([30, 1030])("opened again, the products are at the exact place they were left (%i), not at the start of a row", async (y) => {
    const many = Array.from({ length: 40 }, (_, n) => ({ ...products.tee, id: `gid://shopify/Product/90${n}`, title: `Tee ${n}` }));
    const { rerender } = await renderTile(<LiveShopButton01 products={many} sheetOpen />);
    await scrollSheetTo(y);
    await rerender(<LiveShopButton01 products={many} sheetOpen={false} />);
    await rerender(<LiveShopButton01 products={many} sheetOpen />);
    await waitForFrame();
    expect(lastScrolledTo()).toBe(y);
  });

  test("a product added at the top meanwhile: the list opens at the same product, one row further down", async () => {
    const many = Array.from({ length: 40 }, (_, n) => ({ ...products.tee, id: `gid://shopify/Product/90${n}`, title: `Tee ${n}` }));
    const added = [1, 2].map((n) => ({ ...products.tee, id: `gid://shopify/Product/80${n}`, title: `New ${n}` }));
    const { rerender } = await renderTile(<LiveShopButton01 products={many} sheetOpen />);
    await scrollSheetTo(1030);
    await rerender(<LiveShopButton01 products={many} sheetOpen={false} />);
    await rerender(<LiveShopButton01 products={[...added, ...many]} sheetOpen />);
    await waitForFrame();
    expect(lastScrolledTo()).toBe(1130);
  });

  test("an auction show's lots open at the exact place too", async () => {
    const lots = Array.from({ length: 40 }, (_, n) => ({
      product: { ...products.tee, id: `gid://shopify/Product/91${n}`, title: `Lot ${n}` },
      startingBid: "$10.00",
      state: "upcoming" as const,
    }));
    const { rerender } = await renderTile(<LiveShopButton01 products={[]} lots={lots} sheetOpen />);
    await scrollSheetTo(1030);
    await rerender(<LiveShopButton01 products={[]} lots={lots} sheetOpen={false} />);
    await rerender(<LiveShopButton01 products={[]} lots={lots} sheetOpen />);
    await waitForFrame();
    expect(lastScrolledTo()).toBe(1030);
  });

  test("an auction show's lots keep their place the same way (SUP-979)", async () => {
    const lots = Array.from({ length: 40 }, (_, n) => ({
      product: { ...products.tee, id: `gid://shopify/Product/91${n}`, title: `Lot ${n}` },
      startingBid: "$10.00",
      state: "upcoming" as const,
    }));
    const { rerender } = await renderTile(<LiveShopButton01 products={[]} lots={lots} sheetOpen />);
    expect(screen.getByText("Lot 0")).toBeOnTheScreen();
    // Lot 10 at the top: one lot a row.
    await scrollSheetTo(1000);
    await rerender(<LiveShopButton01 products={[]} lots={lots} sheetOpen={false} />);
    await rerender(<LiveShopButton01 products={[]} lots={lots} sheetOpen />);
    await waitForFrame();
    expect(screen.getByText("Lot 10")).toBeOnTheScreen();
    expect(screen.queryByText("Lot 0")).not.toBeOnTheScreen();
  });

  test("the screen's sheetOpen opens and closes it; the tile's button and ✕ ask the screen", async () => {
    const onSheetOpenChange = jest.fn();
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} sheetOpen={false} onSheetOpenChange={onSheetOpenChange} />);
    expect(sheetModal()).toBeUndefined();
    await openSheet();
    expect(onSheetOpenChange).toHaveBeenLastCalledWith(true);
    // Still closed: the screen hasn't said so.
    expect(sheetModal()).toBeUndefined();
    await renderTile(<LiveShopButton01 {...fixtures.onTheShow} sheetOpen onSheetOpenChange={onSheetOpenChange} />);
    expect(sheetModal()).toBeDefined();
    const user = userEvent.setup();
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(onSheetOpenChange).toHaveBeenLastCalledWith(false);
  });
});
