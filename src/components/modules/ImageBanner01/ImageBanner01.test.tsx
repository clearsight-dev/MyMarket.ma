import type { TLink } from "@tiledev/types";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Image, processColor, StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import ImageBanner01 from "./index";
import meta from "./meta.json";

// Story 28 (hideWhenSubscribed): the shopper and the screen's focus, on Ob's Home.test mock pattern (ruling 31). Only
// the option's own cases set them; with the option off the tile never calls either (pinned below).
const mockFocusEffects: (() => void)[] = [];
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual<Record<string, unknown>>("@react-navigation/native"),
  useFocusEffect: (effect: () => void) => mockFocusEffects.push(effect),
}));
const mockCustomerRefresh = jest.fn<() => Promise<null>>(async () => null);
// subscribeOnTap: the consent write, and the toast that reports it.
const mockUpdateProfile = jest.fn<(changes: { acceptsMarketing?: boolean }) => Promise<boolean>>(async () => true);
const mockShowToast = jest.fn<(message: string, kind?: string) => void>();
jest.mock("@/core/providers", () => ({
  ...jest.requireActual<Record<string, unknown>>("@/core/providers"),
  showToast: (message: string, kind?: string) => mockShowToast(message, kind),
}));
let mockCustomer: {
  restoring: boolean;
  loggedIn: boolean;
  customer: { acceptsMarketing: boolean } | null;
  refresh: typeof mockCustomerRefresh;
  updateProfile?: typeof mockUpdateProfile;
} = {
  restoring: false,
  loggedIn: false,
  customer: null,
  refresh: mockCustomerRefresh,
};
const mockUseCustomer = jest.fn(() => mockCustomer);
jest.mock("@tiledev/sdk-shopify", () => ({
  ...jest.requireActual<Record<string, unknown>>("@tiledev/sdk-shopify"),
  useCustomer: () => mockUseCustomer(),
}));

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
    expect(picture()).toHaveStyle({ width: "100%", aspectRatio: 0.69, borderRadius: 0 });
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

  test("a shape from the aspect-ratio control (W:H), or a number published before it (2026-10-27), held to 0.25–10", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wide} aspectRatio="16:9" />);
    expect(picture()).toHaveStyle({ aspectRatio: 16 / 9 });
    await renderTile(<ImageBanner01 {...fixtures.wide} aspectRatio={1.5 as never} />);
    expect(picture()).toHaveStyle({ aspectRatio: 1.5 });
    await renderTile(<ImageBanner01 {...fixtures.wide} aspectRatio="40:1" />);
    expect(picture()).toHaveStyle({ aspectRatio: 10 });
    await renderTile(<ImageBanner01 {...fixtures.wide} aspectRatio="0:1" />);
    expect(picture()).toHaveStyle({ aspectRatio: 0.69 });
  });

  test("renders nothing when the PM hides it, or without a picture", async () => {
    await renderTile(<ImageBanner01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ImageBanner01 {...fixtures.noPicture} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("ImageBanner01's link (2026-10-27): one destination, through the callback for its kind", () => {
  const openers = () => ({ onPress: jest.fn(), onOpenProduct: jest.fn(), onPressUrl: jest.fn(), onOpenScreen: jest.fn() });

  test.each([
    ["a collection", { type: "collection", handle: "workshop" }, "onPress", "workshop"],
    ["a product", { type: "product", handle: "charm-set" }, "onOpenProduct", "charm-set"],
    ["a page", { type: "page", url: "https://example.com/pages/request" }, "onPressUrl", "https://example.com/pages/request"],
    ["a screen", { type: "screen", screen: "Shop" }, "onOpenScreen", "Shop"],
  ] as [string, TLink, "onPress" | "onOpenProduct" | "onPressUrl" | "onOpenScreen", string][])("%s opens through its own callback, and no other", async (_, link, callback, destination) => {
    const open = openers();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.noLabel} link={link} {...open} />);
    await user.press(screen.getByRole("link", { name: "Banner" }));
    for (const [name, mock] of Object.entries(open)) {
      if (name === callback) expect(mock).toHaveBeenCalledWith(destination);
      else expect(mock).not.toHaveBeenCalled();
    }
  });

  test("the link wins over the fields published before it; Nothing (null) is no tap even with them set", async () => {
    const open = openers();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<ImageBanner01 {...fixtures.productAndPage} link={{ type: "collection", handle: "sale" }} {...open} />);
    await user.press(screen.getByRole("link", { name: "Charms" }));
    expect(open.onPress).toHaveBeenCalledWith("sale");
    expect(open.onPressUrl).not.toHaveBeenCalled();
    await rerender(<ImageBanner01 {...fixtures.productAndPage} link={null as never} {...open} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });

  test("an empty destination, a page that isn't https, or no callback for the kind leaves a picture, not a link", async () => {
    await renderTile(<ImageBanner01 {...fixtures.noLabel} link={{ type: "product", handle: "  " }} {...openers()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    await renderTile(<ImageBanner01 {...fixtures.noLabel} link={{ type: "page", url: "http://example.com/insecure" }} {...openers()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    await renderTile(<ImageBanner01 {...fixtures.noLabel} link={{ type: "screen", screen: "Shop" }} onPress={jest.fn()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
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
    expect(picture()).toHaveStyle({ aspectRatio: 0.69, borderRadius: 24 });
    const frameStyle = StyleSheet.flatten(screen.getByRole("image").props.style);
    expect(frameStyle.paddingBottom).toBe(6);
    expect(frameStyle.marginTop).toBeUndefined();
    expect(frameStyle.marginLeft).toBeUndefined();
  });

  test("a shape out of range is held to 10, and a shape sent as words still works", async () => {
    await renderTile(<ImageBanner01 {...fixtures.shapeOutOfRange} />);
    expect(picture()).toHaveStyle({ aspectRatio: 10 });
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
  test("a heading at the foot, 20 in, left, bold in the theme's onPrimary; the whole banner one link named by it", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} onPress={onPress} />);
    const heading = screen.getByText("NEW ARRIVALS");
    expect(heading).toHaveStyle({ color: colors.onPrimary.light, fontWeight: "700" });
    expect(heading.parent).toHaveStyle({ position: "absolute", bottom: 20, paddingLeft: 20, paddingRight: 20, alignItems: "flex-start" });
    expect(picture()).toHaveStyle({ aspectRatio: 16 / 9 });
    await user.press(screen.getByRole("link", { name: "NEW ARRIVALS" }));
    expect(onPress).toHaveBeenCalledWith("new-arrivals");
  });

  test("a thin strip, 8:1, its heading in the middle top to bottom, centred; the whole strip one link", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.thinStrip} onPress={onPress} />);
    expect(picture()).toHaveStyle({ aspectRatio: 8 });
    const heading = screen.getByText("SALE 30% OFF!");
    expect(heading).toHaveStyle({ color: colors.onBackground.light, textAlign: "center" });
    expect(heading.parent).toHaveStyle({ position: "absolute", top: 0, bottom: 0, justifyContent: "center", alignItems: "center" });
    expect(shade()).toBeUndefined();
    await user.press(screen.getByRole("link", { name: "SALE 30% OFF!" }));
    expect(onPress).toHaveBeenCalledWith("sale");
  });

  test("in the middle, an offset from the top or bottom edge doesn't move the words", async () => {
    await renderTile(<ImageBanner01 {...fixtures.middleWithOffset} />);
    const words = screen.getByText("Text").parent;
    expect(words).toHaveStyle({ top: 0, bottom: 0, justifyContent: "center" });
    expect(StyleSheet.flatten(words?.props.style).top).toBe(0);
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
    expect(plate).toHaveStyle({ backgroundColor: colors.primary.light, borderWidth: 1, borderColor: "#E2E2E2", marginTop: 10 });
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
    expect(heading).toHaveStyle({ color: colors.onBackground.light });
    const row = heading.parent?.parent;
    expect(row).toHaveStyle({ flexDirection: "row-reverse", backgroundColor: "#F1F1F1" });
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
    expect(heading).toHaveStyle({ textAlign: "center", color: colors.onBackground.light, fontWeight: "700" });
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

  test("round the picture alone, in light grey, the spacing's padding inside it", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardAroundPicture} />);
    expect(screen.getByRole("image")).toHaveStyle({
      borderWidth: 2,
      borderColor: "#E2E2E2",
      paddingTop: 8,
      paddingBottom: 8,
      marginLeft: 12,
    });
  });

  test("round the words beside the picture", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardAroundWordsBeside} />);
    const row = screen.getByText("ADD A CHARM").parent?.parent as HostElement;
    expect(row).toHaveStyle({ borderWidth: 1, borderColor: colors.onBackground.light, flexDirection: "row" });
  });

  test("a bad publish: a width in words is no card, one too wide is held to 4, a cleared colour is light grey", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardWidthInWords} />);
    expect(StyleSheet.flatten(screen.getByRole("image").props.style).borderWidth).toBeUndefined();
    await renderTile(<ImageBanner01 {...fixtures.cardTooWide} />);
    expect(screen.getByRole("image")).toHaveStyle({ borderWidth: 4, borderColor: "#E2E2E2" });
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

/** Every picture the tile drew, in order: the banner's, then a logo's. */
function images(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** Every logo measured as four times wider than tall. */
const measureLogosAsFourWide = () =>
  jest.spyOn(Image, "getSize").mockImplementation((_uri, onSize) => {
    onSize?.(800, 200);
    return Promise.resolve({ width: 800, height: 200 });
  });

describe("ImageBanner01, words under the picture", () => {
  test("a product's card: the picture, then the words centred under it with an outlined button; the whole card one link", async () => {
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.wordsBelow} onOpenProduct={onOpenProduct} />);
    const card = screen.getByRole("link", { name: "VITAMIN C SERUM" });
    expect(card).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2", paddingTop: 16, marginTop: 16 });
    expect(card.children[0]).toBe(picture());
    expect(picture()).toHaveStyle({ aspectRatio: 1, borderRadius: 0 });
    const words = card.children[1] as HostElement;
    expect(words).toHaveStyle({ paddingTop: 16, alignItems: "center" });
    expect(StyleSheet.flatten(words.props.style).backgroundColor).toBeUndefined();
    expect(screen.getByText("VITAMIN C SERUM")).toHaveStyle({ textAlign: "center", color: colors.onBackground.light, letterSpacing: 2, fontSize: 18 });
    expect(screen.getByText("Daily exfoliating serum for combination skin")).toHaveStyle({ textAlign: "center", marginTop: 4 });
    expect(screen.getByText("Buy Now").parent).toHaveStyle({
      backgroundColor: colors.background.light,
      borderWidth: 1,
      borderColor: colors.onBackground.light,
      alignSelf: "center",
      marginTop: 10,
    });
    expect(screen.getAllByRole("link")).toHaveLength(1);
    await user.press(card);
    expect(onOpenProduct).toHaveBeenCalledWith("vitamin-c-serum");
  });

  test("on a colour of their own: a box joined to the picture's foot, left; rounded with the picture as one piece", async () => {
    const shown = await renderTile(<ImageBanner01 {...fixtures.wordsBelowOnColour} onPress={jest.fn()} />);
    const card = screen.getByRole("link", { name: "The Linen Edit" });
    const box = card.children[1] as HostElement;
    expect(box).toHaveStyle({ backgroundColor: "#F1F1F1", paddingTop: 12, paddingRight: 16, paddingBottom: 12, paddingLeft: 16, alignItems: "flex-start" });
    expect(screen.getByText("The Linen Edit")).not.toHaveStyle({ textAlign: "center" });
    await shown.rerender(<ImageBanner01 {...fixtures.wordsBelowOnColour} cornerRadius={12} onPress={jest.fn()} />);
    const piece = screen.getByRole("link", { name: "The Linen Edit" }).children[0] as HostElement;
    expect(piece).toHaveStyle({ borderRadius: 12, overflow: "hidden" });
    expect(piece.children[0]).toBe(picture());
    expect(picture()).toHaveStyle({ borderRadius: 0 });
    expect(piece.children[1]).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("risen over the picture's foot: a card in from its sides on its colour, the page's without one", async () => {
    const shown = await renderTile(<ImageBanner01 {...fixtures.wordsCardOverPicture} onPress={jest.fn()} />);
    const card = screen.getByRole("link", { name: "Resort Wear" });
    expect(card.children[1]).toHaveStyle({
      marginTop: -44,
      marginLeft: 16,
      marginRight: 16,
      paddingTop: 12,
      paddingLeft: 16,
      backgroundColor: "#E2E2E2",
      borderRadius: 0,
      alignItems: "center",
    });
    await shown.rerender(<ImageBanner01 {...fixtures.wordsCardOverPicture} wordsBackgroundColor="" cornerRadius={8} onPress={jest.fn()} />);
    expect(picture()).toHaveStyle({ borderRadius: 8 });
    expect(screen.getByRole("link", { name: "Resort Wear" }).children[1]).toHaveStyle({ backgroundColor: colors.background.light, borderRadius: 8 });
  });

  test("a bad publish: words for the overlap and a cleared colour are plain words under the picture; an unknown button position is under them", async () => {
    await renderTile(<ImageBanner01 {...fixtures.badBelow} onPress={jest.fn()} />);
    const words = screen.getByRole("link", { name: "Workshop" }).children[1] as HostElement;
    const wordsStyle = StyleSheet.flatten(words.props.style);
    expect(wordsStyle.paddingTop).toBe(16);
    expect(wordsStyle.marginTop).toBeUndefined();
    expect(wordsStyle.backgroundColor).toBeUndefined();
    expect(screen.getByText("Visit").parent).toHaveStyle({ marginTop: 10, alignSelf: "center" });
    // A logo that isn't https is no logo.
    expect(images()).toHaveLength(1);
  });

  test("an overlap past its range is held to 160", async () => {
    await renderTile(<ImageBanner01 {...fixtures.overlapTooFar} />);
    expect(screen.getByText("Workshop").parent).toHaveStyle({ marginTop: -160 });
  });
});

describe("ImageBanner01, the button beside the words", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("a brand's feature: the heading and line in a column at the left, the button at their right", async () => {
    measureLogosAsFourWide();
    await renderTile(<ImageBanner01 {...fixtures.brandFeature} onPress={jest.fn()} />);
    const column = screen.getByText("Genesis").parent as HostElement;
    expect(column).toHaveStyle({ flex: 1, alignItems: "flex-start" });
    expect(screen.getByText("Genesis")).not.toHaveStyle({ textAlign: "center" });
    const row = column.parent as HostElement;
    expect(row).toHaveStyle({ flexDirection: "row", alignItems: "center", alignSelf: "stretch" });
    const plate = screen.getByText("Shop now").parent as HostElement;
    expect(row.children[1]).toBe(plate);
    expect(plate).toHaveStyle({ marginLeft: 10, alignSelf: "center", borderRadius: 6, borderColor: "#E2E2E2" });
    expect(StyleSheet.flatten(plate.props.style).marginTop).toBeUndefined();
    expect(row.parent).toHaveStyle({ backgroundColor: "#EEF6FA" });
  });

  test("over the picture too, at its foot", async () => {
    await renderTile(<ImageBanner01 {...fixtures.buttonBesideOver} onPress={jest.fn()} />);
    const row = screen.getByText("SHOP").parent?.parent as HostElement;
    expect(row).toHaveStyle({ flexDirection: "row" });
    expect(row.parent).toHaveStyle({ position: "absolute", bottom: 24 });
    expect(screen.getByText("NEW ARRIVALS")).not.toHaveStyle({ textAlign: "center" });
  });

  test("beside the picture it stays under the words; with no words beside it, it is under", async () => {
    await renderTile(<ImageBanner01 {...fixtures.buttonBesideInWordsBeside} onPress={jest.fn()} />);
    expect(screen.getByText("Explore").parent).toHaveStyle({ marginTop: 10 });
    await renderTile(<ImageBanner01 {...fixtures.buttonBesideWithoutWords} onPress={jest.fn()} />);
    expect(screen.getByText("Explore").parent).toHaveStyle({ marginTop: 10, alignSelf: "center" });
  });
});

describe("ImageBanner01, a logo tag", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("on a tag in the picture's top-left corner, rounded with the picture, the logo at its own shape", async () => {
    const getSize = measureLogosAsFourWide();
    await renderTile(<ImageBanner01 {...fixtures.brandFeature} onPress={jest.fn()} />);
    expect(getSize).toHaveBeenCalledWith(fixtures.brandFeature.logoUrl, expect.any(Function), expect.any(Function));
    const [banner, logo] = images();
    expect(logo).toHaveProp("source", { uri: fixtures.brandFeature.logoUrl });
    expect(logo).toHaveProp("resizeMode", "contain");
    expect(logo).toHaveStyle({ width: 80, aspectRatio: 4 });
    const tag = logo.parent as HostElement;
    expect(tag).toHaveStyle({
      position: "absolute",
      top: 0,
      left: 0,
      borderTopLeftRadius: 12,
      backgroundColor: colors.background.light,
      paddingVertical: 6,
      paddingHorizontal: 10,
    });
    expect(tag.parent?.children[0]).toBe(banner);
  });

  test("on the picture alone, in the corner, width and colour the PM picks", async () => {
    measureLogosAsFourWide();
    await renderTile(<ImageBanner01 {...fixtures.logoOnPicture} />);
    const frame = screen.getByRole("image", { name: "The Genesis range" });
    const [banner, logo] = images();
    expect(banner.parent?.parent).toBe(frame);
    expect(logo.parent?.parent).toBe(banner.parent);
    expect(logo).toHaveStyle({ width: 60 });
    expect(logo.parent).toHaveStyle({ top: 0, right: 0, backgroundColor: colors.onBackground.light });
  });

  test("never drawn before its shape is known, nor at all without one", async () => {
    jest.spyOn(Image, "getSize").mockImplementation(() => Promise.resolve({ width: 0, height: 0 }));
    await renderTile(<ImageBanner01 {...fixtures.logoOnPicture} />);
    expect(images()).toHaveLength(1);
  });

  test("a bad publish: an unknown corner is the top left, a width past its range is held, a cleared colour is the page's", async () => {
    measureLogosAsFourWide();
    await renderTile(<ImageBanner01 {...fixtures.badLogo} />);
    const logo = images()[1];
    expect(logo).toHaveStyle({ width: 200 });
    expect(logo.parent).toHaveStyle({ top: 0, left: 0, backgroundColor: colors.background.light });
  });
});

describe("ImageBanner01's colours, a bad publish", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("every colour draws the tile's own: a hex cut short or too long, words, a blank, a number, a name cut short", async () => {
    measureLogosAsFourWide();
    await renderTile(<ImageBanner01 {...fixtures.badColours} onPress={jest.fn()} />);
    const banner = screen.getByRole("link", { name: "Workshop" });
    // The card light grey; no ground of its own.
    expect(banner).toHaveStyle({ borderWidth: 1, borderColor: "#E2E2E2" });
    expect(StyleSheet.flatten(banner.props.style).backgroundColor).toBeUndefined();
    // Plain words under the picture, on no colour.
    expect(StyleSheet.flatten((banner.children[1] as HostElement).props.style).backgroundColor).toBeUndefined();
    expect(screen.getByText("Workshop")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Hands-on, every Saturday")).toHaveStyle({ color: colors.onBackground.light });
    // The button the theme's primary with onPrimary words, its border drawing nothing.
    expect(screen.getByText("Visit").parent).toHaveStyle({ backgroundColor: colors.primary.light, borderWidth: 1, borderColor: "transparent" });
    expect(screen.getByText("Visit")).toHaveStyle({ color: colors.onPrimary.light });
    expect(images()[1].parent).toHaveStyle({ backgroundColor: colors.background.light });
  });

  test("over the picture, a bad heading colour is the theme's onPrimary, and the line follows it", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} subheading="New in" headingColor="grey-ish" subheadingColor="" onPress={jest.fn()} />);
    expect(screen.getByText("NEW ARRIVALS")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("New in")).toHaveStyle({ color: colors.onPrimary.light });
  });
});

describe("ImageBanner01, found on 2026-10-27", () => {
  test("words over a thin strip are cut at the picture's edge and corners, never drawn over the tile below", async () => {
    await renderTile(<ImageBanner01 {...fixtures.thinStrip} cornerRadius={8} />);
    const overPicture = screen.getByText("SALE 30% OFF!").parent?.parent as HostElement;
    expect(overPicture.children[0]).toBe(picture());
    expect(overPicture).toHaveStyle({ overflow: "hidden", borderRadius: 8 });
  });

  test("a card border takes the picture's corners", async () => {
    await renderTile(<ImageBanner01 {...fixtures.cardAroundPicture} cornerRadius={12} />);
    expect(screen.getByRole("image")).toHaveStyle({ borderWidth: 2, borderRadius: 12 });
  });

  test("`transparent`, what a layout writes for the words' colour, is no colour: plain words under the picture", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsBelow} wordsBackgroundColor="transparent" />);
    const words = screen.getByText("VITAMIN C SERUM").parent as HostElement;
    expect(words).toHaveStyle({ paddingTop: 16 });
    const wordsStyle = StyleSheet.flatten(words.props.style);
    expect(wordsStyle.backgroundColor).toBeUndefined();
    expect(wordsStyle.paddingLeft).toBeUndefined();
  });
});

describe("ImageBanner01's layouts", () => {
  type Field = { prop: string; type: string };
  const fields: Field[] = Object.values(meta.liveLayer).flatMap((section) =>
    (["basic", "settings", "style"] as const).flatMap((group) => ((section as Record<string, unknown>)[group] as Field[] | undefined) ?? []),
  );
  // What a layout never sets: the content, the layout itself, hiding the tile (`hide`, `hideWhenSubscribed`), what a
  // tap does (`subscribeOnTap`), and the logo tag, which is its own part.
  const CONTENT = new Set(["text", "textarea", "url", "image", "link", "shopifyCollectionHandle", "shopifyProductHandle", "layout"]);
  const looks = fields.filter((field) => !CONTENT.has(field.type) && field.prop !== "hide" && field.prop !== "hideWhenSubscribed" && field.prop !== "subscribeOnTap" && !field.prop.startsWith("logo")).map((field) => field.prop);

  test.each(meta.layouts.map((layout) => [layout.id, layout.values] as const))(
    "%s sets every look field, so picking it leaves nothing from the layout before",
    (_, values) => {
      expect(looks.filter((prop) => !(prop in values))).toEqual([]);
    },
  );

  test.each(meta.layouts.map((layout) => [layout.id, layout.values] as const))("%s puts each button fill's own words on it", (_, values) => {
    const fill = values.buttonColor.replace("colors.", "");
    const onFill = `colors.on${fill.charAt(0).toUpperCase()}${fill.slice(1)}`;
    if (["primary", "accent", "background"].includes(fill)) expect(values.buttonTextColor).toBe(onFill);
  });
});

/** fleet-lift-2 story 18 (Ob `40e04e5`): a flat tint over the picture instead of a fade. Its colour is look (rule 12). */
describe("ImageBanner01's tint (fleet-lift-2 story 18)", () => {
  test("scrim tint lays a flat tint over the picture, not the fade", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} scrim="tint" />);
    expect(screen.getByTestId("banner-tint")).toBeOnTheScreen();
    expect(shade()).toBeUndefined();
  });

  test("a merchant can pick the tint: the Live Layer's scrim field offers it", () => {
    const fields: { prop?: string; options?: { value: string }[] }[] = [];
    const visit = (node: unknown) => {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node && typeof node === "object") {
        const field = node as { prop?: string; options?: { value: string }[] };
        if (field.prop === "scrim" && Array.isArray(field.options)) fields.push(field);
        Object.values(node).forEach(visit);
      }
    };
    visit(meta);
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) expect(field.options?.map((option) => option.value)).toContain("tint");
  });

  test("the fade has no tint", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} />);
    expect(screen.queryByTestId("banner-tint")).not.toBeOnTheScreen();
  });
});

/**
 * Lane-3 review MED-1: only a #rgb / #rrggbb fade colour can be faded; any other colour a colour field can send
 * (rgb(), rgba(), #rrggbbaa) used to come back unchanged and draw an opaque block over the picture. Now it is black.
 */
describe("ImageBanner01's fade colour (fleet-lift-2 lane-3 review)", () => {
  test.each(["rgb(10, 20, 30)", "rgba(10, 20, 30, 0.8)", "#0a141ecc"])("%s can't be faded, so the fade and the tint are black", async (scrimColor) => {
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} scrim="bottom" scrimOpacity={0.4} scrimColor={scrimColor} />);
    expect(shade()).toHaveProp("colors", shadeColors(0.4));
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} scrim="tint" scrimOpacity={0.4} scrimColor={scrimColor} />);
    expect(screen.getByTestId("banner-tint")).toHaveStyle({ backgroundColor: "#00000066" });
  });

  test("a hex colour is the fade's own, clear at the top; and the tint's", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} scrim="bottom" scrimOpacity={0.4} scrimColor="#0a141e" />);
    expect(shade()).toHaveProp("colors", [processColor("rgba(10,20,30,0)"), processColor("rgba(10,20,30,0.4)")]);
    await renderTile(<ImageBanner01 {...fixtures.wordsOver} scrim="tint" scrimOpacity={0.4} scrimColor="#0a141e" />);
    expect(screen.getByTestId("banner-tint")).toHaveStyle({ backgroundColor: "#0a141e66" });
  });
});

// Story 28 (fleet-lift-2, VNB 3bedc58 / Ob f54fd82; ruling 31, provisional): `hideWhenSubscribed`, default off. On, the
// banner hides for a shopper subscribed to email and while the session is read; after a tap, the next focus reads the
// customer again, once. Word-free (hard rules 12, 14): the banner is found by its role, never its words.
describe("ImageBanner01's hideWhenSubscribed (story 28)", () => {
  const page = { type: "page", url: "https://example.com/pages/signup" } as TLink;
  const banner = () => screen.queryByRole("link");
  const focus = () => act(() => mockFocusEffects.forEach((effect) => effect()));
  const signedIn = (acceptsMarketing: boolean) => ({ ...mockCustomer, loggedIn: true, customer: { acceptsMarketing } });

  afterEach(() => {
    mockFocusEffects.length = 0;
    mockCustomerRefresh.mockClear();
    mockUseCustomer.mockClear();
    mockCustomer = { restoring: false, loggedIn: false, customer: null, refresh: mockCustomerRefresh };
  });

  test("off (unset): a subscribed shopper sees it, and the tile reads no customer and no focus", async () => {
    mockCustomer = signedIn(true);
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} />);
    expect(banner()).toBeOnTheScreen();
    expect(mockUseCustomer).not.toHaveBeenCalled();
    expect(mockFocusEffects).toHaveLength(0);
  });

  test("on: a guest sees it", async () => {
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} hideWhenSubscribed />);
    expect(banner()).toBeOnTheScreen();
  });

  test("on: a signed-in shopper not subscribed to email sees it", async () => {
    mockCustomer = signedIn(false);
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} hideWhenSubscribed />);
    expect(banner()).toBeOnTheScreen();
  });

  test("on: a signed-in shopper subscribed to email doesn't", async () => {
    mockCustomer = signedIn(true);
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} hideWhenSubscribed />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("on: nothing while the session is still being read (unknown is not unsubscribed)", async () => {
    mockCustomer = { ...mockCustomer, restoring: true };
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} hideWhenSubscribed />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("on, with hide: nothing", async () => {
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} hideWhenSubscribed hide />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("on: only the focus after a tap reads the customer again, once; a failed read is swallowed", async () => {
    const user = userEvent.setup();
    const onPressUrl = jest.fn();
    await renderTile(<ImageBanner01 {...fixtures.picture} link={page} onPressUrl={onPressUrl} hideWhenSubscribed />);
    await focus();
    expect(mockCustomerRefresh).not.toHaveBeenCalled();
    await user.press(banner()!);
    expect(onPressUrl).toHaveBeenCalledWith("https://example.com/pages/signup");
    mockCustomerRefresh.mockRejectedValueOnce(new Error("offline"));
    await focus();
    expect(mockCustomerRefresh).toHaveBeenCalledTimes(1);
    await focus();
    expect(mockCustomerRefresh).toHaveBeenCalledTimes(1);
    expect(banner()).toBeOnTheScreen();
  });
});

// subscribeOnTap: the tap subscribes the shopper to email (sdk-shopify's updateProfile) instead of opening the link;
// a guest signs in first (onSignIn) and is subscribed as that sign-in completes, within ten minutes of the tap.
// Word-free (hard rules 12, 14): the banner is found by its role; the toasts are the test's own words.
describe("ImageBanner01's subscribeOnTap", () => {
  const page = { type: "page", url: "https://example.com/pages/signup" } as TLink;
  const words = { subscribedMessage: "done-words", subscribeFailedMessage: "failed-words" };
  const button = () => screen.queryByRole("button");
  const focus = () => act(() => mockFocusEffects.forEach((effect) => effect()));
  const guest = () => ({ restoring: false, loggedIn: false, customer: null, refresh: mockCustomerRefresh, updateProfile: mockUpdateProfile });
  const signedIn = (acceptsMarketing: boolean) => ({ ...guest(), loggedIn: true, customer: { acceptsMarketing } });
  const tile = (props: Partial<Parameters<typeof ImageBanner01>[0]> = {}) => (
    <ImageBanner01 {...fixtures.picture} link={page} onPressUrl={jest.fn()} subscribeOnTap {...words} {...props} />
  );

  afterEach(() => {
    jest.restoreAllMocks();
    mockFocusEffects.length = 0;
    mockUpdateProfile.mockReset();
    mockUpdateProfile.mockImplementation(async () => true);
    mockShowToast.mockClear();
    mockUseCustomer.mockClear();
    mockCustomer = { restoring: false, loggedIn: false, customer: null, refresh: mockCustomerRefresh };
  });

  test("meta: off unless set, its two toasts shown only with it on", () => {
    const settings = meta.liveLayer.banner.settings as { prop: string; default?: unknown; showWhen?: Record<string, unknown> }[];
    expect(settings.find((field) => field.prop === "subscribeOnTap")?.default).toBe(false);
    for (const prop of ["subscribedMessage", "subscribeFailedMessage"]) {
      expect(settings.find((field) => field.prop === prop)?.showWhen).toEqual({ subscribeOnTap: true });
    }
  });

  test("signed in: a tap subscribes them and says so, opening no link; then the banner hides", async () => {
    const user = userEvent.setup();
    const onPressUrl = jest.fn();
    mockCustomer = signedIn(false);
    const view = await renderTile(tile({ onPressUrl }));
    await user.press(button()!);
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile).toHaveBeenCalledWith({ acceptsMarketing: true });
    expect(mockShowToast).toHaveBeenCalledWith("done-words", "success");
    expect(onPressUrl).not.toHaveBeenCalled();
    // The SDK's customer now shows the consent.
    mockCustomer = signedIn(true);
    await view.rerender(tile({ onPressUrl }));
    expect(drawnByTile()).toHaveLength(0);
  });

  test("signed in: a refused subscribe says so, and the banner stays", async () => {
    const user = userEvent.setup();
    mockUpdateProfile.mockImplementation(async () => false);
    mockCustomer = signedIn(false);
    await renderTile(tile());
    await user.press(button()!);
    expect(mockShowToast).toHaveBeenCalledWith("failed-words", "error");
    expect(button()).toBeOnTheScreen();
  });

  test("unset words: the toast says it in the tile's own words", async () => {
    const user = userEvent.setup();
    mockCustomer = signedIn(false);
    await renderTile(tile({ subscribedMessage: undefined, subscribeFailedMessage: undefined }));
    await user.press(button()!);
    expect(mockShowToast).toHaveBeenCalledWith(expect.stringMatching(/\S/), "success");
  });

  test("a subscriber, or a session still being read: nothing, as hideWhenSubscribed", async () => {
    mockCustomer = signedIn(true);
    const view = await renderTile(tile());
    expect(drawnByTile()).toHaveLength(0);
    mockCustomer = { ...guest(), restoring: true };
    await view.rerender(tile());
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a guest: the tap starts the sign-in; its completing subscribes them, once", async () => {
    const user = userEvent.setup();
    const onSignIn = jest.fn();
    const onPressUrl = jest.fn();
    mockCustomer = guest();
    const view = await renderTile(tile({ onSignIn, onPressUrl }));
    await user.press(button()!);
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile).not.toHaveBeenCalled();
    expect(onPressUrl).not.toHaveBeenCalled();
    mockCustomer = signedIn(false);
    await view.rerender(tile({ onSignIn, onPressUrl }));
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile).toHaveBeenCalledWith({ acceptsMarketing: true });
    expect(mockShowToast).toHaveBeenCalledWith("done-words", "success");
    mockCustomer = signedIn(false);
    await view.rerender(tile({ onSignIn, onPressUrl }));
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
  });

  test("a guest whose sign-in finds them subscribed already: no second write, and the banner hides", async () => {
    const user = userEvent.setup();
    mockCustomer = guest();
    const view = await renderTile(tile({ onSignIn: jest.fn() }));
    await user.press(button()!);
    mockCustomer = signedIn(true);
    await view.rerender(tile({ onSignIn: jest.fn() }));
    expect(mockUpdateProfile).not.toHaveBeenCalled();
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a guest back on the screen still signed out backed out: a later sign-in subscribes nobody", async () => {
    const user = userEvent.setup();
    const onSignIn = jest.fn();
    mockCustomer = guest();
    const view = await renderTile(tile({ onSignIn }));
    await user.press(button()!);
    await focus();
    mockCustomer = signedIn(false);
    await view.rerender(tile({ onSignIn }));
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  test("a guest who signs in more than ten minutes after the tap isn't subscribed", async () => {
    const user = userEvent.setup();
    const onSignIn = jest.fn();
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    mockCustomer = guest();
    const view = await renderTile(tile({ onSignIn }));
    await user.press(button()!);
    now.mockReturnValue(1_000_000 + 10 * 60 * 1000 + 1);
    mockCustomer = signedIn(false);
    await view.rerender(tile({ onSignIn }));
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  test("a guest, and no sign-in to start: the tap opens the link", async () => {
    const user = userEvent.setup();
    const onPressUrl = jest.fn();
    mockCustomer = guest();
    await renderTile(tile({ onPressUrl }));
    await user.press(button()!);
    expect(onPressUrl).toHaveBeenCalledWith("https://example.com/pages/signup");
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });
});
