import { Dimensions, StyleSheet } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent, within } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import RecentlyViewed01 from "./index";

const { colors } = THEME;

afterEach(() => {
  jest.clearAllMocks();
});

/** A card is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** The photo at the top of a card, found by the card's label. */
const photoOf = (cardName: string) => screen.getByRole("button", { name: cardName }).children[0];

/** The card's frame (its width, corners and border), around its link and its buttons. */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;

/** What holds a card in the row: the card and the gap after it. */
const holderOf = (cardName: string) => cardOf(cardName)?.parent;

/** What holds a card's name and price. */
const wordsOf = (title: string) => screen.getByText(title).parent;

/** The product cards on screen (each card's link is named by its title and price). */
const productCards = () => screen.queryAllByRole("button", { name: /, \$\d/ });

describe("RecentlyViewed01", () => {
  test("the old Recently Viewed Items look: the heading at the left, then five small cards across, a card per product", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.default} />);
    const heading = screen.getByRole("header", { name: "Recently Viewed" });
    expect(heading).toHaveStyle({ paddingHorizontal: 16, paddingBottom: 12, fontSize: 15, fontWeight: "500", color: colors.onBackground.light });
    expect(heading).not.toHaveStyle({ textAlign: "center" });
    expect(productCards()).toHaveLength(5);
    expect(screen.getByRole("button", { name: "Satin Wrap Midi Dress, $100.00" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Blue Poplin Shirt Dress, $100.00" })).toBeOnTheScreen();
    // 0.17 of the screen, 8 apart, none after the last; no border, square corners, the page's colour.
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: cardWidthAt(0.17), borderWidth: 0, borderRadius: 0, backgroundColor: "#FFFFFF" });
    expect(holderOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ paddingRight: 8 });
    expect(holderOf("Linen Shift Dress, $100.00")).not.toHaveStyle({ paddingRight: 8 });
    // A tall photo on the grey ground, the name and price under it in line with its left edge.
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: "100%", aspectRatio: 5 / 7, backgroundColor: "#F1F1F1" });
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/product-21_660x.jpg" });
    expect(wordsOf("Satin Wrap Midi Dress")).toHaveStyle({ paddingTop: 8, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, gap: 2 });
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveStyle({ fontSize: 12, fontWeight: "500", color: colors.onBackground.light });
    expect(screen.getAllByText("$100.00")[0]).toHaveStyle({ fontSize: 12, fontWeight: "400", color: colors.onBackground.light });
    // 24 above the section.
    expect(drawnByTile()[0]).toHaveStyle({ marginTop: 24 });
  });

  test("a tap on a card opens that product", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RecentlyViewed01 {...fixtures.default} onPressProduct={onPressProduct} />);
    await user.press(screen.getByRole("button", { name: "Red Mini Slip Dress, $80.00" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.slipDress);
  });

  test("a sold-out product is a card like any other: it opens, and only its Add to Cart is greyed out", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.default} />);
    expect(screen.getByRole("button", { name: "Blue Poplin Shirt Dress, $100.00" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" })).toBeDisabled();
    await renderTile(<RecentlyViewed01 {...fixtures.default} showQuickAdd={false} />);
    expect(screen.getByRole("button", { name: "Blue Poplin Shirt Dress, $100.00" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Add to Cart|Sold out/ })).not.toBeOnTheScreen();
  });

  test("strikes the compare-at price through on a product that's on sale; the PM can hide it, or the price", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.default} />);
    expect(screen.getByText("$80.00")).toBeOnTheScreen();
    expect(screen.getAllByText("$100.00")).toHaveLength(5);
    expect(screen.getAllByText("$100.00")[1]).toHaveStyle({ textDecorationLine: "line-through", color: "#707070" });
    await renderTile(<RecentlyViewed01 {...fixtures.compareAtHidden} />);
    expect(screen.getAllByText("$100.00")).toHaveLength(4);
    await renderTile(<RecentlyViewed01 {...fixtures.priceHidden} />);
    expect(screen.queryByText(/\$/)).not.toBeOnTheScreen();
    // The card's screen-reader name keeps the price.
    expect(screen.getByRole("button", { name: "Red Mini Slip Dress, $80.00" })).toBeOnTheScreen();
  });

  test("the compare-at price in the PM's colour; unset, muted as before (§6.2 rule 17)", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.default} {...fixtures.ownTextColors} />);
    expect(screen.getAllByText("$100.00")[1]).toHaveStyle({ textDecorationLine: "line-through", color: "#101010" });
    await renderTile(<RecentlyViewed01 {...fixtures.default} />);
    expect(screen.getAllByText("$100.00")[1]).toHaveStyle({ color: "#707070" });
  });

  test("draws the product's first image when it has no featured one, and the grey shape with neither", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.photoFallbacks} />);
    expect(photoOf("Pleated Midi Skirt, $64.50")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/skirt-front_660x.jpg" });
    expect(photoOf("Mystery Gift Box, $42.99")).not.toHaveProp("source");
    expect(photoOf("Mystery Gift Box, $42.99")).toHaveStyle({ aspectRatio: 5 / 7, backgroundColor: "#F1F1F1" });
  });
});

describe("RecentlyViewed01's heading", () => {
  test("shows the PM's own, none when hidden, and never an empty one", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.ownHeading} />);
    expect(screen.getByRole("header", { name: "Still Thinking It Over?" })).toBeOnTheScreen();
    await renderTile(<RecentlyViewed01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(5);
    await renderTile(<RecentlyViewed01 {...fixtures.headingCleared} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(5);
  });

  test("centred, in the PM's colour and size", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.headingCentred} />);
    expect(screen.getByRole("header", { name: "Recently Viewed" })).toHaveStyle({ textAlign: "center", color: "#5D4037", fontSize: 18 });
  });
});

describe("RecentlyViewed01 with nothing to show", () => {
  test("renders nothing, so leaves no gap, when this phone has viewed nothing", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.nothingViewed} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM hides it, even while it loads", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<RecentlyViewed01 {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("RecentlyViewed01 while loading", () => {
  test("shows the heading and a spinner in the brand colour, named for screen readers; no cards", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Recently Viewed" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading recently viewed products" })).toHaveProp("color", colors.primary.light);
    expect(productCards()).toHaveLength(0);
  });

  test("the spinner takes the PM's screen-reader words, and an emptied one falls back", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Fetching what you viewed" })).toBeOnTheScreen();
    await renderTile(<RecentlyViewed01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading recently viewed products" })).toBeOnTheScreen();
  });

  test("a refresh keeps the cards already shown, with no spinner", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.loadingWithProducts} />);
    expect(productCards()).toHaveLength(5);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
  });
});

describe("RecentlyViewed01's number of products", () => {
  test("8 by default, the PM's number, held to 2–12, and 8 for a number that isn't one", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.manyProducts} />);
    expect(productCards()).toHaveLength(8);
    expect(screen.queryByRole("button", { name: "Cotton Tee No. 9, $42.99" })).not.toBeOnTheScreen();
    await renderTile(<RecentlyViewed01 {...fixtures.fewerProducts} />);
    expect(productCards()).toHaveLength(3);
    await renderTile(<RecentlyViewed01 {...fixtures.mostProducts} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<RecentlyViewed01 {...fixtures.productCountTooBig} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<RecentlyViewed01 {...fixtures.productCountTooSmall} />);
    expect(productCards()).toHaveLength(2);
    await renderTile(<RecentlyViewed01 {...fixtures.badProductCount} />);
    expect(productCards()).toHaveLength(8);
  });
});

describe("RecentlyViewed01's Add to Cart (Quick Add)", () => {
  test("is on by default, a + on each photo; with the PM's Show Add to Cart off, none, and the cards keep their own height", async () => {
    // On every product card (§6.2 rule 15, 2026-10-22); what a tap does is the app's Quick Add setting.
    await renderTile(<RecentlyViewed01 {...fixtures.default} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toBeEnabled();
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).not.toHaveStyle({ flexGrow: 1 });
    await renderTile(<RecentlyViewed01 {...fixtures.default} showQuickAdd={false} />);
    expect(screen.queryByTestId("icon:add")).not.toBeOnTheScreen();
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).not.toHaveStyle({ flexGrow: 1 });
  });

  test("a + on the photo by default: a 32pt circle at its bottom right, named with its product; a tap passes the product to the screen", async () => {
    const onQuickAdd = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RecentlyViewed01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
    const plus = screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" });
    expect(plus).toHaveStyle({ position: "absolute", right: 8, bottom: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary.light });
    expect(screen.getAllByTestId("icon:add")[0]).toHaveProp("color", colors.onPrimary.light);
    // The layer it sits on is the photo's size and place.
    expect(plus.parent).toHaveStyle({ position: "absolute", top: 0, left: 0, right: 0, aspectRatio: 5 / 7 });
    expect(insideAnotherControl(plus)).toBe(false);
    expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).not.toHaveStyle({ flexGrow: 1 });
    await user.press(plus);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapDress);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("greyed and disabled on a product that can't be bought", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RecentlyViewed01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
    const soldOut = screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" });
    expect(soldOut).toBeDisabled();
    expect(soldOut).toHaveStyle({ backgroundColor: "#D4D4D4" });
    await user.press(soldOut);
    expect(onQuickAdd).not.toHaveBeenCalled();
  });

  test("a spinner in the circle while its product is being added, and no second tap", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddAdding} />);
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(spinner.parent).toHaveStyle({ width: 32, height: 32, backgroundColor: colors.primary.light });
    expect(screen.queryByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Cart, Red Mini Slip Dress" })).toBeEnabled();
    expect(insideAnotherControl(spinner)).toBe(false);
  });

  test("outlined: a rounded outline in the brand colour with the cart icon, at the card's foot, every card the row's height", async () => {
    const onQuickAdd = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddOutlined} onQuickAdd={onQuickAdd} />);
    const button = screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" });
    expect(button).toHaveStyle({ height: 40, marginTop: "auto", borderWidth: 1, borderRadius: 20, borderColor: colors.primary.light, backgroundColor: "#FFFFFF" });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: colors.primary.light });
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ flexGrow: 1 });
    expect(insideAnotherControl(button)).toBe(false);
    expect(screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" })).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#707070" });
    await user.press(button);
    expect(onQuickAdd).toHaveBeenCalledWith(products.wrapDress);
  });

  test("outlined, while adding: the spinner in the outline", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddOutlinedAdding} />);
    expect(screen.getByRole("progressbar", { name: "Adding to cart" }).parent).toHaveStyle({ borderRadius: 20, borderColor: colors.primary.light });
  });

  test("filled: a square plate across the card, words on the brand colour, no icon, and the spinner on the plate", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddFilled} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toHaveStyle({
      borderWidth: 0,
      borderRadius: 0,
      marginLeft: 0,
      marginRight: 0,
      marginBottom: 0,
      backgroundColor: colors.primary.light,
    });
    expect(screen.getByText("Add to Cart")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
    expect(spinner).toHaveProp("color", colors.onPrimary.light);
    expect(spinner.parent).toHaveStyle({ borderRadius: 0, backgroundColor: colors.primary.light });
  });

  test("filled inside the card's spacing: the plate lines up with the photo, and so does the +'s layer", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddFilledInsideCardSpacing} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toHaveStyle({ marginLeft: 10, marginRight: 10, marginBottom: 10 });
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddFilledInsideCardSpacing} quickAddButton="plusOnPhoto" />);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" }).parent).toHaveStyle({ top: 10, left: 10, right: 10 });
  });

  test("the PM's words replace the button's, the spinner's and the screen-reader template's; emptied ones fall back", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddRelabelled} />);
    expect(screen.getByRole("button", { name: "Satin Wrap Midi Dress: Grab It" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Blue Poplin Shirt Dress: All Gone" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
    await renderTile(<RecentlyViewed01 {...fixtures.quickAddLabelsCleared} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" })).toBeDisabled();
    expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
  });

  test("the outline's icon is the PM's, and the cart for a name the set doesn't have", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.ownCartIcon} />);
    expect(screen.getAllByTestId("icon:bag-outline")).toHaveLength(3);
    await renderTile(<RecentlyViewed01 {...fixtures.unknownCartIcon} />);
    expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(3);
  });

  test("takes the PM's colours for the button and the sold-out button", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.ownQuickAddColors} />);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toHaveStyle({ borderColor: "#3E2723" });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" })).toHaveStyle({ borderColor: "#BDBDBD" });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: "#9E9E9E" });
  });
});

describe("RecentlyViewed01's favourite icon", () => {
  test("is off by default", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.default} favoriteIds={[products.slipDress.id]} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });

  test("on each photo's top right, a plain star by default (no circle), saved on a favourite, and a tap passes the product to the screen", async () => {
    const onToggleFavorite = jest.fn();
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RecentlyViewed01 {...fixtures.favorites} onToggleFavorite={onToggleFavorite} onPressProduct={onPressProduct} />);
    const favorite = screen.getByRole("button", { name: "Remove from favorites" });
    expect(favorite).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(2);
    expect(favorite).toHaveStyle({ position: "absolute", top: 6, right: 6, width: 34, height: 34 });
    // "Plain star" (decided 2026-10-22, Head of Engineering): nothing behind it until a PM gives it a colour.
    expect(StyleSheet.flatten(favorite.props.style).backgroundColor).toBeUndefined();
    expect(screen.getByTestId("icon:star")).toHaveProp("color", colors.primary.light);
    // On a light photo the star that isn't saved is its outline, in the brand colour: it still reads.
    for (const outline of screen.getAllByTestId("icon:star-outline")) expect(outline).toHaveProp("color", colors.primary.light);
    expect(insideAnotherControl(favorite)).toBe(false);
    await user.press(favorite);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.slipDress);
    expect(onPressProduct).not.toHaveBeenCalled();
  });

  test("the PM's fill gives the star its 34pt circle again", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.favorites} favoriteBackgroundColor="#FFFFFF" onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toHaveStyle({ width: 34, height: 34, borderRadius: 17, backgroundColor: "#FFFFFF" });
  });

  test("takes the PM's icons, screen-reader words and colours", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.ownFavorites} />);
    expect(screen.getByRole("button", { name: "Take off wishlist" })).toHaveStyle({ backgroundColor: "#FCE4EC" });
    expect(screen.getAllByRole("button", { name: "Save to wishlist" })).toHaveLength(2);
    expect(screen.getByTestId("icon:heart")).toHaveProp("color", "#C2185B");
    expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(2);
  });
});

describe("RecentlyViewed01's cards", () => {
  test("take the PM's width, gap, photo shape and fit, border, corners, colours, room and type", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.ownCardLook} />);
    const name = "Satin Wrap Midi Dress, $100.00";
    expect(cardOf(name)).toHaveStyle({ width: cardWidthAt(0.3), borderWidth: 1, borderRadius: 12, borderColor: "#D7CCC8", backgroundColor: "#FFF8F0" });
    expect(holderOf(name)).toHaveStyle({ paddingRight: 16 });
    expect(photoOf(name)).toHaveStyle({ aspectRatio: 1, backgroundColor: "#FAFAFA" });
    expect(photoOf(name)).toHaveProp("resizeMode", "contain");
    expect(screen.getByRole("button", { name })).toHaveStyle({ paddingTop: 6, paddingRight: 4, paddingLeft: 4 });
    // The PM's room round the words, side by side over the tile's own.
    expect(wordsOf("Satin Wrap Midi Dress")).toHaveStyle({ paddingTop: 10, paddingRight: 0, paddingBottom: 6, paddingLeft: 6, gap: 6 });
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveStyle({ textAlign: "center", color: "#3E2723", fontSize: 14, fontWeight: "700" });
    expect(screen.getByText("$80.00").parent).toHaveStyle({ justifyContent: "center" });
    expect(screen.getByText("$80.00")).toHaveStyle({ color: "#6D4C41", fontSize: 13 });
    // The favourite icon moves with the photo.
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).toHaveStyle({ top: 12, right: 10 });
  });

  test("round photos: a circle is a square photo, fully round, whatever the Image Shape; an oval keeps the shape", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.circleFromPortraitShape} />);
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ aspectRatio: 1, borderRadius: 9999, overflow: "hidden" });
    await renderTile(<RecentlyViewed01 {...fixtures.ovalPhotos} />);
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 9999 });
    await renderTile(<RecentlyViewed01 {...fixtures.default} />);
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).not.toHaveStyle({ borderRadius: 9999 });
  });
});

describe("RecentlyViewed01's looks, from values only", () => {
  test("bordered cards: wider, rounded, 3:4 photos, a heart and an outlined Add to Cart", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.borderedCards} />);
    expect(screen.getByRole("header", { name: "You Recently Viewed" })).toBeOnTheScreen();
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: cardWidthAt(0.4), borderWidth: 1, borderRadius: 8 });
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(4);
    expect(screen.getAllByText("Add to Cart")).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" })).toBeDisabled();
  });

  test("round photos: circles with the name centred under them, the heading centred, no price", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.roundPhotos} />);
    expect(screen.getByRole("header", { name: "Recently Viewed" })).toHaveStyle({ textAlign: "center" });
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ aspectRatio: 1, borderRadius: 9999 });
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: cardWidthAt(0.24) });
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveStyle({ textAlign: "center" });
    expect(screen.queryByText(/\$/)).not.toBeOnTheScreen();
  });
});

describe("RecentlyViewed01 on a bad publish", () => {
  test("words in the number and choice fields keep the defaults; bad spacing sides keep the tile's own", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.badLiveLayerValues} />);
    expect(productCards()).toHaveLength(5);
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: cardWidthAt(0.17), borderRadius: 0 });
    expect(holderOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ paddingRight: 8 });
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ aspectRatio: 5 / 7 });
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveProp("numberOfLines", 2);
    expect(wordsOf("Satin Wrap Midi Dress")).toHaveStyle({ paddingTop: 8, paddingLeft: 0, paddingBottom: 6, gap: 2 });
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ marginTop: 24, marginBottom: 8 });
    expect(tileRoot).not.toHaveStyle({ paddingLeft: -4 });
  });

  test("numbers stop at each slider's ends", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.numbersTooBig} />);
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: cardWidthAt(0.6), borderRadius: 16 });
    expect(holderOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ paddingRight: 24 });
    expect(wordsOf("Satin Wrap Midi Dress")).toHaveStyle({ gap: 12 });
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveProp("numberOfLines", 3);
    await renderTile(<RecentlyViewed01 {...fixtures.numbersTooSmall} />);
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ width: cardWidthAt(0.15), borderRadius: 0 });
    expect(holderOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ paddingRight: 4 });
    expect(wordsOf("Satin Wrap Midi Dress")).toHaveStyle({ gap: 0 });
  });

  test("choices off the list and switches that aren't on or off keep today's look", async () => {
    await renderTile(<RecentlyViewed01 {...fixtures.badOptions} />);
    // The heading was a number: none.
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    // "ghost" is the + on the photo; "yes" isn't on; "no" isn't off.
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toHaveStyle({ width: 32, height: 32 });
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ borderWidth: 0 });
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.getByText("$80.00")).toBeOnTheScreen();
    expect(screen.getByText("Satin Wrap Midi Dress")).not.toHaveStyle({ textAlign: "center" });
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveProp("resizeMode", "cover");
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).not.toHaveStyle({ borderRadius: 9999 });
  });
});

describe("RecentlyViewed01's colours", () => {
  /** The colour each part of the section is drawn in. */
  interface Look {
    heading: string;
    card: string;
    cardOutline: string;
    photo: string;
    name: string;
    price: string;
    oldPrice: string;
    favorite: string;
    /** None: a plain star. */
    favoriteCircle: string | undefined;
    addToCart: string;
    addToCartWords: string;
    soldOutButton: string;
    soldOutButtonWords: string;
  }

  async function expectEveryPart(props: (typeof fixtures)["everyColourPart"], look: Look) {
    await renderTile(<RecentlyViewed01 {...props} />);
    expect(screen.getByRole("header", { name: "Recently Viewed" })).toHaveStyle({ color: look.heading });
    expect(cardOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ backgroundColor: look.card, borderColor: look.cardOutline });
    expect(photoOf("Satin Wrap Midi Dress, $100.00")).toHaveStyle({ backgroundColor: look.photo });
    expect(screen.getByText("Satin Wrap Midi Dress")).toHaveStyle({ color: look.name });
    expect(screen.getAllByText("$100.00")[0]).toHaveStyle({ color: look.price });
    // The slip dress's $100.00 struck through beside its $80.00.
    expect(screen.getByText("$80.00").parent).toContainElement(screen.getAllByText("$100.00")[1]);
    expect(screen.getAllByText("$100.00")[1]).toHaveStyle({ color: look.oldPrice });
    const favorite = screen.getAllByRole("button", { name: "Add to favorites" })[0];
    expect(StyleSheet.flatten(favorite.props.style).backgroundColor).toBe(look.favoriteCircle);
    expect(within(favorite).getByTestId("icon:star-outline")).toHaveProp("color", look.favorite);
    expect(screen.getByRole("button", { name: "Add to Cart, Satin Wrap Midi Dress" })).toHaveStyle({ borderColor: look.addToCart });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: look.addToCartWords });
    expect(screen.getByRole("button", { name: "Sold out, Blue Poplin Shirt Dress" })).toHaveStyle({ borderColor: look.soldOutButton });
    expect(screen.getByText("Sold out")).toHaveStyle({ color: look.soldOutButtonWords });
  }

  /** The tile's own colours: one of the six where that is the role, else the base's colour written out. */
  const tileOwn: Look = {
    heading: colors.onBackground.light,
    card: "#FFFFFF",
    cardOutline: "#E2E2E2",
    photo: "#F1F1F1",
    name: colors.onBackground.light,
    price: colors.onBackground.light,
    oldPrice: "#707070",
    favorite: colors.primary.light,
    favoriteCircle: undefined,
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
      card: colors.primary.light,
      cardOutline: colors.accent.light,
      photo: colors.onBackground.light,
      name: colors.onPrimary.light,
      price: colors.onAccent.light,
      oldPrice: colors.background.light,
      favorite: colors.onPrimary.light,
      favoriteCircle: colors.accent.light,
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
