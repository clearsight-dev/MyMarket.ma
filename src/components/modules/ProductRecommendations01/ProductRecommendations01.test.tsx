import { StyleSheet } from "react-native";
import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Dimensions } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductRecommendations01 from "./index";
import meta from "./meta.json";

const { colors } = THEME;

/** A card is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** The photo at the top of a card, found by the card's label. */
const photoOf = (cardName: string) => screen.getByRole("button", { name: cardName }).children[0];

/** The card's frame (its width, corners and border), around its link and its Add to Cart button. */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;

/** The product cards on screen: each card's link is named by its title and price, its Add to Cart by neither. */
const productCards = () => screen.queryAllByRole("button", { name: /\$/ });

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

  test("the compare-at price in the PM's colour; unset, muted as before (§6.2 rule 17)", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} {...fixtures.ownTextColors} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ textDecorationLine: "line-through", color: "#101010" });
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(screen.getByText("$48.00")).toHaveStyle({ color: "#707070" });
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
    expect(productCards()).toHaveLength(4);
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
    expect(productCards()).toHaveLength(4);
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
    test("is on by default; with the PM's Show Add to Cart off, the cards look as they did before it", async () => {
      // On every product card (§6.2 rule 15, 2026-10-22); what a tap does is the app's Quick Add setting.
      await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
      expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toBeEnabled();
      await renderTile(<ProductRecommendations01 {...fixtures.recommendations} showQuickAdd={false} />);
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
    // A custom shape from the dashboard's aspect-ratio control (2026-10-21): 1.55 kept as "31:20".
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} imageAspectRatio="31:20" />);
    expect(screen.container.queryAll((element) => element.props.style && StyleSheet.flatten(element.props.style)?.aspectRatio === 31 / 20).length).toBeGreaterThan(0);
    // Past the control's 1:2 to 3:1: the tile's own square.
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} imageAspectRatio="1:4" />);
    expect(screen.container.queryAll((element) => element.props.style && StyleSheet.flatten(element.props.style)?.aspectRatio === 1 / 4)).toHaveLength(0);
  });
});

describe("ProductRecommendations01, a 5:7 photo and its ground", () => {
  test("the surface colour behind the photo by default; the PM's shape and colour when set", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownCardShape} />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    await renderTile(<ProductRecommendations01 {...fixtures.ownCardShape} imageAspectRatio="5:7" imageBackgroundColor="#FFFFFF" />);
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ aspectRatio: 5 / 7, backgroundColor: "#FFFFFF" });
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

describe("ProductRecommendations01's View All", () => {
  test("is off by default: the heading on its own, as before", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} onPressViewAll={jest.fn()} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "You May Also Like" })).toHaveStyle({ paddingHorizontal: 16, paddingBottom: 12 });
  });

  test("sits at the heading's right, outlined in ink, named with the heading, and a tap goes to the screen", async () => {
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductRecommendations01 {...fixtures.listingLook} onPressViewAll={onPressViewAll} />);
    const viewAll = screen.getByRole("button", { name: "View All: You May Also Like" });
    const row = screen.getByRole("header", { name: "You May Also Like" }).parent;
    expect(row).toHaveStyle({ flexDirection: "row", paddingHorizontal: 16, paddingBottom: 12 });
    expect(row).toContainElement(viewAll);
    expect(viewAll).toHaveStyle({ marginLeft: "auto", borderWidth: 1, borderRadius: 0, borderColor: colors.onBackground.light });
    expect(screen.getByText("View All")).toHaveStyle({ color: colors.onBackground.light });
    await user.press(viewAll);
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("takes the PM's words, screen-reader words, colours, border, corners and size", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownViewAll} />);
    const viewAll = screen.getByRole("button", { name: "See every product in You May Also Like" });
    expect(viewAll).toHaveStyle({ borderWidth: 2, borderRadius: 12, borderColor: "#9AB3D5" });
    expect(screen.getByText("Shop All")).toHaveStyle({ color: "#2B4C7E", fontSize: 14 });
  });

  test("shows alone at the right with the heading hidden, and not at all when the screen gives it nowhere to go", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.viewAllWithoutHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: You May Also Like" })).toHaveStyle({ marginLeft: "auto" });
    await renderTile(<ProductRecommendations01 {...fixtures.viewAllWithNoAction} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "You May Also Like" })).toHaveStyle({ paddingHorizontal: 16 });
  });

  test("a bad publish: cleared words fall back, a border or corners that aren't numbers keep the defaults, and numbers stop at the slider's ends", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.badNewOptions} />);
    expect(screen.getByRole("button", { name: "View All: You May Also Like" })).toHaveStyle({ borderWidth: 1, borderRadius: 0 });
    await renderTile(<ProductRecommendations01 {...fixtures.newNumbersTooBig} />);
    expect(screen.getByRole("button", { name: "View All: You May Also Like" })).toHaveStyle({ borderWidth: 2, borderRadius: 20 });
    await renderTile(<ProductRecommendations01 {...fixtures.newNumbersTooSmall} />);
    expect(screen.getByRole("button", { name: "View All: You May Also Like" })).toHaveStyle({ borderWidth: 0, borderRadius: 0 });
  });
});

describe("ProductRecommendations01's favourite icon", () => {
  test("is on by default (ENG-944: You May Also Like had none); the PM can turn it off", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} favoriteIds={[products.onSale.id]} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeSelected();
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} showFavorites={false} favoriteIds={[products.onSale.id]} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:star")).not.toBeOnTheScreen();
  });

  test("on each photo's top right, a plain star by default (no circle), saved on a favourite, and a tap passes the product to the screen", async () => {
    const onToggleFavorite = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductRecommendations01 {...fixtures.listingLook} onToggleFavorite={onToggleFavorite} onPressProduct={onPressProduct} />);
    const favorite = screen.getByRole("button", { name: "Remove from favorites" });
    expect(favorite).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(2);
    expect(favorite).toHaveStyle({ position: "absolute", top: 6, right: 6, width: 34, height: 34 });
    // "Plain star" (decided 2026-10-22, Head of Engineering): nothing behind it until a PM gives it a colour.
    expect(StyleSheet.flatten(favorite.props.style).backgroundColor).toBeUndefined();
    expect(screen.getByTestId("icon:star")).toHaveProp("color", colors.primary.light);
    // On a light photo the star that isn't saved is its outline, in the brand colour: it still reads.
    for (const outline of screen.getAllByTestId("icon:star-outline")) expect(outline).toHaveProp("color", colors.primary.light);
    expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(2);
    expect(insideAnotherControl(favorite)).toBe(false);
    await user.press(favorite);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.onSale);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("the PM's fill gives the star its 34pt circle again", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.listingLook} favoriteBackgroundColor="#FFFFFF" onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveStyle({ width: 34, height: 34, borderRadius: 17, backgroundColor: "#FFFFFF" });
  });

  test("takes the PM's icons, screen-reader words and colours", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownFavorites} />);
    expect(screen.getByRole("button", { name: "Take off wishlist" })).toHaveStyle({ backgroundColor: "#FCE4EC" });
    expect(screen.getAllByRole("button", { name: "Save to wishlist" })).toHaveLength(2);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", "#C2185B");
    expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(2);
  });
});

describe("ProductRecommendations01's badges", () => {
  test("are off by default", async () => {
    // Add to Cart off in the badge tests: its button says Sold out too.
    await renderTile(<ProductRecommendations01 products={[products.onSale, products.soldOut]} showQuickAdd={false} />);
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("Sold out on a product that can't be bought and the saving on one on sale, at the photo's top left", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.listingLook} showQuickAdd={false} />);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: colors.onBackground.light });
    expect(soldOut.parent).toHaveStyle({ position: "absolute", top: 6, left: 6, backgroundColor: "#E2E2E2" });
    // $48.00 less $34.99.
    const saving = screen.getByText("Save $13.01");
    expect(saving).toHaveStyle({ color: colors.onPrimary.light });
    expect(saving.parent).toHaveStyle({ backgroundColor: colors.primary.light });
  });

  test("take the PM's words, colours and size", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownBadges} showQuickAdd={false} />);
    expect(screen.getByText("$13.01 off")).toHaveStyle({ color: "#F1F8E9", fontSize: 14 });
    expect(screen.getByText("$13.01 off").parent).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#FAFAFA", fontSize: 14 });
    expect(screen.getByText("Sold out").parent).toHaveStyle({ backgroundColor: "#424242" });
  });

  test("one at most: Sold out wins over the saving", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.soldOutBeatsSaving} showQuickAdd={false} />);
    expect(screen.getByText("Sold out")).toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("a bad publish: an on that isn't true is off, and cleared words fall back", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.badNewOptions} />);
    // "yes" isn't on: no sold-out badge (the Sold out button stays).
    expect(screen.getAllByText("Sold out")).toHaveLength(1);
    expect(screen.getByText("Save $13.01")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });
});

describe("ProductRecommendations01's card options", () => {
  /** What holds a card's name and price. */
  const textOf = (title: string) => screen.getByText(title).parent;

  test("centres the name and the price; left by default, and for anything but centre", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.listingLook} />);
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("$34.99").parent).toHaveStyle({ justifyContent: "center" });
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(screen.getByText("Sage Linen Wrap Top")).not.toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("$34.99").parent).not.toHaveStyle({ justifyContent: "center" });
    await renderTile(<ProductRecommendations01 {...fixtures.badNewOptions} />);
    expect(screen.getByText("Sage Linen Wrap Top")).not.toHaveStyle({ textAlign: "center" });
  });

  test("12 between cards by default, none after the last; the PM's gap, held to 4–24", async () => {
    // What holds a card and the gap after it.
    const gapAfter = (cardName: string) => cardOf(cardName)?.parent;
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(gapAfter("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 12 });
    expect(gapAfter("Mystery Gift Box, $42.99")).not.toHaveStyle({ paddingRight: 12 });
    await renderTile(<ProductRecommendations01 {...fixtures.ownCardLook} />);
    expect(gapAfter("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 20 });
    await renderTile(<ProductRecommendations01 {...fixtures.newNumbersTooBig} />);
    expect(gapAfter("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 24 });
    await renderTile(<ProductRecommendations01 {...fixtures.newNumbersTooSmall} />);
    expect(gapAfter("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 4 });
    await renderTile(<ProductRecommendations01 {...fixtures.badNewOptions} />);
    expect(gapAfter("Sage Linen Wrap Top, $42.99")).toHaveStyle({ paddingRight: 12 });
  });

  test("the card's border in the theme's border colour by default, or the PM's", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderColor: "#E2E2E2" });
    await renderTile(<ProductRecommendations01 {...fixtures.ownCardLook} />);
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ borderColor: "#D7CCC8" });
  });

  test("no room inside the card by default; the PM's goes round the photo and words, and the badge and icon move with the photo", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).not.toHaveStyle({ paddingTop: 6 });
    await renderTile(<ProductRecommendations01 {...fixtures.ownCardLook} />);
    expect(screen.getByRole("button", { name: "Sage Linen Wrap Top, $42.99" })).toHaveStyle({ paddingTop: 6, paddingRight: 4, paddingLeft: 4 });
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ top: 12, right: 10 });
    expect(screen.getByText("Save $13.01").parent).toHaveStyle({ top: 12, left: 10 });
    // The name and price keep their own room inside it.
    expect(textOf("Sage Linen Wrap Top")).toHaveStyle({ paddingTop: 8, paddingLeft: 8 });
  });

  test("draws every card the screen sends (10 at most) by default, or the PM's number, held to 1–10", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.recommendations} />);
    expect(productCards()).toHaveLength(4);
    await renderTile(<ProductRecommendations01 {...fixtures.fewerCards} />);
    expect(productCards()).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Pearl Drop Earrings, $42.99" })).not.toBeOnTheScreen();
    await renderTile(<ProductRecommendations01 {...fixtures.noCardsAsked} />);
    expect(productCards()).toHaveLength(1);
    await renderTile(<ProductRecommendations01 products={Array.from({ length: 12 }, (_, index) => ({ ...products.wrapTop, id: `card-${index}` }))} />);
    expect(productCards()).toHaveLength(10);
    await renderTile(<ProductRecommendations01 {...fixtures.badNewOptions} />);
    expect(productCards()).toHaveLength(3);
  });
});

describe("ProductRecommendations01's Add to Cart style", () => {
  test("outlined by default, as before: a rounded outline in the brand colour with the cart icon; Sold out in grey", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.quickAdd} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      borderWidth: 1,
      borderRadius: 20,
      marginHorizontal: 8,
      borderColor: colors.primary.light,
      backgroundColor: "#FFFFFF",
    });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#707070" });
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
  });

  test("filled: a square plate as wide as the card, words on the brand colour, no icon, and the spinner on the plate", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.filledQuickAdd} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({
      borderWidth: 0,
      borderRadius: 0,
      marginHorizontal: 0,
      marginBottom: 0,
      backgroundColor: colors.primary.light,
    });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ backgroundColor: "#D4D4D4" });
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(spinner).toHaveProp("color", colors.onPrimary.light);
    expect(spinner.parent).toHaveStyle({ borderRadius: 0, backgroundColor: colors.primary.light });
  });

  test("takes the PM's colours for the button and the sold-out button", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.ownQuickAddColors} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderColor: "#3E2723" });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: "#BDBDBD" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#9E9E9E" });
  });

  test("anything but filled (a bad publish) is outlined", async () => {
    await renderTile(<ProductRecommendations01 {...fixtures.badNewOptions} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderRadius: 20, borderWidth: 1 });
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
  });
});

describe("ProductRecommendations01's colours", () => {
  /** The colour each part of the section is drawn in. */
  interface Look {
    heading: string;
    viewAllWords: string;
    viewAllOutline: string;
    card: string;
    cardOutline: string;
    photo: string;
    name: string;
    price: string;
    oldPrice: string;
    favorite: string;
    /** None: a plain star. */
    favoriteCircle: string | undefined;
    soldOutBadge: string;
    soldOutBadgeWords: string;
    saleBadge: string;
    saleBadgeWords: string;
    addToCart: string;
    addToCartWords: string;
    soldOutButton: string;
    soldOutButtonWords: string;
  }

  async function expectEveryPart(props: (typeof fixtures)["everyColourPart"], look: Look) {
    // The badges with Add to Cart off: its button on a sold-out product says Sold out too.
    await renderTile(<ProductRecommendations01 {...props} showQuickAdd={false} />);
    expect(screen.getByRole("header", { name: "You May Also Like" })).toHaveStyle({ color: look.heading });
    expect(screen.getByRole("button", { name: "View All: You May Also Like" })).toHaveStyle({ borderColor: look.viewAllOutline });
    expect(screen.getByText("View All")).toHaveStyle({ color: look.viewAllWords });
    expect(cardOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: look.card, borderColor: look.cardOutline });
    expect(photoOf("Sage Linen Wrap Top, $42.99")).toHaveStyle({ backgroundColor: look.photo });
    expect(screen.getByText("Sage Linen Wrap Top")).toHaveStyle({ color: look.name });
    expect(screen.getAllByText("$42.99")[0]).toHaveStyle({ color: look.price });
    expect(screen.getByText("$48.00")).toHaveStyle({ color: look.oldPrice });
    const favorite = screen.getAllByRole("button", { name: "Add to favorites" })[0];
    expect(StyleSheet.flatten(favorite.props.style).backgroundColor).toBe(look.favoriteCircle);
    expect(favorite.children[0]).toHaveProp("color", look.favorite);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: look.soldOutBadgeWords });
    expect(soldOut.parent).toHaveStyle({ backgroundColor: look.soldOutBadge });
    const saving = screen.getByText("Save $13.01");
    expect(saving).toHaveStyle({ color: look.saleBadgeWords });
    expect(saving.parent).toHaveStyle({ backgroundColor: look.saleBadge });
    // Add to Cart, and the disabled button on the sold-out product.
    await renderTile(<ProductRecommendations01 {...props} showSoldOutBadge={false} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Sage Linen Wrap Top" })).toHaveStyle({ borderColor: look.addToCart });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: look.addToCartWords });
    expect(screen.getByRole("button", { name: "Sold out, Velvet Hair Bow" })).toHaveStyle({ borderColor: look.soldOutButton });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: look.soldOutButtonWords });
  }

  /** The tile's own colours: one of the six where that is the role, else the base's colour written out. */
  const tileOwn: Look = {
    heading: colors.onBackground.light,
    viewAllWords: colors.onBackground.light,
    viewAllOutline: colors.onBackground.light,
    card: "#FFFFFF",
    cardOutline: "#E2E2E2",
    photo: "#F1F1F1",
    name: colors.onBackground.light,
    price: colors.onBackground.light,
    oldPrice: "#707070",
    favorite: colors.primary.light,
    favoriteCircle: undefined,
    soldOutBadge: "#E2E2E2",
    soldOutBadgeWords: colors.onBackground.light,
    saleBadge: colors.primary.light,
    saleBadgeWords: colors.onPrimary.light,
    addToCart: colors.primary.light,
    addToCartWords: colors.primary.light,
    soldOutButton: "#D4D4D4",
    soldOutButtonWords: "#707070",
  };

  test("by default every part is drawn in the tile's own colours", async () => {
    await expectEveryPart(fixtures.everyColourPart, tileOwn);
  });

  test("the PM's colours can be the theme's six", async () => {
    await expectEveryPart(fixtures.themeColours, {
      heading: colors.background.light,
      viewAllWords: colors.background.light,
      viewAllOutline: colors.onPrimary.light,
      card: colors.primary.light,
      cardOutline: colors.accent.light,
      photo: colors.onBackground.light,
      name: colors.onPrimary.light,
      price: colors.onAccent.light,
      oldPrice: colors.background.light,
      favorite: colors.onPrimary.light,
      favoriteCircle: colors.accent.light,
      soldOutBadge: colors.primary.light,
      soldOutBadgeWords: colors.onPrimary.light,
      saleBadge: colors.background.light,
      saleBadgeWords: colors.onBackground.light,
      addToCart: colors.background.light,
      addToCartWords: colors.background.light,
      soldOutButton: colors.primary.light,
      soldOutButtonWords: colors.onPrimary.light,
    });
  });

  test("a bad publish of a colour draws the tile's own: hexes cut short or of no colour, words, blanks, a number, a name cut short", async () => {
    await expectEveryPart(fixtures.badColours, tileOwn);
  });
});

/**
 * fleet-lift-2 story 15 (Ob `fbd1b95`): one strip at most per card, in the order sold out, low stock, sale, then the
 * tag strips (promo, Final Sale, New). The words are the test's own sentinels, never the tile's defaults (rules 12, 14):
 * a strip is found by the sentinel of the prop that chose it.
 */
describe("ProductRecommendations01's tag strips (fleet-lift-2 story 15)", () => {
  const sentinels = {
    lowStockThreshold: 5,
    lowStockBadgeLabel: "STRIP-LOW",
    showSaleBadge: true,
    saleBadgeLabel: "STRIP-SALE {amount}",
    promoTag: "tag-promo",
    promoBadgeLabel: "STRIP-PROMO",
    finalSaleTag: "tag-final",
    finalSaleBadgeLabel: "STRIP-FINAL",
    newTag: "tag-new",
    newBadgeLabel: "STRIP-NEW",
  };
  const everyTag = ["tag-promo", "tag-final", "tag-new"];
  const stripShown = () => screen.queryAllByText(/^STRIP-/).map((strip) => strip.props.children);
  const shownFor = async (product: (typeof products)[keyof typeof products], props: Partial<typeof sentinels> & { showSoldOutBadge?: boolean; soldOutLabel?: string } = sentinels) => {
    await renderTile(<ProductRecommendations01 products={[product]} showQuickAdd={false} {...props} />);
    return stripShown();
  };

  test("one strip per card, in order: low stock, then sale, then promo, Final Sale and New", async () => {
    // Low stock (5 left, at the threshold) beats the sale and every tag.
    expect(await shownFor({ ...products.onSale, totalInventory: 5, tags: everyTag })).toEqual(["STRIP-LOW"]);
    // Past the threshold, the sale beats the tags.
    expect(await shownFor({ ...products.onSale, totalInventory: 50, tags: everyTag })).toHaveLength(1);
    expect(screen.getByText(/^STRIP-SALE /)).toBeOnTheScreen();
    // Not on sale: promo, then Final Sale, then New.
    expect(await shownFor({ ...products.wrapTop, totalInventory: 50, tags: everyTag })).toEqual(["STRIP-PROMO"]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 50, tags: ["tag-new", "tag-final"] })).toEqual(["STRIP-FINAL"]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 50, tags: ["tag-new"] })).toEqual(["STRIP-NEW"]);
  });

  test("the low-stock strip shows at or under the threshold, never on a product with none left, and not at all with it unset or 0", async () => {
    const lowOnly = { lowStockThreshold: 5, lowStockBadgeLabel: "STRIP-LOW" };
    expect(await shownFor({ ...products.wrapTop, totalInventory: 5 }, lowOnly)).toEqual(["STRIP-LOW"]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 1 }, lowOnly)).toEqual(["STRIP-LOW"]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 6 }, lowOnly)).toEqual([]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 0 }, lowOnly)).toEqual([]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 1 }, { lowStockBadgeLabel: "STRIP-LOW" })).toEqual([]);
    expect(await shownFor({ ...products.wrapTop, totalInventory: 1 }, { ...lowOnly, lowStockThreshold: 0 })).toEqual([]);
  });

  test("sold out beats the low-stock, sale and tag strips: a product that can't be bought shows only the sold-out strip", async () => {
    const soldOutOnly = { ...sentinels, showSoldOutBadge: true, soldOutLabel: "STRIP-SOLD" };
    const gone = { ...products.onSale, availableForSale: false, totalInventory: 3, tags: everyTag };
    expect(await shownFor(gone, soldOutOnly)).toEqual(["STRIP-SOLD"]);
  });

  test("a tag strip needs its tag set: with the words alone, a tagged product shows none", async () => {
    const wordsOnly = { promoBadgeLabel: "STRIP-PROMO", finalSaleBadgeLabel: "STRIP-FINAL", newBadgeLabel: "STRIP-NEW" };
    expect(await shownFor({ ...products.wrapTop, tags: everyTag }, wordsOnly)).toEqual([]);
  });

  test("a merchant can pick the strip: the Live Layer's badgeStyle field offers chip and strip", () => {
    const fields: { prop?: string; options?: { value: string }[] }[] = [];
    const visit = (node: unknown) => {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node && typeof node === "object") {
        const field = node as { prop?: string; options?: { value: string }[] };
        if (field.prop === "badgeStyle" && Array.isArray(field.options)) fields.push(field);
        Object.values(node).forEach(visit);
      }
    };
    visit(meta);
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) expect(field.options?.map((option) => option.value)).toEqual(expect.arrayContaining(["chip", "strip"]));
  });
});
