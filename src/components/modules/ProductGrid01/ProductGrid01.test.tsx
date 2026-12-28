import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { Text } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, waitForFrame, type HostElement } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductGrid01 from "./index";
import meta from "./meta.json";

const { colors } = THEME;

/**
 * Each list of photos the grid sent to the image cache. The native image views are React Native's
 * Image here, as in every test. (Jest only lets a stand-in read a name starting "mock".)
 */
const mockPrefetchImages = jest.fn<(urls: ReadonlyArray<string | null | undefined>) => void>();
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: (urls: ReadonlyArray<string | null | undefined>) => mockPrefetchImages(urls) };
});

describe("ProductGrid01", () => {
  test("draws a card per product: photo, title and price", async () => {
    await renderTile(<ProductGrid01 {...fixtures.cards} />);
    for (const product of fixtures.cards.products) {
      expect(screen.getByRole("imagebutton", { name: new RegExp(`^${product.title}`) })).toBeOnTheScreen();
      // A screen reader hears what the title's button shows: the title, then the price.
      expect(screen.getByRole("button", { name: `${product.title}, $${product.priceRange.min.amount}` })).toBeOnTheScreen();
    }
    expect(screen.getAllByText("$42.99")).toHaveLength(3);
    expect(screen.getByText("$12.99")).toBeOnTheScreen();
  });

  test("strikes the compare-at price through on a product that's on sale", async () => {
    await renderTile(<ProductGrid01 {...fixtures.cards} />);
    expect(screen.getByText("$19.99")).toHaveStyle({ textDecorationLine: "line-through" });
  });

  test("on compact cards the + sits across from the price, and − 1 + takes its place once the product is in the cart; the price keeps its size", async () => {
    const oneChoice = products.oneColor;
    const card = {
      ...fixtures.cards, products: [oneChoice], compact: true, quickAddStyle: "plus" as const, compareAtPlacement: "above" as const,
      priceTypography: { fontSize: 13 }, onChangeQuantity: jest.fn(),
    };
    const { rerender } = await renderTile(<ProductGrid01 {...card} />);
    expect(screen.getByText("$42.99").parent).toHaveStyle({ minHeight: 30, maxWidth: "72%" });
    const button = screen.getByRole("button", { name: /^Add to cart/i });
    expect(button).toHaveStyle({ width: 30, height: 30 });
    expect(button.parent).toHaveStyle({ position: "absolute", right: 8, bottom: 8, justifyContent: "flex-end" });
    await rerender(<ProductGrid01 {...card} cartQuantities={{ [oneChoice.id]: 1 }} />);
    expect(screen.getByLabelText("1 in your cart").parent).toHaveStyle({ width: 57, height: 30 });
    expect(screen.getByText("$42.99")).toHaveStyle({ fontSize: 13 });
    expect(screen.getByText("$42.99").parent).toHaveStyle({ maxWidth: "57%" });
  });

  test("a photo opens the product with its video playing, the title without", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGrid01 {...fixtures.cards} onPressProduct={onPressProduct} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tree Ornaments, play video" }));
    expect(onPressProduct).toHaveBeenLastCalledWith(products.withVideo, { playVideo: true });
    await user.press(screen.getByRole("button", { name: /^Vintage Santa, / }));
    expect(onPressProduct).toHaveBeenLastCalledWith(products.santa, { playVideo: false });
  });

  test("the star shows whether a product is a favourite, and toggles it", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGrid01 {...fixtures.cards} onToggleFavorite={onToggleFavorite} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })).toHaveLength(3);
    await user.press(screen.getByRole("button", { name: "Remove from wishlist" }));
    expect(onToggleFavorite).toHaveBeenCalledWith(products.onSale);
  });

  test("the PM's words replace the screen-reader labels of the photo and the star", async () => {
    await renderTile(<ProductGrid01 {...fixtures.relabelled} />);
    expect(screen.getByRole("imagebutton", { name: "Watch Tree Ornaments" })).toBeOnTheScreen();
    expect(screen.getByRole("imagebutton", { name: "Vintage Santa" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Take off wishlist" })).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Save to wishlist" })).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });

  test("badges a product with a video; one carrying an auction's old tag has no badge (no auction rule, docs/D2C.md)", async () => {
    await renderTile(<ProductGrid01 {...fixtures.cards} showQuickAdd={false} />);
    expect(screen.getAllByTestId("icon:play")).toHaveLength(1);
    expect(screen.queryByText(/auction/i)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Stoneware Bowl, $42.99" })).toBeOnTheScreen();
  });

  test("the PM can hide the star, the badges and the compare-at price", async () => {
    await renderTile(<ProductGrid01 {...fixtures.badgesHidden} showQuickAdd={false} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:play")).not.toBeOnTheScreen();
    expect(screen.queryByText("$19.99")).not.toBeOnTheScreen();
  });

  test("fills each photo's shape, or shows it whole when the PM asks", async () => {
    const photoOf = (title: string) => screen.getByRole("imagebutton", { name: title }).children[0];
    await renderTile(<ProductGrid01 {...fixtures.photos} />);
    expect(photoOf("Vintage Santa")).toHaveProp("resizeMode", "cover");
    await renderTile(<ProductGrid01 {...fixtures.photosWhole} />);
    expect(photoOf("Vintage Santa")).toHaveProp("resizeMode", "contain");
    await renderTile(<ProductGrid01 {...fixtures.photosBadFit} />);
    expect(photoOf("Vintage Santa")).toHaveProp("resizeMode", "cover");
  });

  test("asks for the card-sized photo, and draws a sized one as it is", async () => {
    await renderTile(<ProductGrid01 {...fixtures.photos} />);
    const photoOf = (title: string) => screen.getByRole("imagebutton", { name: title }).children[0];
    expect(photoOf("Vintage Santa")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/product-1.jpg?width=660" });
    expect(photoOf("Glass Pendant")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/pendant_660x.jpg?v=2" });
    expect(screen.getByRole("imagebutton", { name: "Mystery Box" })).toBeOnTheScreen();
  });

  test("shows a spinner while the first page loads, announced to screen readers", async () => {
    await renderTile(<ProductGrid01 {...fixtures.loading} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
  });

  test("the PM's words replace what the spinners say", async () => {
    await renderTile(<ProductGrid01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding gifts" })).toBeOnTheScreen();
    await renderTile(<ProductGrid01 {...fixtures.loadingNextPageRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding more gifts" })).toBeOnTheScreen();
  });

  test("on an error, says so and offers Retry", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGrid01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByText("Couldn't load products")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("with no products, shows the empty message, or nothing when the PM cleared it", async () => {
    await renderTile(<ProductGrid01 {...fixtures.empty} />);
    expect(screen.getByText("Nothing here yet.")).toBeOnTheScreen();
    await renderTile(<ProductGrid01 {...fixtures.emptyWithoutMessage} />);
    expect(screen.queryByText("Nothing here yet.")).not.toBeOnTheScreen();
  });

  test("shows a spinner under the cards while the next page loads, announced to screen readers", async () => {
    await renderTile(<ProductGrid01 {...fixtures.loadingNextPage} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Loading more products" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: /^Vintage Santa, / })).toBeOnTheScreen();
  });

  test("draws the tiles in its children above the cards", async () => {
    await renderTile(
      <ProductGrid01 {...fixtures.cards}>
        <Text>New Arrivals</Text>
      </ProductGrid01>,
    );
    expect(screen.getByText("New Arrivals")).toBeOnTheScreen();
  });

  test("renders nothing, children included, when hidden", async () => {
    await renderTile(
      <ProductGrid01 {...fixtures.hidden}>
        <Text>New Arrivals</Text>
      </ProductGrid01>,
    );
    expect(drawnByTile()).toHaveLength(0);
  });

  test("still draws every card when a bad publish sends words for numbers", async () => {
    await renderTile(<ProductGrid01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("imagebutton")).toHaveLength(4);
  });

  describe("Add to Cart button (Quick Add)", () => {
    test("is on by default, a bar across each card's photo; with the PM's Show Add to Cart off, the cards have none", async () => {
      // On every product card (§6.2 rule 15, 2026-10-22); what a tap does is the app's Quick Add setting.
      await renderTile(<ProductGrid01 {...fixtures.cards} />);
      expect(screen.getAllByRole("button", { name: /^Add to Cart, / })).toHaveLength(4);
      expect(screen.getByRole("button", { name: "Add to Cart, Stoneware Bowl" })).toBeEnabled();
      await renderTile(<ProductGrid01 {...fixtures.cards} showQuickAdd={false} />);
      expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
      expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    });

    test("shows under each card's price, named with its product, and a tap passes that product to the screen", async () => {
      const onQuickAdd = jest.fn();
      const onPressProduct = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductGrid01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
      expect(screen.getAllByText("Add to Cart")).toHaveLength(3);
      const button = screen.getByRole("button", { name: "Add to Cart, Vintage Santa" });
      expect(button).toBeEnabled();
      await user.press(button);
      expect(onQuickAdd).toHaveBeenCalledTimes(1);
      expect(onQuickAdd).toHaveBeenCalledWith(products.santa);
      expect(onPressProduct).not.toHaveBeenCalled();
      await user.press(screen.getByRole("button", { name: "Add to Cart, Gilded Frame" }));
      expect(onQuickAdd).toHaveBeenLastCalledWith(products.onSale);
    });

    test("isn't inside the card's links or any other control", async () => {
      await renderTile(<ProductGrid01 {...fixtures.quickAddAdding} />);
      for (const button of screen.getAllByRole("button", { name: /^(Add to Cart|Sold out), / })) {
        expect(insideAnotherControl(button)).toBe(false);
      }
      expect(insideAnotherControl(screen.getByRole("progressbar", { name: "Adding to cart" }))).toBe(false);
    });

    test("is disabled with Sold out on a product that can't be bought; one carrying an auction's old tag can be added", async () => {
      const onQuickAdd = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductGrid01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
      const soldOut = screen.getByRole("button", { name: "Sold out, Brass Candlestick" });
      expect(soldOut).toBeDisabled();
      expect(screen.getByText("Sold out")).toBeOnTheScreen();
      await user.press(soldOut);
      expect(onQuickAdd).not.toHaveBeenCalled();
      const tagged = screen.getByRole("button", { name: "Add to Cart, Stoneware Bowl" });
      expect(tagged).toBeEnabled();
      await user.press(tagged);
      expect(onQuickAdd).toHaveBeenCalledWith(products.searchBlockedTag);
    });

    test("shows a spinner, announced to screen readers, while its product is being added, and takes no second tap", async () => {
      const onQuickAdd = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductGrid01 {...fixtures.quickAddAdding} onQuickAdd={onQuickAdd} />);
      const spinner = screen.getByRole("progressbar", { name: "Adding to cart" });
      expect(screen.getAllByRole("progressbar")).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Add to Cart, Vintage Santa" })).not.toBeOnTheScreen();
      // The other cards keep their buttons.
      expect(screen.getByRole("button", { name: "Add to Cart, Gilded Frame" })).toBeEnabled();
      await user.press(spinner);
      expect(onQuickAdd).not.toHaveBeenCalled();
    });

    test("swaps the button for the spinner when an add starts, and back when it ends", async () => {
      const { rerender } = await renderTile(<ProductGrid01 {...fixtures.quickAdd} />);
      expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
      await rerender(<ProductGrid01 {...fixtures.quickAdd} addingProductIds={[products.onSale.id]} />);
      await waitForFrame();
      expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Add to Cart, Gilded Frame" })).not.toBeOnTheScreen();
      await rerender(<ProductGrid01 {...fixtures.quickAdd} addingProductIds={[]} />);
      await waitForFrame();
      expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Add to Cart, Gilded Frame" })).toBeOnTheScreen();
    });

    test("the PM's words replace the button's, the spinner's and the screen-reader template's", async () => {
      await renderTile(<ProductGrid01 {...fixtures.quickAddRelabelled} />);
      expect(screen.getByRole("button", { name: "Vintage Santa: Grab It" })).toBeEnabled();
      // Vintage Santa's and Stoneware Bowl's (Gilded Frame's is being added: its spinner).
      expect(screen.getAllByText("Grab It")).toHaveLength(2);
      expect(screen.getByRole("button", { name: "Brass Candlestick: All Gone" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Stoneware Bowl: Grab It" })).toBeEnabled();
      expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
      expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    });

    test("a label the PM emptied falls back to its default, so the button and spinner always have a name", async () => {
      await renderTile(<ProductGrid01 {...fixtures.quickAddLabelsCleared} />);
      expect(screen.getByRole("button", { name: "Add to Cart, Vintage Santa" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Sold out, Brass Candlestick" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Add to Cart, Stoneware Bowl" })).toBeEnabled();
      expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
    });
  });

  // The 2026-10-08 listing (decided by the Head of Engineering from a recording of another store's app).
  describe("Add to Cart as a bar across the photo", () => {
    test("is the default: the word alone, no cart icon, beside the photo's link rather than inside it", async () => {
      const onQuickAdd = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductGrid01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
      const bar = screen.getByRole("button", { name: "Add to Cart, Vintage Santa" });
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
      expect(insideAnotherControl(bar)).toBe(false);
      await user.press(bar);
      expect(onQuickAdd).toHaveBeenCalledWith(products.santa);
      expect(screen.getByRole("button", { name: "Sold out, Brass Candlestick" })).toBeDisabled();
    });

    test("the PM can put it back under the price, as a button with the cart icon", async () => {
      await renderTile(<ProductGrid01 {...fixtures.quickAddAsButton} />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(4);
      expect(screen.getByRole("button", { name: "Add to Cart, Vintage Santa" })).toBeEnabled();
    });
  });

  describe("photos to swipe through", () => {
    // Every photo page, those hidden from screen readers included.
    const photosOf = () => screen.getAllByRole("imagebutton", { includeHiddenElements: true });
    /** The test renderer lays nothing out: each card's photos are told their width, as a phone would. */
    const layOutPhotos = async () => {
      for (const photos of screen.getAllByTestId("card-photos")) {
        await act(async () => fireEvent(photos, "layout", { nativeEvent: { layout: { width: 180, height: 180, x: 0, y: 0 } } }));
      }
    };
    /** The address each photo page has asked for; pages not loaded yet have none. */
    const loadedSources = () =>
      photosOf().map((page) => {
        const photo = page.children[0];
        return typeof photo === "string" ? undefined : (photo.props.source as { uri: string } | undefined)?.uri;
      });

    test("a card with several photos has a page and a dot for each; only the first is offered to screen readers", async () => {
      await renderTile(<ProductGrid01 {...fixtures.swipePhotos} />);
      await layOutPhotos();
      // Linen Dress: three photos, its featured one not counted twice. Vintage Santa: one.
      expect(photosOf()).toHaveLength(4);
      expect(screen.getAllByRole("imagebutton")).toHaveLength(2);
      expect(screen.getByRole("imagebutton", { name: "Linen Dress" })).toBeOnTheScreen();
    });

    test("only the photo shown and the next one load", async () => {
      await renderTile(<ProductGrid01 {...fixtures.swipePhotos} />);
      await layOutPhotos();
      const sources = loadedSources();
      expect(sources).toContain("https://cdn.shopify.com/s/files/1/dress-front.jpg?width=660");
      expect(sources).toContain("https://cdn.shopify.com/s/files/1/dress-back.jpg?width=660");
      expect(sources).not.toContain("https://cdn.shopify.com/s/files/1/dress-side.jpg?width=660");
    });

    test("with a keyboard up (the search box's, a sheet's), a photo, a card or a sheet's Apply takes the first tap", async () => {
      await renderTile(<ProductGrid01 {...fixtures.swipePhotos} />);
      await layOutPhotos();
      const scrollers: HostElement[] = [];
      const visit = (element: HostElement) => {
        if (element.type === "RCTScrollView") scrollers.push(element);
        for (const child of element.children) if (typeof child !== "string") visit(child);
      };
      visit(screen.container);
      // The grid, and Linen Dress's photos.
      expect(scrollers).toHaveLength(2);
      for (const scroller of scrollers) expect(scroller.props.keyboardShouldPersistTaps).toBe("handled");
    });

    // ENG-958 (2026-10-22, Head of Engineering): Swipe Photos, an app setting, off by default.
    test("with the app's Swipe Photos off (the screens pass one photo a card): one photo, no swipe, no dots", async () => {
      await renderTile(<ProductGrid01 {...fixtures.swipePhotosOff} />);
      await layOutPhotos();
      expect(photosOf()).toHaveLength(2);
      expect(screen.getByRole("imagebutton", { name: "Linen Dress" })).toBeOnTheScreen();
      expect(screen.queryAllByTestId("card-photo-dot")).toHaveLength(0);
      // The grid is the only scroller: no card's photos swipe.
      expect(screen.container.queryAll((element) => element.type === "RCTScrollView")).toHaveLength(1);
    });

    test("with it on (the tile's own, 5 at most): Linen Dress's three photos swipe, a dot each", async () => {
      await renderTile(<ProductGrid01 {...fixtures.swipePhotos} />);
      await layOutPhotos();
      expect(screen.getAllByTestId("card-photo-dot")).toHaveLength(3);
      expect(screen.container.queryAll((element) => element.type === "RCTScrollView")).toHaveLength(2);
    });

    test("the PM can keep a card to one photo", async () => {
      await renderTile(<ProductGrid01 {...fixtures.onePhotoEach} />);
      await layOutPhotos();
      expect(photosOf()).toHaveLength(1);
    });

    test("one card a row asks for a larger photo, a sized one included", async () => {
      await renderTile(<ProductGrid01 {...fixtures.oneColumn} />);
      const photoOf = (title: string) => screen.getByRole("imagebutton", { name: title }).children[0];
      expect(photoOf("Linen Dress")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/dress-front.jpg?width=1080" });
      expect(photoOf("Glass Pendant")).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/pendant_1080x.jpg?v=2" });
    });
  });

  describe("the colours a product comes in", () => {
    test("up to three circles and +N, read as one line; a colour the phone can't name shows its photo", async () => {
      await renderTile(<ProductGrid01 {...fixtures.colors} />);
      expect(screen.getByLabelText("5 colors: Navy, Sky Blue, Mustard, Black, Tangerine")).toBeOnTheScreen();
      expect(screen.getByText("+2")).toBeOnTheScreen();
      // An option called "Colour" counts too, and a product in one colour shows none.
      expect(screen.getByLabelText("2 colors: Olive, Beige")).toBeOnTheScreen();
      expect(screen.queryByLabelText(/^1 colors/)).not.toBeOnTheScreen();
      // The circles in order: Navy and Sky Blue filled by name, Mustard by its photo.
      const circles = screen.getByLabelText("5 colors: Navy, Sky Blue, Mustard, Black, Tangerine").children.filter((child) => typeof child !== "string");
      const photoIn = (circle: (typeof circles)[number]) => {
        const inside = typeof circle === "string" ? undefined : circle.children[0];
        return typeof inside === "object" && inside ? (inside.props.source as { uri: string } | undefined)?.uri : undefined;
      };
      expect(circles[0]).toHaveStyle({ backgroundColor: "navy" });
      expect(circles[1]).toHaveStyle({ backgroundColor: "skyblue" });
      expect(photoIn(circles[2])).toBe("https://cdn.shopify.com/s/files/1/tee-mustard.jpg");
    });

    test("three a row, the circles go under the price at two a row's size, and the price keeps the line (ENG-956)", async () => {
      const circlesOf = () =>
        screen.getByLabelText("5 colors: Navy, Sky Blue, Mustard, Black, Tangerine").children.filter((child) => typeof child !== "string");
      const textOf = () => screen.getByRole("button", { name: /^Cotton Tee, / });
      // Two a row: 16 circles at the price line's right end, which keeps their room.
      await renderTile(<ProductGrid01 {...fixtures.colors} />);
      expect(circlesOf()[0]).toHaveStyle({ width: 16, height: 16 });
      expect(textOf().children[1]).toHaveStyle({ paddingRight: 16 + 2 * (32 / 3) + 20 + 4 });
      // Three a row: the same size, on a line of their own under the price, inside the text's spacing
      // (8 each side and below), and nothing kept beside the price.
      await renderTile(<ProductGrid01 {...fixtures.colors} columns="3" />);
      expect(circlesOf()[0]).toHaveStyle({ width: 16, height: 16 });
      expect(textOf()).toHaveStyle({ paddingBottom: 8 + 6 + 16 });
      expect(textOf().children[1]).toHaveStyle({ paddingRight: 0 });
      expect(screen.getByLabelText("5 colors: Navy, Sky Blue, Mustard, Black, Tangerine").parent).toHaveStyle({
        position: "absolute",
        left: 8,
        right: 8,
        bottom: 8,
        alignItems: "flex-start",
      });
    });

    test("the PM can hide them, show fewer circles, and word the rest", async () => {
      await renderTile(<ProductGrid01 {...fixtures.colorsTwoCircles} />);
      expect(screen.getByLabelText("In 5: Navy, Sky Blue, Mustard, Black, Tangerine")).toBeOnTheScreen();
      expect(screen.getByText("and 3 more")).toBeOnTheScreen();
      await renderTile(<ProductGrid01 {...fixtures.colorsHidden} />);
      expect(screen.queryByLabelText(/colors:/)).not.toBeOnTheScreen();
    });
  });

  describe("icons", () => {
    test("the button starts with a cart, and the star is filled on a favourite", async () => {
      await renderTile(<ProductGrid01 {...fixtures.cards} showQuickAdd quickAddStyle="button" />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(4);
      expect(screen.getAllByTestId("icon:heart")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(3);
    });

    test("the PM can pick the cart icon and the favourite's two icons", async () => {
      await renderTile(<ProductGrid01 {...fixtures.ownIcons} />);
      expect(screen.getAllByTestId("icon:bag-outline")).toHaveLength(4);
      expect(screen.getAllByTestId("icon:bookmark")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:bookmark-outline")).toHaveLength(3);
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
      expect(screen.queryByTestId("icon:heart")).not.toBeOnTheScreen();
    });

    test("an icon name the set doesn't have falls back to the default", async () => {
      await renderTile(<ProductGrid01 {...fixtures.unknownIcons} />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(4);
      expect(screen.getAllByTestId("icon:heart")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(3);
    });
  });

  describe("the card's frame, the spacing round its words, and the star's fill", () => {
    /** The card around a product's photo, and its words (the card's link, named for the product). */
    const cardOf = (title: string) => screen.getByRole("imagebutton", { name: new RegExp(`^${title}`) }).parent?.parent;
    const wordsOf = (title: string) => screen.getByRole("button", { name: new RegExp(`^${title}, `) });
    /** The stars drawn in a colour: a fill is the favourite icon's shape in the fill colour. */
    const starsIn = (color: string) => screen.queryAllByTestId("icon:heart").filter((icon) => icon.props.color === color);

    test("by default: no border or corners, the words 8 in at the sides and bottom and 10 on top, 6 apart, and no fill in the star", async () => {
      await renderTile(<ProductGrid01 {...fixtures.cards} />);
      expect(cardOf("Vintage Santa")).toHaveStyle({ borderWidth: 0, borderRadius: 0 });
      expect(wordsOf("Vintage Santa")).toHaveStyle({ paddingTop: 10, paddingRight: 8, paddingBottom: 8, paddingLeft: 8, gap: 6 });
      // One icon a star: the favourite's filled one, an outline on the rest.
      expect(screen.getAllByTestId("icon:heart")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(3);
    });

    test("framed: a 1-point border in the theme's border colour with rounded corners round each card", async () => {
      await renderTile(<ProductGrid01 {...fixtures.framedCards} />);
      for (const title of ["Vintage Santa", "Linen Dress", "Cotton Tee"]) {
        expect(cardOf(title)).toHaveStyle({ borderWidth: 1, borderRadius: 8, borderColor: "#E2E2E2" });
      }
    });

    test("framed: the PM's border colour on the card's frame only; a bad publish keeps the grey (ENG-940)", async () => {
      await renderTile(<ProductGrid01 {...fixtures.framedCards} cardBorderColor="#E4E3E3" />);
      expect(cardOf("Linen Dress")).toHaveStyle({ borderWidth: 1, borderColor: "#E4E3E3" });
      await renderTile(<ProductGrid01 {...fixtures.framedCards} cardBorderColor="grey-ish" />);
      expect(cardOf("Linen Dress")).toHaveStyle({ borderColor: "#E2E2E2" });
      // The colour circles keep their own ring.
      await renderTile(<ProductGrid01 {...fixtures.colors} showCardBorder cardBorderColor="#E4E3E3" />);
      const circles = screen.getByLabelText("5 colors: Navy, Sky Blue, Mustard, Black, Tangerine").children.filter((child) => typeof child !== "string");
      expect(circles[0]).toHaveStyle({ borderColor: "#E2E2E2" });
    });

    test("framed: the whole photo on the light grey, one photo a card with no dots, and no colours", async () => {
      await renderTile(<ProductGrid01 {...fixtures.framedCards} />);
      const photo = screen.getByRole("imagebutton", { name: "Linen Dress" }).children[0];
      expect(photo).toHaveProp("resizeMode", "contain");
      expect(photo).toHaveStyle({ aspectRatio: 1, backgroundColor: "#F1F1F1" });
      // A photo each, none hidden for swiping.
      expect(screen.getAllByRole("imagebutton", { includeHiddenElements: true })).toHaveLength(4);
      expect(screen.queryByLabelText(/colors:/)).not.toBeOnTheScreen();
    });

    test("framed: the PM's spacing round the name and price, and the gap between them", async () => {
      await renderTile(<ProductGrid01 {...fixtures.framedCards} />);
      expect(wordsOf("Vintage Santa")).toHaveStyle({ paddingTop: 8, paddingRight: 8, paddingBottom: 8, paddingLeft: 8, gap: 3.5 });
    });

    test("framed: the favourite icon's shape in the fill colour sits under the outline of each product not yet a favourite", async () => {
      await renderTile(<ProductGrid01 {...fixtures.framedCards} />);
      const fill = colors.background.light;
      const notFavorites = screen.getAllByRole("button", { name: "Add to wishlist" });
      expect(notFavorites).toHaveLength(3);
      expect(starsIn(fill)).toHaveLength(3);
      notFavorites.forEach((star, index) => {
        expect(star).toContainElement(starsIn(fill)[index]);
        expect(star).toContainElement(screen.getAllByTestId("icon:heart-outline")[index]);
      });
      // The favourite's own icon is filled already: one star, in the accent colour.
      const favorite = screen.getByRole("button", { name: "Remove from wishlist" });
      expect(favorite).toBeSelected();
      expect(starsIn(colors.primary.light)).toHaveLength(1);
      expect(favorite).toContainElement(starsIn(colors.primary.light)[0]);
    });

    test("a bad publish in the spacing, the gap or the fill keeps the tile's own, and the colours keep their place", async () => {
      await renderTile(<ProductGrid01 {...fixtures.badTextValues} />);
      expect(wordsOf("Vintage Santa")).toHaveStyle({ paddingTop: 10, paddingRight: 8, paddingBottom: 8, paddingLeft: 8, gap: 6 });
      expect(screen.queryAllByTestId("icon:heart")).toHaveLength(0);
      expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(2);
      expect(screen.getByLabelText("5 colors: Navy, Sky Blue, Mustard, Black, Tangerine").parent).toHaveStyle({ right: 8, bottom: 9 });
    });
  });

  test("screen-reader labels a PM cleared fall back to the defaults, so every control keeps a name", async () => {
    await renderTile(<ProductGrid01 {...fixtures.screenReaderLabelsCleared} />);
    expect(screen.getByRole("imagebutton", { name: "Tree Ornaments, play video" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Add to wishlist" })).toHaveLength(3);
    await renderTile(<ProductGrid01 {...fixtures.loadingLabelsCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
  });
});

describe("ProductGrid01, photos to the image cache", () => {
  /** The URL each card's first photo loads, in the cards' order. */
  const cardPhotoUrls = () =>
    screen.getAllByRole("imagebutton").flatMap((photoLink) => {
      const uri = (photoLink.children[0] as HostElement).props.source?.uri;
      return typeof uri === "string" ? [uri] : [];
    });

  test("sends nothing unless asked", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<ProductGrid01 {...fixtures.photos} />);
    expect(mockPrefetchImages).toHaveBeenCalled();
    for (const [urls] of mockPrefetchImages.mock.calls) expect(urls).toEqual([]);
  });

  test("asked, sends each card's photo, exactly the URL the card loads", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<ProductGrid01 {...fixtures.prefetching} />);
    const [sent] = mockPrefetchImages.mock.lastCall ?? [];
    expect(sent).toEqual([
      "https://cdn.shopify.com/s/files/1/product-1.jpg?width=660",
      "https://cdn.shopify.com/s/files/1/pendant_660x.jpg?v=2",
      "https://cdn.shopify.com/s/files/1/dress-front.jpg?width=660",
    ]);
    expect(sent).toEqual(cardPhotoUrls());
  });

  test("one card a row sends the larger photo the card loads", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<ProductGrid01 {...fixtures.prefetching} columns="1" />);
    const [sent] = mockPrefetchImages.mock.lastCall ?? [];
    expect(sent).toEqual([
      "https://cdn.shopify.com/s/files/1/product-1.jpg?width=1080",
      "https://cdn.shopify.com/s/files/1/pendant_1080x.jpg?v=2",
      "https://cdn.shopify.com/s/files/1/dress-front.jpg?width=1080",
    ]);
    expect(sent).toEqual(cardPhotoUrls());
  });

  test("a new list only when the products change", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<ProductGrid01 {...fixtures.prefetching} />);
    const [first] = mockPrefetchImages.mock.lastCall ?? [];
    await screen.rerender(<ProductGrid01 {...fixtures.prefetching} showFavorites={false} />);
    expect(mockPrefetchImages.mock.lastCall?.[0]).toBe(first);
    await screen.rerender(<ProductGrid01 {...fixtures.prefetching} products={[products.santa]} />);
    expect(mockPrefetchImages.mock.lastCall?.[0]).not.toBe(first);
    expect(mockPrefetchImages.mock.lastCall?.[0]).toEqual(["https://cdn.shopify.com/s/files/1/product-1.jpg?width=660"]);
  });
});

/** The views styled with `backgroundColor` (a card's photo frame, a badge), outermost first. */
function filledWith(color: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    const style = [element.props.style].flat(Infinity).filter(Boolean) as { backgroundColor?: string }[];
    if (style.some((entry) => entry.backgroundColor === color)) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** Whether anything inside `root` is drawn in `color` (an icon's `color` prop, or its style's). */
function drawsIn(root: HostElement, color: string): boolean {
  const style = [root.props.style].flat(Infinity).filter(Boolean) as { color?: string }[];
  if (root.props.color === color || style.some((entry) => entry.color === color)) return true;
  return root.children.some((child) => typeof child !== "string" && drawsIn(child, color));
}

describe("ProductGrid01, a listing card's look", () => {
  test("centres the name, the line under it and the price", async () => {
    await renderTile(<ProductGrid01 {...fixtures.listingLook} />);
    expect(screen.getByText("Gold Bangle")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("One Size")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("$12.99").parent).toHaveStyle({ justifyContent: "center" });
  });

  test("shows a product metafield under the name, trimmed, in the line's colour; a product without it has no line", async () => {
    await renderTile(<ProductGrid01 {...fixtures.listingLook} />);
    expect(screen.getByText("One Size")).toHaveStyle({ color: colors.accent.light });
    // The name, the line and the price, in their order.
    expect(screen.getByRole("button", { name: "Gold Bangle, One Size, $42.99" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Gilded Frame, $12.99" })).toBeOnTheScreen();
  });

  test("a Sold Out badge on a product that can't be bought, and a saving badge on one on sale", async () => {
    // Add to Cart off in the badge tests: its bar says Sold out or Unavailable too.
    await renderTile(<ProductGrid01 {...fixtures.listingLook} showQuickAdd={false} />);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: colors.onBackground.light });
    expect(soldOut.parent).toHaveStyle({ backgroundColor: "#E2E2E2", position: "absolute", left: 6, top: 6 });
    const saving = screen.getByText("Save $7.00");
    expect(saving).toHaveStyle({ color: colors.onPrimary.light });
    expect(saving.parent).toHaveStyle({ backgroundColor: colors.primary.light });
    await renderTile(<ProductGrid01 {...fixtures.saleBadgeRelabelled} />);
    expect(screen.getByText("$7.00 off")).toBeOnTheScreen();
  });

  test("a product carrying an auction's old tag shows its price, as any other (no auction rule)", async () => {
    await renderTile(<ProductGrid01 {...fixtures.listingLook} showQuickAdd={false} />);
    expect(screen.getByRole("button", { name: "Stoneware Bowl, $42.99" })).toBeOnTheScreen();
    expect(screen.getAllByText("$42.99")).toHaveLength(3);
  });

  test("the colour behind the photo, and the favourite icon's own colour (the spinners keep the accent)", async () => {
    await renderTile(<ProductGrid01 {...fixtures.listingLook} />);
    expect(filledWith("#FFFFFF").length).toBeGreaterThanOrEqual(4);
    const star = screen.getAllByRole("button", { name: "Add to wishlist" })[0];
    expect(drawsIn(star, colors.accent.light)).toBe(true);
  });

  test("off by default: left-aligned, no line, no badges, the price shown, the star in the accent", async () => {
    await renderTile(<ProductGrid01 products={[fixtures.listingLook.products[0], fixtures.listingLook.products[2]]} showQuickAdd={false} />);
    expect(screen.getByText("Gold Bangle")).not.toHaveStyle({ textAlign: "center" });
    expect(screen.queryByText("One Size")).not.toBeOnTheScreen();
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(filledWith("#F1F1F1").length).toBeGreaterThanOrEqual(2);
    const star = screen.getAllByRole("button", { name: "Add to wishlist" })[0];
    expect(drawsIn(star, colors.primary.light)).toBe(true);
  });

  test("the star doesn't follow the accent: it has its own field (§6.2 rule 17)", async () => {
    // A colour of the test's own for the accent field: the base's theme draws its accent in its primary
    // (2026-10-19), so the theme's two can't tell the star's colour apart.
    await renderTile(<ProductGrid01 products={[fixtures.listingLook.products[0]]} accentColor="#A94D62" />);
    const star = screen.getAllByRole("button", { name: "Add to wishlist" })[0];
    expect(drawsIn(star, colors.primary.light)).toBe(true);
    expect(drawsIn(star, "#A94D62")).toBe(false);
  });

  test("a bad publish: an unknown alignment is left, a metafield key that isn't words is no line, cleared words fall back", async () => {
    await renderTile(<ProductGrid01 {...fixtures.badCardOptions} showQuickAdd={false} />);
    expect(screen.getByText("Gold Bangle")).not.toHaveStyle({ textAlign: "center" });
    expect(screen.queryByText("One Size")).not.toBeOnTheScreen();
    // "yes" isn't on: no sold-out badge.
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(screen.getByText("Save $7.00")).toBeOnTheScreen();
    const star = screen.getAllByRole("button", { name: "Add to wishlist" })[0];
    expect(drawsIn(star, colors.primary.light)).toBe(true);
  });
});

describe("ProductGrid01, the stock badge", () => {
  test("Out of Stock on a product that can't be bought, Unavailable on one the screen marks, at the photo's top left in the badge's colours", async () => {
    // Add to Cart off in the badge tests: its bar says Unavailable too.
    await renderTile(<ProductGrid01 {...fixtures.stockBadges} showQuickAdd={false} />);
    const outOfStock = screen.getByText("Out of Stock");
    expect(outOfStock).toHaveStyle({ color: "#0A0A0A" });
    expect(outOfStock.parent).toHaveStyle({ backgroundColor: "#d9d9d9", position: "absolute", left: 6, top: 6 });
    const unavailable = screen.getByText("Unavailable");
    expect(unavailable).toHaveStyle({ color: "#0A0A0A" });
    expect(unavailable.parent).toHaveStyle({ backgroundColor: "#d9d9d9" });
    // It says what the sold-out badge says, so that one doesn't draw too; nor a saving on a product that's gone.
    expect(screen.queryByText("Sold out")).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Save /)).not.toBeOnTheScreen();
  });

  test("a product the screen marks unavailable opens nothing and can't be added, but its star still works", async () => {
    const onPressProduct = jest.fn();
    const onQuickAdd = jest.fn();
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(
      <ProductGrid01 {...fixtures.unavailableWithoutBadge} onPressProduct={onPressProduct} onQuickAdd={onQuickAdd} onToggleFavorite={onToggleFavorite} />,
    );
    const photo = screen.getByRole("imagebutton", { name: "Vintage Santa" });
    const name = screen.getByRole("button", { name: "Vintage Santa, $42.99" });
    const addToCart = screen.getByRole("button", { name: "Unavailable, Vintage Santa" });
    expect(photo).toBeDisabled();
    expect(name).toBeDisabled();
    expect(addToCart).toBeDisabled();
    await user.press(photo);
    await user.press(name);
    await user.press(addToCart);
    expect(onPressProduct).not.toHaveBeenCalled();
    expect(onQuickAdd).not.toHaveBeenCalled();
    await user.press(screen.getAllByRole("button", { name: "Add to wishlist" })[0]);
    expect(onToggleFavorite).toHaveBeenCalledWith(products.santa);
    // With the stock badge off, the words are the button's only: no badge.
    expect(screen.getAllByText("Unavailable")).toHaveLength(1);
    // The other card opens as before.
    await user.press(screen.getByRole("button", { name: "Gilded Frame, $12.99" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.onSale, { playVideo: false });
  });

  test("the PM's words on both badges", async () => {
    await renderTile(<ProductGrid01 {...fixtures.stockBadgesRelabelled} showQuickAdd={false} />);
    expect(screen.getByText("Gone for now")).toBeOnTheScreen();
    expect(screen.getByText("No longer sold")).toBeOnTheScreen();
  });

  test("off by default: no stock badge, and every product opens", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGrid01 products={[products.soldOut, products.santa]} onPressProduct={onPressProduct} />);
    expect(screen.queryByText("Out of Stock")).not.toBeOnTheScreen();
    expect(screen.queryByText("Unavailable")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("imagebutton", { name: "Vintage Santa" }));
    expect(onPressProduct).toHaveBeenCalledWith(products.santa, { playVideo: true });
  });

  test("a bad publish: \"yes\" isn't on, so the sold-out badge draws; cleared words fall back", async () => {
    await renderTile(<ProductGrid01 {...fixtures.badStockBadge} showQuickAdd={false} />);
    expect(screen.queryByText("Out of Stock")).not.toBeOnTheScreen();
    expect(screen.queryByText("Unavailable")).not.toBeOnTheScreen();
    expect(screen.getByText("Sold out")).toBeOnTheScreen();
    await renderTile(<ProductGrid01 {...fixtures.stockBadgeLabelsCleared} showQuickAdd={false} />);
    expect(screen.getByText("Out of Stock")).toBeOnTheScreen();
    expect(screen.getByText("Unavailable")).toBeOnTheScreen();
  });
});

describe("ProductGrid01, every fill's words have a field of their own (§6.2 rule 17)", () => {
  test("Retry's words, the struck-through price, and the sold-out button's words and cart icon, in the PM's colours", async () => {
    await renderTile(<ProductGrid01 {...fixtures.error} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: "#101010" });
    await renderTile(<ProductGrid01 {...fixtures.cards} {...fixtures.ownTextColors} />);
    expect(screen.getByText("$19.99")).toHaveStyle({ textDecorationLine: "line-through", color: "#202020" });
    await renderTile(<ProductGrid01 {...fixtures.quickAddAsButton} {...fixtures.ownTextColors} />);
    for (const [name, words] of [["Sold out, Brass Candlestick", "Sold out"]]) {
      const button = screen.getByRole("button", { name });
      expect(within(button).getByText(words)).toHaveStyle({ color: "#303030" });
      expect(within(button).getByTestId("icon:cart-outline")).toHaveProp("color", "#303030");
    }
    // Add to Cart keeps the accent.
    expect(within(screen.getByRole("button", { name: "Add to Cart, Vintage Santa" })).getByText("Add to Cart")).toHaveStyle({ color: colors.primary.light });
  });

  test("unset, they keep today's: Retry's words on the accent, the struck-through price and the sold-out button muted", async () => {
    await renderTile(<ProductGrid01 {...fixtures.error} />);
    expect(screen.getByText("Retry")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: colors.primary.light });
    await renderTile(<ProductGrid01 {...fixtures.cards} />);
    expect(screen.getByText("$19.99")).toHaveStyle({ color: "#707070" });
    await renderTile(<ProductGrid01 {...fixtures.quickAddAsButton} />);
    const soldOut = screen.getByRole("button", { name: "Sold out, Brass Candlestick" });
    expect(within(soldOut).getByText("Sold out")).toHaveStyle({ color: "#707070" });
    expect(within(soldOut).getByTestId("icon:cart-outline")).toHaveProp("color", "#707070");
  });

  test("the bar's sold-out words stay the bar's words, faded: the field is the button's", async () => {
    await renderTile(<ProductGrid01 {...fixtures.quickAdd} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Sold out")).toHaveStyle({ color: colors.background.light, opacity: 0.6 });
  });
});

describe("ProductGrid01's colours", () => {
  /** The colour each part of a card is drawn in. */
  interface Look {
    card: string;
    photo: string;
    name: string;
    price: string;
    oldPrice: string;
    line: string;
    favorite: string;
    soldOutBadge: string;
    soldOutBadgeWords: string;
    saleBadge: string;
    saleBadgeWords: string;
    stockBadge: string;
    stockBadgeWords: string;
    bar: string;
    barWords: string;
    accent: string;
    soldOutButtonWords: string;
    retryWords: string;
  }

  async function expectEveryPart(props: (typeof fixtures)["everyColourPart"], look: Look) {
    // The badges with Add to Cart off: its bar says Sold out too.
    await renderTile(<ProductGrid01 {...props} showQuickAdd={false} />);
    expect(screen.getByRole("imagebutton", { name: "Vintage Santa" }).parent?.parent).toHaveStyle({ backgroundColor: look.card });
    expect(screen.getByRole("imagebutton", { name: "Vintage Santa" }).children[0]).toHaveStyle({ backgroundColor: look.photo });
    expect(screen.getByText("Vintage Santa")).toHaveStyle({ color: look.name });
    expect(screen.getAllByText("$42.99")[0]).toHaveStyle({ color: look.price });
    expect(screen.getByText("$19.99")).toHaveStyle({ color: look.oldPrice });
    expect(screen.getByText("One Size")).toHaveStyle({ color: look.line });
    const star = screen.getAllByRole("button", { name: "Add to wishlist" })[0];
    expect(within(star).getByTestId("icon:heart-outline")).toHaveProp("color", look.favorite);
    const soldOut = screen.getByText("Sold out");
    expect(soldOut).toHaveStyle({ color: look.soldOutBadgeWords });
    expect(soldOut.parent).toHaveStyle({ backgroundColor: look.soldOutBadge });
    const saving = screen.getByText("Save $7.00");
    expect(saving).toHaveStyle({ color: look.saleBadgeWords });
    expect(saving.parent).toHaveStyle({ backgroundColor: look.saleBadge });
    // The video's badge has no field: dark (#111111) with its icon in the theme's onPrimary.
    expect(screen.getByTestId("icon:play")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByTestId("icon:play").parent).toHaveStyle({ backgroundColor: "#111111" });
    // The stock badge, in the sold-out badge's place.
    await renderTile(<ProductGrid01 {...props} showQuickAdd={false} showStockBadge />);
    const outOfStock = screen.getByText("Out of Stock");
    expect(outOfStock).toHaveStyle({ color: look.stockBadgeWords });
    expect(outOfStock.parent).toHaveStyle({ backgroundColor: look.stockBadge });
    // Add to Cart as a bar across the photo.
    await renderTile(<ProductGrid01 {...props} />);
    const bar = screen.getByRole("button", { name: "Add to Cart, Vintage Santa" });
    expect(bar).toHaveStyle({ backgroundColor: look.bar });
    expect(within(bar).getByText("Add to Cart")).toHaveStyle({ color: look.barWords });
    // ...and as a button under the price: the accent's outline and words, Sold out's words, its outline grey (no field).
    await renderTile(<ProductGrid01 {...props} quickAddStyle="button" />);
    const button = screen.getByRole("button", { name: "Add to Cart, Vintage Santa" });
    expect(button).toHaveStyle({ borderColor: look.accent });
    expect(within(button).getByText("Add to Cart")).toHaveStyle({ color: look.accent });
    const soldOutButton = screen.getByRole("button", { name: "Sold out, Brass Candlestick" });
    expect(soldOutButton).toHaveStyle({ borderColor: "#D4D4D4" });
    expect(within(soldOutButton).getByText("Sold out")).toHaveStyle({ color: look.soldOutButtonWords });
    // Retry, on the accent's fill.
    await renderTile(<ProductGrid01 {...props} products={[]} error />);
    expect(screen.getByRole("button", { name: "Retry" })).toHaveStyle({ backgroundColor: look.accent });
    expect(screen.getByText("Retry")).toHaveStyle({ color: look.retryWords });
  }

  /** The tile's own colours: one of the six where that is the role, else the base's colour written out. */
  const tileOwn: Look = {
    card: colors.background.light,
    photo: "#F1F1F1",
    name: colors.onBackground.light,
    price: colors.onBackground.light,
    oldPrice: "#707070",
    line: "#707070",
    favorite: colors.primary.light,
    soldOutBadge: "#E2E2E2",
    soldOutBadgeWords: colors.onBackground.light,
    saleBadge: colors.primary.light,
    saleBadgeWords: colors.onPrimary.light,
    stockBadge: "#E2E2E2",
    stockBadgeWords: colors.onBackground.light,
    bar: colors.onBackground.light,
    barWords: colors.background.light,
    accent: colors.primary.light,
    soldOutButtonWords: "#707070",
    retryWords: colors.onPrimary.light,
  };

  test("by default every part is drawn in the tile's own colours", async () => {
    await expectEveryPart(fixtures.everyColourPart, tileOwn);
  });

  test("the PM's colours can be the theme's six", async () => {
    await expectEveryPart(fixtures.themeColours, {
      card: colors.primary.light,
      photo: colors.onBackground.light,
      name: colors.onPrimary.light,
      price: colors.onAccent.light,
      oldPrice: colors.background.light,
      line: colors.onPrimary.light,
      favorite: colors.onPrimary.light,
      soldOutBadge: colors.primary.light,
      soldOutBadgeWords: colors.onPrimary.light,
      saleBadge: colors.background.light,
      saleBadgeWords: colors.onBackground.light,
      stockBadge: colors.accent.light,
      stockBadgeWords: colors.onAccent.light,
      bar: colors.background.light,
      barWords: colors.onBackground.light,
      accent: colors.background.light,
      soldOutButtonWords: colors.onPrimary.light,
      retryWords: colors.onBackground.light,
    });
  });

  test("a bad publish of a colour draws the tile's own: hexes cut short or of no colour, words, blanks, a number, a name cut short", async () => {
    await expectEveryPart(fixtures.badColours, tileOwn);
    // A fill for the star that is no colour draws none: only the favourite's outline.
    await renderTile(<ProductGrid01 {...fixtures.badColours} showQuickAdd={false} />);
    expect(screen.queryAllByTestId("icon:heart")).toHaveLength(0);
  });
});

/**
 * fleet-lift-2 story 15 (Ob `255c13d`): one strip at most per card, in the order sold out, low stock, sale, then the
 * tag strips (promo, Final Sale, New). The words are the test's own sentinels, never the tile's defaults (rules 12, 14):
 * a strip is found by the sentinel of the prop that chose it.
 */
describe("ProductGrid01's tag strips (fleet-lift-2 story 15)", () => {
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
    await renderTile(<ProductGrid01 products={[product]} showQuickAdd={false} {...props} />);
    return stripShown();
  };

  test("one strip per card, in order: low stock, then sale, then promo, Final Sale and New", async () => {
    // Low stock (5 left, at the threshold) beats the sale and every tag.
    expect(await shownFor({ ...products.onSale, totalInventory: 5, tags: everyTag })).toEqual(["STRIP-LOW"]);
    // Past the threshold, the sale beats the tags.
    expect(await shownFor({ ...products.onSale, totalInventory: 50, tags: everyTag })).toHaveLength(1);
    expect(screen.getByText(/^STRIP-SALE /)).toBeOnTheScreen();
    // Not on sale: promo, then Final Sale, then New.
    expect(await shownFor({ ...products.santa, totalInventory: 50, tags: everyTag })).toEqual(["STRIP-PROMO"]);
    expect(await shownFor({ ...products.santa, totalInventory: 50, tags: ["tag-new", "tag-final"] })).toEqual(["STRIP-FINAL"]);
    expect(await shownFor({ ...products.santa, totalInventory: 50, tags: ["tag-new"] })).toEqual(["STRIP-NEW"]);
  });

  test("the low-stock strip shows at or under the threshold, never on a product with none left, and not at all with it unset or 0", async () => {
    const lowOnly = { lowStockThreshold: 5, lowStockBadgeLabel: "STRIP-LOW" };
    expect(await shownFor({ ...products.santa, totalInventory: 5 }, lowOnly)).toEqual(["STRIP-LOW"]);
    expect(await shownFor({ ...products.santa, totalInventory: 1 }, lowOnly)).toEqual(["STRIP-LOW"]);
    expect(await shownFor({ ...products.santa, totalInventory: 6 }, lowOnly)).toEqual([]);
    expect(await shownFor({ ...products.santa, totalInventory: 0 }, lowOnly)).toEqual([]);
    expect(await shownFor({ ...products.santa, totalInventory: 1 }, { lowStockBadgeLabel: "STRIP-LOW" })).toEqual([]);
    expect(await shownFor({ ...products.santa, totalInventory: 1 }, { ...lowOnly, lowStockThreshold: 0 })).toEqual([]);
  });

  test("sold out beats the low-stock, sale and tag strips: a product that can't be bought shows only the sold-out strip", async () => {
    const soldOutOnly = { ...sentinels, showSoldOutBadge: true, soldOutLabel: "STRIP-SOLD" };
    const gone = { ...products.onSale, availableForSale: false, totalInventory: 3, tags: everyTag };
    expect(await shownFor(gone, soldOutOnly)).toEqual(["STRIP-SOLD"]);
  });

  test("a tag strip needs its tag set: with the words alone, a tagged product shows none", async () => {
    const wordsOnly = { promoBadgeLabel: "STRIP-PROMO", finalSaleBadgeLabel: "STRIP-FINAL", newBadgeLabel: "STRIP-NEW" };
    expect(await shownFor({ ...products.santa, tags: everyTag }, wordsOnly)).toEqual([]);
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
