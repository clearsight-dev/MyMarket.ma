import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent } from "@testing-library/react-native";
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
    expect(screen.getByTestId("banner-carousel-current-dot", { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.text.light });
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

  test("words under the picture sit below it in the text colour, not over it", async () => {
    await renderTile(<BannerCarousel01 {...fixtures.wordsBelow} />);
    expect(screen.getAllByText("View Now")).toHaveLength(2);
    expect(screen.getByText("Tea Tree Serum")).toHaveStyle({ color: colors.text.light });
  });

  test("dots over the pictures sit at their foot, the current one in the colour on the brand", async () => {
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
