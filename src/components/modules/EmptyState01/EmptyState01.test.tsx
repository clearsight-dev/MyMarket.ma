import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import EmptyState01 from "./index";

/** The tinted circle the icon sits in. */
const circleAround = (iconName: string) => screen.getByTestId(`icon:${iconName}`).parent;

/** The pictures the tile drew (image views): none, or the one in place of the icon. */
function pictures(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

describe("EmptyState01", () => {
  test("says the list is empty, and the button takes the shopper on", async () => {
    const onAction = jest.fn();
    const user = userEvent.setup();
    await renderTile(<EmptyState01 {...fixtures.favoritesEmpty} onAction={onAction} />);
    expect(screen.getByRole("header", { name: "There's nothing in your favorites." })).toBeOnTheScreen();
    expect(screen.getByText("If there's a product you like, tap the star, and it will show up in the list here!")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Explore Products" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test("without a button label, there's no button", async () => {
    await renderTile(<EmptyState01 {...fixtures.withoutButton} />);
    expect(screen.getByText("You haven't ordered yet.")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:time-outline")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("fills the screen and centres in it by default", async () => {
    await renderTile(<EmptyState01 {...fixtures.favoritesEmpty} />);
    expect(drawnByTile()[0]).toHaveStyle({ flex: 1, justifyContent: "center", paddingLeft: 24, paddingRight: 24 });
  });

  test("the title is bold at 17.5, in a circle 134 across, with a button rounded by 8", async () => {
    await renderTile(<EmptyState01 {...fixtures.favoritesEmpty} />);
    expect(screen.getByText("There's nothing in your favorites.")).toHaveStyle({ fontSize: 17.5, fontWeight: "700" });
    expect(circleAround("cube-outline")).toHaveStyle({ width: 134, height: 134, borderRadius: 67 });
    expect(screen.getByRole("button", { name: "Explore Products" })).toHaveStyle({ borderRadius: 23 });
  });

  test("the search prompt: its own icon, a bigger circle and the large title style", async () => {
    await renderTile(<EmptyState01 {...fixtures.searchPrompt} />);
    expect(screen.getByRole("header", { name: "Looking for something? Start searching!" })).toHaveStyle({ fontSize: 30, fontWeight: "400" });
    expect(circleAround("search-outline")).toHaveStyle({ width: 160, height: 160 });
  });

  test("no match: sits at the top of the page instead of filling it", async () => {
    await renderTile(<EmptyState01 {...fixtures.searchNoMatch} />);
    expect(screen.getByText("We couldn’t find any results for \"velvet\"")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:close-circle-outline")).toBeOnTheScreen();
    const block = drawnByTile()[0];
    expect(block).toHaveStyle({ paddingTop: 64, paddingBottom: 24 });
    expect(block).not.toHaveStyle({ flex: 1 });
  });

  test("renders nothing when the screen isn't showing it", async () => {
    await renderTile(<EmptyState01 {...fixtures.notShowing} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with no words, draws just its icon: an empty state keeps its icon (decided 2026-10-04), with no empty heading or button", async () => {
    await renderTile(<EmptyState01 {...fixtures.iconOnly} />);
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("an icon name that doesn't exist falls back to the box", async () => {
    await renderTile(<EmptyState01 {...fixtures.unknownIcon} />);
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
  });
});

describe("EmptyState01, a bad publish", () => {
  test("an unknown title style is bold, sizes in words keep their defaults, and bad spacing sides keep theirs", async () => {
    await renderTile(<EmptyState01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("There's nothing in your favorites.")).toHaveStyle({ fontSize: 17.5, fontWeight: "700" });
    expect(circleAround("cube-outline")).toHaveStyle({ width: 134, height: 134 });
    expect(screen.getByRole("button", { name: "Explore Products" })).toHaveStyle({ borderRadius: 0 });
    expect(drawnByTile()[0]).toHaveStyle({ paddingLeft: 24, paddingRight: 24, marginTop: 16 });
  });

  test("keeps the circle between 80 and 200 and the button's corners between 0 and 24", async () => {
    await renderTile(<EmptyState01 {...fixtures.badSizesOutOfRange} />);
    expect(circleAround("cube-outline")).toHaveStyle({ width: 80, height: 80 });
    expect(screen.getByRole("button", { name: "Explore Products" })).toHaveStyle({ borderRadius: 24 });
  });
});

describe("EmptyState01, a picture in place of the icon", () => {
  test("the picture, shown whole at the PM's size, takes the place of the icon and its circle", async () => {
    await renderTile(<EmptyState01 {...fixtures.withPicture} />);
    const drawn = pictures();
    expect(drawn).toHaveLength(1);
    const picture = drawn[0];
    expect(picture).toHaveProp("source", { uri: "https://cdn.example.com/art/empty-cart.png" });
    expect(picture).toHaveProp("resizeMode", "contain");
    expect(picture).toHaveStyle({ width: 100, height: 120 });
    expect(screen.queryByTestId("icon:cube-outline")).not.toBeOnTheScreen();
    expect(screen.getByText("There are currently no items in your cart !")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue Shopping" })).toBeOnTheScreen();
  });

  test("with no size set, the picture is 100 wide and 120 high", async () => {
    await renderTile(<EmptyState01 {...fixtures.pictureAtDefaultSize} />);
    expect(pictures()[0]).toHaveStyle({ width: 100, height: 120 });
  });

  test("off by default: no picture, the icon in its circle as before", async () => {
    await renderTile(<EmptyState01 {...fixtures.favoritesEmpty} />);
    expect(pictures()).toHaveLength(0);
    expect(circleAround("cube-outline")).toHaveStyle({ width: 134, height: 134 });
  });
});

describe("EmptyState01, a bad publish of the picture", () => {
  test("an address that isn't https, or isn't words, is no picture: the icon in its circle", async () => {
    await renderTile(<EmptyState01 {...fixtures.pictureNotHttps} />);
    expect(pictures()).toHaveLength(0);
    expect(circleAround("cube-outline")).toHaveStyle({ width: 134, height: 134 });
    await renderTile(<EmptyState01 {...fixtures.pictureNotWords} />);
    expect(pictures()).toHaveLength(0);
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
  });

  test("sizes in words keep 100 by 120, and sizes out of range are held to 40–320 wide and 40–400 high", async () => {
    await renderTile(<EmptyState01 {...fixtures.pictureSizeInWords} />);
    expect(pictures()[0]).toHaveStyle({ width: 100, height: 120 });
    await renderTile(<EmptyState01 {...fixtures.pictureSizeOutOfRange} />);
    expect(pictures()[0]).toHaveStyle({ width: 320, height: 40 });
  });
});

describe("EmptyState01's colours", () => {
  const { colors } = THEME;
  const button = () => screen.getByRole("button", { name: "Explore Products" });

  test("by default: an ink icon in a soft grey circle, the title in the theme's onBackground, the message grey, the button the theme's primary", async () => {
    await renderTile(<EmptyState01 {...fixtures.favoritesEmpty} />);
    expect(circleAround("cube-outline")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:cube-outline")).toHaveProp("color", "#111111");
    expect(screen.getByText("There's nothing in your favorites.")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText(/^If there's a product you like/)).toHaveStyle({ color: "#707070" });
    expect(button()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Explore Products")).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<EmptyState01 {...fixtures.ownColours} />);
    expect(circleAround("cube-outline")).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:cube-outline")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByText("Nothing here yet.")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByText("Come back soon.")).toHaveStyle({ color: "rgba(255,255,255,0.7)" });
    expect(button()).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("Explore Products")).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<EmptyState01 {...fixtures.badColours} />);
    expect(circleAround("cube-outline")).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("icon:cube-outline")).toHaveProp("color", "#111111");
    expect(screen.getByText("Nothing here yet.")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Come back soon.")).toHaveStyle({ color: "#707070" });
    expect(button()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByText("Explore Products")).toHaveStyle({ color: colors.onPrimary.light });
    await renderTile(<EmptyState01 {...fixtures.badSpinnerColour} />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).toHaveProp("color", colors.primary.light);
  });
});

describe("EmptyState01, a loading spinner (2026-10-19)", () => {
  const { colors } = THEME;

  test("in place of the icon and its circle: a large spinner in the theme's primary colour, named for screen readers, over the message", async () => {
    await renderTile(<EmptyState01 {...fixtures.loadingSpinner} />);
    const spinner = screen.getByRole("progressbar", { name: "Loading the article" });
    expect(spinner).toHaveProp("size", "large");
    expect(spinner).toHaveProp("color", colors.primary.light);
    expect(screen.queryByTestId("icon:cube-outline")).not.toBeOnTheScreen();
    expect(pictures()).toHaveLength(0);
    expect(screen.getByText("Loading the article…")).toBeOnTheScreen();
    // First in the block, the message under it.
    expect((drawnByTile()[0] as HostElement).children[0]).toBe(spinner);
  });

  test("above the picture, in the PM's colour, the picture and words kept", async () => {
    await renderTile(<EmptyState01 {...fixtures.spinnerAbovePicture} />);
    const block = drawnByTile()[0] as HostElement;
    const spinner = screen.getByRole("progressbar", { name: "Loading" });
    expect(spinner).toHaveProp("color", colors.onBackground.light);
    expect(spinner).toHaveStyle({ marginBottom: 16 });
    expect(block.children[0]).toBe(spinner);
    expect(block.children[1]).toBe(pictures()[0]);
    expect(screen.getByRole("header", { name: "Getting your cart ready" })).toBeOnTheScreen();
  });

  test("above the icon in its circle", async () => {
    await renderTile(<EmptyState01 {...fixtures.spinnerAboveIcon} />);
    expect(spinners()).toHaveLength(1);
    expect(circleAround("receipt-outline")).toHaveStyle({ width: 134, height: 134 });
  });

  test("off by default and on a bad switch: no spinner, the icon as before, whatever its other fields say", async () => {
    await renderTile(<EmptyState01 {...fixtures.favoritesEmpty} />);
    expect(spinners()).toHaveLength(0);
    await renderTile(<EmptyState01 {...fixtures.spinnerFieldsWhileOff} />);
    expect(spinners()).toHaveLength(0);
    expect(screen.getByTestId("icon:cube-outline")).toBeOnTheScreen();
    await renderTile(<EmptyState01 {...fixtures.badSpinnerSwitch} />);
    expect(spinners()).toHaveLength(0);
  });

  test("a place off the list is in place of the icon, and a blank label is the default", async () => {
    await renderTile(<EmptyState01 {...fixtures.badSpinnerPlacement} />);
    expect(screen.getByRole("progressbar", { name: "Loading" })).not.toHaveStyle({ marginBottom: 16 });
    expect(screen.queryByTestId("icon:cube-outline")).not.toBeOnTheScreen();
  });
});
