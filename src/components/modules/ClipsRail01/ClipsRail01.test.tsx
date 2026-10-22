import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent, within } from "@testing-library/react-native";
import { Dimensions, Platform } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { clips, fixtures, products } from "./fixtures";
import ClipsRail01 from "./index";

const SCREEN_WIDTH = Dimensions.get("window").width;

/** The posters on screen, by what a screen reader calls them. */
const posterNames = (prefix = /^Play clip: /) => screen.getAllByRole("button", { name: prefix }).map((poster) => poster.props.accessibilityLabel);
const poster = (name: string) => screen.getByRole("button", { name });
/** The card a poster sits in: the poster and the product card are its children. */
const cardOf = (posterName: string) => poster(posterName).parent as HostElement;

/** The addresses of the photos drawn inside an element. */
function photosIn(element: HostElement): string[] {
  const found: string[] = [];
  const visit = (node: HostElement) => {
    if (node.type === "Image") found.push((node.props.source as { uri: string }).uri);
    for (const child of node.children) if (typeof child !== "string") visit(child);
  };
  visit(element);
  return found;
}

const DRESS_POSTER = "Play clip: Velvet for the holidays";
const CARDIGAN_POSTER = "Play clip: Cardigan try-on";
const GIFT_GUIDE_POSTER = "Play clip: Gifts under $50";
const ADD_DRESS = "Add to Cart, Velvet Holiday Dress";
const ADD_CARDIGAN = "Add to Cart, Cable Knit Cardigan";
const OPEN_GIFT_GUIDE = "Open, Holiday Gift Guide";

describe("ClipsRail01", () => {
  test("draws a poster for each clip under its heading, each with its product's photo, name, price and button", async () => {
    await renderTile(<ClipsRail01 {...fixtures.rail} />);
    expect(screen.getByRole("header", { name: "Shop the Clips" })).toBeOnTheScreen();
    expect(posterNames()).toEqual([DRESS_POSTER, CARDIGAN_POSTER, GIFT_GUIDE_POSTER]);
    expect(photosIn(poster(DRESS_POSTER))).toEqual([clips.dress.posterUrl]);
    const dressCard = cardOf(DRESS_POSTER);
    expect(within(dressCard).getByText("Velvet Holiday Dress")).toBeOnTheScreen();
    expect(within(dressCard).getByText("$68.00")).toBeOnTheScreen();
    expect(within(dressCard).getByRole("button", { name: ADD_DRESS })).toBeOnTheScreen();
    expect(photosIn(dressCard)).toEqual([clips.dress.posterUrl, products.dress.imageUrl]);
    // The cardigan has no photo: its card draws only the poster.
    expect(photosIn(cardOf(CARDIGAN_POSTER))).toEqual([clips.cardigan.posterUrl]);
    expect(within(cardOf(CARDIGAN_POSTER)).getByText("$54.00")).toBeOnTheScreen();
    expect(screen.getAllByText("Add to Cart")).toHaveLength(2);
  });

  test("a poster opens the reel at that clip: its place in the list and the clip", async () => {
    const onOpenClip = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipsRail01 {...fixtures.rail} onOpenClip={onOpenClip} />);
    await user.press(poster(CARDIGAN_POSTER));
    expect(onOpenClip).toHaveBeenCalledTimes(1);
    expect(onOpenClip).toHaveBeenCalledWith(1, clips.cardigan);
  });

  test("Add to Cart adds that product, as it was given", async () => {
    const onAddToCart = jest.fn();
    const onOpenLink = jest.fn();
    const onOpenClip = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipsRail01 {...fixtures.rail} onAddToCart={onAddToCart} onOpenLink={onOpenLink} onOpenClip={onOpenClip} />);
    await user.press(screen.getByRole("button", { name: ADD_DRESS }));
    expect(onAddToCart).toHaveBeenCalledTimes(1);
    expect(onAddToCart).toHaveBeenCalledWith(products.dress);
    expect(onOpenLink).not.toHaveBeenCalled();
    // The button's tap is its own: it doesn't open the reel too.
    expect(onOpenClip).not.toHaveBeenCalled();
  });

  test("a product that is a web page: Open with an outward arrow, which opens its page, and no price", async () => {
    const onAddToCart = jest.fn();
    const onOpenLink = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipsRail01 {...fixtures.rail} onAddToCart={onAddToCart} onOpenLink={onOpenLink} />);
    const giftGuideCard = cardOf(GIFT_GUIDE_POSTER);
    const open = within(giftGuideCard).getByRole("button", { name: OPEN_GIFT_GUIDE });
    expect(within(open).getByText("Open")).toBeOnTheScreen();
    expect(within(open).getByTestId("icon:open-outline")).toBeOnTheScreen();
    expect(within(giftGuideCard).queryByText(/\$/)).not.toBeOnTheScreen();
    await user.press(open);
    expect(onOpenLink).toHaveBeenCalledWith(products.giftGuide.linkUrl);
    expect(onAddToCart).not.toHaveBeenCalled();
    // Only the web page has the arrow.
    expect(screen.getAllByTestId("icon:open-outline")).toHaveLength(1);
  });

  test("a product that can't be bought has its button off, saying Sold out", async () => {
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipsRail01 {...fixtures.soldOut} onAddToCart={onAddToCart} />);
    const button = screen.getByRole("button", { name: "Sold out, Gold Hoop Earrings" });
    expect(button).toBeDisabled();
    expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    await user.press(button);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("while a product is being added its button is a spinner that takes no tap; the others keep theirs", async () => {
    await renderTile(<ClipsRail01 {...fixtures.adding} />);
    const dressCard = cardOf(DRESS_POSTER);
    expect(within(dressCard).getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
    expect(within(dressCard).queryByRole("button", { name: ADD_DRESS })).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: ADD_CARDIGAN })).toBeOnTheScreen();
  });

  test("a clip with no title is named by its product, and one with no product by its place; no product, no card", async () => {
    await renderTile(<ClipsRail01 {...fixtures.withoutTitleOrProduct} />);
    expect(posterNames()).toEqual(["Play clip: Clip 1", "Play clip: Velvet Holiday Dress"]);
    // The first is a plain card: no poster, no product card.
    expect(photosIn(cardOf("Play clip: Clip 1"))).toEqual([]);
    expect(cardOf("Play clip: Clip 1").children).toHaveLength(1);
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  test("the product's button is beside the poster, never inside it", async () => {
    await renderTile(<ClipsRail01 {...fixtures.rail} />);
    expect(insideAnotherControl(poster(DRESS_POSTER))).toBe(false);
    expect(insideAnotherControl(screen.getByRole("button", { name: ADD_DRESS }))).toBe(false);
    expect(insideAnotherControl(screen.getByRole("button", { name: OPEN_GIFT_GUIDE }))).toBe(false);
  });

  test("shows no more clips than the PM allows, and at least three", async () => {
    await renderTile(<ClipsRail01 {...fixtures.fewerClips} />);
    expect(posterNames()).toEqual([DRESS_POSTER, CARDIGAN_POSTER, GIFT_GUIDE_POSTER]);
    await renderTile(<ClipsRail01 {...fixtures.clipCountBelowRange} />);
    expect(posterNames()).toHaveLength(3);
  });

  test("the PM can hide the product cards, and the heading", async () => {
    await renderTile(<ClipsRail01 {...fixtures.productCardHidden} />);
    expect(posterNames()).toEqual([DRESS_POSTER, CARDIGAN_POSTER, GIFT_GUIDE_POSTER]);
    expect(screen.queryByText("Velvet Holiday Dress")).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(3);
    await renderTile(<ClipsRail01 {...fixtures.headingHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(posterNames()).toHaveLength(3);
  });
});

describe("ClipsRail01, loading", () => {
  test("while the clips load: the heading and three placeholder cards the posters' size, named for screen readers", async () => {
    await renderTile(<ClipsRail01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Shop the Clips" })).toBeOnTheScreen();
    const placeholders = screen.getByRole("progressbar", { name: "Loading clips" });
    expect(placeholders.children).toHaveLength(3);
    for (const card of placeholders.children) {
      expect(card).toHaveStyle({ width: 250, height: 417, borderRadius: 16, backgroundColor: "#F1F1F1" });
    }
    expect(placeholders).toHaveStyle({ gap: 12, paddingLeft: 16, paddingRight: 16 });
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  test("without the heading when the PM hides it, and in the PM's words", async () => {
    await renderTile(<ClipsRail01 {...fixtures.loadingWithoutHeading} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading clips" })).toBeOnTheScreen();
    await renderTile(<ClipsRail01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding videos" })).toBeOnTheScreen();
  });

  test("a read again keeps the clips on screen", async () => {
    await renderTile(<ClipsRail01 {...fixtures.reloading} />);
    expect(posterNames()).toEqual([DRESS_POSTER, CARDIGAN_POSTER, GIFT_GUIDE_POSTER]);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
  });
});

describe("ClipsRail01, nothing to show", () => {
  test("renders nothing with no clips, or nothing given", async () => {
    await renderTile(<ClipsRail01 {...fixtures.nothingToShow} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ClipsRail01 {...fixtures.empty} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("renders nothing when the PM hides it, loading or not", async () => {
    await renderTile(<ClipsRail01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ClipsRail01 {...fixtures.hiddenWhileLoading} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("ClipsRail01, words", () => {
  test("the PM's heading and button words replace the defaults, labels included", async () => {
    await renderTile(<ClipsRail01 {...fixtures.relabelled} />);
    expect(screen.getByRole("header", { name: "Watch and Shop" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to Bag, Velvet Holiday Dress" })).toBeOnTheScreen();
    expect(screen.getByText("Add to Bag")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Visit, Holiday Gift Guide" })).toBeOnTheScreen();
    expect(screen.getByText("Visit")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "All gone, Gold Hoop Earrings" })).toBeDisabled();
    expect(screen.queryByText(/Add to Cart|^Open$|Sold out/)).not.toBeOnTheScreen();
  });

  test("the PM's words replace the screen-reader labels", async () => {
    await renderTile(<ClipsRail01 {...fixtures.screenReaderRelabelled} />);
    expect(posterNames(/^Watch /)).toEqual(["Watch Velvet for the holidays", "Watch Video 2"]);
    expect(screen.getByRole("button", { name: "Velvet Holiday Dress: Add to Cart" })).toBeOnTheScreen();
    await renderTile(<ClipsRail01 {...fixtures.addingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every control keeps its name", async () => {
    await renderTile(<ClipsRail01 {...fixtures.wordsCleared} />);
    expect(screen.getByRole("header", { name: "Shop the Clips" })).toBeOnTheScreen();
    expect(posterNames()).toEqual([DRESS_POSTER, GIFT_GUIDE_POSTER, "Play clip: Gold hoops, three ways", "Play clip: Clip 4"]);
    expect(screen.getByRole("button", { name: ADD_DRESS })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: OPEN_GIFT_GUIDE })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sold out, Gold Hoop Earrings" })).toBeOnTheScreen();
    await renderTile(<ClipsRail01 {...fixtures.loadingWordsCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading clips" })).toBeOnTheScreen();
    await renderTile(<ClipsRail01 {...fixtures.addingWordsCleared} />);
    expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
  });

  test("a bad publish in the word fields still draws every card, named", async () => {
    await renderTile(<ClipsRail01 {...fixtures.badWords} />);
    expect(screen.getByRole("header", { name: "Shop the Clips" })).toBeOnTheScreen();
    expect(posterNames()).toEqual([DRESS_POSTER, GIFT_GUIDE_POSTER]);
    expect(screen.getByRole("button", { name: ADD_DRESS })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: OPEN_GIFT_GUIDE })).toBeOnTheScreen();
  });
});

describe("ClipsRail01, look", () => {
  test("by default: 64% of the screen wide, 3:5, rounded 16; the product card and button in the theme's colours", async () => {
    await renderTile(<ClipsRail01 {...fixtures.rail} />);
    const width = Math.round(SCREEN_WIDTH * 0.64);
    expect(cardOf(DRESS_POSTER)).toHaveStyle({ width, height: Math.round(width / 0.6), borderRadius: 16, backgroundColor: "#F1F1F1" });
    expect(screen.getByRole("header", { name: "Shop the Clips" })).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 17.5, fontWeight: "600" });
    const name = screen.getByText("Velvet Holiday Dress");
    expect(name).toHaveStyle({ color: "#FFFFFF" });
    expect(name).toHaveProp("numberOfLines", 2);
    const productCard = name.parent?.parent;
    expect(productCard).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", borderColor: "rgba(255,255,255,0.3)", borderRadius: 8 });
    expect(screen.getByRole("button", { name: ADD_DRESS })).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 8 });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("the PM's card width, poster shape and corners", async () => {
    await renderTile(<ClipsRail01 {...fixtures.shaped} />);
    const width = Math.round(SCREEN_WIDTH * 0.5);
    expect(cardOf(DRESS_POSTER)).toHaveStyle({ width, height: Math.round(width / (9 / 16)), borderRadius: 4 });
  });

  test("the PM's colours, corners and product name lines", async () => {
    await renderTile(<ClipsRail01 {...fixtures.coloured} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: "#5D4037" });
    const name = screen.getByText("Velvet Holiday Dress");
    expect(name).toHaveStyle({ color: "#FAFAFA" });
    expect(name).toHaveProp("numberOfLines", 1);
    expect(screen.getByText("$68.00")).toHaveStyle({ color: "#FAFAFA" });
    expect(name.parent?.parent).toHaveStyle({ backgroundColor: "#00000080", borderColor: "#00000000", borderRadius: 15 });
    expect(screen.getByRole("button", { name: ADD_DRESS })).toHaveStyle({ backgroundColor: "#FFFFFF", borderRadius: 12 });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: "#000000" });
    expect(screen.getByTestId("icon:open-outline")).toHaveProp("color", "#000000");
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<ClipsRail01 {...fixtures.themeColours} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: THEME.colors.primary.light });
    const name = screen.getByText("Velvet Holiday Dress");
    expect(name).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(name.parent?.parent).toHaveStyle({ backgroundColor: THEME.colors.background.light, borderColor: THEME.colors.primary.light });
    expect(screen.getByRole("button", { name: ADD_DRESS })).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: THEME.colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<ClipsRail01 {...fixtures.badColours} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: THEME.colors.onBackground.light });
    const name = screen.getByText("Velvet Holiday Dress");
    expect(name).toHaveStyle({ color: "#FFFFFF" });
    expect(name.parent?.parent).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)", borderColor: "rgba(255,255,255,0.3)" });
    expect(screen.getByRole("button", { name: ADD_DRESS })).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getAllByText("Add to Cart")[0]).toHaveStyle({ color: THEME.colors.onPrimary.light });
  });

  test("still draws every card when a bad publish sends words and out-of-range numbers", async () => {
    await renderTile(<ClipsRail01 {...fixtures.badLiveLayerValues} />);
    // "all" isn't a number: up to 10 clips, so all five.
    expect(posterNames()).toHaveLength(5);
    // 5 is past the widest card, 0.8 of the screen; "wide" isn't a shape: 3:5; "round": 16.
    const width = Math.round(SCREEN_WIDTH * 0.8);
    expect(cardOf(DRESS_POSTER)).toHaveStyle({ width, height: Math.round(width / 0.6), borderRadius: 16 });
    const name = screen.getByText("Velvet Holiday Dress");
    expect(name).toHaveProp("numberOfLines", 3);
    expect(name.parent?.parent).toHaveStyle({ borderRadius: 0 });
    expect(screen.getByRole("button", { name: ADD_DRESS })).toHaveStyle({ borderRadius: 8 });
    // 90 is past the widest gap, 24.
    expect(cardOf(DRESS_POSTER).parent).toHaveStyle({ paddingRight: 24 });
  });
});

describe("ClipsRail01, spacing", () => {
  /** The rail's scroller: its content's padding is the space before the first card and after the last. */
  const scrollerOf = (element: HostElement) => {
    let node: HostElement | null = element;
    while (node && node.type !== "RCTScrollView") node = node.parent;
    return node;
  };
  /** The cell a card sits in: it carries the gap after the card. */
  const cellOf = (posterName: string) => cardOf(posterName).parent;

  test("by default: the heading 10.5 above and below and 14 in; the cards 16 from the ends, 12 apart", async () => {
    await renderTile(<ClipsRail01 {...fixtures.rail} />);
    expect(screen.getByRole("header").parent).toHaveStyle({ paddingTop: 10.5, paddingRight: 16, paddingBottom: 10.5, paddingLeft: 14 });
    expect(scrollerOf(poster(DRESS_POSTER))).toHaveProp("contentContainerStyle", { paddingLeft: 16, paddingRight: 16 });
    expect(cellOf(DRESS_POSTER)).toHaveStyle({ paddingRight: 12 });
    expect(cellOf(CARDIGAN_POSTER)).toHaveStyle({ paddingRight: 12 });
    // The gap is between cards: none after the last.
    expect(cellOf(GIFT_GUIDE_POSTER)).not.toHaveStyle({ paddingRight: 12 });
  });

  test("the PM's spacing moves the heading, the row's ends and the gap between cards", async () => {
    await renderTile(<ClipsRail01 {...fixtures.spaced} />);
    expect(screen.getByRole("header").parent).toHaveStyle({ paddingTop: 20, paddingRight: 12, paddingBottom: 12, paddingLeft: 12 });
    const scroller = scrollerOf(poster(DRESS_POSTER));
    expect(scroller).toHaveProp("contentContainerStyle", { paddingLeft: 8, paddingRight: 8 });
    // Around the row: FlashList's own view, then the view that holds the posters' height.
    expect(scroller?.parent?.parent?.parent).toHaveStyle({ marginBottom: 10 });
    expect(cellOf(DRESS_POSTER)).toHaveStyle({ paddingRight: 16 });
  });

  test("keeps its own spacing for sides a bad publish got wrong, takes the good ones, and holds the gap to 4–24", async () => {
    await renderTile(<ClipsRail01 {...fixtures.badSpacing} />);
    expect(screen.getByRole("header").parent).toHaveStyle({ paddingTop: 10.5, paddingLeft: 14, marginTop: 6 });
    const scroller = scrollerOf(poster(DRESS_POSTER));
    expect(scroller).toHaveProp("contentContainerStyle", { paddingLeft: 16, paddingRight: 16 });
    expect(scroller?.parent?.parent?.parent).toHaveStyle({ marginBottom: 10 });
    await renderTile(<ClipsRail01 {...fixtures.gapTooSmall} />);
    expect(cellOf(DRESS_POSTER)).toHaveStyle({ paddingRight: 4 });
  });
});

describe("ClipsRail01, a bad feed", () => {
  test("clips that aren't clips or have no id are skipped, and what isn't the right shape is left out", async () => {
    const onOpenClip = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ClipsRail01 {...fixtures.badFeedValues} onOpenClip={onOpenClip} onAddToCart={onAddToCart} />);
    expect(posterNames()).toEqual([
      // A title that isn't words: named by its product.
      "Play clip: Wool Scarf",
      "Play clip: Not a product",
      "Play clip: A product with no name",
      DRESS_POSTER,
    ]);
    const scarfCard = cardOf("Play clip: Wool Scarf");
    // A poster, photo and price that aren't words are left out; a link that isn't one leaves Add to Cart.
    expect(photosIn(scarfCard)).toEqual([]);
    expect(within(scarfCard).queryByText("18")).not.toBeOnTheScreen();
    expect(within(scarfCard).getByRole("button", { name: "Add to Cart, Wool Scarf" })).toBeOnTheScreen();
    // No product card for a product that isn't one, or has no name.
    expect(cardOf("Play clip: Not a product").children).toHaveLength(1);
    expect(cardOf("Play clip: A product with no name").children).toHaveLength(1);
    // Adding ids that aren't a list: nothing is being added.
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    // The index is the clip's place in the list as given, skipped ones included.
    await user.press(poster(DRESS_POSTER));
    expect(onOpenClip).toHaveBeenCalledWith(6, clips.dress);
    await user.press(screen.getByRole("button", { name: ADD_DRESS }));
    expect(onAddToCart).toHaveBeenCalledWith(products.dress);
    expect(screen.queryByText(/undefined|NaN|\[object Object\]/)).not.toBeOnTheScreen();
  });
});

describe("ClipsRail01, on the web", () => {
  test("draws the same posters and product cards", async () => {
    const platform = jest.replaceProperty(Platform, "OS", "web");
    try {
      await renderTile(<ClipsRail01 {...fixtures.rail} />);
      expect(posterNames()).toEqual([DRESS_POSTER, CARDIGAN_POSTER, GIFT_GUIDE_POSTER]);
      expect(screen.getByRole("button", { name: ADD_DRESS })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: OPEN_GIFT_GUIDE })).toBeOnTheScreen();
    } finally {
      platform.restore();
    }
  });
});
