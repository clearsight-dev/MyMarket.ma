import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { PixelRatio, Platform, FlatList, Image, StyleSheet, View, type StyleProp, type ViewStyle, type MeasureInWindowOnSuccessCallback } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { cardBox, cardUrl, fixtures, notStills, plainPhoto, strip, thumbnailUrl, zoomUrl } from "./fixtures";
import ProductPhotoStrip01 from "./index";
import { MAX_DECODE_PIXELS, decodeWidth } from "./shared";

// The gallery's gesture root (its Modal is a window of its own on Android) installs Gesture Handler's
// native module on its first render: Gesture Handler's own stand-in for it, as its jestSetup.js wires
// it (Jest loads the package's CommonJS build).
// react-native-gesture-handler's native module: mocked for every test (src/test/setup.ts, its jestSetup).

const { colors } = THEME;

describe("ProductPhotoStrip01, the strip", () => {
  test("shows each photo as a portrait card that zooms when tapped, named by its alt text or by which photo it is", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.threePhotos} />);
    expect(screen.getByRole("imagebutton", { name: "Ivory dress, front, tap to zoom" })).toHaveStyle({ width: 135, height: 180, borderRadius: 12 });
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 3, tap to zoom" })).toBeOnTheScreen();
    expect(screen.getByRole("imagebutton", { name: "Photo 3 of 3, tap to zoom" })).toBeOnTheScreen();
  });

  test("shows the gallery's stills only, in its order: a video, a 3D model and a still without a photo are left out", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.stillsAmongOtherMedia} />);
    const cards = screen.getAllByRole("imagebutton");
    expect(cards.map((card) => card.props.accessibilityLabel)).toEqual(["Ivory dress, front, tap to zoom", "Photo 2 of 2, tap to zoom"]);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
  });

  test("each card loads a 480 px copy of its photo; one without a size in its name is asked for by width", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.threePhotos} />);
    const card = screen.getByRole("imagebutton", { name: "Photo 2 of 3, tap to zoom" });
    expect(card.children[0]).toHaveProp("source", { uri: cardUrl(strip.back) });
    expect(cardUrl(strip.back)).toBe("https://cdn.shopify.com/s/files/1/dress-back_480x.jpg");
    await renderTile(<ProductPhotoStrip01 {...fixtures.plainPhoto} />);
    expect(screen.getByRole("imagebutton").children[0]).toHaveProp("source", { uri: `${plainPhoto.posterUrl}&width=480` });
  });

  test("an item that isn't media is left out, never a crash, and a gallery that isn't a list draws nothing", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.unreadableMedia} />);
    expect(screen.getAllByRole("imagebutton").map((card) => card.props.accessibilityLabel)).toEqual(["Ivory dress, front, tap to zoom"]);
    await renderTile(<ProductPhotoStrip01 {...fixtures.mediaNotAList} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("holds its place with plain cards while the photos load, and says so to a screen reader", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.loading} />);
    expect(screen.getByRole("progressbar", { name: "Loading photos" })).toBeOnTheScreen();
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
    expect(screen.queryByRole("imagebutton")).not.toBeOnTheScreen();
  });

  test("draws nothing when there are no photos", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.noPhotos} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("draws nothing for a gallery of only a video", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.onlyAVideo} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("uses the PM's own screen-reader words", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.ownWording} />);
    expect(screen.getByRole("imagebutton", { name: "Zoom in on Picture 2 / 2" })).toBeOnTheScreen();
    await renderTile(<ProductPhotoStrip01 {...fixtures.ownLoadingWording} />);
    expect(screen.getByRole("progressbar", { name: "Fetching pictures" })).toBeOnTheScreen();
  });

  test("a cleared screen-reader label falls back to the tile's own", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.clearedLabels} />);
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" })).toBeOnTheScreen();
    await renderTile(<ProductPhotoStrip01 {...fixtures.clearedLoadingLabel} />);
    expect(screen.getByRole("progressbar", { name: "Loading photos" })).toBeOnTheScreen();
  });

  test("takes the PM's shape, width and corners", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.square} />);
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" })).toHaveStyle({ width: 150, height: 150, borderRadius: 4 });
  });

  test("a bad publish keeps the tile's own look and still shows the photos", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" })).toHaveStyle({ width: 135, height: 180, borderRadius: 0 });
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ paddingTop: 16, paddingLeft: 16, marginBottom: 8 });
  });

  test("keeps the width and corners inside their bounds", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.tooWide} />);
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" })).toHaveStyle({ width: 240, height: 320, borderRadius: 24 });
  });

  // The 2026-10-08 Add to Bag sheet: tall photos, the next one peeking in, and a dot per photo.
  test("can draw tall 2:3 photos with a dot per photo, the first marked; no dots by default", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.tallWithDots} />);
    expect(screen.getByRole("imagebutton", { name: "Ivory dress, front, tap to zoom" })).toHaveStyle({ width: 180, height: 270 });
    const dots = screen.getAllByTestId("strip-dot").map((dot) => StyleSheet.flatten(dot.props.style).backgroundColor);
    expect(dots).toHaveLength(2);
    expect(dots[0]).not.toBe(dots[1]);
    await renderTile(<ProductPhotoStrip01 {...fixtures.square} />);
    expect(screen.queryAllByTestId("strip-dot")).toHaveLength(0);
  });

  // Three 175 pt photos in a 358 pt strip: it scrolls at most 197 pt, which leaves the second photo at
  // its start, so the dots only ever marked the first two (2026-10-16).
  test("the dots follow the strip as it scrolls, and mark the last photo once it is at its end", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.threeWideWithDots} />);
    await stripIsLaidOut();
    const [scroller] = screen.container.queryAll((element) => element.type === "RCTScrollView");
    const colorsOfDots = () => screen.getAllByTestId("strip-dot").map((dot) => StyleSheet.flatten(dot.props.style).backgroundColor);
    // Unscrolled, the first photo is marked: its dot's colour is the marked one.
    const markedColor = colorsOfDots()[0];
    const marked = () => colorsOfDots().map((color) => color === markedColor);
    expect(marked()).toEqual([true, false, false]);
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 185, y: 0 } } });
    expect(marked()).toEqual([false, true, false]);
    // 3 × 175 + 2 × 10 = 545 wide, in 358: the end is at 187.
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 187, y: 0 } } });
    expect(marked()).toEqual([false, false, true]);
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 0, y: 0 } } });
    expect(marked()).toEqual([true, false, false]);
  });

  // ENG-948 (2026-10-22, Head of Engineering: "up to 10 dots, sliding"): 14 photos drew 14 dots. Then (the
  // ticket's recording): the marked dot moves along the ten, and the window slides only at its edge.
  test("14 photos give 10 dots: the marked dot moves along them, the window sliding only at its edge, its end dots smaller where more lie past them", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.fourteenWideWithDots} />);
    await stripIsLaidOut();
    const [scroller] = screen.container.queryAll((element) => element.type === "RCTScrollView");
    const dots = () => screen.getAllByTestId("strip-dot").map((dot) => StyleSheet.flatten(dot.props.style));
    const markedColor = colors.onBackground.light;
    const marked = () => dots().map((dot) => dot.backgroundColor === markedColor);
    const sizes = () => dots().map((dot) => dot.width);
    const tenWith = (position: number) => Array.from({ length: 10 }, (_, index) => index === position);

    // Unscrolled: the first ten, the first marked; more past the tenth, so it is smaller.
    expect(dots()).toHaveLength(10);
    expect(marked()).toEqual(tenWith(0));
    expect(sizes()).toEqual([6, 6, 6, 6, 6, 6, 6, 6, 6, 4]);

    // At the ninth photo (175 + 10 a card): the window stays, the marked dot has moved to the ninth dot,
    // one ahead of it still to go.
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 8 * 185, y: 0 } } });
    expect(dots()).toHaveLength(10);
    expect(marked()).toEqual(tenWith(8));
    expect(sizes()).toEqual([6, 6, 6, 6, 6, 6, 6, 6, 6, 4]);

    // The tenth: the window slides on by one, the marked dot still the ninth, both ends smaller.
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 9 * 185, y: 0 } } });
    expect(marked()).toEqual(tenWith(8));
    expect(sizes()).toEqual([4, 6, 6, 6, 6, 6, 6, 6, 6, 4]);

    // At the end (14 × 175 + 13 × 10 = 2580 wide, in 358: the end is at 2222): the last ten, the last marked.
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 2222, y: 0 } } });
    expect(dots()).toHaveLength(10);
    expect(marked()).toEqual(tenWith(9));
    expect(sizes()).toEqual([4, 6, 6, 6, 6, 6, 6, 6, 6, 6]);

    // Back a few: the window stays where it is and the marked dot moves back along it.
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 9 * 185, y: 0 } } });
    expect(marked()).toEqual(tenWith(5));
    expect(sizes()).toEqual([4, 6, 6, 6, 6, 6, 6, 6, 6, 6]);

    // Back to the start; a swipe still stops on a photo.
    await fireEvent.scroll(scroller, { nativeEvent: { contentOffset: { x: 0, y: 0 } } });
    expect(marked()).toEqual(tenWith(0));
    expect(scroller.props.snapToInterval).toBe(185);
  });

  test("ten photos or fewer: a dot each, none smaller", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.tenWideWithDots} />);
    const sizes = screen.getAllByTestId("strip-dot").map((dot) => StyleSheet.flatten(dot.props.style).width);
    expect(sizes).toEqual(Array.from({ length: 10 }, () => 6));
  });

  test("too few photos to fill the strip sit at its left, or centred when the PM asks", async () => {
    const rowOf = () => {
      const [scroller] = screen.container.queryAll((element) => element.type === "RCTScrollView");
      return StyleSheet.flatten(scroller.props.contentContainerStyle as StyleProp<ViewStyle>) ?? {};
    };
    await renderTile(<ProductPhotoStrip01 {...fixtures.onePhoto} />);
    expect(rowOf().justifyContent).toBeUndefined();
    await renderTile(<ProductPhotoStrip01 {...fixtures.onePhotoCentred} />);
    // As wide as the strip, the photo in its middle; more photos than fit still scroll from the left.
    expect(rowOf()).toMatchObject({ flexGrow: 1, justifyContent: "center" });
    await renderTile(<ProductPhotoStrip01 {...fixtures.unknownAlign} />);
    expect(rowOf().justifyContent).toBeUndefined();
  });

  test("the plain cards holding the place while the photos load are centred too", async () => {
    await renderTile(<ProductPhotoStrip01 media={[]} loading align="center" />);
    expect(screen.getByRole("progressbar", { name: "Loading photos" })).toHaveStyle({ justifyContent: "center" });
  });

  test("its colours by default: each photo on soft grey, the marked photo's dot in the theme's onBackground, the others grey", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.tallWithDots} />);
    expect(screen.getByRole("imagebutton", { name: "Ivory dress, front, tap to zoom" }).children[0]).toHaveStyle({ backgroundColor: "#F1F1F1" });
    const dots = screen.getAllByTestId("strip-dot");
    expect(dots[0]).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(dots[1]).toHaveStyle({ backgroundColor: "#D4D4D4" });
  });
});

/** The full-screen gallery's outermost view, modal to a screen reader; null while it is closed. */
function gallery(): HostElement | null {
  const [root] = screen.container.queryAll((element) => element.props.accessibilityViewIsModal === true);
  return root ?? null;
}

/** Queries inside the open gallery only: the strip under it shows the same photos. */
function inGallery() {
  const root = gallery();
  if (!root) throw new Error("The full-screen gallery isn't open");
  return within(root);
}

const uriOf = (element: HostElement) => (element.props.source as { uri?: string } | undefined)?.uri;

function isInside(element: HostElement, ancestor: HostElement | null): boolean {
  for (let parent = element.parent; parent; parent = parent.parent) if (parent === ancestor) return true;
  return false;
}

/** The strip's own card of a photo, not the gallery's flying copy of the same image. */
function card(url: string): HostElement {
  const root = gallery();
  const [found] = screen.container.queryAll((element) => element.type === "Image" && uriOf(element) === url && !isInside(element, root));
  if (!found?.parent) throw new Error(`no card for ${url}`);
  return found.parent;
}

/** The strip's cards drawn blank, as one is while its photo is in the gallery. */
function blankCards(): HostElement[] {
  const root = gallery();
  return screen.container.queryAll(
    (element) =>
      element.type === "Image" &&
      !isInside(element, root) &&
      StyleSheet.flatten(element.parent?.props.style as StyleProp<ViewStyle>)?.opacity === 0,
  );
}

/**
 * The tapped photo flies in: its flying copy is drawn (a layout a device sends, Jest doesn't), it lifts
 * out of the strip, and once it lands the gallery takes touches. The flight itself can't be seen here.
 */
async function photoLands(url: string) {
  const root = gallery();
  if (!root) throw new Error("The full-screen gallery isn't open");
  const [flyingCopy] = root.queryAll((element) => element.type === "Image" && uriOf(element) === url);
  await fireEvent(flyingCopy, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
  await waitFor(() => expect(gallery()).toHaveProp("pointerEvents", "auto"));
}

/** The strip as wide as the sheet's inside on an iPhone 15 (390 less 16 each side): about two and a half cards. */
async function stripIsLaidOut() {
  const [scroller] = screen.container.queryAll((element) => element.type === "RCTScrollView");
  await fireEvent(scroller, "layout", { nativeEvent: { layout: { x: 16, y: 0, width: 358, height: 180 } } });
}

const thumbnail = (name: string) => inGallery().getByRole("button", { name });
const closeButton = () => inGallery().getByRole("button", { name: "Close" });

describe("ProductPhotoStrip01, the full-screen photo gallery", () => {
  // React Native's Jest views never answer `measureInWindow`, so a tapped photo would never open. Here
  // every view measures as a card in the variant page's sheet.
  beforeEach(() => {
    const { x, y, width, height } = cardBox;
    jest.spyOn(View.prototype, "measureInWindow").mockImplementation((callback) => (callback as MeasureInWindowOnSuccessCallback)(x, y, width, height));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("is not drawn until a photo opens it", async () => {
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    expect(gallery()).toBeNull();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeOnTheScreen();
  });

  test("a tap on a photo opens it on that photo, measuring the card to grow out of", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(View.prototype.measureInWindow).toHaveBeenCalled();
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 2 of 5")).toBeSelected();
    expect(thumbnail("Photo 1 of 5")).not.toBeSelected();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("each card opens it on its own photo", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 4 of 5, tap to zoom" }));
    expect(inGallery().getByText("4 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 4 of 5")).toBeSelected();
  });

  test("opens nothing before it is enabled; a photo tapped then opens once it is", async () => {
    const user = userEvent.setup();
    const view = await renderTile(<ProductPhotoStrip01 {...fixtures.zoomNotEnabledYet} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(gallery()).toBeNull();
    await view.rerender(<ProductPhotoStrip01 {...fixtures.zoomNotEnabledYet} zoomEnabled />);
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });

  test("fetches the thumbnails once it is enabled, so the bar is ready when a photo opens", async () => {
    const prefetch = jest.spyOn(Image, "prefetch");
    const view = await renderTile(<ProductPhotoStrip01 {...fixtures.zoomNotEnabledYet} />);
    expect(prefetch).not.toHaveBeenCalled();
    await view.rerender(<ProductPhotoStrip01 {...fixtures.zoomNotEnabledYet} zoomEnabled />);
    expect(prefetch.mock.calls.map(([url]) => url)).toEqual(fixtures.zoomNotEnabledYet.media.map(thumbnailUrl));
    expect(gallery()).toBeNull();
  });

  test("is a modal for a screen reader, which reads each photo's alt text, or its number without one", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(gallery()).toHaveProp("accessibilityViewIsModal", true);
    expect(inGallery().getByLabelText("Ivory dress, front")).toBeOnTheScreen();
    // The photo and its thumbnail.
    expect(inGallery().getAllByLabelText("Photo 2 of 5")).toHaveLength(2);
  });

  test("draws the sharper copy over the strip's own copy, which is already in memory", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    const front = inGallery().getByLabelText("Ivory dress, front");
    expect(front).toHaveProp("source", { uri: zoomUrl(strip.front) });
    expect(front).toHaveProp("placeholder", { memoryCacheKey: cardUrl(strip.front) });
  });

  test("on Android, decodes the photo no wider than the original, however deep the zoom (SUP-1043)", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    const resize = inGallery().getByLabelText("Ivory dress, front").props.resize as number;
    expect(resize).toBeGreaterThan(0);
    expect(resize * PixelRatio.get()).toBeLessThanOrEqual(strip.front.width!);
  });

  test("loads a 2048 px copy to zoom into and 240 px thumbnails; a photo without a size in its name by width", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(zoomUrl(strip.back)).toBe("https://cdn.shopify.com/s/files/1/dress-back_2048x.jpg");
    const [thumbnailImage] = thumbnail("Photo 2 of 5").queryAll((element) => element.type === "Image");
    expect(thumbnailImage).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/dress-back_240x.jpg" });
    await renderTile(<ProductPhotoStrip01 {...fixtures.plainPhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 1 of 1, tap to zoom" }));
    const photo = inGallery().getByLabelText("Photo 1 of 1");
    expect(photo).toHaveProp("source", { uri: `${plainPhoto.posterUrl}&width=2048` });
    expect(photo).toHaveProp("placeholder", { memoryCacheKey: `${plainPhoto.posterUrl}&width=480` });
  });

  test("takes no taps while the photo flies in; once it lands, Close closes", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(gallery()).toHaveProp("pointerEvents", "box-only");
    await photoLands(cardUrl(strip.back));
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("blanks the tapped card only once the flying copy has drawn, and shows it again once the photo has landed back", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(blankCards()).toHaveLength(0);
    await photoLands(cardUrl(strip.back));
    expect(card(cardUrl(strip.back))).toHaveStyle({ opacity: 0 });
    expect(blankCards()).toHaveLength(1);
    await user.press(closeButton());
    // Still landing: the card stays blank under the photo flying back.
    expect(card(cardUrl(strip.back))).toHaveStyle({ opacity: 0 });
    await waitFor(() => expect(gallery()).toBeNull());
    expect(blankCards()).toHaveLength(0);
  });

  test("a thumbnail shows its photo", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    await photoLands(cardUrl(strip.back));
    await user.press(thumbnail("Photo 4 of 5"));
    expect(inGallery().getByText("4 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 4 of 5")).toBeSelected();
    expect(thumbnail("Photo 2 of 5")).not.toBeSelected();
  });

  test("the strip follows the gallery underneath: the card of the photo on screen is in view and blank, ready to land in", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await stripIsLaidOut();
    const scrollToOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    await photoLands(cardUrl(strip.back));
    // The second card is in view (at 145 of 358): the strip stays put.
    expect(scrollToOffset).not.toHaveBeenCalled();
    // The fourth card starts at 435, past the strip's edge: the strip centres it (435 - (358 - 135) / 2).
    await user.press(thumbnail("Photo 4 of 5"));
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 323.5, animated: false });
    expect(card(cardUrl(strip.side))).toHaveStyle({ opacity: 0 });
    expect(card(cardUrl(strip.back))).not.toHaveStyle({ opacity: 0 });
    expect(blankCards()).toHaveLength(1);
    // Back to the first: the strip goes back to its start, as far as it can.
    await user.press(thumbnail("Photo 1 of 5"));
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 0, animated: false });
    expect(card(cardUrl(strip.front))).toHaveStyle({ opacity: 0 });
  });

  test("closing on another photo keeps that photo's card blank until it lands, then shows every card", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    await photoLands(cardUrl(strip.back));
    await user.press(thumbnail("Photo 3 of 5"));
    await user.press(closeButton());
    // Closing, not yet landed: the third card is blank, the tapped one shows again.
    expect(gallery()).not.toBeNull();
    expect(card(cardUrl(strip.detail))).toHaveStyle({ opacity: 0 });
    expect(card(cardUrl(strip.back))).not.toHaveStyle({ opacity: 0 });
    await waitFor(() => expect(gallery()).toBeNull());
    expect(blankCards()).toHaveLength(0);
  });

  test("Android's back button closes it like Close", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    await photoLands(cardUrl(strip.back));
    const [modal] = screen.container.queryAll((element) => element.type === "Modal");
    await fireEvent(modal, "requestClose");
    await waitFor(() => expect(gallery()).toBeNull());
    expect(blankCards()).toHaveLength(0);
  });

  test("keeps the counter and Close below the status bar", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(closeButton()).toHaveStyle({ top: 47 + 8 });
    expect(inGallery().getByText("2 / 5").parent).toHaveStyle({ top: 47 + 12 });
  });

  test("a strip of one photo opens it with no counter and no thumbnails, only Close", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.onePhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Ivory dress, front, tap to zoom" }));
    expect(inGallery().getByLabelText("Ivory dress, front")).toBeOnTheScreen();
    expect(inGallery().queryByText("1 / 1")).not.toBeOnTheScreen();
    expect(inGallery().getAllByRole("button")).toHaveLength(1);
    await photoLands(cardUrl(strip.front));
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("the PM can hide the counter and the thumbnails", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.zoomCounterAndThumbnailsHidden} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(inGallery().queryByText("2 / 5")).not.toBeOnTheScreen();
    expect(inGallery().queryByRole("button", { name: /^Photo/ })).not.toBeOnTheScreen();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("uses the PM's own labels for Close and for a photo without alt text", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.zoomOwnLabels} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(inGallery().getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(thumbnail("Image 2 of 5")).toBeSelected();
    expect(inGallery().getAllByLabelText("Image 2 of 5")).toHaveLength(2);
  });

  test("uses the PM's own wording around a photo's number, for the photo and its thumbnail", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.zoomOwnPhotoNumberLabel} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(thumbnail("Foto 2 von 5")).toBeSelected();
    expect(thumbnail("Foto 4 von 5")).not.toBeSelected();
    expect(inGallery().getAllByLabelText("Foto 2 von 5")).toHaveLength(2);
    expect(inGallery().queryByLabelText(/ of /)).not.toBeOnTheScreen();
  });

  test("cleared gallery labels fall back to its own: Close, and a photo's number", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.clearedLabels} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" }));
    expect(closeButton()).toBeOnTheScreen();
    expect(thumbnail("Photo 2 of 2")).toBeSelected();
    expect(inGallery().getAllByLabelText("Photo 2 of 2")).toHaveLength(2);
  });

  test("uses the PM's own colours for the backdrop and the selected thumbnail", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.zoomOwnColors} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#1A1A1A" });
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: "#B5838D" });
  });

  test("draws thumbnails at their own size, and the backdrop black, by default", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 56, height: 56 });
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#000000" });
  });

  test("the thumbnail on screen is outlined in the theme's primary by default", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: colors.primary.light });
  });

  test("the PM's colours can be the theme's: the photos' ground in primary, the backdrop the page's colour", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.themeColours} />);
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }).children[0]).toHaveStyle({ backgroundColor: colors.primary.light });
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: colors.background.light });
  });

  test("a bad publish of a colour draws the tile's own: the photos on soft grey, the backdrop black, the thumbnail on screen in primary", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.badColours} />);
    expect(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }).children[0]).toHaveStyle({ backgroundColor: "#F1F1F1" });
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#000000" });
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: colors.primary.light });
  });

  test("still opens and closes, with thumbnails at their own size, when a bad publish sends words for the numbers", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.zoomBadLiveLayerValues} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 56, height: 56 });
    await photoLands(cardUrl(strip.back));
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("a bad publish of the strip's own numbers still opens the gallery", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.badLiveLayerValues} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 2, tap to zoom" }));
    expect(inGallery().getByText("2 / 2")).toBeOnTheScreen();
  });

  test("holds numbers past a slider's end at its limit", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductPhotoStrip01 {...fixtures.zoomBadNumbersOutOfRange} />);
    await user.press(screen.getByRole("imagebutton", { name: "Photo 2 of 5, tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 40, height: 40 });
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });
});

describe("ProductPhotoStrip01, a variant picked (2026-10-27, Sahil: the variant page's photos stayed put)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("brings the picked variant's photo to the strip's start, animated, on each pick; the page's opening moves nothing", async () => {
    const view = await renderTile(<ProductPhotoStrip01 {...fixtures.fivePhotos} pickedIndex={1} pickCount={0} />);
    await stripIsLaidOut();
    const scrollToOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
    expect(scrollToOffset).not.toHaveBeenCalled();
    // The second card starts 145 in.
    await view.rerender(<ProductPhotoStrip01 {...fixtures.fivePhotos} pickedIndex={1} pickCount={1} />);
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 145, animated: true });
    // The last photo can't reach the start: the strip goes as far as it scrolls (5 × 145 − 10 − 358).
    await view.rerender(<ProductPhotoStrip01 {...fixtures.fivePhotos} pickedIndex={4} pickCount={2} />);
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 357, animated: true });
    // The same variant again brings it back too.
    scrollToOffset.mockClear();
    await view.rerender(<ProductPhotoStrip01 {...fixtures.fivePhotos} pickedIndex={4} pickCount={3} />);
    expect(scrollToOffset).toHaveBeenCalledTimes(1);
  });

  test("finds the photo by its own id among videos, which the strip leaves out; a variant without a photo moves nothing", async () => {
    const media = [notStills.video, strip.front, strip.back, strip.detail, strip.side, strip.hem];
    const view = await renderTile(<ProductPhotoStrip01 media={media} />);
    await stripIsLaidOut();
    const scrollToOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
    // `back` is the gallery's third item and the strip's second card.
    await view.rerender(<ProductPhotoStrip01 media={media} pickedIndex={2} pickCount={1} />);
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 145, animated: true });
    scrollToOffset.mockClear();
    await view.rerender(<ProductPhotoStrip01 media={media} pickedIndex={0} pickCount={2} />);
    await view.rerender(<ProductPhotoStrip01 media={media} pickedIndex={null} pickCount={3} />);
    expect(scrollToOffset).not.toHaveBeenCalled();
  });
});

describe("ProductPhotoStrip01, the full-screen photo's decode size on Android (SUP-1043)", () => {
  // Android's canvas crashes the app on a bitmap over 100 MB. TurboImage takes `resize` in pt and decodes
  // at that width times the pixel ratio, scaling UP past the original.
  const ANDROID_LIMIT = 100 * 1024 * 1024;
  const bytes = (photo: { width: number; height: number }, widthPt: number, ratio: number) => {
    const widthPx = widthPt * ratio;
    return widthPx * (widthPx / (photo.width / photo.height)) * 4;
  };

  test("the photo that crashed (2316 × 3088, a 411 pt box, zoom 4, 2.75×) decodes at its own width, not 4×", () => {
    const photo = { width: 2316, height: 3088 };
    const width = decodeWidth(photo, 411, 4, 2.75);
    expect(width * 2.75).toBeLessThanOrEqual(2316);
    expect(bytes(photo, width, 2.75)).toBeLessThan(ANDROID_LIMIT);
  });

  test("a photo bigger than the deepest zoom still decodes for the deepest zoom, so it doesn't blur", () => {
    expect(decodeWidth({ width: 3000, height: 3000 }, 300, 2, 2)).toBe(600);
  });

  test("a very large original is held to the pixel budget, under Android's limit", () => {
    const photo = { width: 6000, height: 8000 };
    const width = decodeWidth(photo, 411, 4, 2.75);
    expect(width * 2.75 * ((width * 2.75) / 0.75)).toBeLessThanOrEqual(MAX_DECODE_PIXELS);
    expect(bytes(photo, width, 2.75)).toBeLessThan(ANDROID_LIMIT);
  });

  test("a photo of unknown size stays under Android's limit even if it turns out 1:3 portrait", () => {
    const width = decodeWidth({ width: null, height: null }, 411, 6, 3.5);
    expect(bytes({ width: 1, height: 3 }, width, 3.5)).toBeLessThan(ANDROID_LIMIT);
  });
});
