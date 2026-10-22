import { StyleSheet } from "react-native";
import { describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { Text } from "react-native";
import { showToast, THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, spinners, type HostElement } from "@/test/renderTile";
import { fixtures, items } from "./fixtures";
import WaitlistGrid01 from "./index";

/**
 * Each list of photos the grid sent to the image cache. The native image views are React Native's
 * Image here, as in every test. (Jest only lets a stand-in read a name starting "mock".)
 */
const mockPrefetchImages = jest.fn<(urls: ReadonlyArray<string | null | undefined>) => void>();
jest.mock("@tiledev/react-native-performant-image", () => {
  const { Image } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Image, default: Image, usePrefetchImages: (urls: ReadonlyArray<string | null | undefined>) => mockPrefetchImages(urls) };
});

const { colors } = THEME;

/** A card's photo link, found by the product it shows. */
const photoLinkOf = (title: string) => screen.getByRole("imagebutton", { name: new RegExp(`^${title}`) });
/** The card around a photo link, and the grid cell around the card. */
const cardOf = (title: string) => photoLinkOf(title).parent?.parent;
const cellOf = (title: string) => cardOf(title)?.parent;

describe("WaitlistGrid01", () => {
  test("draws a card per size: photo, title, and the price and size on one line; no date unless the PM asks", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    for (const item of fixtures.cards.items) {
      expect(photoLinkOf(item.variant.product.title)).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: item.variant.product.title })).toBeOnTheScreen();
    }
    expect(screen.getByText("$68.00 · Burgundy / M")).toBeOnTheScreen();
    expect(screen.getByText("$54.00 · Oatmeal / L")).toBeOnTheScreen();
    expect(screen.queryByText(/^Added on/)).not.toBeOnTheScreen();
    await renderTile(<WaitlistGrid01 {...fixtures.cardsWithDates} />);
    expect(screen.getByText("Added on Sep 28, 2026")).toBeOnTheScreen();
    expect(screen.getByText("Added on Oct 1, 2026")).toBeOnTheScreen();
  });

  // Decided 2026-10-08, Head of Engineering ("C6"): the Favorites card's shape and sizes.
  test("the Favorites card: a square photo, no border or rounding, 14-point title and price", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ borderWidth: 0, borderRadius: 0, backgroundColor: colors.background.light });
    expect(photoLinkOf("Velvet Holiday Dress").children[0]).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Velvet Holiday Dress")).toHaveStyle({ fontSize: 14, lineHeight: 19 });
    expect(screen.getByText("$68.00 · Burgundy / M")).toHaveStyle({ fontSize: 14, fontWeight: "600" });
    expect(screen.getByText(" · Burgundy / M")).toHaveStyle({ fontSize: 12.5, color: "#707070" });
  });

  test("leaves out Shopify's \"Default Title\" and a date the entry doesn't have", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cardsWithDates} />);
    expect(screen.queryByText(/Default Title/)).not.toBeOnTheScreen();
    expect(screen.getByText("$45.00")).toBeOnTheScreen();
    expect(screen.getByText("$49.00 · Red / S")).toBeOnTheScreen();
    expect(screen.getAllByText(/^Added on/)).toHaveLength(3);
  });

  test("a date that can't be read shows nothing, never \"Invalid Date\"", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.unreadableDates} />);
    expect(screen.getAllByRole("imagebutton")).toHaveLength(3);
    expect(screen.queryByText(/^Added on/)).not.toBeOnTheScreen();
    expect(screen.queryByText(/Invalid/)).not.toBeOnTheScreen();
  });

  test("a size it can't draw is left out, and a price that can't be read shows nothing; the rest still draw", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.badItems} />);
    expect(screen.getAllByRole("imagebutton")).toHaveLength(2);
    expect(photoLinkOf("Cable Knit Cardigan")).toBeOnTheScreen();
    expect(screen.getByText("$68.00 · Burgundy / M")).toBeOnTheScreen();
    expect(screen.getByText(" · Oatmeal / L")).toBeOnTheScreen();
    expect(screen.queryByText(/lots|NaN/)).not.toBeOnTheScreen();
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

  test("a size without a photo of its own shows its product's; its own wins when it has one", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(photoLinkOf("Leather Crossbody Bag").children[0]).toHaveProp("source", {
      uri: "https://cdn.shopify.com/s/files/1/leather-crossbody-bag.jpg?width=660",
    });
    // The dress's product has a photo of its own too (velvet-holiday-dress-front.jpg).
    expect(photoLinkOf("Velvet Holiday Dress").children[0]).toHaveProp("source", {
      uri: "https://cdn.shopify.com/s/files/1/velvet-holiday-dress.jpg?width=660",
    });
  });

  test("Pre-order Now pre-orders a size enrolled in pre-order", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    await user.press(screen.getByRole("button", { name: "Pre-order Now" }));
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

  test("a flag on each photo says where the size stands; only a size to pre-order or add has a button", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    for (const flag of ["Pre-order", "Back in stock", "Waiting for restock"]) expect(screen.getByText(flag)).toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: /^(Pre-order Now|Add to Cart)$/ })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Waiting for restock" })).not.toBeOnTheScreen();
  });

  test("a size the cart already holds: the In your cart flag, and a greyed In your cart that takes no tap", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.getAllByText("In your cart")).toHaveLength(2);
    const greyed = screen.getByRole("button", { name: "In your cart" });
    expect(greyed).toBeDisabled();
    expect(greyed).toHaveStyle({ height: 36, borderRadius: 18, backgroundColor: "#F1F1F1" });
    await renderTile(<WaitlistGrid01 {...fixtures.inCartColored} />);
    expect(screen.getByRole("button", { name: "In your cart" })).toHaveStyle({ backgroundColor: "#ECEFF1" });
  });

  test("the flags' colors: a size to buy in the brand's, the rest on the page's, Being auctioned in the product card's dark", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.auctioned} />);
    expect(screen.getByText("Being auctioned").parent).toHaveStyle({ backgroundColor: "#111111" });
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(screen.getByText("Pre-order").parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Pre-order")).toHaveStyle({ color: colors.onPrimary.light, fontSize: 10, fontWeight: "700" });
    expect(screen.getByText("Waiting for restock").parent).toHaveStyle({ backgroundColor: colors.background.light });
    await renderTile(<WaitlistGrid01 {...fixtures.flagsColored} />);
    expect(screen.getByText("Back in stock").parent).toHaveStyle({ backgroundColor: "#2E7D32" });
    expect(screen.getByText("Back in stock")).toHaveStyle({ color: "#FAFAFA" });
    expect(screen.getByText("Waiting for restock").parent).toHaveStyle({ backgroundColor: "#ECEFF1" });
  });

  test("the PM can hide the flags; Being auctioned still shows, so the card always says why it has no button", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.flagsHidden} />);
    for (const flag of ["Pre-order", "Back in stock", "Waiting for restock"]) expect(screen.queryByText(flag)).not.toBeOnTheScreen();
    expect(screen.getByText("Being auctioned")).toBeOnTheScreen();
    expect(screen.getAllByText("In your cart")).toHaveLength(1);
  });

  test("the PM's words replace the flags'", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.flagsRelabelled} />);
    expect(screen.getByText("Pre-order open")).toBeOnTheScreen();
    expect(screen.getByText("It's back")).toBeOnTheScreen();
  });

  test("when the shopper's filters leave nothing, says so under the header", async () => {
    await renderTile(
      <WaitlistGrid01 {...fixtures.noMatch}>
        <Text>Filter</Text>
      </WaitlistGrid01>,
    );
    expect(screen.getByText("Filter")).toBeOnTheScreen();
    expect(screen.getByText("Nothing on your waitlist matches these filters.")).toBeOnTheScreen();
    await renderTile(<WaitlistGrid01 {...fixtures.noMatchRelabelled} />);
    expect(screen.getByText("No sizes like that yet.")).toBeOnTheScreen();
    await renderTile(<WaitlistGrid01 {...fixtures.noMatchLabelCleared} />);
    expect(screen.getByText("Nothing on your waitlist matches these filters.")).toBeOnTheScreen();
  });

  test('a size whose product is being auctioned says "Being auctioned", with nothing to tap; its photo still opens the product', async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const onPressItem = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.auctioned} onPreorder={onPreorder} onAddToCart={onAddToCart} onPressItem={onPressItem} />);
    expect(screen.getByText("Being auctioned")).toBeOnTheScreen();
    expect(screen.getByText("Waiting for restock")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Being auctioned|Pre-order Now|Add to Cart/ })).not.toBeOnTheScreen();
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
    for (const name of ["Pre-order Now", "Add to Cart"]) {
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

  test("favourites that aren't a list of ids star nothing", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.favoriteIdsNotAList} />);
    expect(screen.queryByRole("button", { name: "Remove from favorites" })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button", { name: "Add to favorites" })).toHaveLength(4);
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
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toBeOnTheScreen();
  });

  test("the PM's words replace every label, screen-reader ones included", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.relabelled} />);
    expect(screen.getByRole("button", { name: "Pre-order" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back! Add to Bag" })).toBeOnTheScreen();
    expect(screen.getAllByText("Already in your bag")).toHaveLength(2);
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
      expect(cellOf(item.variant.product.title)).toHaveStyle({ paddingLeft: 16, paddingRight: 16 });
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
    // Two columns, the gap at its 4 minimum, the left edge and the square corners kept, the square photo.
    expect(cellOf("Velvet Holiday Dress")).toHaveStyle({ paddingLeft: 16, paddingRight: 2, paddingTop: 0 });
    expect(cellOf("Cable Knit Cardigan")).toHaveStyle({ paddingLeft: 2, paddingRight: 16 });
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ borderRadius: 0 });
    expect(photoLinkOf("Velvet Holiday Dress").children[0]).toHaveStyle({ aspectRatio: 1 });
  });
});

// The earlier waitlist card, as a layout (2026-10-14): `cardLayout: "band"`.
describe("WaitlistGrid01, the banded card", () => {
  /** The stars drawn in a colour: a fill is the favourite icon's shape in the fill colour. */
  const starsIn = (color: string) => screen.queryAllByTestId("icon:star").filter((icon) => icon.props.color === color);

  test("the bin beside the title, then the price, the size and the date each on a line of their own", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.banded} />);
    expect(screen.getByText("$68.00")).toBeOnTheScreen();
    expect(screen.getByText("Burgundy / M")).toBeOnTheScreen();
    expect(screen.getByText("Added on Sep 28, 2026")).toBeOnTheScreen();
    expect(screen.queryByText(/ · /)).not.toBeOnTheScreen();
    const bin = screen.getByRole("button", { name: "Remove Velvet Holiday Dress from waitlist" });
    expect(bin.parent).toContainElement(screen.getByRole("button", { name: "Velvet Holiday Dress" }));
    for (const icon of screen.getAllByTestId("icon:trash-outline")) expect(icon).toHaveProp("color", "#B3261E");
  });

  test("a 50-point band across every card's foot: Pre-order Now and Add to Cart to tap, the rest in words", async () => {
    const onPreorder = jest.fn();
    const onAddToCart = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.banded} onPreorder={onPreorder} onAddToCart={onAddToCart} />);
    const preorder = screen.getByRole("button", { name: "Pre-order Now" });
    expect(preorder).toHaveStyle({ height: 50, backgroundColor: colors.primary.light });
    expect(preorder).not.toHaveStyle({ borderRadius: 18 });
    await user.press(preorder);
    expect(onPreorder).toHaveBeenCalledWith(items.preorder);
    await user.press(screen.getByRole("button", { name: "Add to Cart" }));
    expect(onAddToCart).toHaveBeenCalledWith(items.backInStock);
    const inCart = screen.getByRole("button", { name: "In your cart" });
    expect(inCart).toBeDisabled();
    expect(inCart).toHaveStyle({ height: 50, backgroundColor: "#F1F1F1" });
    // A size still waiting, and one being auctioned: the band says so, with nothing to tap.
    for (const words of ["Waiting for restock", "Being auctioned"]) {
      expect(screen.getByText(words).parent).toHaveStyle({ height: 50, backgroundColor: "#F1F1F1" });
      expect(screen.queryByRole("button", { name: words })).not.toBeOnTheScreen();
    }
  });

  test("no flags when the PM hides them, Being auctioned included: the band says where each size stands", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.banded} />);
    for (const flag of ["Pre-order", "Back in stock"]) expect(screen.queryByText(flag)).not.toBeOnTheScreen();
    expect(screen.getAllByText("In your cart")).toHaveLength(1);
    expect(screen.getAllByText("Waiting for restock")).toHaveLength(1);
    expect(screen.getAllByText("Being auctioned")).toHaveLength(1);
    await renderTile(<WaitlistGrid01 {...fixtures.bandedWithFlags} />);
    expect(screen.getAllByText("Being auctioned")).toHaveLength(2);
    expect(screen.getAllByText("Waiting for restock")).toHaveLength(2);
  });

  test("framed: the PM's border colour on the card's frame; a bad publish keeps the grey (ENG-940)", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.banded} cardBorderColor="#E4E3E3" />);
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ borderWidth: 1, borderColor: "#E4E3E3" });
    await renderTile(<WaitlistGrid01 {...fixtures.banded} cardBorderColor="grey-ish" />);
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ borderColor: "#E2E2E2" });
  });

  test("framed: a 1-point border, corners of 16, a 4:5 photo, and a fill under the star's outline", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.banded} />);
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ borderWidth: 1, borderRadius: 16, borderColor: "#E2E2E2" });
    expect(photoLinkOf("Velvet Holiday Dress").children[0]).toHaveStyle({ aspectRatio: 4 / 5 });
    const fill = colors.background.light;
    const notFavorites = screen.getAllByRole("button", { name: "Add to favorites" });
    expect(notFavorites).toHaveLength(4);
    expect(starsIn(fill)).toHaveLength(4);
    notFavorites.forEach((star, index) => {
      expect(star).toContainElement(starsIn(fill)[index]);
      expect(star).toContainElement(screen.getAllByTestId("icon:star-outline")[index]);
    });
    // The favourite's own icon is filled already: one star, in the star's colour.
    expect(starsIn(colors.primary.light)).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Remove from favorites" })).toContainElement(starsIn(colors.primary.light)[0]);
  });

  test("while a cart write is in flight, the band shows a spinner, is busy and takes no tap", async () => {
    const onPreorder = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.bandedBusy} onPreorder={onPreorder} />);
    expect(spinners()).toHaveLength(1);
    const band = screen.getByRole("button", { name: "Pre-order Now" });
    expect(band).toBeBusy();
    expect(band).toHaveStyle({ height: 50 });
    await user.press(band);
    expect(onPreorder).not.toHaveBeenCalled();
  });

  test("a layout the grid doesn't know is the compact card, and a fill that isn't a colour is none", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.badLayoutAndFill} />);
    expect(screen.getByText("$68.00 · Burgundy / M")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toHaveStyle({ height: 36, borderRadius: 18 });
    // The compact card's flag, not a band.
    expect(screen.getByText("Waiting for restock").parent).not.toHaveStyle({ height: 50 });
    expect(screen.getAllByTestId("icon:star")).toHaveLength(1);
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

  test("shows the card's photo: a size with none of its own shows its product's, at the card size", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetProductPhoto} />);
    expect(addedLine()?.children[0]).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/linen-shirt-dress.jpg?width=660" });
  });

  test("goes once there's no size just added", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} />);
    expect(screen.getByRole("header", { name: "Success!" })).toBeOnTheScreen();
    await screen.rerender(<WaitlistGrid01 {...fixtures.successSheet} addedVariant={null} />);
    expect(screen.queryByRole("header", { name: "Success!" })).not.toBeOnTheScreen();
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
    await user.press(sheetBackdrop("success-sheet-backdrop"));
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  test("screen readers reach each of the sheet's buttons on its own, Close the only Close: the backdrop is no button to them, and a tap on it still closes the sheet", async () => {
    const onCloseSheet = jest.fn();
    const user = userEvent.setup();
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} onCloseSheet={onCloseSheet} />);
    for (const name of ["Close", "Proceed to Checkout", "Continue Shopping"]) {
      expect(insideAnotherControl(screen.getByRole("button", { name }))).toBe(false);
    }
    expect(screen.getAllByRole("button", { name: "Close", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("success-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    expect(backdrop).toBeEmptyElement();
    await user.press(backdrop);
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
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
    // The PM's word for Close is the close button's alone: the backdrop has no name.
    expect(screen.getAllByRole("button", { name: "Dismiss", includeHiddenElements: true })).toHaveLength(1);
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

describe("WaitlistGrid01, photos to the image cache", () => {
  /** The URL each card's photo loads, in the cards' order. */
  const cardPhotoUrls = () =>
    screen.getAllByRole("imagebutton").flatMap((photoLink) => {
      const uri = (photoLink.children[0] as HostElement).props.source?.uri;
      return typeof uri === "string" ? [uri] : [];
    });

  test("sends nothing unless asked", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<WaitlistGrid01 {...fixtures.cards} />);
    expect(mockPrefetchImages).toHaveBeenCalled();
    for (const [urls] of mockPrefetchImages.mock.calls) expect(urls).toEqual([]);
  });

  test("asked, sends every card's photo, exactly the URL the card loads", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<WaitlistGrid01 {...fixtures.prefetching} />);
    const [sent] = mockPrefetchImages.mock.lastCall ?? [];
    expect(sent).toEqual([
      "https://cdn.shopify.com/s/files/1/velvet-holiday-dress.jpg?width=660",
      "https://cdn.shopify.com/s/files/1/cable-knit-cardigan_660x.jpg?v=3",
      "https://cdn.shopify.com/s/files/1/leather-crossbody-bag.jpg?width=660",
    ]);
    expect(sent).toEqual(cardPhotoUrls());
  });

  test("a new list only when the items change", async () => {
    mockPrefetchImages.mockClear();
    await renderTile(<WaitlistGrid01 {...fixtures.prefetching} />);
    const [first] = mockPrefetchImages.mock.lastCall ?? [];
    await screen.rerender(<WaitlistGrid01 {...fixtures.prefetching} columns="1" />);
    expect(mockPrefetchImages.mock.lastCall?.[0]).toBe(first);
    await screen.rerender(<WaitlistGrid01 {...fixtures.prefetching} items={[items.backInStock]} />);
    expect(mockPrefetchImages.mock.lastCall?.[0]).not.toBe(first);
    expect(mockPrefetchImages.mock.lastCall?.[0]).toEqual(["https://cdn.shopify.com/s/files/1/cable-knit-cardigan_660x.jpg?v=3"]);
  });
});

describe("WaitlistGrid01, every fill's words have a field of their own (§6.2 rule 17)", () => {
  test("the card's size and date in the PM's colour, compact and banded; unset, grey as before", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.cardsWithDates} {...fixtures.ownTextColors} />);
    expect(screen.getByText(" · Burgundy / M")).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("Added on Sep 28, 2026")).toHaveStyle({ color: "#101010" });
    // The price keeps its own.
    expect(screen.getByText("$68.00 · Burgundy / M")).toHaveStyle({ color: colors.onBackground.light });
    await renderTile(<WaitlistGrid01 {...fixtures.banded} {...fixtures.ownTextColors} />);
    expect(screen.getByText("Burgundy / M")).toHaveStyle({ color: "#101010" });
    expect(screen.getByText("Added on Sep 28, 2026")).toHaveStyle({ color: "#101010" });
    await renderTile(<WaitlistGrid01 {...fixtures.cardsWithDates} />);
    expect(screen.getByText(" · Burgundy / M")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Added on Sep 28, 2026")).toHaveStyle({ color: "#707070" });
  });

  test("the Success! sheet: its heading, the line's title and price, and Proceed to Checkout's words and spinner", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} {...fixtures.ownTextColors} />);
    expect(screen.getByRole("header", { name: "Success!" })).toHaveStyle({ color: "#202020" });
    expect(screen.getByText("Linen Shirt Dress")).toHaveStyle({ color: "#202020" });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: "#202020" });
    expect(screen.getByText("Proceed to Checkout")).toHaveStyle({ color: "#303030" });
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetCheckingOut} {...fixtures.ownTextColors} />);
    expect(spinners()).toHaveLength(1);
    expect(spinners()[0]).toHaveProp("color", "#303030");
  });

  test("unset, the sheet keeps today's: ink for its words, the words on the accent for Proceed to Checkout", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.successSheet} />);
    expect(screen.getByRole("header", { name: "Success!" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Linen Shirt Dress")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("$58.00")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Proceed to Checkout")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<WaitlistGrid01 {...fixtures.successSheetCheckingOut} />);
    expect(spinners()[0]).toHaveProp("color", colors.onPrimary.light);
  });
});

describe("WaitlistGrid01, a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", () => {
  test("the cards: their fill, words, flags, buttons, star and bin", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.badColours} />);
    expect(cardOf("Velvet Holiday Dress")).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("Velvet Holiday Dress")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("$68.00 · Burgundy / M")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText(" · Burgundy / M")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("Pre-order").parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Pre-order")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Waiting for restock").parent).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByText("Waiting for restock")).toHaveStyle({ color: "#707070" });
    expect(screen.getByRole("button", { name: "Pre-order Now" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Pre-order Now")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByRole("button", { name: "In your cart" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(within(screen.getByRole("button", { name: "In your cart" })).getByText("In your cart")).toHaveStyle({ color: "#707070" });
    expect(screen.getByTestId("icon:star")).toHaveProp("color", colors.primary.light);
    expect(screen.getAllByTestId("icon:star")).toHaveLength(1);
    for (const bin of screen.getAllByTestId("icon:trash-outline")) expect(bin).toHaveProp("color", "#707070");
  });

  test("the Success! sheet: white, its words onBackground, Proceed to Checkout in the theme's primary with onPrimary words, the backdrop a light dark", async () => {
    await renderTile(<WaitlistGrid01 {...fixtures.badSheetColours} />);
    expect(screen.getByRole("header", { name: "Success!" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Linen Shirt Dress")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Proceed to Checkout" })).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Proceed to Checkout")).toHaveStyle({ color: colors.onPrimary.light });
    expect(sheetBackdrop("success-sheet-backdrop")).toHaveStyle({ backgroundColor: "rgba(0,0,0,0.2)" });
  });
});
