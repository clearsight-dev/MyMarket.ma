import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { drawnByTile, insideAnotherControl, renderTile, waitForFrame } from "@/test/renderTile";
import { fixtures, products } from "./fixtures";
import ProductGrid01 from "./index";

describe("ProductGrid01", () => {
  test("draws a card per product: photo, title and price", async () => {
    await renderTile(<ProductGrid01 {...fixtures.cards} />);
    for (const product of fixtures.cards.products) {
      expect(screen.getByRole("imagebutton", { name: new RegExp(`^${product.title}`) })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: product.title })).toBeOnTheScreen();
    }
    expect(screen.getAllByText("$42.99")).toHaveLength(3);
    expect(screen.getByText("$12.99")).toBeOnTheScreen();
  });

  test("strikes the compare-at price through on a product that's on sale", async () => {
    await renderTile(<ProductGrid01 {...fixtures.cards} />);
    expect(screen.getByText("$19.99")).toHaveStyle({ textDecorationLine: "line-through" });
  });

  test("a photo opens the product with its video playing, the title without", async () => {
    const onPressProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGrid01 {...fixtures.cards} onPressProduct={onPressProduct} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tree Ornaments, play video" }));
    expect(onPressProduct).toHaveBeenLastCalledWith(products.withVideo, { playVideo: true });
    await user.press(screen.getByRole("button", { name: "Vintage Santa" }));
    expect(onPressProduct).toHaveBeenLastCalledWith(products.santa, { playVideo: false });
  });

  test("the star shows whether a product is a favourite, and toggles it", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGrid01 {...fixtures.cards} onToggleFavorite={onToggleFavorite} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(3);
    await user.press(screen.getByRole("button", { name: "Remove from favorites" }));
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

  test("badges a product with a video, and one in an auction", async () => {
    await renderTile(<ProductGrid01 {...fixtures.cards} />);
    expect(screen.getAllByTestId("icon:play")).toHaveLength(1);
    expect(screen.getAllByText("Being Auctioned")).toHaveLength(1);
  });

  test("the PM can hide the star, the badges and the compare-at price", async () => {
    await renderTile(<ProductGrid01 {...fixtures.badgesHidden} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:play")).not.toBeOnTheScreen();
    expect(screen.queryByText("Being Auctioned")).not.toBeOnTheScreen();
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
    expect(screen.getByRole("button", { name: "Vintage Santa" })).toBeOnTheScreen();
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
    test("is off by default: the cards look as they always have", async () => {
      await renderTile(<ProductGrid01 {...fixtures.cards} />);
      expect(screen.queryByRole("button", { name: /Add to Cart/ })).not.toBeOnTheScreen();
      expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
    });

    test("shows under each card's price, named with its product, and a tap passes that product to the screen", async () => {
      const onQuickAdd = jest.fn();
      const onPressProduct = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductGrid01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} onPressProduct={onPressProduct} />);
      expect(screen.getAllByText("Add to Cart")).toHaveLength(2);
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
      for (const button of screen.getAllByRole("button", { name: /^(Add to Cart|Sold out|Being Auctioned), / })) {
        expect(insideAnotherControl(button)).toBe(false);
      }
      expect(insideAnotherControl(screen.getByRole("progressbar", { name: "Adding to cart" }))).toBe(false);
    });

    test("is disabled with Sold out on a product that can't be bought, and with the badge's word on one in an auction", async () => {
      const onQuickAdd = jest.fn();
      const user = userEvent.setup();
      await renderTile(<ProductGrid01 {...fixtures.quickAdd} onQuickAdd={onQuickAdd} />);
      const soldOut = screen.getByRole("button", { name: "Sold out, Brass Candlestick" });
      const inAuction = screen.getByRole("button", { name: "Being Auctioned, Auction Bowl" });
      expect(soldOut).toBeDisabled();
      expect(inAuction).toBeDisabled();
      expect(screen.getByText("Sold out")).toBeOnTheScreen();
      // The badge on the photo, and the button.
      expect(screen.getAllByText("Being Auctioned")).toHaveLength(2);
      await user.press(soldOut);
      await user.press(inAuction);
      expect(onQuickAdd).not.toHaveBeenCalled();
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
      expect(screen.getByText("Grab It")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Brass Candlestick: All Gone" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Auction Bowl: Live Now" })).toBeDisabled();
      expect(screen.getByRole("progressbar", { name: "Putting it in your bag" })).toBeOnTheScreen();
      expect(screen.queryByText("Add to Cart")).not.toBeOnTheScreen();
    });

    test("a label the PM emptied falls back to its default, so the button and spinner always have a name", async () => {
      await renderTile(<ProductGrid01 {...fixtures.quickAddLabelsCleared} />);
      expect(screen.getByRole("button", { name: "Add to Cart, Vintage Santa" })).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Sold out, Brass Candlestick" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Being Auctioned, Auction Bowl" })).toBeDisabled();
      expect(screen.getByRole("progressbar", { name: "Adding to cart" })).toBeOnTheScreen();
    });
  });

  describe("icons", () => {
    test("the button starts with a cart, and the star is filled on a favourite", async () => {
      await renderTile(<ProductGrid01 {...fixtures.cards} showQuickAdd />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(4);
      expect(screen.getAllByTestId("icon:star")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(3);
    });

    test("the PM can pick the cart icon and the favourite's two icons", async () => {
      await renderTile(<ProductGrid01 {...fixtures.ownIcons} />);
      expect(screen.getAllByTestId("icon:bag-outline")).toHaveLength(4);
      expect(screen.getAllByTestId("icon:heart")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:heart-outline")).toHaveLength(3);
      expect(screen.queryByTestId("icon:cart-outline")).not.toBeOnTheScreen();
      expect(screen.queryByTestId("icon:star")).not.toBeOnTheScreen();
    });

    test("an icon name the set doesn't have falls back to the default", async () => {
      await renderTile(<ProductGrid01 {...fixtures.unknownIcons} />);
      expect(screen.getAllByTestId("icon:cart-outline")).toHaveLength(4);
      expect(screen.getAllByTestId("icon:star")).toHaveLength(1);
      expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(3);
    });
  });

  test("screen-reader labels a PM cleared fall back to the defaults, so every control keeps a name", async () => {
    await renderTile(<ProductGrid01 {...fixtures.screenReaderLabelsCleared} />);
    expect(screen.getByRole("imagebutton", { name: "Tree Ornaments, play video" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(3);
    await renderTile(<ProductGrid01 {...fixtures.loadingLabelsCleared} />);
    expect(screen.getByRole("progressbar", { name: "Loading products" })).toBeOnTheScreen();
  });
});
