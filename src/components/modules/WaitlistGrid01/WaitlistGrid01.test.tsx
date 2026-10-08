import { StyleSheet } from "react-native";
import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { Text } from "react-native";
import { showToast } from "@/core/providers";
import { backdrop, drawnByTile, insideAnotherControl, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures, items } from "./fixtures";
import WaitlistGrid01 from "./index";

/** A card's photo link, found by the product it shows. */
const photoLinkOf = (title: string) => screen.getByRole("imagebutton", { name: new RegExp(`^${title}`) });
/** The card around a photo link, and the grid cell around the card. */
const cardOf = (title: string) => photoLinkOf(title).parent?.parent;
const cellOf = (title: string) => cardOf(title)?.parent;

describe("WaitlistGrid01", () => {
  test("draws a card per size: photo, title, price, size and the date it was added", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    for (const item of fixtures.cards.items) {
      expect(photoLinkOf(item.title)).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: item.title })).toBeOnTheScreen();
      expect(screen.getByText(item.price)).toBeOnTheScreen();
    }
    expect(screen.getByText("Burgundy / M")).toBeOnTheScreen();
    expect(screen.getByText("Oatmeal / L")).toBeOnTheScreen();
    expect(screen.getByText("Added on Sep 28, 2026")).toBeOnTheScreen();
    expect(screen.getByText("Added on Oct 1, 2026")).toBeOnTheScreen();
  });

  test("leaves out Shopify's \"Default Title\" and a date the entry doesn't have", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.queryByText("Default Title")).not.toBeOnTheScreen();
    expect(screen.getByText("Red / S")).toBeOnTheScreen();
    expect(screen.getAllByText(/^Added on/)).toHaveLength(3);
  });

  test("asks for the card-sized photo, draws a sized one as it is, and a blank for none", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(photoLinkOf("Velvet Holiday Dress").children[0]).toHaveProp("source", {
      uri: "https://cdn.shopify.com/s/files/1/velvet-holiday-dress.jpg?width=660",
    });
    expect(photoLinkOf("Cable Knit Cardigan").children[0]).toHaveProp("source", {
      uri: "https://cdn.shopify.com/s/files/1/cable-knit-cardigan_660x.jpg?v=3",
    });
    expect(photoLinkOf("Plaid Flannel Shacket").children[0]).not.toHaveProp("source");
  });

  test("Preauthorize Now pre-orders a size enrolled in pre-order", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    await user.press(screen.getByRole("button", { name: "Preauthorize Now" }));
    expect(onPreorder).toHaveBeenCalledWith(items.preorder);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("Add to Cart adds a size that is back in stock", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    await user.press(screen.getByRole("button", { name: "Add to Cart" }));
    expect(onAddToCart).toHaveBeenCalledWith(items.backInStock);
    expect(onPreorder).not.toHaveBeenCalled();
  });

  test("says In your cart, or Waiting for restock, with nothing to tap", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.getByText("In your cart")).toBeOnTheScreen();
    expect(screen.getByText("Waiting for restock")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "In your cart" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Waiting for restock" })).not.toBeOnTheScreen();
  });

  test('a size whose product is being auctioned says "Being auctioned", with nothing to tap; its photo still opens the product', async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const onPressItem = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.auctioned} onPreorder={onPreorder} onAddToCart={onAddToCart} onPressItem={onPressItem} />);
    expect(screen.getByText("Being auctioned")).toBeOnTheScreen();
    expect(screen.getByText("Waiting for restock")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Being auctioned|Preauthorize Now|Add to Cart/ })).not.toBeOnTheScreen();
    await user.press(photoLinkOf("Flutter Sleeve Blouse"));
    expect(onPressItem).toHaveBeenCalledWith(items.auctioned, { playVideo: true });
    expect(onPreorder).not.toHaveBeenCalled();
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("the PM's words replace Being auctioned; cleared, or a bad publish that isn't words, the tile's own show", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.auctionedRelabelled} />);
    expect(screen.getByText("On the auction block")).toBeOnTheScreen();
    expect(screen.queryByText("Being auctioned")).not.toBeOnTheScreen();
    await renderTile(<WaitlistGrid01 {...fixtures.auctionedLabelCleared} />);
    expect(screen.getByText("Being auctioned")).toBeOnTheScreen();
    await renderTile(<WaitlistGrid01 {...fixtures.auctionedLabelBad} />);
    expect(screen.getByText("Being auctioned")).toBeOnTheScreen();
  });

  test("while a cart write is in flight, the button shows a spinner, is busy and takes no tap", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.busy} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    expect(spinners()).toHaveLength(2);
    for (const name of ["Preauthorize Now", "Add to Cart"]) {
      expect(screen.getByRole("button", { name })).toBeBusy();
      expect(screen.getByRole("button", { name })).toBeDisabled();
      await user.press(screen.getByRole("button", { name }));
    }
    expect(onPreorder).not.toHaveBeenCalled();
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  test("the photo opens the product with its video playing, the title without", async () => {
    const onPressItem = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} onPressItem={onPressItem} />);
    await user.press(screen.getByRole("imagebutton", { name: "Velvet Holiday Dress, play video" }));
    expect(onPressItem).toHaveBeenLastCalledWith(items.preorder, { playVideo: true });
    await user.press(screen.getByRole("button", { name: "Cable Knit Cardigan" }));
    expect(onPressItem).toHaveBeenLastCalledWith(items.backInStock, { playVideo: false });
  });

  test("the star shows whether a product is a favourite, and toggles it", async () => {
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} onToggleFavorite={onToggleFavorite} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: "Add to favorites" })[0]).not.toBeSelected();
    await user.press(screen.getByRole("button", { name: "Remove from favorites" }));
    expect(onToggleFavorite).toHaveBeenCalledWith(items.preorder);
  });

  test("the star is filled on a favourite and an outline on the rest", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toContainElement(screen.getByTestId("icon:star"));
    const notFavorites = screen.getAllByRole("button", { name: "Add to favorites" });
    const outlines = screen.getAllByTestId("icon:star-outline");
    expect(outlines).toHaveLength(3);
    notFavorites.forEach((star, index) => expect(star).toContainElement(outlines[index]));
  });

  test("the star draws the PM's own icons, saved and not saved", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.ownFavoriteIcons} />);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toContainElement(screen.getByTestId("icon:heart"));
    const notFavorites = screen.getAllByRole("button", { name: "Add to favorites" });
    const outlines = screen.getAllByTestId("icon:heart-outline");
    expect(outlines).toHaveLength(3);
    notFavorites.forEach((star, index) => expect(star).toContainElement(outlines[index]));
    expect(screen.queryByTestId("icon:star")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:star-outline")).not.toBeOnTheScreen();
  });

  test("a favourite icon Ionicons doesn't have, or one cleared, draws the star", async () => {
    for (const fixture of [fixtures.badFavoriteIcons, fixtures.favoriteIconsCleared]) {
      await renderTile(<WaitlistGrid01 {...fixture} />);
      expect(screen.getByRole("button", { name: "Remove from favorites" })).toContainElement(screen.getByTestId("icon:star"));
      expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(3);
    }
  });

  test("the bin, named for its product, takes the size off the waitlist", async () => {
    const onRemove = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} onRemove={onRemove} />);
    expect(screen.getAllByRole("button", { name: /from waitlist$/ })).toHaveLength(4);
    await user.press(screen.getByRole("button", { name: "Remove Plaid Flannel Shacket from waitlist" }));
    expect(onRemove).toHaveBeenCalledWith(items.waiting);
  });

  test("badges a product with a video", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.getAllByTestId("icon:play")).toHaveLength(1);
  });

  test("the PM can hide the star, the video badge, the bin, the size and the date", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.extrasHidden} />);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:play")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /from waitlist$/ })).not.toBeOnTheScreen();
    expect(screen.queryByText("Burgundy / M")).not.toBeOnTheScreen();
    expect(screen.queryByText(/^Added on/)).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Preauthorize Now" })).toBeOnTheScreen();
  });

  test("the PM's words replace every label, screen-reader ones included", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.relabelled} />);
    expect(screen.getByRole("button", { name: "Pre-order" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back! Add to Bag" })).toBeOnTheScreen();
    expect(screen.getByText("Already in your bag")).toBeOnTheScreen();
    expect(screen.getByText("Sold out for now")).toBeOnTheScreen();
    expect(screen.getByText("Saved Sep 28, 2026")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Stop waiting for Velvet Holiday Dress" })).toBeOnTheScreen();
  });

  test("the PM's words replace the screen-reader labels of the photo and the star", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.screenReaderRelabelled} />);
    expect(screen.getByRole("imagebutton", { name: "Watch Velvet Holiday Dress" })).toBeOnTheScreen();
    expect(screen.getByRole("imagebutton", { name: "Cable Knit Cardigan" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Take off wishlist" })).toBeSelected();
    expect(screen.getAllByRole("button", { name: "Save to wishlist" })).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
  });

  test("two columns: the grid's edges outside, the gap between the cards", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(cellOf("Velvet Holiday Dress")).toHaveStyle({ paddingLeft: 16, paddingRight: 4, paddingBottom: 16 });
    expect(cellOf("Cable Knit Cardigan")).toHaveStyle({ paddingLeft: 4, paddingRight: 16 });
  });

  test("one column: every card spans the grid between its edges", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.oneColumn} />);
    for (const item of fixtures.oneColumn.items) {
      expect(cellOf(item.title)).toHaveStyle({ paddingLeft: 16, paddingRight: 16 });
    }
  });

  test("shows a spinner while the waitlist loads, announced to screen readers", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.loading} />);
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: "Loading your waitlist" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("the PM's words replace what the spinner says", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.loadingRelabelled} />);
    expect(screen.getByRole("progressbar", { name: "Finding your sizes" })).toBeOnTheScreen();
  });

  test("on an error, says so and offers Retry", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByText("Couldn't load your waitlist")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("the PM's words replace the error message and Retry", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.errorRelabelled} />);
    expect(screen.getByText("Your waitlist didn't load")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });

  test("with nothing on the waitlist, draws only its children: the screen shows its own empty state", async () => {
    await renderTile(
      <WaitlistGrid01 {...fixtures.empty}>
        <Text>Waitlist</Text>
      </WaitlistGrid01>,
    );
    expect(screen.getByText("Waitlist")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
  });

  test("draws the tiles in its children above the cards", async () => {
    await renderTile(
      <WaitlistGrid01 {...fixtures.cards}>
        <Text>Waitlist</Text>
      </WaitlistGrid01>,
    );
    expect(screen.getByText("Waitlist")).toBeOnTheScreen();
    expect(screen.getAllByRole("imagebutton")).toHaveLength(4);
  });

  test("renders nothing, children included, when hidden", async () => {
    await renderTile(
      <WaitlistGrid01 {...fixtures.hidden}>
        <Text>Waitlist</Text>
      </WaitlistGrid01>,
    );
    expect(drawnByTile()).toHaveLength(0);
  });

  test("still draws every card when a bad publish sends words and out-of-range numbers", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getAllByRole("imagebutton")).toHaveLength(4);
    // Two columns, the gap at its 4 minimum, the left edge and the corners kept, the 4:5 photo.
    expect(cellOf("Velvet Holiday Dress")).toHaveStyle({ paddingLeft: 16, paddingRight: 2, paddingTop: 0 });
    expect(cellOf("Cable Knit Cardigan")).toHaveStyle({ paddingLeft: 2, paddingRight: 16 });
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ borderRadius: 16 });
    expect(photoLinkOf("Velvet Holiday Dress").children[0]).toHaveStyle({ aspectRatio: 4 / 5 });
  });
});

describe("WaitlistGrid01, the Success! sheet", () => {
  /** The row of the line just added: its photo first, then its title and price. */
  const addedLine = () => screen.getByText("Linen Shirt Dress").parent?.parent;
  /** The sheet's window, which Android's back button reaches: the Modal holding the heading. */
  function sheetWindow() {
    let element: HostElement | null = screen.getByRole("header", { name: "Success!" });
    while (element && element.type !== "Modal") element = element.parent;
    if (!element) throw new Error("the sheet isn't open");
    return element;
  }

  test("isn't there until a card's add lands", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.queryByText("Success!")).not.toBeOnTheScreen();
  });

  test("shows Success! and the line just added: its photo, title and price", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} />);
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
    expect(screen.getByText("$58.00")).toBeOnTheScreen();
    expect(addedLine()?.children[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/dress_288x.jpg" });
    expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toBeEnabled();
  });

  test("keeps a plain square where the photo goes when the line has none", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetWithoutPhoto} />);
    expect(addedLine()?.children[0]).not.toHaveProp("source");
  });

  test("stays up when the grid is hidden behind it", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetOverHiddenGrid} />);
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
  });

  test("Proceed to Checkout opens checkout; Continue Shopping and the close button close the sheet", async () => {
    const onCheckout = jest.fn();
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} onCheckout={onCheckout} onCloseSheet={onCloseSheet} />);
    await user.press(screen.getByRole("button", { name: "Proceed to Checkout" }));
    expect(onCheckout).toHaveBeenCalledTimes(1);
    expect(onCloseSheet).not.toHaveBeenCalled();
    await user.press(screen.getByRole("button", { name: "Continue Shopping" }));
    await user.press(screen.getByRole("button", { name: "Close" }));
    expect(onCloseSheet).toHaveBeenCalledTimes(2);
  });

  test("a tap on the dimmed backdrop closes the sheet, a tap on the sheet itself doesn't", async () => {
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} onCloseSheet={onCloseSheet} />);
    await user.press(screen.getByRole("header", { name: "Success!" }));
    expect(onCloseSheet).not.toHaveBeenCalled();
    await user.press(backdrop("Close"));
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  test("screen readers reach each of the sheet's buttons on its own; the backdrop is a Close button beside the sheet", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} />);
    for (const name of ["Close", "Proceed to Checkout", "Continue Shopping"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(backdrop("Close")).toBeEmptyElement();
  });

  test("Android's back button closes the sheet", async () => {
    const onCloseSheet = jest.fn();
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} onCloseSheet={onCloseSheet} />);
    await fireEvent(sheetWindow(), "requestClose");
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  test("while checkout opens: a spinner on Proceed to Checkout, and both buttons wait", async () => {
    const onCheckout = jest.fn();
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetCheckingOut} onCheckout={onCheckout} onCloseSheet={onCloseSheet} />);
    expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toBeBusy();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toBeDisabled();
    await user.press(screen.getByRole("button", { name: "Proceed to Checkout" }));
    await user.press(screen.getByRole("button", { name: "Continue Shopping" }));
    expect(onCheckout).not.toHaveBeenCalled();
    expect(onCloseSheet).not.toHaveBeenCalled();
  });

  test("a toast, like checkout failing to open, shows on top of the sheet", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} />);
    await act(async () => showToast("Couldn't open checkout. Try again.", "error"));
    expect(screen.getByText("Couldn't open checkout. Try again.")).toBeOnTheScreen();
  });

  test("keeps clear of the home indicator", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} />);
    expect(screen.getByText("Success!").parent?.parent).toHaveStyle({ paddingBottom: 34 });
  });

  test("shows the PM's heading and button labels, and reads them to screen readers", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetRelabelled} />);
    expect(screen.getByRole("header", { name: "Added to Your Bag" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Check Out Now" })).toHaveTextContent("Check Out Now");
    expect(screen.getByRole("button", { name: "Keep Browsing" })).toHaveTextContent("Keep Browsing");
    expect(backdrop("Dismiss")).toBeEmptyElement();
  });

  test("still draws when a bad publish sends words and out-of-range corner radii", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetBadValues} />);
    expect(screen.getByText("Success!").parent?.parent).toHaveStyle({ borderTopLeftRadius: 16, borderTopRightRadius: 16 });
    expect(addedLine()?.children[0]).toHaveStyle({ borderRadius: 16 });
  });
});

// Every product card's photo follows the app's Product Photos unless its own field says otherwise (2026-10-08):
// the tile takes the fit and the shape.
describe("WaitlistGrid01's product photos", () => {
  /** How each product photo on screen fills its frame. */
  const photoFits = () =>
    screen.container
      .queryAll((element) => typeof element.type === "string" && typeof element.props.resizeMode === "string" && !!element.props.source?.uri)
      .map((element) => element.props.resizeMode as string);

  test("cover by default; the fit it's given, and anything else as the default", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(photoFits().length).toBeGreaterThan(0);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    await renderTile(<WaitlistGrid01 {...fixtures.cards} imageFit="contain" />);
    expect(photoFits()).toContain("contain");
    await renderTile(<WaitlistGrid01 {...fixtures.cards} imageFit={"stretch" as "cover"} />);
    expect(new Set(photoFits())).toEqual(new Set(["cover"]));
    // The 2:3 shape, on the photo's frame.
    await renderTile(<WaitlistGrid01 {...fixtures.cards} imageAspectRatio="2:3" />);
    expect(screen.container.queryAll((element) => element.props.style && StyleSheet.flatten(element.props.style)?.aspectRatio === 2 / 3).length).toBeGreaterThan(0);
  });
});
