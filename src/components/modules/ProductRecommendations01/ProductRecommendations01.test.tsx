import { StyleSheet } from "react-native";
import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductRecommendations01 from "./index";

/** A card is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** The photo at the top of a card, found by the card's label. */
const photoOf = (cardName: string) => screen.getByRole("button", { name: cardName }).children[0];

/** The card's frame (its width, corners and border), around its link and its Add to Cart button. */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;

describe("ProductRecommendations01", () => {
  test("shows You May Also Like as a heading, and a card per product named by its title and price", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(screen.getByRole("header", { name: "You May Also Like" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pearl Drop Earrings, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Mystery Gift Box, $42.99" })).toBeOnTheScreen();
    expect(screen.getByText("Sage Linen Wrap Top")).toBeOnTheScreen();
    expect(screen.getAllByText("$42.99")).toHaveLength(3);
  });

  test("a tap on a card opens that product", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} onPressProduct={onPressProduct} />);
    await user.press(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.onSale);
  });

  test("strikes the compare-at price through on a product that's on sale", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ textDecorationLine: "line-through" });
  });

  test("the PM can hide the compare-at price", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.compareAtHidden} />);
    expect(screen.getByText("$34.99")).toBeOnTheScreen();
    expect(screen.queryByText("$48.00")).not.toBeOnTheScreen();
  });

  test("draws the product's photo, its first image when it has no featured one, and a blank square with neither", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/product-11_660x.jpg" });
    expect(photoOf("Pearl Drop Earrings, $42.99")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/earrings-front_660x.jpg" });
    expect(photoOf("Mystery Gift Box, $42.99")).not.toHaveProp("source");
    expect(photoOf("Mystery Gift Box, $42.99")).toHaveStyle({ aspectRatio: 1 });
  });

  test("draws square photos, two lines of title and bordered cards 42% of the screen wide by default", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({
      width: cardWidthAt(0.42),
      borderRadius: 8,
      borderWidth: 1,
    });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 2);
  });

  test("takes the PM's photo shape, title lines, card width, corners and border", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownCardShape} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({
      width: cardWidthAt(0.5),
      borderRadius: 12,
      borderWidth: 0,
    });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 4 / 5 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 1);
  });

  test("shows the PM's own heading, or none when the PM hides it", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownHeading} />);
    expect(screen.getByRole("header", { name: "Complete the Look" })).toBeOnTheScreen();
    await renderTile(<ProductRecommendations01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(4);
  });

  test("renders nothing when the PM hides the section", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.sectionHidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing, so leaves no gap, for a product without recommendations", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.noRecommendations} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("still draws every card, with its own settings, when a bad publish sends words and values off the list", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.42), borderRadius: 8 });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 2);
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ marginTop: 24, marginBottom: 8 });
    expect(tileRoot).not.toHaveStyle({ paddingLeft: -4 });
  });

  test("holds numbers past a slider's end at its limit", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.badNumbersTooBig} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ width: cardWidthAt(0.6), borderRadius: 16 });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveProp("numberOfLines", 3);
  });

  describe("Add to Cart button (Quick Add)", () => {
    test("is off by default: the cards look as they always have", async () => {
      await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
      expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
      expect(cardOf("Sage Linen Wrap Top, $42.99")).not.toHaveStyle({ flexGrow: 1 });
    });

    test("shows under each card's price, named with its product, and a tap passes that product to the screen", async () => {
      const onQuickAdd = jest.fn();
      const onPressProduct = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductRecommendations01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
      expect(screen.getAllByText("Add to Cart")).toHaveLength(2);
      await user.press(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" }));
      expect(onQuickAdd).toHaveBeenCalledTimes(1);
      expect(onQuickAdd).toHaveBeenCalledWith(products.wrapTop);
      expect(onPressProduct).not.toHaveBeenCalled();
      // The rest of the card still opens the product.
      await user.press(screen.getByRole("button", { name: "Gilded Oval Mirror, $34.99" }));
      expect(onPressProduct).toHaveBeenCalledWith(products.onSale);
      expect(onQuickAdd).toHaveBeenCalledTimes(1);
    });

    test("makes every card the row's height, so the buttons line up", async () => {
      await renderTile(<ProductRecommendations01 {...fixtures.quickAdd} />);
      expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ flexGrow: 1 });
    });

    test("isn't inside the card's link or any other control", async () => {
      await renderTile(<ProductRecommendations01 {...fixtures.quickAddAdding} />);
      for (const button of screen.getAllByRole("button", { name: /^(Add to Cart|Sold out), / })) {
        expect(insideAnotherControl(button)).toBe(false);
      }
      expect(insideAnotherControl(screen.getByRole("progressbar", { name: "Adding to cart" }))).toBe(false);
    });

    test("is disabled with Sold out on a product that can't be bought", async () => {
      const onQuickAdd = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductRecommendations01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
      const soldOut = screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" });
      expect(soldOut).toBeDisabled();
      expect(screen.getByText("Sold out")).toBeOnTheScreen();
      await user.press(soldOut);
      expect(onQuickAdd).not.toHaveBeenCalled();
    });

    test("shows a spinner, announced to screen readers, while its product is being added, and takes no second tap", async () => {
      const onQuickAdd = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductRecommendations01 {...fixtures.quickAddAdding} onQuickAdd={onQuickAdd} />);
      const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
      expect(screen.getAllByRole("progressbar")).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).not.toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Add to Cart, Gilded Oval Mirror" })).toBeEnabled();
      await user.press(spinner);
      expect(onQuickAdd).not.toHaveBeenCalled();
    });

    test("the PM's words replace the button's, the spinner's and the screen-reader template's", async () => {
      await renderTile(<ProductRecommendations01 {...fixtures.quickAddRelabelled} />);
      expect(screen.getByRole("button", { name: "Sage Linen Wrap Top: Grab It" })).toBeEnabled();
      expect(screen.getByText("Grab It")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Velvet Hair Bow: All Gone" })).toBeDisabled();
      expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
      expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    });

    test("a label the PM emptied falls back to its default, so the button and spinner always have a name", async () => {
      await renderTile(<ProductRecommendations01 {...fixtures.quickAddLabelsCleared} />);
      expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toBeDisabled();
      expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
    });

    test("starts with a cart icon, or the PM's, and falls back to the cart for a name the set doesn't have", async () => {
      await renderTile(<ProductRecommendations01 {...fixtures.quickAdd} />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
      await renderTile(<ProductRecommendations01 {...fixtures.ownCartIcon} />);
      expect(screen.getAllByTestId("icon:bag-outline")).toHaveLength(3);
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
      await renderTile(<ProductRecommendations01 {...fixtures.unknownCartIcon} />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
    });
  });
});

// Every product card's photo follows the app's Product Photos unless its own field says otherwise (2026-10-08):
// the tile takes the fit and the shape.
describe("ProductRecommendations01's product photos", () => {
  /** How each product photo on screen fills its frame. */
  const photoFits = () =>
    screen.container
      .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
      .map((element) => element.props.resizeMode as string);

  test("cover by default; the fit it's given, and anything else as the default", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(photoFits().length).toBeGreaterThan(0);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} imageFit="contain" />);
    expect(photoFits()).toContain("contain");
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} imageFit={"stretch" as "cover"} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    // The 2:3 shape, on the photo's frame.
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} imageAspectRatio="2:3" />);
    expect(screen.container.queryAll((element) => element.props.style && StyleSheet.flatten(element.props.style)?.aspectRatio === 2 / 3).length).toBeGreaterThan(0);
  });
});

describe("ProductRecommendations01, the name and price inside the card", () => {
  /** What holds a card's name and price. */
  const textOf = (title: string) => screen.getByText(title).parent;

  test("8 round them and 3.5 between them by default", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8, gap: 3.5 });
  });

  test("take the PM's spacing and gap, side by side over the tile's own", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownTextSpacing} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 10, paddingRight: 8, paddingBottom: 4, paddingLeft: 8, gap: 6 });
  });

  test("a bad publish keeps the tile's own on the sides it got wrong, and a gap past the slider's end stops at it", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.badTextSpacing} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingLeft: 8, paddingBottom: 6, gap: 3.5 });
    await renderTile(<ProductRecommendations01 {...fixtures.textGapTooWide} />);
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ gap: 12 });
  });
});
