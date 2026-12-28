import { Dimensions } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import RepeatOrders01 from "./index";

const { colors } = THEME;

afterEach(() => {
  jest.clearAllMocks();
});

/** A card is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** The photo at the top of a card, found by the card's label. */
const photoOf = (cardName: string) => screen.getByRole("button", { name: cardName }).children[0];

/** The card's frame (its width, corners and border), around its link and its Buy Again. */
const cardOf = (cardName: string) => screen.getByRole("button", { name: cardName }).parent;

/** What holds a card in the row: the card and the gap after it. */
const holderOf = (cardName: string) => cardOf(cardName)?.parent;

/** What holds a card's name and price. */
const wordsOf = (title: string) => screen.getByText(title).parent;

/** The product cards on screen (each card's link is named by its title and price). */
const productCards = () => screen.queryAllByRole("button", { name: /, \$\d/ });

/** The Buy Again buttons on screen. */
const buyAgainButtons = () => screen.queryAllByRole("button", { name: /^Buy Again, / });

const ESSENCE = "Vegan Blackberry Complex Cream Essence, $29.50";

describe("RepeatOrders01", () => {
  test("the old Repeat Orders look: the heading centred in capitals over bordered cards, each with Buy Again at its foot", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.default} />);
    const heading = screen.getByRole("header", { name: "Your Trusted Picks" });
    expect(heading).toHaveStyle({ textAlign: "center", textTransform: "uppercase", fontSize: 16, fontWeight: "700", paddingHorizontal: 16, paddingBottom: 16, color: colors.onBackground.light });
    expect(productCards()).toHaveLength(5);
    expect(buyAgainButtons()).toHaveLength(5);
    // Half the screen, 16 apart, none after the last; a border, slightly round corners.
    expect(cardOf(ESSENCE)).toHaveStyle({ width: cardWidthAt(0.5), borderWidth: 1, borderRadius: 6, borderColor: "#E2E2E2", backgroundColor: "#FFFFFF", flexGrow: 1 });
    expect(holderOf(ESSENCE)).toHaveStyle({ paddingRight: 16 });
    expect(holderOf("Green Tea Seed Hydrating Mist, $18.00")).not.toHaveStyle({ paddingRight: 16 });
    // 10 round the photo and words; a square photo on the grey ground.
    expect(screen.getByRole("button", { name: ESSENCE })).toHaveStyle({ paddingTop: 10, paddingRight: 10, paddingBottom: 10, paddingLeft: 10 });
    expect(photoOf(ESSENCE)).toHaveStyle({ width: "100%", aspectRatio: 1, backgroundColor: "#F1F1F1" });
    expect(photoOf(ESSENCE)).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/product-31_660x.jpg" });
    expect(wordsOf("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ paddingTop: 8, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, gap: 4 });
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ fontSize: 14, fontWeight: "400", color: colors.onBackground.light });
    expect(screen.getByText("$29.50")).toHaveStyle({ fontSize: 15, fontWeight: "700", color: colors.onBackground.light });
    expect(screen.getByText("$35.40")).toHaveStyle({ fontSize: 13, textDecorationLine: "line-through", color: "#707070" });
    // Buy Again: an ink plate as wide as the photo, at the card's foot, so a row's buttons line up.
    const buyAgain = screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" });
    expect(buyAgain).toHaveStyle({ height: 40, marginTop: "auto", marginLeft: 10, marginRight: 10, marginBottom: 10, borderRadius: 4, borderWidth: 0, backgroundColor: colors.onBackground.light });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: colors.onPrimary.light, fontSize: 14, fontWeight: "500" });
    expect(insideAnotherControl(buyAgain)).toBe(false);
    expect(drawnByTile()[0]).toHaveStyle({ marginTop: 24 });
  });

  test("a tap on a card, or on its Buy Again, opens that product's page", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RepeatOrders01 {...fixtures.default} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("button", { name: "Buy Again, Reviving Rose Infusion Cream Cleanser" }));
    expect(onOpenProduct).toHaveBeenCalledWith(products.cleanser);
    await user.press(screen.getByRole("button", { name: ESSENCE }));
    expect(onOpenProduct).toHaveBeenLastCalledWith(products.essence);
    expect(onOpenProduct).toHaveBeenCalledTimes(2);
  });

  test("a sold-out product's Buy Again still opens its page", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<RepeatOrders01 {...fixtures.default} onOpenProduct={onOpenProduct} />);
    const buyAgain = screen.getByRole("button", { name: "Buy Again, Green Tea Seed Hydrating Mist" });
    expect(buyAgain).toBeEnabled();
    await user.press(buyAgain);
    expect(onOpenProduct).toHaveBeenCalledWith(products.mist);
  });

  test("has no Add to Cart and no favourite: Buy Again is the card's one button", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.default} />);
    expect(screen.queryByRole("button", { name: /Add to Cart|Sold out|favorites/ })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(10);
  });

  test("Buy Again is in the brand colour unless the PM sets one", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.headingHidden} />);
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("strikes nothing through when the PM hides the compare-at price, and hides the price on the PM's word", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.compareAtHidden} />);
    expect(screen.getByText("$29.50")).toBeOnTheScreen();
    expect(screen.queryByText("$35.40")).not.toBeOnTheScreen();
    await renderTile(<RepeatOrders01 {...fixtures.priceHidden} />);
    expect(screen.queryByText(/\$/)).not.toBeOnTheScreen();
    // The card's screen-reader name keeps the price.
    expect(screen.getByRole("button", { name: ESSENCE })).toBeOnTheScreen();
  });

  test("the compare-at price in the PM's colour; unset, muted as before (§6.2 rule 17)", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.default} {...fixtures.ownTextColors} />);
    expect(screen.getByText("$35.40")).toHaveStyle({ textDecorationLine: "line-through", color: "#101010" });
    await renderTile(<RepeatOrders01 {...fixtures.default} />);
    expect(screen.getByText("$35.40")).toHaveStyle({ color: "#707070" });
  });

  test("draws the product's first image when it has no featured one, and the grey square with neither", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.photoFallbacks} />);
    expect(photoOf("Bamboo Face Cloth, $9.00")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/cloth-front_660x.jpg" });
    expect(photoOf("Mystery Gift Box, $42.99")).not.toHaveProp("source");
    expect(photoOf("Mystery Gift Box, $42.99")).toHaveStyle({ aspectRatio: 1, backgroundColor: "#F1F1F1" });
  });
});

describe("RepeatOrders01's heading", () => {
  test("shows the PM's own, none when hidden, and never an empty one", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.ownHeading} />);
    expect(screen.getByRole("header", { name: "Running Low?" })).toBeOnTheScreen();
    await renderTile(<RepeatOrders01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(5);
    await renderTile(<RepeatOrders01 {...fixtures.headingCleared} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(5);
  });

  test("at the left, in the PM's colour and size", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.headingAtLeft} />);
    const heading = screen.getByRole("header", { name: "Your Trusted Picks" });
    expect(heading).not.toHaveStyle({ textAlign: "center" });
    expect(heading).toHaveStyle({ color: "#2E7D32", fontSize: 20 });
  });
});

describe("RepeatOrders01 with nothing to show", () => {
  test("renders nothing, so leaves no gap, when the shopper is signed out or has no orders", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.noPastOrders} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM hides it, even while it loads", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<RepeatOrders01 {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("RepeatOrders01 while loading", () => {
  test("shows the heading and a spinner in the brand colour, named for screen readers; no cards", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Your Trusted Picks" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading products from your orders" })).toHaveProp("color", colors.primary.light);
    expect(productCards()).toHaveLength(0);
  });

  test("the spinner takes the PM's screen-reader words, and an emptied one falls back", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding your favourites" })).toBeOnTheScreen();
    await renderTile(<RepeatOrders01 {...fixtures.loadingLabelCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading products from your orders" })).toBeOnTheScreen();
  });

  test("a refresh keeps the cards already shown, with no spinner", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.loadingWithProducts} />);
    expect(productCards()).toHaveLength(5);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
  });
});

describe("RepeatOrders01's number of products", () => {
  test("8 by default, the PM's number, held to 2–12, and 8 for a number that isn't one", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.manyProducts} />);
    expect(productCards()).toHaveLength(8);
    expect(screen.queryByRole("button", { name: "Sheet Mask No. 9, $4.50" })).not.toBeOnTheScreen();
    await renderTile(<RepeatOrders01 {...fixtures.fewerProducts} />);
    expect(productCards()).toHaveLength(3);
    await renderTile(<RepeatOrders01 {...fixtures.mostProducts} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<RepeatOrders01 {...fixtures.productCountTooBig} />);
    expect(productCards()).toHaveLength(12);
    await renderTile(<RepeatOrders01 {...fixtures.productCountTooSmall} />);
    expect(productCards()).toHaveLength(2);
    await renderTile(<RepeatOrders01 {...fixtures.badProductCount} />);
    expect(productCards()).toHaveLength(8);
  });
});

describe("RepeatOrders01's Buy Again", () => {
  test("the PM's words and screen-reader template; emptied ones fall back", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.buyAgainRelabelled} />);
    expect(screen.getAllByText("Reorder")).toHaveLength(5);
    expect(screen.getByRole("button", { name: "Order Vegan Blackberry Complex Cream Essence again" })).toBeOnTheScreen();
    await renderTile(<RepeatOrders01 {...fixtures.buyAgainLabelsCleared} />);
    expect(screen.getAllByText("Buy Again")).toHaveLength(5);
    expect(buyAgainButtons()).toHaveLength(5);
  });

  test("outlined: an outline in the button's colour on the card's colour; the words their own field, never the outline's (§6.2 rule 17)", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.outlinedInOwnColor} />);
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ borderWidth: 1, borderColor: "#2E7D32", backgroundColor: "#FFFFFF" });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: colors.primary.light });
    await renderTile(<RepeatOrders01 {...fixtures.outlinedInOwnColors} />);
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: "#1B5E20" });
  });

  test("takes the PM's colours, corners and type", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.ownButtonLook} />);
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ backgroundColor: "#2E7D32", borderRadius: 12, borderWidth: 0 });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: "#F1F8E9", fontSize: 16, fontWeight: "700" });
  });
});

describe("RepeatOrders01's cards", () => {
  test("take the PM's width, gap, photo shape and fit, border, corners, colours, room and type; Buy Again follows the card's room", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.ownCardLook} />);
    expect(cardOf(ESSENCE)).toHaveStyle({ width: cardWidthAt(0.4), borderWidth: 0, borderRadius: 0, backgroundColor: "#FFF8F0" });
    expect(holderOf(ESSENCE)).toHaveStyle({ paddingRight: 8 });
    expect(photoOf(ESSENCE)).toHaveStyle({ aspectRatio: 3 / 4, backgroundColor: "#FAFAFA" });
    expect(photoOf(ESSENCE)).toHaveProp("resizeMode", "contain");
    expect(screen.getByRole("button", { name: ESSENCE })).toHaveStyle({ paddingTop: 4, paddingRight: 6, paddingBottom: 8, paddingLeft: 6 });
    expect(wordsOf("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ paddingTop: 12, paddingRight: 0, paddingBottom: 6, paddingLeft: 0, gap: 8 });
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ textAlign: "center", color: "#3E2723", fontSize: 16, fontWeight: "600" });
    expect(screen.getByText("$29.50").parent).toHaveStyle({ justifyContent: "center" });
    expect(screen.getByText("$29.50")).toHaveStyle({ color: "#6D4C41", fontSize: 14 });
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ marginLeft: 6, marginRight: 6, marginBottom: 8 });
  });

  test("round photos: a circle is a square photo, fully round, whatever the Image Shape; an oval keeps the shape", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.circlePhotos} />);
    expect(photoOf(ESSENCE)).toHaveStyle({ aspectRatio: 1, borderRadius: 9999, overflow: "hidden" });
    await renderTile(<RepeatOrders01 {...fixtures.ovalPhotos} />);
    expect(photoOf(ESSENCE)).toHaveStyle({ aspectRatio: 2 / 3, borderRadius: 9999 });
    await renderTile(<RepeatOrders01 {...fixtures.default} />);
    expect(photoOf(ESSENCE)).not.toHaveStyle({ borderRadius: 9999 });
  });
});

describe("RepeatOrders01's size bought", () => {
  test("the variant bought under the name, in the text colour; none for one with no size, or a size gone or unknown", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.variantBought} />);
    const size = screen.getByText("140ml");
    expect(size).toHaveStyle({ fontSize: 13, fontWeight: "400", color: colors.onBackground.light });
    expect(size).toHaveProp("numberOfLines", 1);
    // Between the name and the price, in the words' column.
    expect(size.parent).toBe(wordsOf("Vegan Blackberry Complex Cream Essence"));
    expect(screen.getByText("145g")).toBeOnTheScreen();
    expect(screen.queryByText("60ml")).not.toBeOnTheScreen();
    expect(screen.queryByText("Default Title")).not.toBeOnTheScreen();
    expect(screen.queryByText("150ml")).not.toBeOnTheScreen();
    // The card's link keeps its name and price.
    expect(screen.getByRole("button", { name: ESSENCE })).toBeOnTheScreen();
  });

  test("off by default, even with the sizes passed", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.variantBoughtOff} />);
    expect(screen.queryByText("140ml")).not.toBeOnTheScreen();
  });

  test("centred with the name, in the PM's colour and type", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.variantBoughtOwnLook} textAlign="center" />);
    expect(screen.getByText("140ml")).toHaveStyle({ color: "#6D4C41", fontSize: 12, fontWeight: "600", textAlign: "center" });
  });

  test("no sizes passed, or not a list: no line, and the cards as before", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.variantBoughtWithoutIds} />);
    expect(screen.queryByText("140ml")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(5);
    await renderTile(<RepeatOrders01 {...fixtures.variantBoughtNotAList} />);
    expect(screen.queryByText("140ml")).not.toBeOnTheScreen();
    expect(productCards()).toHaveLength(5);
  });
});

describe("RepeatOrders01's looks, from values only", () => {
  test("an outlined, fully round Buy Again on borderless grey cards, the heading at the left", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.outlinedButton} />);
    const heading = screen.getByRole("header", { name: "Order Again" });
    expect(heading).not.toHaveStyle({ textAlign: "center" });
    expect(cardOf(ESSENCE)).toHaveStyle({ width: cardWidthAt(0.42), borderWidth: 0, borderRadius: 12, backgroundColor: "#F1F1F1" });
    expect(photoOf(ESSENCE)).toHaveStyle({ aspectRatio: 4 / 5, backgroundColor: colors.background.light });
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({
      borderWidth: 1,
      borderRadius: 20,
      borderColor: colors.primary.light,
      backgroundColor: "#F1F1F1",
    });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: colors.primary.light });
  });
});

describe("RepeatOrders01 on a bad publish", () => {
  test("words in the number and choice fields keep the defaults; bad spacing sides keep the tile's own", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.badLiveLayerValues} />);
    expect(productCards()).toHaveLength(5);
    expect(cardOf(ESSENCE)).toHaveStyle({ width: cardWidthAt(0.5), borderRadius: 6 });
    expect(holderOf(ESSENCE)).toHaveStyle({ paddingRight: 16 });
    expect(photoOf(ESSENCE)).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveProp("numberOfLines", 2);
    expect(wordsOf("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ gap: 4 });
    expect(screen.getByRole("button", { name: ESSENCE })).toHaveStyle({ paddingTop: 10, paddingLeft: 10, paddingBottom: 6 });
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ borderRadius: 4, marginLeft: 10, marginBottom: 6 });
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ marginTop: 24, marginBottom: 8 });
    expect(tileRoot).not.toHaveStyle({ paddingLeft: -4 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.badColours} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: colors.onBackground.light });
    expect(cardOf(ESSENCE)).toHaveStyle({ borderColor: "#E2E2E2", backgroundColor: "#FFFFFF" });
    expect(photoOf(ESSENCE)).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("140ml")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("$29.50")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("$35.40")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<RepeatOrders01 {...fixtures.badColoursOutlined} />);
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ borderColor: colors.primary.light });
    expect(screen.getAllByText("Buy Again")[0]).toHaveStyle({ color: colors.primary.light });
  });

  test("numbers stop at each slider's ends", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.numbersTooBig} />);
    expect(cardOf(ESSENCE)).toHaveStyle({ width: cardWidthAt(0.6), borderRadius: 16 });
    expect(holderOf(ESSENCE)).toHaveStyle({ paddingRight: 24 });
    expect(wordsOf("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ gap: 12 });
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).toHaveProp("numberOfLines", 3);
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ borderRadius: 20 });
    await renderTile(<RepeatOrders01 {...fixtures.numbersTooSmall} />);
    expect(cardOf(ESSENCE)).toHaveStyle({ width: cardWidthAt(0.3), borderRadius: 0 });
    expect(holderOf(ESSENCE)).toHaveStyle({ paddingRight: 4 });
    expect(wordsOf("Vegan Blackberry Complex Cream Essence")).toHaveStyle({ gap: 0 });
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ borderRadius: 0 });
  });

  test("choices off the list and switches that aren't on or off keep today's look", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.badOptions} />);
    // The heading was a number: none. The button's words were a number: its own.
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getAllByText("Buy Again")).toHaveLength(5);
    // "ghost" is the plate; "no" isn't off.
    expect(screen.getByRole("button", { name: "Buy Again, Vegan Blackberry Complex Cream Essence" })).toHaveStyle({ borderWidth: 0, backgroundColor: colors.primary.light });
    expect(cardOf(ESSENCE)).toHaveStyle({ borderWidth: 1 });
    expect(screen.getByText("$29.50")).toBeOnTheScreen();
    expect(screen.getByText("Vegan Blackberry Complex Cream Essence")).not.toHaveStyle({ textAlign: "center" });
    expect(photoOf(ESSENCE)).toHaveProp("resizeMode", "cover");
    expect(photoOf(ESSENCE)).not.toHaveStyle({ borderRadius: 9999 });
  });

  test("a heading alignment off the list keeps it centred", async () => {
    await renderTile(<RepeatOrders01 {...fixtures.badOptions} title="Your Trusted Picks" />);
    expect(screen.getByRole("header", { name: "Your Trusted Picks" })).toHaveStyle({ textAlign: "center" });
  });
});
