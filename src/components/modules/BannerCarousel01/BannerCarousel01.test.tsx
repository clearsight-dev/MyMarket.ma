import type { BannerSlide } from "./index";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import BannerCarousel01 from "./index";

const { colors } = THEME;

/** Every picture the tile drew, in order. */
function pictures(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === "Image") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** The sideways list holding the slides. */
const slider = () => screen.getByTestId("banner-carousel-slides");

/** The dots, in order. */
function dots(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.props.testID === "banner-carousel-dot" || element.props.testID === "banner-carousel-current-dot") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** Which dot is marked, from 0. */
const markedDot = () => dots().findIndex((dot) => dot.props.testID === "banner-carousel-current-dot");

afterEach(() => {
  jest.useRealTimers();
});

describe("BannerCarousel01", () => {
  test("shows each slide's picture with its words over its foot, one slide at a time, a dot each", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsOver} />);
    expect(pictures().map((image) => image.props.source.uri)).toEqual(fixtures.wordsOver.slides.map((slide) => slide.imageUrl));
    expect(pictures()[0]).toHaveStyle({ width: "100%", aspectRatio: 16 / 9 });
    expect(screen.getByText("NEW SEASON")).toBeOnTheScreen();
    expect(screen.getByText("Fresh styles, just landed")).toBeOnTheScreen();
    expect(screen.getByText("SHOP NOW")).toBeOnTheScreen();
    expect(slider()).toHaveProp("pagingEnabled", true);
    expect(dots()).toHaveLength(3);
    expect(screen.getByTestId("banner-carousel-current-dot", { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.onBackground.light });
  });

  test("a tap reports the slide's page, else its collection, for the screen to open; no tap to report leaves pictures", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BannerCarousel01 {...fixtures.wordsOver} onPress={onPress} onPressUrl={onPressUrl} />);
    await user.press(screen.getByRole("link", { name: "NEW SEASON" }));
    expect(onPress).toHaveBeenCalledWith("new-arrivals");
    await user.press(screen.getByRole("link", { name: "GIFT GUIDE" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://shop.example.com/pages/gift-guide");

    await renderTile(<BannerCarousel01 {...fixtures.wordsOver} />);
    expect(screen.queryByRole("link")).not.toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "NEW SEASON" })).toBeOnTheScreen();
  });

  test("with the next slide peeking in, each slide is that share of the width and the slides snap a slide at a time", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.peekingCards} />);
    await fireEvent(screen.getByLabelText("Banners"), "layout", { nativeEvent: { layout: { width: 358, height: 300 } } });
    const card = screen.getByRole("image", { name: "Bags" });
    // 0.45 of 358, and the 12 gap a peeking carousel starts with.
    expect(card).toHaveStyle({ width: 161, marginRight: 12 });
    expect(slider()).toHaveProp("pagingEnabled", false);
    expect(slider()).toHaveProp("snapToInterval", 173);
    expect(dots()).toHaveLength(0);
  });

  test("a slide with a product opens it: a page set as well wins, a product wins over a collection", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const onOpenProduct = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BannerCarousel01 {...fixtures.wordsBelow} onPress={onPress} onPressUrl={onPressUrl} onOpenProduct={onOpenProduct} />);
    await user.press(screen.getByRole("link", { name: "Blackberry Cream Essence" }));
    expect(onOpenProduct).toHaveBeenLastCalledWith("blackberry-cream-essence");
    await user.press(screen.getByRole("link", { name: "Tea Tree Serum" }));
    expect(onOpenProduct).toHaveBeenLastCalledWith("tea-tree-serum");
    await user.press(screen.getByRole("link", { name: "Rose Toner" }));
    expect(onPressUrl).toHaveBeenCalledWith("https://shop.example.com/pages/toner");
    // A product of spaces only is none: the collection opens.
    await user.press(screen.getByRole("link", { name: "Clay Mask" }));
    expect(onPress).toHaveBeenCalledWith("masks");
    expect(onOpenProduct).toHaveBeenCalledTimes(2);
    expect(onPress).toHaveBeenCalledTimes(1);

    // With no way to open a product, a slide with only a product is a picture.
    await renderTile(<BannerCarousel01 {...fixtures.wordsBelow} onPress={onPress} />);
    expect(screen.getByRole("image", { name: "Blackberry Cream Essence" })).toBeOnTheScreen();
  });

  test("words under the picture sit below it in the theme's onBackground, not over it", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsBelow} />);
    expect(screen.getAllByText("View Now")).toHaveLength(4);
    expect(screen.getByText("Tea Tree Serum")).toHaveStyle({ color: colors.onBackground.light });
  });

  test("dots over the pictures sit at their foot, the current one in the theme's onPrimary", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.dotsOver} />);
    expect(dots()).toHaveLength(4);
    expect(screen.getByTestId("banner-carousel-current-dot", { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.onPrimary.light });
  });

  test("a swipe that lands on a slide marks its dot", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsOver} />);
    await fireEvent(screen.getByLabelText("Banners"), "layout", { nativeEvent: { layout: { width: 390, height: 300 } } });
    await fireEvent(slider(), "scrollBeginDrag");
    await fireEvent(slider(), "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 780, y: 0 } } });
    expect(dots()).toHaveLength(3);
    expect(markedDot()).toBe(2);
  });

  test("slides by itself only while the screen is showing, wrapping round at the end", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const { rerender } = await renderTile(<BannerCarousel01 {...fixtures.autoplay} playing={false} />);
    await act(async () => {
      jest.advanceTimersByTime(9000);
    });
    expect(markedDot()).toBe(0);

    await rerender(<BannerCarousel01 {...fixtures.autoplay} playing />);
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(markedDot()).toBe(1);
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(markedDot()).toBe(2);
    // Past the last slide, back to the first.
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(markedDot()).toBe(0);
  });

  test("one slide has no dots and never slides; hidden, or no slides, draws nothing", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.oneSlide} autoplay playing />);
    expect(pictures()).toHaveLength(1);
    expect(dots()).toHaveLength(0);
    await renderTile(<BannerCarousel01 {...fixtures.hidden} />);
    expect(drawnByTile()).toEqual([]);
    await renderTile(<BannerCarousel01 {...fixtures.noSlides} />);
    expect(drawnByTile()).toEqual([]);
  });

  test("leaves out slides without a drawable picture, and a page that isn't https, and draws at most 10", async () => {
    const onPress = jest.fn();
    const onPressUrl = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BannerCarousel01 {...fixtures.slidesWithoutPictures} onPress={onPress} onPressUrl={onPressUrl} />);
    expect(pictures()).toHaveLength(1);
    await user.press(screen.getByRole("link", { name: "Kept" }));
    expect(onPressUrl).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledWith("kept");

    await renderTile(<BannerCarousel01 {...fixtures.tooManySlides} />);
    expect(dots()).toHaveLength(10);
  });

  test("bad Live Layer values fall back to the defaults", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.badLiveLayerValues} />);
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 16 / 9 });
    expect(slider()).toHaveProp("pagingEnabled", true);
    expect(screen.getByLabelText("Banners")).toHaveStyle({ paddingBottom: 6 });
  });
});

/** The view round the dots. */
const dotRow = () => dots()[0].parent as HostElement;

describe("BannerCarousel01, arrows", () => {
  test("a previous and a next arrow over the slides' sides, halfway down the pictures, on the PM's disc", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.arrows} />);
    const previous = screen.getByRole("button", { name: "Previous slide" });
    const next = screen.getByRole("button", { name: "Next slide" });
    // 390 wide at 0.75: 520 tall, the 40-point arrow 240 down.
    expect(previous).toHaveStyle({ position: "absolute", left: 4, top: 240, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background.light });
    expect(next).toHaveStyle({ right: 4, top: 240 });
    expect(screen.getByTestId("icon:chevron-back")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByTestId("icon:chevron-forward")).toBeOnTheScreen();
    // Beside the slides, never inside one.
    expect(previous.parent).toBe(slider().parent);
  });

  test("next and previous move a slide, past the ends round to the other end", async () => {
    const user = userEvent.setup();
    await renderTile(<BannerCarousel01 {...fixtures.arrows} />);
    await user.press(screen.getByRole("button", { name: "Next slide" }));
    expect(markedDot()).toBe(1);
    await user.press(screen.getByRole("button", { name: "Previous slide" }));
    expect(markedDot()).toBe(0);
    await user.press(screen.getByRole("button", { name: "Previous slide" }));
    expect(markedDot()).toBe(2);
    await user.press(screen.getByRole("button", { name: "Next slide" }));
    expect(markedDot()).toBe(0);
  });

  test("halfway down the pictures, not the words under them", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsBelow} showArrows />);
    // 390 wide at 1: 390 tall.
    expect(screen.getByRole("button", { name: "Next slide" })).toHaveStyle({ top: 175 });
  });

  test("off by default, and none for one slide", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsOver} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await renderTile(<BannerCarousel01 {...fixtures.arrowsOneSlide} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("a bad publish: words for the switch are no arrows; a cleared colour or words are the defaults", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.badArrowsAndDots} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await renderTile(<BannerCarousel01 {...fixtures.clearedArrowWords} />);
    expect(screen.getByRole("button", { name: "Previous slide" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Next slide" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", colors.onBackground.light);
    expect(StyleSheet.flatten(screen.getByRole("button", { name: "Next slide" }).props.style).backgroundColor).toBeUndefined();
  });
});

describe("BannerCarousel01, dots over the top", () => {
  test("over the pictures' top at the left, the current one in the theme's onPrimary; the words under the pictures", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.dotsOverTop} />);
    expect(dots()).toHaveLength(3);
    expect(dotRow()).toHaveStyle({ position: "absolute", top: 10, left: 0, right: 0, justifyContent: "flex-start", paddingHorizontal: 12 });
    expect(StyleSheet.flatten(dotRow().props.style).bottom).toBeUndefined();
    expect(dotRow().parent).toBe(slider().parent);
    expect(screen.getByTestId("banner-carousel-current-dot", { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.onPrimary.light });
    expect(screen.getByText("NEW IN")).toHaveStyle({ color: colors.onBackground.light, letterSpacing: 2 });
  });

  test("over the pictures' foot at the right", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.dotsAtRight} />);
    expect(dotRow()).toHaveStyle({ position: "absolute", bottom: 10, justifyContent: "flex-end", paddingHorizontal: 12 });
    // The words at the left, not centred.
    expect(StyleSheet.flatten(screen.getByText("NEW SEASON").props.style).textAlign).toBeUndefined();
  });

  test("a bad publish: an unknown place is under the slides, an unknown alignment centred", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.badArrowsAndDots} />);
    expect(dotRow()).toHaveStyle({ justifyContent: "center", paddingTop: 10 });
    expect(StyleSheet.flatten(dotRow().props.style).position).toBeUndefined();
  });
});

describe("BannerCarousel01, two pictures side by side", () => {
  test("two slides about half the width each, the gap between them, a name under each, no dots", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.twoSideBySide} />);
    await fireEvent(screen.getByLabelText("Banners"), "layout", { nativeEvent: { layout: { width: 390, height: 300 } } });
    const heels = screen.getByRole("image", { name: "Heels" });
    const slingbacks = screen.getByRole("image", { name: "Slingbacks" });
    // 0.44 of 390 each and an 8 gap: 352, inside the 358 between the side padding.
    expect(heels).toHaveStyle({ width: 172, marginRight: 8 });
    expect(slingbacks).toHaveStyle({ width: 172, marginRight: 0 });
    expect(screen.getByLabelText("Banners")).toHaveStyle({ paddingLeft: 16, paddingRight: 16 });
    expect(pictures()[0]).toHaveStyle({ aspectRatio: 0.85 });
    expect(screen.getByText("Heels").parent).toHaveStyle({ paddingTop: 8 });
    expect(dots()).toHaveLength(0);
  });
});

describe("BannerCarousel01's colours", () => {
  const currentDot = () => screen.getByTestId("banner-carousel-current-dot", { includeHiddenElements: true });

  test("by default: the words over the pictures in the theme's onPrimary, the button its primary, the other dots light grey", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsOver} />);
    expect(screen.getByText("NEW SEASON")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Fresh styles, just landed")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("SHOP NOW").parent).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: "transparent" });
    expect(screen.getByText("SHOP NOW")).toHaveStyle({ color: colors.onPrimary.light });
    expect(currentDot()).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(dots()[1]).toHaveStyle({ backgroundColor: "#E2E2E2" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short or too long, words, a blank, a number", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.badColours} />);
    expect(screen.getByText("NEW SEASON")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("Fresh styles, just landed")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText("SHOP NOW").parent).toHaveStyle({ backgroundColor: colors.primary.light, borderWidth: 1, borderColor: "transparent" });
    expect(screen.getByText("SHOP NOW")).toHaveStyle({ color: colors.onPrimary.light });
    expect(currentDot()).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(dots()[1]).toHaveStyle({ backgroundColor: "#E2E2E2" });
    expect(screen.getByTestId("icon:chevron-forward")).toHaveProp("color", colors.onBackground.light);
    expect(StyleSheet.flatten(screen.getByRole("button", { name: "Next slide" }).props.style).backgroundColor).toBeUndefined();
  });
});

describe("BannerCarousel01's slide links (2026-10-27): one destination per slide, through the callback for its kind", () => {
  const picture = (name: string) => `https://cdn.example.com/banners/${name}.jpg`;

  test("each kind opens through its own callback; a slide's link wins over its old fields; Nothing (null) is no tap", async () => {
    const open = { onPress: jest.fn(), onOpenProduct: jest.fn(), onPressUrl: jest.fn(), onOpenScreen: jest.fn() };
    const user = userEvent.setup();
    const slides = [
      { imageUrl: picture("a"), heading: "COLLECTION", link: { type: "collection", handle: "sale" }, linkUrl: "https://shop.example.com/pages/old" },
      { imageUrl: picture("b"), heading: "PRODUCT", link: { type: "product", handle: "rose-toner" } },
      { imageUrl: picture("c"), heading: "PAGE", link: { type: "page", url: "https://shop.example.com/pages/gift-guide" } },
      { imageUrl: picture("d"), heading: "SCREEN", link: { type: "screen", screen: "Shop" } },
      { imageUrl: picture("e"), heading: "NOTHING", link: null, collectionHandle: "summer" },
    ] as BannerSlide[];
    await renderTile(<BannerCarousel01 slides={slides} {...open} />);
    await user.press(screen.getByRole("link", { name: "COLLECTION" }));
    await user.press(screen.getByRole("link", { name: "PRODUCT" }));
    await user.press(screen.getByRole("link", { name: "PAGE" }));
    await user.press(screen.getByRole("link", { name: "SCREEN" }));
    expect(open.onPress.mock.calls).toEqual([["sale"]]);
    expect(open.onOpenProduct.mock.calls).toEqual([["rose-toner"]]);
    expect(open.onPressUrl.mock.calls).toEqual([["https://shop.example.com/pages/gift-guide"]]);
    expect(open.onOpenScreen.mock.calls).toEqual([["Shop"]]);
    expect(screen.queryByRole("link", { name: "NOTHING" })).not.toBeOnTheScreen();
  });
});
