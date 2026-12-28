import type { TLink } from "@tiledev/types";
import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ImageBanner02 from "./index";

const { colors } = THEME;

const firstPicture = () => screen.getByTestId("image-banner-first-picture");
const secondPicture = () => screen.getByTestId("image-banner-second-picture");
const wordsCircle = () => screen.getByTestId("image-banner-words-circle");
const arrowButton = () => screen.getByTestId("image-banner-arrow");
const styleOf = (element: HostElement) => StyleSheet.flatten(element.props.style);

/** The banner measured 358 wide (a 390 screen less its 16 sides), as a phone lays it out. */
async function measured(name: string) {
  await fireEvent(screen.getByLabelText(name), "layout", { nativeEvent: { layout: { width: 358, height: 358 } } });
}

describe("ImageBanner02, circles", () => {
  test("the old Circular Double Image Banner: two round pictures, the words in a pale circle, a round arrow button; one link", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner02 {...fixtures.circles} onPress={onPress} />);
    await measured("Pet Food");
    // A square of the banner's width.
    expect(firstPicture().parent).toHaveStyle({ width: 358, height: 358 });
    // The big picture at the right, the smaller at the lower left, each round.
    expect(firstPicture()).toHaveProp("source", { uri: fixtures.circles.imageUrl });
    expect(firstPicture()).toHaveStyle({ width: 243, height: 243, borderRadius: 121.5, position: "absolute", left: 115, top: 14 });
    expect(secondPicture()).toHaveProp("source", { uri: fixtures.circles.secondImageUrl });
    expect(secondPicture()).toHaveStyle({ width: 193, height: 193, borderRadius: 96.5, left: 0, top: 158 });
    // The words in the circle of colour at the upper left, centred.
    expect(wordsCircle()).toHaveStyle({ width: 143, height: 143, left: 14, top: 11, backgroundColor: "#E2E2E2" });
    expect(screen.getByText("Pet Food")).toHaveStyle({ fontSize: 20, fontWeight: "700", textAlign: "center", color: colors.onBackground.light });
    expect(screen.getByText("upto 60% off")).toHaveStyle({ fontSize: 15, textAlign: "center", marginTop: 4 });
    // The arrow button between the pictures, on top.
    expect(arrowButton()).toHaveStyle({ width: 64, height: 64, left: 161, top: 222, backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:arrow-forward")).toHaveProp("color", colors.onPrimary.light);
    // Drawn in that order: the big picture behind, the arrow on top.
    const order = (firstPicture().parent as HostElement).children.map((child) => (typeof child === "string" ? child : child.props.testID));
    expect(order).toEqual(["image-banner-first-picture", "image-banner-second-picture", "image-banner-words-circle", "image-banner-arrow"]);
    // The whole banner one link, named by its heading; the arrow isn't a second button.
    await user.press(screen.getByRole("link", { name: "Pet Food" }));
    expect(onPress).toHaveBeenCalledWith("pet-food");
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("before it is measured, the screen's width less the sides", async () => {
    await renderTile(<ImageBanner02 {...fixtures.circles} />);
    const width = Dimensions.get("window").width - 32;
    expect(firstPicture().parent).toHaveStyle({ width, height: width });
  });

  test("16 at the sides and 8 above and below, or the PM's spacing", async () => {
    await renderTile(<ImageBanner02 {...fixtures.circles} />);
    expect(drawnByTile()[0]).toHaveStyle({ paddingTop: 8, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 });
  });

  test("the PM's colours, icon and type; with no line, none is drawn", async () => {
    await renderTile(<ImageBanner02 {...fixtures.restyled} />);
    expect(wordsCircle()).toHaveStyle({ backgroundColor: "#FFF4C2" });
    expect(screen.getByText("New In")).toHaveStyle({ color: "#3E2723", fontSize: 24 });
    expect(arrowButton()).toHaveStyle({ backgroundColor: "#F5C242" });
    expect(screen.getByTestId("icon:arrow-up-right-box-outline")).toHaveProp("color", "#FFFFFF");
    expect(screen.queryByText("upto 60% off")).not.toBeOnTheScreen();
  });

  test("no words and no arrow: the pictures alone, still one link with the PM's name", async () => {
    await renderTile(<ImageBanner02 {...fixtures.picturesOnly} onPress={jest.fn()} />);
    expect(screen.queryByTestId("image-banner-words-circle")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("image-banner-arrow")).not.toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Pet food" })).toBeOnTheScreen();
  });

  test("one picture: the other is a plain circle", async () => {
    await renderTile(<ImageBanner02 {...fixtures.onePicture} />);
    expect(firstPicture()).toHaveProp("source", { uri: fixtures.onePicture.imageUrl });
    expect(secondPicture().props.source).toBeUndefined();
    expect(secondPicture()).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });
});

describe("ImageBanner02, side by side", () => {
  test("the two round pictures in a row, the words centred under them, the arrow button under the words", async () => {
    await renderTile(<ImageBanner02 {...fixtures.sideBySide} />);
    await measured("Pet Food");
    expect(firstPicture()).toHaveStyle({ width: 171, height: 171, borderRadius: 85.5 });
    expect(secondPicture()).toHaveStyle({ width: 171, height: 171 });
    expect(styleOf(firstPicture()).position).toBeUndefined();
    expect(firstPicture().parent).toHaveStyle({ flexDirection: "row", gap: 16 });
    expect(screen.queryByTestId("image-banner-words-circle")).not.toBeOnTheScreen();
    expect(screen.getByText("Pet Food").parent).toHaveStyle({ alignItems: "center", paddingTop: 16 });
    expect(arrowButton()).toHaveStyle({ width: 56, height: 56, alignSelf: "center", marginTop: 12 });
  });
});

describe("ImageBanner02's link field (2026-10-27): one destination, through the callback for its kind", () => {
  const openers = () => ({ onPress: jest.fn(), onOpenProduct: jest.fn(), onPressUrl: jest.fn(), onOpenScreen: jest.fn() });

  test.each([
    ["a collection", { type: "collection", handle: "pet-food" }, "onPress", "pet-food"],
    ["a product", { type: "product", handle: "treat-box" }, "onOpenProduct", "treat-box"],
    ["a page", { type: "page", url: "https://example.com/pages/treats" }, "onPressUrl", "https://example.com/pages/treats"],
    ["a screen", { type: "screen", screen: "Shop" }, "onOpenScreen", "Shop"],
  ] as [string, TLink, "onPress" | "onOpenProduct" | "onPressUrl" | "onOpenScreen", string][])("%s opens through its own callback, and no other", async (_, link, callback, destination) => {
    const open = openers();
    const user = userEvent.setup();
    await renderTile(<ImageBanner02 {...fixtures.noLink} link={link} {...open} />);
    await user.press(screen.getByRole("link", { name: "Pet Food" }));
    for (const [name, mock] of Object.entries(open)) {
      if (name === callback) expect(mock).toHaveBeenCalledWith(destination);
      else expect(mock).not.toHaveBeenCalled();
    }
  });

  test("the link wins over the fields published before it; Nothing (null) is no tap even with them set", async () => {
    const open = openers();
    const user = userEvent.setup();
    const { rerender } = await renderTile(<ImageBanner02 {...fixtures.pageAndProduct} link={{ type: "collection", handle: "treats" }} {...open} />);
    await user.press(screen.getByRole("link", { name: "Treats" }));
    expect(open.onPress).toHaveBeenCalledWith("treats");
    expect(open.onPressUrl).not.toHaveBeenCalled();
    await rerender(<ImageBanner02 {...fixtures.pageAndProduct} link={null as never} {...open} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });
});

describe("ImageBanner02's link", () => {
  test("a product wins over the collection, and a page over the product", async () => {
    const onPress = jest.fn();
    const onOpenProduct = jest.fn();
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner02 {...fixtures.productLink} onPress={onPress} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "The Treat Box" }));
    expect(onOpenProduct).toHaveBeenCalledWith("treat-box");
    await renderTile(<ImageBanner02 {...fixtures.pageAndProduct} onOpenProduct={onOpenProduct} onPressUrl={onPressUrl} />);
    await user.press(screen.getByRole("link", { name: "Treats" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://example.com/pages/treats");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("nowhere to go, or no way to open it: pictures, not a link", async () => {
    await renderTile(<ImageBanner02 {...fixtures.noLink} onPress={jest.fn()} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Pet Food" })).toBeOnTheScreen();
    await renderTile(<ImageBanner02 {...fixtures.circles} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
  });
});

describe("ImageBanner02 with nothing to show", () => {
  test("hidden, or no picture: nothing on prod, a placeholder on dev", async () => {
    await renderTile(<ImageBanner02 {...fixtures.hidden} />, { liveLayerEnvironment: "dev" });
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ImageBanner02 {...fixtures.noPictures} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ImageBanner02 {...fixtures.noPictures} />, { liveLayerEnvironment: "dev" });
    expect(screen.getByLabelText("ImageBanner02: Add two pictures in the dashboard")).toBeOnTheScreen();
  });

  test("addresses that aren't https or aren't addresses are no pictures", async () => {
    await renderTile(<ImageBanner02 {...fixtures.insecurePictures} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("ImageBanner02 on a bad publish", () => {
  test("an unknown layout is the circles, an unknown icon the arrow, words for the switch keep the arrow, cleared colours the defaults", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner02 {...fixtures.badLiveLayerValues} onPress={onPress} onPressUrl={jest.fn()} />);
    expect(wordsCircle()).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(arrowButton()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:arrow-forward")).toBeOnTheScreen();
    // An insecure page is none: the collection opens.
    await user.press(screen.getByRole("link", { name: "Pet Food" }));
    expect(onPress).toHaveBeenCalledWith("pet-food");
    const frame = styleOf(drawnByTile()[0] as HostElement);
    expect(frame.paddingBottom).toBe(6);
    expect(frame.paddingLeft).toBe(16);
    expect(frame.marginTop).toBeUndefined();
  });
});

describe("ImageBanner02's colours", () => {
  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<ImageBanner02 {...fixtures.themeColours} />);
    expect(wordsCircle()).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(screen.getByText("Pet Food")).toHaveStyle({ color: colors.onAccent.light });
    expect(screen.getByText("upto 60% off")).toHaveStyle({ color: colors.onAccent.light });
    expect(arrowButton()).toHaveStyle({ backgroundColor: colors.background.light });
    expect(screen.getByTestId("icon:arrow-forward")).toHaveProp("color", colors.onBackground.light);
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<ImageBanner02 {...fixtures.badColours} />);
    expect(wordsCircle()).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByText("Pet Food")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("upto 60% off")).toHaveStyle({ color: colors.onBackground.light });
    expect(arrowButton()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:arrow-forward")).toHaveProp("color", colors.onPrimary.light);
  });
});
