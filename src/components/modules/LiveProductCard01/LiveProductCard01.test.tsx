import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveProductCard01 from "./index";

const card = () => drawnByTile()[0] as HostElement;
/** The card's one button: the photo, then the words (the title, and the price or the auction line). */
const cardButton = () => card().children[0] as HostElement;
/** The words beside the photo: the title at the top, the price (or the auction line) at the bottom. */
const wordsColumn = () => cardButton().children[1] as HostElement;
/** The right column: the top row (the star and share), then the chip at the bottom. */
const rightColumn = () => card().children[1] as HostElement;
/** The right column's top row: the star, then share, side by side. */
const topRow = () => rightColumn().children[0] as HostElement;
const buyButton = (name = "Buy Brushed Knit Cardigan, $58.00, lot 104") => screen.getByRole("button", { name });
const starButton = (name = "Add to favorites") => screen.getByRole("button", { name });
const shareButton = (name = "Share Brushed Knit Cardigan") => screen.getByRole("button", { name });
/** A square's coloured box, inside its button's reach. */
const squareOf = (button: HostElement) => button.children[0] as HostElement;
/** A chip's words. The chips are left out for a screen reader (the card's button says them), so they are found among the hidden elements. */
const chipWords = (words: string) => screen.getByText(words, { includeHiddenElements: true });
/** The chips' own button: a tap opens the product, a screen reader skips it. */
const chipsButton = (words: string) => chipWords(words).parent?.parent as HostElement;
/** An element's own style, flattened. */
const styleOf = (element: HostElement) => Object.assign({}, ...[element.props.style].flat(Infinity).filter(Boolean));
const images = () => {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
};

describe("LiveProductCard01", () => {
  test("shows the featured product in one row: the photo with its Buy bar, the title once and the price, the star, the lot chip and share", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    expect(screen.getByText("Buy")).toBeOnTheScreen();
    // The title once: there is no second row repeating it.
    expect(screen.getAllByText("Brushed Knit Cardigan", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(chipWords("104")).toBeOnTheScreen();
    expect(images()[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/cardigan.jpg" });
    expect(buyButton()).toBeOnTheScreen();
    expect(starButton()).toBeOnTheScreen();
    expect(shareButton()).toBeOnTheScreen();
    expect(screen.getByTestId("icon:share-outline")).toBeOnTheScreen();
  });

  test("one row: the card's button (the photo, the title at the top and the price at the bottom), then the star and share side by side at the top right and the lot chip at the bottom right", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    // One row, its parts as tall as the row (no alignItems: they stretch), so their bottoms meet the card's bottom edge.
    expect(card()).toHaveStyle({ flexDirection: "row", gap: 10 });
    expect(styleOf(card()).alignItems).toBeUndefined();
    expect(card().children).toHaveLength(2);
    // The card's button: the photo, then the words, 10 apart.
    expect(cardButton()).toBe(buyButton());
    expect(cardButton()).toHaveStyle({ flex: 1, flexDirection: "row", gap: 10 });
    expect(styleOf(cardButton()).alignItems).toBeUndefined();
    expect(wordsColumn()).toHaveStyle({ flex: 1, justifyContent: "space-between" });
    expect(wordsColumn().children[0]).toBe(screen.getByText("Brushed Knit Cardigan"));
    expect(wordsColumn().children[1]).toBe(screen.getByText("$58.00"));
    // The right column, right-aligned: the top row, then the lot chip.
    expect(rightColumn()).toHaveStyle({ alignItems: "flex-end" });
    expect(rightColumn().children).toEqual([topRow(), chipsButton("104")]);
    // The top row: the star, then share, side by side, 16 apart.
    expect(topRow()).toHaveStyle({ flexDirection: "row", gap: 16 });
    expect(topRow().children).toEqual([starButton(), shareButton()]);
    // The lot chip pushed to the bottom, its bottom level on the card's bottom edge with the price.
    expect(chipsButton("104")).toHaveStyle({ marginTop: "auto" });
  });

  test("the lot number is a small light chip under the star and share, read with Buy; it can be turned off", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    const chip = chipWords("104").parent as HostElement;
    expect(chip).toHaveStyle({ backgroundColor: THEME.colors.background.light, borderRadius: 9999 });
    expect(chipWords("104")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 11, fontWeight: "700" });
    // The screen reader hears the lot as well as the product.
    expect(buyButton("Buy Brushed Knit Cardigan, $58.00, lot 104")).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.lotNumberOff} />);
    expect(screen.queryByText("104", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(buyButton("Buy Brushed Knit Cardigan, $58.00")).toBeOnTheScreen();
    // The star and share stay at the top right, with nothing under them.
    expect(rightColumn().children).toEqual([topRow()]);
    expect(topRow().children).toEqual([starButton(), shareButton()]);
  });

  test("with the star off, share stays at the top right and the lot chip on the card's bottom edge", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.starOff} />);
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
    expect(rightColumn().children).toEqual([topRow(), chipsButton("104")]);
    expect(topRow().children).toEqual([shareButton()]);
    expect(chipsButton("104")).toHaveStyle({ marginTop: "auto" });
  });

  test("no control inside another: the photo and words are the card's button, the star and share sit beside it, and the chip is left out for a screen reader", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual([
      "Buy Brushed Knit Cardigan, $58.00, lot 104",
      "Add to favorites",
      "Share Brushed Knit Cardigan",
    ]);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
    // The Buy bar is part of the card's button, not a button of its own.
    expect(insideAnotherControl(screen.getByText("Buy"))).toBe(true);
    // The chip: not inside another control, and hidden from a screen reader (the card's button says the lot).
    const chips = chipsButton("104");
    expect(insideAnotherControl(chips)).toBe(false);
    expect(chips).toHaveProp("accessible", false);
    expect(chips).toHaveProp("importantForAccessibility", "no-hide-descendants");
    expect(chips).toHaveProp("accessibilityElementsHidden", true);
    expect(screen.queryByText("104")).not.toBeOnTheScreen();
  });

  test("each control calls the screen: the card opens the product, and a tap on the lot chip does too, as it did inside the card's button", async () => {
    const onOpenProduct = jest.fn();
    const onToggleFavorite = jest.fn();
    const onShare = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveProductCard01 {...fixtures.featured} onOpenProduct={onOpenProduct} onToggleFavorite={onToggleFavorite} onShare={onShare} />);
    await user.press(buyButton());
    await user.press(starButton());
    await user.press(shareButton());
    expect(onOpenProduct).toHaveBeenCalledTimes(1);
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
    await user.press(chipWords("104"));
    expect(onOpenProduct).toHaveBeenCalledTimes(2);
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("the screen can say the product can't be shared (an auction show): no share button, the star and the lot chip stay", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.shareOff} />);
    expect(screen.queryByTestId("icon:share-outline")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual([
      "Buy Brushed Knit Cardigan, $58.00, lot 104",
      "Add to favorites",
    ]);
    // The star alone at the top, the lot chip at the bottom.
    expect(rightColumn().children).toEqual([topRow(), chipsButton("104")]);
    expect(topRow().children).toEqual([starButton()]);
    // A live show keeps share, unless the PM turns it off.
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    expect(shareButton()).toBeOnTheScreen();
  });

  test("a favourite: the filled star, selected, offering to remove it", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.favourite} />);
    expect(starButton("Remove from favorites")).toHaveProp("accessibilityState", { selected: true });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", THEME.colors.accent.light);
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    expect(starButton()).toHaveProp("accessibilityState", { selected: false });
    expect(screen.getByTestId("icon:star-outline")).toHaveProp("color", THEME.colors.onBackground.light);
  });

  test("a lot without a number yet has no chip, and the card doesn't name one", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.noLotNumber} />);
    expect(screen.queryByText("104", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(buyButton("Buy Brushed Knit Cardigan, $58.00")).toBeOnTheScreen();
  });

  test("a product with no photo keeps its place and its Buy bar", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.noPhoto} />);
    expect(images()).toHaveLength(0);
    expect(screen.getByText("Buy")).toBeOnTheScreen();
    expect(screen.getByText("Buy").parent?.parent).toHaveStyle({ width: 56, height: 56 });
  });

  test("an auction lot: no Buy bar, where bidding starts under the title (where the price sits), the star only; the card is a button that opens the lot", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveProductCard01 {...fixtures.auctionLot} onOpenProduct={onOpenProduct} />);
    expect(screen.queryByText("Buy")).not.toBeOnTheScreen();
    expect(wordsColumn().children[1]).toBe(screen.getByText("Starting Bid: $20.00"));
    expect(screen.getByText("Starting Bid: $20.00")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 13, fontWeight: "700" });
    // The amount is the auction line: the price isn't shown, so it isn't read either.
    expect(screen.queryByText("$58.00", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button").map((button) => button.props.accessibilityLabel)).toEqual([
      "Brushed Knit Cardigan, Starting Bid: $20.00",
      "Add to favorites",
    ]);
    // The right column: the star alone at the top (no state without a round, no share on an auction).
    expect(rightColumn().children).toEqual([topRow()]);
    expect(topRow().children).toEqual([starButton()]);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
    await user.press(screen.getByRole("button", { name: "Brushed Knit Cardigan, Starting Bid: $20.00" }));
    expect(onOpenProduct).toHaveBeenCalledTimes(1);
    await renderTile(<LiveProductCard01 {...fixtures.relabelledAuction} />);
    expect(screen.getByText("Bids open at $20.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Bids open at $20.00" })).toBeOnTheScreen();
  });

  test("an auction lot with no starting bid shows its price under the title", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.auctionNoStartingBid} />);
    expect(wordsColumn().children[1]).toBe(screen.getByText("$58.00"));
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, $58.00" })).toBeOnTheScreen();
  });

  test("between lots the card holds its place and says so, with nothing to press", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.betweenLots} />);
    expect(screen.getByText("Waiting for the next lot…")).toBeOnTheScreen();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(card()).toHaveStyle({ paddingVertical: 16, backgroundColor: THEME.colors.onBackground.light });
  });

  test("nothing featured on a live show, or hidden by the screen: no card", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.nothingFeatured} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveProductCard01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the Buy bar, the lot number, the star and share can each be turned off; with all of them off there is no right column", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.extrasHidden} />);
    expect(screen.queryByText("Buy")).not.toBeOnTheScreen();
    expect(screen.queryByText("104", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(card().children).toHaveLength(1);
    // The card still says what it does.
    expect(buyButton("Buy Brushed Knit Cardigan, $58.00")).toBeOnTheScreen();
  });

  test("takes its words and icons from the Live Layer", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.relabelled} />);
    expect(screen.getByText("Shop")).toBeOnTheScreen();
    expect(chipWords("Lot 104")).toBeOnTheScreen();
    expect(buyButton("Lot 104, Brushed Knit Cardigan at $58.00: Shop")).toBeOnTheScreen();
    expect(starButton("Save")).toBeOnTheScreen();
    expect(shareButton("Send Brushed Knit Cardigan to a friend")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:paper-plane-outline")).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.relabelled} product={{ ...fixtures.relabelled.product, lotNumber: null }} favorite />);
    expect(buyButton("Brushed Knit Cardigan at $58.00: Shop")).toBeOnTheScreen();
    expect(starButton("Unsave")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:heart")).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.relabelled} product={null} betweenLots />);
    expect(screen.getByText("Next lot coming up")).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every button keeps a name", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.wordsCleared} />);
    expect(screen.getByText("Buy")).toBeOnTheScreen();
    expect(chipWords("104")).toBeOnTheScreen();
    expect(buyButton("Buy Brushed Knit Cardigan, $58.00, lot 104")).toBeOnTheScreen();
    expect(starButton()).toBeOnTheScreen();
    expect(shareButton()).toBeOnTheScreen();
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:share-outline")).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.wordsCleared} favorite />);
    expect(starButton("Remove from favorites")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.wordsCleared} product={{ ...fixtures.auctionLot.product }} canBuy={false} />);
    expect(screen.getByText("Starting Bid: $20.00")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Starting Bid: $20.00" })).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.wordsCleared} product={null} betweenLots />);
    expect(screen.getByText("Waiting for the next lot…")).toBeOnTheScreen();
  });

  test("the look in one row, 72 points tall: a dark card, a light 56-point photo well, the brand's Buy bar, light 28-point squares for the star and share", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    expect(card()).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 16, padding: 8, marginLeft: 12, marginRight: 12 });
    expect(screen.getByText("Brushed Knit Cardigan")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 13, lineHeight: 16, fontWeight: "600" });
    expect(screen.getByText("Brushed Knit Cardigan")).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("$58.00")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 14, fontWeight: "700" });
    expect(screen.getByText("Buy")).toHaveStyle({ color: THEME.colors.onPrimary.light, fontSize: 11, fontWeight: "600" });
    expect(screen.getByText("Buy").parent).toHaveStyle({
      backgroundColor: THEME.colors.primary.light,
      minHeight: 18,
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: 4,
      shadowOpacity: 0.3,
      bottom: 0,
      left: 0,
      right: 0,
    });
    const photo = screen.getByText("Buy").parent?.parent as HostElement;
    expect(photo).toHaveStyle({ width: 56, height: 56, borderRadius: 8, backgroundColor: THEME.colors.background.light });
    // The photo sets the row's height: the card is its padding, the photo and its padding.
    expect(2 * (styleOf(card()).padding as number) + (styleOf(photo).height as number)).toBe(72);
    for (const button of [starButton(), shareButton()]) {
      expect(squareOf(button)).toHaveStyle({ width: 28, height: 28, borderRadius: 8, backgroundColor: THEME.colors.background.light });
    }
    expect(screen.getByTestId("icon:star-outline")).toHaveProp("size", 16);
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("size", 16);
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    // No divider: the card is one row.
    for (const element of [card(), cardButton(), rightColumn()]) expect(styleOf(element).borderTopWidth).toBeUndefined();
  });

  test("the star and share are 44 by 44 points to a finger, inside the card, without growing it, and never claim the same spot, the card's button or the chip", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    const cardPadding = styleOf(card()).padding as number;
    const star = styleOf(starButton());
    const share = styleOf(shareButton());
    for (const button of [starButton(), shareButton()]) {
      const reach = styleOf(button);
      const square = styleOf(squareOf(button));
      // A real box around the square (no hitSlop, which iOS ignores past the column's edge).
      expect(button.props.hitSlop).toBeUndefined();
      // 44 wide and 44 tall.
      expect(square.width + 2 * reach.padding).toBeGreaterThanOrEqual(44);
      expect(square.height + 2 * reach.padding).toBeGreaterThanOrEqual(44);
      // Given back as a negative margin on every side, so the card doesn't grow.
      expect(reach.margin).toBe(-reach.padding);
      // Above and on the right, no further than the card's padding: nothing reaches outside the card.
      expect(reach.padding).toBeLessThanOrEqual(cardPadding);
      // On the left, inside the gap beside the card's button.
      expect(reach.padding).toBeLessThanOrEqual(styleOf(card()).gap as number);
      // Below, inside the space the right column keeps above the chip.
      expect(reach.padding).toBeLessThanOrEqual(styleOf(rightColumn()).gap as number);
    }
    // Side by side, they share the gap between them.
    expect(star.padding + share.padding).toBeLessThanOrEqual(styleOf(topRow()).gap as number);
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.restyled} />);
    expect(card()).toHaveStyle({ backgroundColor: "#00000099", borderRadius: 4, marginLeft: 20, marginRight: 12, marginBottom: 8 });
    expect(screen.getByText("Brushed Knit Cardigan")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("Buy")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(screen.getByText("Buy").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(chipWords("104")).toHaveStyle({ color: "#1C1714" });
    expect(chipWords("104").parent).toHaveStyle({ backgroundColor: "#F5C451" });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", "#F599B3");
    expect(squareOf(starButton("Remove from favorites"))).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", "#2E7D32");
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 16, marginLeft: 12, marginBottom: 6, padding: 8, backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByTestId("icon:star-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:share-outline")).toBeOnTheScreen();
    expect(squareOf(starButton())).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(chipWords("104")).toBeOnTheScreen();
    expect(rightColumn().children[1]).toBe(chipsButton("104"));
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.badColours} />);
    expect(card()).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("Brushed Knit Cardigan")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByText("Buy").parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Buy")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(chipWords("104").parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(chipWords("104")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(squareOf(starButton("Remove from favorites"))).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", THEME.colors.accent.light);
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    await renderTile(<LiveProductCard01 {...fixtures.badAuctionColours} />);
    expect(screen.getByText("$45.00")).toHaveStyle({ color: "#00FF26" });
    expect(screen.getByText("Jane").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(screen.getByText("is winning!")).toHaveStyle({ color: THEME.colors.background.light });
  });

  test("a corner radius out of range is held to the largest", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.radiusOutOfRange} />);
    expect(card()).toHaveStyle({ borderRadius: 24 });
  });

  describe("on an auction show", () => {
    test("an open round: the highest bid in the bidding green under the title, 'Bidding Live' with a gavel under the star, and who is winning under the card", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionOpen} />);
      // Under the title, where the price sits on a live show.
      expect(screen.getByText("$45.00")).toHaveStyle({ color: "#00FF26", fontWeight: "700" });
      expect(wordsColumn().children[1]).toBe(screen.getByText(/Highest Bid:/));
      expect(screen.queryByText("Starting Bid: $20.00", { includeHiddenElements: true })).not.toBeOnTheScreen();
      expect(screen.queryByText("$58.00", { includeHiddenElements: true })).not.toBeOnTheScreen();
      // The state: under the star (alone at the top: no share on an auction), on the card's bottom edge.
      expect(chipWords("Bidding Live")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 11, fontWeight: "700" });
      expect(screen.getByTestId("icon:gavel", { includeHiddenElements: true })).toBeOnTheScreen();
      expect(rightColumn().children).toEqual([topRow(), chipsButton("Bidding Live")]);
      expect(topRow().children).toEqual([starButton()]);
      expect(chipsButton("Bidding Live")).toHaveStyle({ marginTop: "auto" });
      // Under the card, outside it (the leader chip): the flame, the name in green, the words.
      const [cardDrawn, chipRow] = drawnByTile() as HostElement[];
      expect(cardDrawn).toBe(card());
      expect(chipRow).toHaveProp("accessibilityLabel", "Jane is winning!");
      expect(chipRow).toHaveStyle({ marginTop: 8, marginLeft: 12, marginRight: 12 });
      expect(screen.getByText("Jane")).toHaveStyle({ color: "#00FF26", fontSize: 14, fontWeight: "700" });
      expect(screen.getByText("is winning!")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 14, fontWeight: "400" });
      expect(screen.getByText("Jane").parent).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 4 });
      expect(images().some((image) => String(image.props.source?.uri).startsWith("data:image/png"))).toBe(true);
      // Still no Buy: a lot is bid on.
      expect(screen.queryByText("Buy")).not.toBeOnTheScreen();
    });

    test("the card's button reads what it shows: the title, the auction line and the lot's state; it opens the lot, and so does the state chip", async () => {
      const onOpenProduct = jest.fn();
      const user = userEvent.setup();
      await renderTile(<LiveProductCard01 {...fixtures.auctionOpen} onOpenProduct={onOpenProduct} />);
      const lotButton = screen.getByRole("button", { name: "Brushed Knit Cardigan, Highest Bid: $45.00, Bidding Live" });
      await user.press(lotButton);
      expect(onOpenProduct).toHaveBeenCalledTimes(1);
      await user.press(chipWords("Bidding Live"));
      expect(onOpenProduct).toHaveBeenCalledTimes(2);
      expect(screen.getAllByRole("button")).toHaveLength(2);
      expect(chipsButton("Bidding Live")).toHaveProp("accessibilityElementsHidden", true);
      // With the state turned off, the card doesn't read it either.
      await renderTile(<LiveProductCard01 {...fixtures.auctionExtrasHidden} />);
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Highest Bid: $45.00" })).toBeOnTheScreen();
      await renderTile(<LiveProductCard01 {...fixtures.auctionWon} />);
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Starting Bid: $20.00, Bidding Closed" })).toBeOnTheScreen();
    });

    test("a bad publish still renders an auction lot's card, and its button keeps a name in the default words", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionBadLiveLayerValues} />);
      expect(chipWords("Bidding Live")).toBeOnTheScreen();
      expect(screen.getByText(/Highest Bid:/)).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Highest Bid: $45.00, Bidding Live" })).toBeOnTheScreen();
      expect(screen.queryByTestId("icon:share-outline")).not.toBeOnTheScreen();
    });

    test("the shopper leads: 'You are winning!'", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionYouLead} />);
      expect(screen.getByText("You")).toHaveStyle({ color: "#00FF26" });
      expect(screen.getByText("are winning!")).toBeOnTheScreen();
      expect(screen.queryByText("Jess")).not.toBeOnTheScreen();
    });

    test("before the first bid: where bidding starts, and no leader", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionNoBidsYet} />);
      expect(screen.getByText("Starting Bid: $20.00")).toBeOnTheScreen();
      expect(chipWords("Bidding Live")).toBeOnTheScreen();
      expect(drawnByTile()).toHaveLength(1);
    });

    test("a won lot says 'Bidding Closed', one not opened yet 'Upcoming', each under the star; neither has a gavel or a leader", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionWon} />);
      expect(chipWords("Bidding Closed")).toBeOnTheScreen();
      expect(screen.queryByTestId("icon:gavel", { includeHiddenElements: true })).not.toBeOnTheScreen();
      expect(drawnByTile()).toHaveLength(1);
      await renderTile(<LiveProductCard01 {...fixtures.auctionUpcoming} />);
      expect(chipWords("Upcoming")).toBeOnTheScreen();
      expect(rightColumn().children).toEqual([topRow(), chipsButton("Upcoming")]);
      expect(topRow().children).toEqual([starButton()]);
    });

    test("the state and the leader can each be turned off", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionExtrasHidden} />);
      expect(screen.queryByText("Bidding Live", { includeHiddenElements: true })).not.toBeOnTheScreen();
      expect(screen.queryByText("Jane")).not.toBeOnTheScreen();
      expect(drawnByTile()).toHaveLength(1);
      expect(screen.getByText("$45.00")).toBeOnTheScreen();
    });

    test("takes its auction words and colours from the Live Layer; cleared words fall back", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.auctionRelabelled} />);
      expect(screen.getByText(/Top bid/)).toBeOnTheScreen();
      expect(screen.getByText(/so far/)).toBeOnTheScreen();
      expect(screen.getByText("$45.00")).toHaveStyle({ color: "#FFC107" });
      expect(chipWords("Live now")).toBeOnTheScreen();
      expect(screen.getByText("leads!")).toBeOnTheScreen();
      expect(screen.getByText("Jane").parent).toHaveStyle({ backgroundColor: "#333333" });
      expect((drawnByTile() as HostElement[])[1]).toHaveStyle({ marginLeft: 20, marginRight: 4 });
      // The card's button reads the PM's words too.
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Top bid $45.00 so far, Live now" })).toBeOnTheScreen();
      await renderTile(<LiveProductCard01 {...fixtures.auctionWordsCleared} />);
      expect(screen.getByText(/Highest Bid:/)).toBeOnTheScreen();
      expect(chipWords("Bidding Live")).toBeOnTheScreen();
      expect(screen.getByText("You")).toBeOnTheScreen();
      expect(screen.getByText("are winning!")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Brushed Knit Cardigan, Highest Bid: $50.00, Bidding Live" })).toBeOnTheScreen();
    });

    test("a live show's card has no auction parts", async () => {
      await renderTile(<LiveProductCard01 {...fixtures.featured} />);
      expect(screen.queryByText("Bidding Live", { includeHiddenElements: true })).not.toBeOnTheScreen();
      expect(screen.queryByText(/winning/)).not.toBeOnTheScreen();
      expect(drawnByTile()).toHaveLength(1);
    });
  });
});

// Every product card's photo follows the app's Product Photos unless its own field says otherwise (2026-10-08):
// the tile takes the fit.
describe("LiveProductCard01's product photos", () => {
  /** How each product photo on screen fills its frame. */
  const photoFits = () =>
    screen.container
      .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
      .map((element) => element.props.resizeMode as string);

  test("cover by default; the fit it's given, and anything else as the default", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featured} />);
    expect(photoFits().length).toBeGreaterThan(0);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<LiveProductCard01 {...fixtures.featured} imageFit="contain" />);
    expect(photoFits()).toContain("contain");
    await renderTile(<LiveProductCard01 {...fixtures.featured} imageFit={"stretch" as "cover"} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
  });
});

// 2026-10-19: a link the host featured (a lot that is a web address) drew nothing; now it has a link's look.
describe("LiveProductCard01: a link the host featured", () => {
  test("Open on the photo's bar, the title and the host's price, the lot chip and share, and no star; the card's button says Open", async () => {
    const onOpenProduct = jest.fn();
    const onShare = jest.fn();
    await renderTile(<LiveProductCard01 {...fixtures.featuredLink} onOpenProduct={onOpenProduct} onShare={onShare} />);
    expect(screen.getByText("Open")).toBeOnTheScreen();
    expect(screen.queryByText("Buy")).not.toBeOnTheScreen();
    expect(screen.getByText("$45.00")).toBeOnTheScreen();
    expect(chipWords("107")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Open Gold Hoops, $45.00, lot 107" }));
    expect(onOpenProduct).toHaveBeenCalledTimes(1);
    await userEvent.press(screen.getByRole("button", { name: "Share Gold Hoops" }));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  test("on an auction show it is still a link: Open, its price, no auction line, no state chip", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.featuredLinkOnAuction} />);
    expect(screen.getByRole("button", { name: "Open Gold Hoops, $45.00" })).toBeOnTheScreen();
    expect(screen.getByText("$45.00")).toBeOnTheScreen();
    expect(screen.queryByText("Upcoming", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(screen.queryByText("Waiting for the next lot…")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Share/ })).not.toBeOnTheScreen();
  });

  test("a link the app can't open is words, not a button, with no bar", async () => {
    const onOpenProduct = jest.fn();
    await renderTile(<LiveProductCard01 {...fixtures.linkThatCantOpen} onOpenProduct={onOpenProduct} />);
    expect(screen.queryByRole("button", { name: /Gold Hoops/ })).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Gold Hoops, $45.00")).toBeOnTheScreen();
    expect(screen.queryByText("Open")).not.toBeOnTheScreen();
    await userEvent.press(screen.getByText("Gold Hoops"));
    expect(onOpenProduct).not.toHaveBeenCalled();
  });

  test("the Live Layer's word for the bar, and its default when cleared", async () => {
    await renderTile(<LiveProductCard01 {...fixtures.linkRelabelled} />);
    expect(screen.getByText("Shop it")).toBeOnTheScreen();
    await renderTile(<LiveProductCard01 {...fixtures.featuredLink} openLabel="" />);
    expect(screen.getByText("Open")).toBeOnTheScreen();
  });

  test("a link with no price leaves no comma in its name", async () => {
    await renderTile(<LiveProductCard01 product={{ id: "90", title: "Lookbook", price: "", isLink: true }} />);
    expect(screen.getByRole("button", { name: "Open Lookbook" })).toBeOnTheScreen();
  });
});
