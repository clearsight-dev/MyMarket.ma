import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { processColor, StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import ImageBanner01 from "./index";

const { colors } = THEME;

/** The picture the tile drew (the image view inside its frame). */
function picture(): HostElement {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  expect(found).toHaveLength(1);
  return found[0];
}

describe("ImageBanner01", () => {
  test("shows the picture edge to edge at its own shape, described for screen readers, with nothing to tap", async () => {
    await renderTile(<ImageBanner01 {...fixtures.picture} />);
    expect(screen.getByRole("image", { name: "Inside the workshop" })).toBeOnTheScreen();
    expect(picture()).toHaveProp("source", { uri: fixtures.picture.imageUrl });
    expect(picture()).toHaveProp("resizeMode", "cover");
    expect(picture()).toHaveStyle({ width: "100%", aspectRatio: 480 / 697, borderRadius: 0 });
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("shows a picture inside the app's code (a data: address), as for one that must show offline", async () => {
    await renderTile(<ImageBanner01 {...fixtures.pictureInCode} />);
    expect(picture()).toHaveProp("source", { uri: fixtures.pictureInCode.imageUrl });
  });

  test("with a collection, the whole banner is one link that reports it, for the screen to open", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.link} onPress={onPress} />);
    const link = screen.getByRole("link", { name: "Shop the workshop" });
    await user.press(link);
    expect(onPress).toHaveBeenCalledWith("workshop");
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
  });

  test("a collection of spaces only, or no tap to report it to, leaves a picture and not a link", async () => {
    await renderTile(<ImageBanner01 {...fixtures.blankCollection} onPress={jest.fn()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    await renderTile(<ImageBanner01 {...fixtures.link} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Shop the workshop" })).toBeOnTheScreen();
  });

  test("an emptied screen-reader label falls back to the default", async () => {
    await renderTile(<ImageBanner01 {...fixtures.noLabel} />);
    expect(screen.getByRole("image", { name: "Banner" })).toBeOnTheScreen();
    await renderTile(<ImageBanner01 {...fixtures.noLabel} collectionHandle="workshop" onPress={jest.fn()} />);
    expect(screen.getByRole("link", { name: "Banner" })).toBeOnTheScreen();
  });

  test("takes the PM's shape, corners and spacing", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wide} />);
    expect(picture()).toHaveStyle({ aspectRatio: 2, borderRadius: 12 });
    expect(screen.getByRole("image")).toHaveStyle({ marginTop: 8, marginRight: 14, marginLeft: 14 });
  });

  test("renders nothing when the PM hides it, or without a picture", async () => {
    await renderTile(<ImageBanner01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ImageBanner01 {...fixtures.noPicture} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("ImageBanner01, a bad publish", () => {
  test("an address that isn't https://, or isn't an address, draws nothing rather than a blank box", async () => {
    await renderTile(<ImageBanner01 {...fixtures.insecureAddress} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ImageBanner01 {...fixtures.notAnAddress} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("words in the shape keep the default, corners stay at most 24, and bad spacing sides keep their own", async () => {
    await renderTile(<ImageBanner01 {...fixtures.badLiveLayerValues} />);
    expect(picture()).toHaveStyle({ aspectRatio: 480 / 697, borderRadius: 24 });
    const frameStyle = StyleSheet.flatten(screen.getByRole("image").props.style);
    expect(frameStyle.paddingBottom).toBe(6);
    expect(frameStyle.marginTop).toBeUndefined();
    expect(frameStyle.marginLeft).toBeUndefined();
  });

  test("a shape out of range is held to 4, and a shape sent as words still works", async () => {
    await renderTile(<ImageBanner01 {...fixtures.shapeOutOfRange} />);
    expect(picture()).toHaveStyle({ aspectRatio: 4 });
    await renderTile(<ImageBanner01 {...fixtures.shapeInWords} />);
    expect(picture()).toHaveStyle({ aspectRatio: 2 });
  });
});

/** The fade the tile drew over the picture, if any: the element carrying the gradient's colours. */
function shade(): HostElement | undefined {
  let found: HostElement | undefined;
  const visit = (element: HostElement) => {
    if (!found && Array.isArray(element.props.colors)) found = element;
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** The fade's colours as the native view gets them: clear, then black at `strength`. */
const shadeColors = (strength: number) => [processColor("rgba(0,0,0,0)"), processColor(`rgba(0,0,0,${strength})`)];

describe("ImageBanner01, words over the picture", () => {
  test("a heading at the foot, 20 in, left, bold in the colour on the brand; the whole banner one link named by it", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} onPress={onPress} />);
    const heading = screen.getByText("NEW ARRIVALS");
    expect(heading).toHaveStyle({ color: "#FFFFFF", fontWeight: "700" });
    expect(heading.parent).toHaveStyle({ position: "absolute", bottom: 20, paddingLeft: 20, paddingRight: 20, alignItems: "flex-start" });
    expect(picture()).toHaveStyle({ aspectRatio: 16 / 9 });
    await user.press(screen.getByRole("link", { name: "NEW ARRIVALS" }));
    expect(onPress).toHaveBeenCalledWith("new-arrivals");
  });

  test("a lower fade from where the PM says, to the PM's darkness", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} />);
    expect(shade()).toHaveProp("colors", shadeColors(0.3));
    expect(shade()).toHaveProp("locations", [0.7, 1]);
  });

  test("at the top: heading, line and button plate, centred; a whole-height fade; a tap opens the page", async () => {
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.wordsOverTop} onPressUrl={onPressUrl} />);
    expect(screen.getByText("Made to order").parent).toHaveStyle({ top: 42, alignItems: "center" });
    expect(screen.getByText("Made to order")).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("Made to order").props.numberOfLines).toBe(2);
    expect(screen.getByText("Tell us what you have in mind")).toHaveStyle({ marginTop: 4 });
    const plate = screen.getByText("SUBMIT A REQUEST").parent;
    expect(plate).toHaveStyle({ backgroundColor: colors.primary.light, borderWidth: 1, borderColor: colors.border.light, marginTop: 10 });
    expect(shade()).toHaveProp("colors", shadeColors(1));
    expect(shade()).toHaveProp("locations", [0, 1]);
    await user.press(screen.getByRole("link", { name: "Made to order" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://example.com/pages/request");
  });

  test("words set without a layout draw nothing but the picture", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsWithoutLayout} />);
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(shade()).toBeUndefined();
    expect(screen.getByRole("image", { name: "Banner" })).toBeOnTheScreen();
  });
});

describe("ImageBanner01, words beside the picture", () => {
  test("the picture on the right, the words left on the banner's colour; only the full-width button is a link", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.wordsBeside} onPress={onPress} />);
    const heading = screen.getByText("ADD A CHARM");
    expect(heading).toHaveStyle({ color: colors.text.light });
    const row = heading.parent?.parent;
    expect(row).toHaveStyle({ flexDirection: "row-reverse", backgroundColor: colors.surface.light });
    expect(heading.parent).toHaveStyle({ paddingRight: 16, alignItems: "flex-start" });
    expect(screen.getByText("Explore").parent).toHaveStyle({ backgroundColor: colors.accent.light, borderRadius: 4, alignSelf: "stretch" });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("image", { name: "ADD A CHARM" })).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: "Explore" }));
    expect(onPress).toHaveBeenCalledWith("charms");
  });
});

describe("ImageBanner01, a bad publish of the words", () => {
  test("an unknown layout is the picture; spaces are no heading", async () => {
    await renderTile(<ImageBanner01 {...fixtures.badWords} />);
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Banner" })).toBeOnTheScreen();
  });

  test("numbers out of range are held, and a page that isn't https leaves the collection link", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.badWordsOver} onPress={onPress} onPressUrl={onPressUrl} />);
    expect(screen.getByText("Workshop").parent).toHaveStyle({ bottom: 300 });
    expect(screen.getByText("Workshop").props.numberOfLines).toBe(3);
    expect(shade()).toHaveProp("colors", shadeColors(1));
    await user.press(screen.getByRole("link", { name: "Workshop" }));
    expect(onPress).toHaveBeenCalledWith("workshop");
    expect(onPressUrl).not.toHaveBeenCalled();
  });
});

describe("ImageBanner01, words above the picture", () => {
  test("a sale's card: heading and line centred above the picture, in a bordered card on its colour; the whole card one link", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.wordsAbove} onPress={onPress} />);
    const card = screen.getByRole("link", { name: "30% OFF + CODES!" });
    expect(card).toHaveStyle({
      borderWidth: 1,
      borderColor: "#E3E3E3",
      backgroundColor: "#F9F9F9",
      marginTop: 16,
      marginLeft: 16,
      paddingTop: 16,
      paddingLeft: 16,
    });
    const heading = screen.getByText("30% OFF + CODES!");
    expect(heading).toHaveStyle({ textAlign: "center", color: colors.text.light, fontWeight: "700" });
    expect(screen.getByText("Weekend pop-up sale, Friday to Sunday")).toHaveStyle({ textAlign: "center", marginTop: 10 });
    // The words first, 16 above the picture, then the picture: nothing over it.
    const words = heading.parent as HostElement;
    expect(words).toHaveStyle({ paddingBottom: 16, alignItems: "center" });
    expect(words).not.toHaveStyle({ position: "absolute" });
    expect(card.children[0]).toBe(words);
    expect(card.children[1]).toBe(picture());
    expect(picture()).toHaveStyle({ aspectRatio: 16 / 9 });
    expect(shade()).toBeUndefined();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    await user.press(card);
    expect(onPress).toHaveBeenCalledWith("sale");
  });

  test("left-aligned, with the PM's room under the words and a button plate inside the one link", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsAboveLeft} onPress={jest.fn()} />);
    const words = screen.getByText("Last chance").parent as HostElement;
    expect(words).toHaveStyle({ paddingBottom: 8, alignItems: "flex-start" });
    expect(screen.getByText("Last chance")).not.toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("SHOP THE SALE").parent).toHaveStyle({ backgroundColor: colors.primary.light, alignSelf: "flex-start" });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    // No card border unless the PM sets one.
    expect(StyleSheet.flatten(screen.getByRole("link").props.style).borderWidth).toBeUndefined();
  });

  test("without a collection it is a picture with words, not a link", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsAbove} collectionHandle="" />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "30% OFF + CODES!" })).toHaveStyle({ borderWidth: 1 });
  });
});

describe("ImageBanner01, a card border", () => {
  test("off by default: no border round any layout", async () => {
    await renderTile(<ImageBanner01 {...fixtures.picture} />);
    expect(StyleSheet.flatten(screen.getByRole("image").props.style).borderWidth).toBeUndefined();
    await renderTile(<ImageBanner01 {...fixtures.wordsBeside} />);
    const row = screen.getByText("ADD A CHARM").parent?.parent as HostElement;
    expect(StyleSheet.flatten(row.props.style).borderWidth).toBeUndefined();
  });

  test("round the picture alone, in the theme's border colour, the spacing's padding inside it", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardAroundPicture} />);
    expect(screen.getByRole("image")).toHaveStyle({
      borderWidth: 2,
      borderColor: colors.border.light,
      paddingTop: 8,
      paddingBottom: 8,
      marginLeft: 12,
    });
  });

  test("round the words beside the picture", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardAroundWordsBeside} />);
    const row = screen.getByText("ADD A CHARM").parent?.parent as HostElement;
    expect(row).toHaveStyle({ borderWidth: 1, borderColor: colors.text.light, flexDirection: "row" });
  });

  test("a bad publish: a width in words is no card, one too wide is held to 4, a cleared colour is the theme's", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardWidthInWords} />);
    expect(StyleSheet.flatten(screen.getByRole("image").props.style).borderWidth).toBeUndefined();
    await renderTile(<ImageBanner01 {...fixtures.cardTooWide} />);
    expect(screen.getByRole("image")).toHaveStyle({ borderWidth: 4, borderColor: colors.border.light });
  });
});

describe("ImageBanner01, a link to a product", () => {
  test("a tap opens the product instead of the collection", async () => {
    const onPress = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.productLink} onPress={onPress} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "The Charm Set" }));
    expect(onOpenProduct).toHaveBeenCalledWith("charm-set");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("with no way to open a product, the collection opens", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.productLink} onPress={onPress} />);
    await user.press(screen.getByRole("link", { name: "The Charm Set" }));
    expect(onPress).toHaveBeenCalledWith("charms");
  });

  test("beside the picture, the button opens the product", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.productLinkBeside} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "View Product" }));
    expect(onOpenProduct).toHaveBeenCalledWith("charm-set");
  });

  test("a page set as well wins; a product of spaces only is none", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.productAndPage} onPressUrl={onPressUrl} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "Charms" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://example.com/pages/charms");
    expect(onOpenProduct).not.toHaveBeenCalled();
    await renderTile(<ImageBanner01 {...fixtures.blankProduct} onPress={onPress} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "Charms" }));
    expect(onPress).toHaveBeenCalledWith("charms");
    expect(onOpenProduct).not.toHaveBeenCalled();
  });
});
