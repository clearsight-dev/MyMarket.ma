import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { PixelRatio, Platform, Animated, Dimensions, Image, StyleSheet, View, type StyleProp, type ViewStyle, type MeasureInWindowOnSuccessCallback } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { cardImageUrl, fixtures, media, pageGalleryBox, portraitGalleryBox, thumbnailUrl, zoomUrl } from "./fixtures";
import ProductGalleryWithLiveClip01, { withLiveClip } from "./index";
import { MAX_DECODE_PIXELS, decodeWidth } from "./shared";

// The gallery's gesture root (its Modal is a window of its own on Android) installs Gesture Handler's
// native module on its first render: Gesture Handler's own stand-in for it, as its jestSetup.js wires
// it (Jest loads the package's CommonJS build).
// react-native-gesture-handler's native module: mocked for every test (src/test/setup.ts, its jestSetup).

/** The tile's outermost view: the gallery's frame and its rule. */
function tileRoot() {
  const [root] = drawnByTile();
  if (!root || typeof root === "string") throw new Error("The tile drew nothing");
  return root;
}

/** The frame the photos fill (square unless the PM picks a portrait shape), inside the tile's root. */
function frame() {
  const [box] = tileRoot().children;
  if (!box || typeof box === "string") throw new Error("The tile drew no frame");
  return box;
}

/** The video on screen, and the player it was given: whether it plays, is muted, which file. */
const video = () => screen.getByTestId("video");
const player = () => video().props.player as TestVideoPlayer;

const dots = () => screen.queryAllByRole("button", { name: /^Go to media/ });

describe("ProductGalleryWithLiveClip01, photos", () => {
  test("opens on the first photo, named by its alt text, with a dot per item and the rule under it", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} />);
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toHaveProp("source", { uri: media.frontPhoto.posterUrl });
    expect(dots()).toHaveLength(3);
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 2 });
  });

  test("with photos for the full-screen gallery, the photo and the zoom control are buttons", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} />);
    expect(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Zoom photo" })).toBeOnTheScreen();
  });

  test("a photo without alt text says only that a tap zooms it", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photosOpeningOnSecond} />);
    expect(screen.getByRole("imagebutton", { name: "Tap to zoom" })).toBeOnTheScreen();
  });

  test("without photos for the full-screen gallery, nothing offers a zoom", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.onlyA3dModel} />);
    expect(screen.queryByRole("imagebutton")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Zoom photo" })).not.toBeOnTheScreen();
  });

  test("the dot of the item on screen is selected, and a dot goes to its item", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} />);
    expect(screen.getByRole("button", { name: "Go to media 1" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Go to media 2" })).not.toBeSelected();
    await user.press(screen.getByRole("button", { name: "Go to media 2" }));
    expect(screen.getByRole("button", { name: "Go to media 2" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Go to media 1" })).not.toBeSelected();
  });

  // Decided 2026-10-12, Head of Engineering: picking a variant shows its photo, "On every pick".
  test("each variant picked moves to its photo, the same one again too; the opening and a pick with no photo move nothing", async () => {
    const user = userEvent.setup();
    const selected = () => dots().findIndex((dot) => dot.props.accessibilityState?.selected);
    const { rerender } = await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={0} />);
    expect(selected()).toBe(0);
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={1} />));
    expect(selected()).toBe(2);
    await user.press(screen.getByRole("button", { name: "Go to media 1" }));
    expect(selected()).toBe(0);
    // A size of the same colour: the same photo, a new pick.
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={2} />));
    expect(selected()).toBe(2);
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={null} pickCount={3} />));
    expect(selected()).toBe(2);
  });

  test("a pick next door slides there; further away it jumps, rather than scroll across slides not drawn yet (ENG-957)", async () => {
    const { FlatList } = jest.requireActual<typeof import("react-native")>("react-native");
    const scrollToOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
    const width = Dimensions.get("window").width;
    const { rerender } = await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={0} />);
    // From the first photo to the third: a jump.
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={1} />));
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 2 * width, animated: false });
    // From the third to the second, next door: it slides.
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={1} pickCount={2} />));
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: width, animated: true });
    scrollToOffset.mockRestore();
  });

  test("a jump cross-fades: the photo it left stays over the frame and fades away in 250 ms; a slide next door doesn't (ENG-957)", async () => {
    const { rerender } = await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={0} />);
    expect(screen.queryByTestId("photo-fading-away")).not.toBeOnTheScreen();
    // The fade ends when the test says, not by the clock: on a busy machine the re-render alone took longer
    // than the fade's 250 ms, so the photo was already gone when the test looked (2026-12-21).
    let finishTheFade = () => {};
    const timing = jest.spyOn(Animated, "timing").mockImplementation((value, config) => ({
      start: (callback) => {
        finishTheFade = () => {
          (value as Animated.Value).setValue(config.toValue as number);
          callback?.({ finished: true });
        };
      },
      stop: () => {},
      reset: () => {},
    }));
    // From the first photo to the third: the first fades away over the third.
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={2} pickCount={1} />));
    const fading = screen.getByTestId("photo-fading-away");
    expect(fading).toHaveProp("pointerEvents", "none");
    const sources = (element: HostElement): unknown[] => [
      element.props.source,
      ...element.children.flatMap((child) => (typeof child === "string" ? [] : sources(child))),
    ];
    expect(sources(fading)).toContainEqual({ uri: fixtures.photos.media[0].posterUrl });
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ toValue: 0, duration: 250, useNativeDriver: true }));
    // Once faded, it goes.
    await act(async () => finishTheFade());
    expect(screen.queryByTestId("photo-fading-away")).not.toBeOnTheScreen();
    // Next door: it slides, no fade.
    timing.mockClear();
    await act(async () => rerender(<ProductGalleryWithLiveClip01 {...fixtures.photos} pickedIndex={1} pickCount={2} />));
    expect(screen.queryByTestId("photo-fading-away")).not.toBeOnTheScreen();
    expect(timing).not.toHaveBeenCalled();
    timing.mockRestore();
  });

  test("a single photo has no dots", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.onePhoto} />);
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toBeOnTheScreen();
    expect(dots()).toHaveLength(0);
  });

  test("draws the tapped card's image under the opening photo until the photo arrives", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.cardImageUnderOpeningPhoto} />);
    const openingPhoto = screen.getByLabelText("Linen Shirt Dress, front");
    expect(openingPhoto).toHaveProp("placeholder", { memoryCacheKey: cardImageUrl });
  });

  test("before the product's media arrives, draws the tapped card's image", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.cardImageBeforeMedia} />);
    expect(frame().children[0]).toHaveProp("source", { uri: cardImageUrl });
    expect(dots()).toHaveLength(0);
  });

  test("with no media and no card image, draws an empty square", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.nothingYet} />);
    expect(frame()).toHaveStyle({ aspectRatio: 1 });
    expect(frame().children).toHaveLength(0);
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 2 });
  });

  test("the PM can hide the Play Videos button, the zoom control and the dots", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photoControlsHidden} />);
    expect(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("uses the PM's own labels for Play Videos and the zoom control", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.ownLabelsOnPhoto} />);
    expect(screen.getByRole("button", { name: "Watch" })).toHaveTextContent("Watch");
    expect(screen.getByRole("button", { name: "Enlarge photo" })).toBeOnTheScreen();
  });

  test("uses the PM's own screen-reader labels for a photo that zooms and for the dots", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.ownZoomAndDotLabels} />);
    expect(screen.getByRole("imagebutton", { name: "Zoom in on Linen Shirt Dress, front" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show item 1" })).toBeSelected();
    expect(screen.queryByRole("button", { name: /^Go to media/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Show item 2" }));
    expect(screen.getByRole("button", { name: "Show item 2" })).toBeSelected();
    // The back photo has no alt text.
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.ownZoomAndDotLabels} initialIndex={1} />);
    expect(screen.getByRole("imagebutton", { name: "Zoom in" })).toBeOnTheScreen();
  });
});

describe("ProductGalleryWithLiveClip01, videos", () => {
  test("on a photo, Play Videos goes to the first video and shows its caption and controls", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnPhoto} />);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Play Videos" }));
    expect(screen.getByText("Featured live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Zoom photo" })).not.toBeOnTheScreen();
  });

  test("opening on a video plays it, muted and on a loop, with its caption and controls", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    expect(player().source).toBe(media.stylingVideo.videoUrl);
    expect(player()).toMatchObject({ playing: true, muted: true, loop: true });
    // The app's own video area, by a test id that reads the same on iOS and Android.
    expect(screen.getByTestId("product-video")).toContainElement(video());
    expect(screen.getByText("Featured live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Unmute" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Fullscreen" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Zoom photo" })).not.toBeOnTheScreen();
  });

  test("Unmute turns the sound on, and Mute turns it off again", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    expect(screen.getByTestId("icon:volume-mute-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Unmute" }));
    expect(player().muted).toBe(false);
    expect(screen.getByTestId("icon:volume-high-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Mute" }));
    expect(player().muted).toBe(true);
  });

  test("Pause stops the video, and Play starts it again", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    await user.press(screen.getByRole("button", { name: "Pause" }));
    expect(player().playing).toBe(false);
    expect(screen.getByTestId("icon:play")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Play" }));
    expect(player().playing).toBe(true);
  });

  test("only the item on screen plays: a dot to a photo pauses the video, the dot back plays it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    await user.press(screen.getByRole("button", { name: "Go to media 2" }));
    expect(player().playing).toBe(false);
    expect(screen.getByRole("button", { name: "Zoom photo" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Play Videos" })).toBeOnTheScreen();
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Go to media 1" }));
    expect(player().playing).toBe(true);
  });

  test("until the page has opened, a video is its poster with no controls; then it plays", async () => {
    const view = await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videosNotStartedYet} />);
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Styling the Linen Shirt Dress")).toHaveProp("source", { uri: media.stylingVideo.posterUrl });
    expect(screen.queryByRole("button", { name: /Unmute|Pause|Fullscreen|Play Videos/ })).not.toBeOnTheScreen();
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    await view.rerender(<ProductGalleryWithLiveClip01 {...fixtures.videosNotStartedYet} playVideos />);
    expect(player().playing).toBe(true);
  });

  test("in fullscreen the player shows its own controls, and hides them on the way out", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    expect(video()).toHaveProp("nativeControls", false);
    await fireEvent(video(), "fullscreenEnter");
    expect(video()).toHaveProp("nativeControls", true);
    await fireEvent(video(), "fullscreenExit");
    expect(video()).toHaveProp("nativeControls", false);
  });

  test("the PM can hide the caption, the video controls and the rule; the video still plays", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoControlsHidden} />);
    expect(player().playing).toBe(true);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Unmute|Pause|Fullscreen/ })).not.toBeOnTheScreen();
    expect(dots()).toHaveLength(3);
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("uses the PM's own caption and video control labels", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.ownLabelsOnVideo} />);
    expect(screen.getByText("As seen on Example Store Live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Full screen" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Sound on" }));
    expect(screen.getByRole("button", { name: "Sound off" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Stop video" }));
    expect(screen.getByRole("button", { name: "Start video" })).toBeOnTheScreen();
  });

  test("a YouTube video is drawn as its poster, with no player and no zoom", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.youTubeVideo} />);
    expect(screen.getByLabelText("Linen Shirt Dress on the runway")).toHaveProp("source", { uri: media.youTubeVideo.posterUrl });
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
    expect(screen.queryByRole("imagebutton")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Zoom photo|Pause|Play Videos/ })).not.toBeOnTheScreen();
  });

  test("a product whose only video is on YouTube offers no Play Videos: there is nothing the app can play", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.onlyYouTubeVideoOpeningOnPhoto} />);
    expect(screen.getByRole("button", { name: "Zoom photo" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
  });

  test("Play Videos skips a YouTube video and goes to the first video the app can play", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.youTubeThenVideoOpeningOnPhoto} />);
    await user.press(screen.getByRole("button", { name: "Play Videos" }));
    // On the second item, the video: its caption and controls show, and Play Videos has gone.
    expect(screen.getByRole("button", { name: "Go to media 2" })).toBeSelected();
    expect(screen.getByText("Featured live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
  });
});

describe("ProductGalleryWithLiveClip01, a bad publish", () => {
  test("a word for the opening slide opens on the first item", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badOpeningWord} />);
    expect(player().playing).toBe(true);
    expect(dots()).toHaveLength(3);
  });

  test("an opening slide past the end opens on the last item", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badOpeningPastTheEnd} />);
    expect(screen.getByRole("imagebutton", { name: "Tap to zoom" })).toBeOnTheScreen();
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
  });
});

/** The full-screen gallery's outermost view, modal to a screen reader; null while it is closed. */
function gallery(): HostElement | null {
  const [root] = screen.container.queryAll((element) => element.props.accessibilityViewIsModal === true);
  return root ?? null;
}

/** Queries inside the open gallery only: the page under it shows the same photos. */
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

/** The page's own copy of a photo, not the gallery's flying copy of the same image. */
function pageCopy(posterUrl: string | null): HostElement {
  const root = gallery();
  const [found] = screen.container.queryAll((element) => element.type === "Image" && uriOf(element) === posterUrl && !isInside(element, root));
  if (!found) throw new Error(`no page copy of ${posterUrl}`);
  return found;
}

/** The page's photos drawn blank, as one is while the gallery has it in flight. */
function blankPagePhotos(): HostElement[] {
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
 * off the page, and once it lands the gallery takes touches. The flight itself can't be seen here.
 */
async function photoLands(posterUrl: string | null) {
  const root = gallery();
  if (!root) throw new Error("The full-screen gallery isn't open");
  const [flyingCopy] = root.queryAll((element) => element.type === "Image" && uriOf(element) === posterUrl);
  await fireEvent(flyingCopy, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
  await waitFor(() => expect(gallery()).toHaveProp("pointerEvents", "auto"));
}

const thumbnail = (name: string) => inGallery().getByRole("button", { name });
const closeButton = () => inGallery().getByRole("button", { name: "Close" });

describe("ProductGalleryWithLiveClip01, the full-screen photo gallery", () => {
  // React Native's Jest views never answer `measureInWindow`, so a tapped photo would never open. Here
  // every view measures as the page's square gallery at the top of the phone.
  beforeEach(() => {
    const { x, y, width, height } = pageGalleryBox;
    jest.spyOn(View.prototype, "measureInWindow").mockImplementation((callback) => (callback as MeasureInWindowOnSuccessCallback)(x, y, width, height));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("is not drawn until a photo opens it", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    expect(gallery()).toBeNull();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeOnTheScreen();
  });

  test("a tap on a photo opens it on that photo, measuring the page's photo to grow out of", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(View.prototype.measureInWindow).toHaveBeenCalled();
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 2 of 5")).toBeSelected();
    expect(thumbnail("Photo 1 of 5")).not.toBeSelected();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("the zoom control opens it on the photo on screen", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("button", { name: "Zoom photo" }));
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });

  test("opens nothing before the page has finished opening; a photo tapped then opens once it has", async () => {
    const user = userEvent.setup();
    const view = await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomNotEnabledYet} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(gallery()).toBeNull();
    await view.rerender(<ProductGalleryWithLiveClip01 {...fixtures.zoomNotEnabledYet} zoomEnabled />);
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });

  test("fetches the thumbnails, then the page's own photos, once the page has finished opening (ENG-957)", async () => {
    const prefetch = jest.spyOn(Image, "prefetch");
    const view = await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomNotEnabledYet} />);
    expect(prefetch).not.toHaveBeenCalled();
    await view.rerender(<ProductGalleryWithLiveClip01 {...fixtures.zoomNotEnabledYet} zoomEnabled />);
    // The thumbnail bar's first; then each slide's photo, so a variant picked lands on a photo the phone has.
    expect(prefetch.mock.calls.map(([url]) => url)).toEqual([
      ...fixtures.zoomNotEnabledYet.media.map(thumbnailUrl),
      ...fixtures.zoomNotEnabledYet.media.map((item) => item.posterUrl),
    ]);
    expect(gallery()).toBeNull();
  });

  test("is a modal for a screen reader, which reads each photo's alt text, or its number without one", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(gallery()).toHaveProp("accessibilityViewIsModal", true);
    expect(inGallery().getByLabelText("Linen Shirt Dress, front")).toBeOnTheScreen();
    // The photo and its thumbnail.
    expect(inGallery().getAllByLabelText("Photo 2 of 5")).toHaveLength(2);
  });

  test("draws the sharper copy over the page's copy, which is already in memory", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    const front = inGallery().getByLabelText("Linen Shirt Dress, front");
    expect(front).toHaveProp("source", { uri: zoomUrl(media.frontPhoto) });
    expect(front).toHaveProp("placeholder", { memoryCacheKey: media.frontPhoto.posterUrl });
  });

  test("on Android, decodes the photo no wider than the original, however deep the zoom (SUP-1043)", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    const resize = inGallery().getByLabelText("Linen Shirt Dress, front").props.resize as number;
    expect(resize).toBeGreaterThan(0);
    expect(resize * PixelRatio.get()).toBeLessThanOrEqual(media.frontPhoto.width!);
  });

  test("loads a 2048 px copy to zoom into and 240 px thumbnails; a photo without a size in its name by width", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(zoomUrl(media.frontPhoto)).toBe("https://cdn.shopify.com/s/files/1/0640/5373/files/linen-dress-front_2048x.jpg");
    const [thumbnailImage] = thumbnail("Photo 2 of 5").queryAll((element) => element.type === "Image");
    expect(thumbnailImage).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0640/5373/files/linen-dress-back_240x.jpg" });
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.plainPhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, folded, tap to zoom" }));
    const photo = inGallery().getByLabelText("Linen Shirt Dress, folded");
    expect(photo).toHaveProp("source", { uri: `${media.plainPhoto.posterUrl}&width=2048` });
    expect(photo).toHaveProp("placeholder", { memoryCacheKey: media.plainPhoto.posterUrl });
  });

  test("a still Shopify has no photo for isn't in it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.stillWithoutPhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" }));
    expect(inGallery().getByText("1 / 2")).toBeOnTheScreen();
    expect(thumbnail("Photo 2 of 2")).not.toBeSelected();
    expect(inGallery().getByLabelText("Mother-of-pearl buttons")).toBeOnTheScreen();
  });

  test("takes no taps while the photo flies in; once it lands, Close closes", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(gallery()).toHaveProp("pointerEvents", "box-only");
    await photoLands(media.backPhoto.posterUrl);
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("hides the page's copy only once the flying copy has drawn, and shows it again once the photo has landed back", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(blankPagePhotos()).toHaveLength(0);
    await photoLands(media.backPhoto.posterUrl);
    expect(pageCopy(media.backPhoto.posterUrl).parent).toHaveStyle({ opacity: 0 });
    expect(blankPagePhotos()).toHaveLength(1);
    await user.press(closeButton());
    // Still landing: the page's copy stays blank under the photo flying back.
    expect(pageCopy(media.backPhoto.posterUrl).parent).toHaveStyle({ opacity: 0 });
    await waitFor(() => expect(gallery()).toBeNull());
    expect(blankPagePhotos()).toHaveLength(0);
  });

  test("a thumbnail shows its photo", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    await photoLands(media.backPhoto.posterUrl);
    await user.press(thumbnail("Photo 4 of 5"));
    expect(inGallery().getByText("4 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 4 of 5")).toBeSelected();
    expect(thumbnail("Photo 2 of 5")).not.toBeSelected();
  });

  test("closing on another photo moves the page to it before the photo lands, with that photo's copy blank", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    await photoLands(media.backPhoto.posterUrl);
    await user.press(thumbnail("Photo 4 of 5"));
    await user.press(closeButton());
    // Closing, not yet landed: the page is on the fourth photo already, and the back photo shows again.
    expect(gallery()).not.toBeNull();
    expect(screen.getByRole("button", { name: "Go to media 4" })).toBeSelected();
    expect(pageCopy(media.backPhoto.posterUrl).parent).not.toHaveStyle({ opacity: 0 });
    await waitFor(() => expect(gallery()).toBeNull());
    expect(screen.getByRole("button", { name: "Go to media 4" })).toBeSelected();
    expect(blankPagePhotos()).toHaveLength(0);
  });

  test("with a video first, closing moves the page to the photo's own place among the media", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnPhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" }));
    // Stills only: the video stays on the page.
    expect(inGallery().getByText("1 / 2")).toBeOnTheScreen();
    await photoLands(media.frontPhoto.posterUrl);
    await user.press(thumbnail("Photo 2 of 2"));
    await user.press(closeButton());
    expect(screen.getByRole("button", { name: "Go to media 3" })).toBeSelected();
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("Android's back button closes it like Close", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    await photoLands(media.backPhoto.posterUrl);
    await user.press(thumbnail("Photo 3 of 5"));
    const [modal] = screen.container.queryAll((element) => element.type === "Modal");
    await fireEvent(modal, "requestClose");
    expect(screen.getByRole("button", { name: "Go to media 3" })).toBeSelected();
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("a photo the gallery wasn't given opens it on its first photo", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photoMissingFromZoom} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(inGallery().getByText("1 / 2")).toBeOnTheScreen();
    expect(thumbnail("Photo 1 of 2")).toBeSelected();
  });

  test("keeps the counter and Close below the status bar", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(closeButton()).toHaveStyle({ top: 47 + 8 });
    expect(inGallery().getByText("2 / 5").parent).toHaveStyle({ top: 47 + 12 });
  });

  test("a single photo has no counter and no thumbnails, only Close", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.onePhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" }));
    expect(inGallery().queryByText("1 / 1")).not.toBeOnTheScreen();
    expect(inGallery().getAllByRole("button")).toHaveLength(1);
    expect(closeButton()).toBeOnTheScreen();
  });

  test("the PM can hide the counter and the thumbnails", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomCounterAndThumbnailsHidden} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(inGallery().queryByText("2 / 5")).not.toBeOnTheScreen();
    expect(inGallery().queryByRole("button", { name: /^Photo/ })).not.toBeOnTheScreen();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("uses the PM's own labels for Close and for a photo without alt text", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomOwnLabels} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(inGallery().getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(thumbnail("Image 2 of 5")).toBeSelected();
    expect(inGallery().getAllByLabelText("Image 2 of 5")).toHaveLength(2);
  });

  test("uses the PM's own wording around a photo's number, for the photo and its thumbnail", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomOwnPhotoNumberLabel} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Foto 2 von 5")).toBeSelected();
    expect(thumbnail("Foto 4 von 5")).not.toBeSelected();
    expect(inGallery().getAllByLabelText("Foto 2 von 5")).toHaveLength(2);
    expect(inGallery().queryByLabelText(/ of /)).not.toBeOnTheScreen();
  });

  test("uses the PM's own colours for the backdrop and the selected thumbnail", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomOwnColors} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#1A1A1A" });
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: "#B5838D" });
  });

  test("draws thumbnails at their own size, and the backdrop black, by default", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 56, height: 56 });
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#000000" });
  });

  test("the thumbnail on screen is outlined in the theme's primary by default", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: THEME.colors.primary.light });
  });

  test("a bad publish of its colours draws the gallery's own: the backdrop black, the thumbnail on screen in primary", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badColours} {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#000000" });
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: THEME.colors.primary.light });
  });

  test("still opens and closes, with thumbnails at their own size, when a bad publish sends words for the numbers", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomBadLiveLayerValues} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 56, height: 56 });
    await photoLands(media.backPhoto.posterUrl);
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("on a portrait page, the photo grows out of the portrait frame and lands back in it, not in a square", async () => {
    const user = userEvent.setup();
    const { x, y, width, height } = portraitGalleryBox;
    jest.spyOn(View.prototype, "measureInWindow").mockImplementation((callback) => (callback as MeasureInWindowOnSuccessCallback)(x, y, width, height));
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.portraitPhotos} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" }));
    // The flying copy's clip starts as the frame's box (and a close shrinks it back to it): the whole
    // window scaled to 390 × 520, centred where the frame is.
    const [flyingCopy] = gallery()?.queryAll((element) => element.type === "Image" && uriOf(element) === media.frontPhoto.posterUrl) ?? [];
    const window = Dimensions.get("window");
    const flight = StyleSheet.flatten(flyingCopy.parent?.parent?.props.style as StyleProp<ViewStyle>);
    expect(flight?.transform).toEqual([
      { translateX: x + width / 2 - window.width / 2 },
      { translateY: y + height / 2 - window.height / 2 },
      { scaleX: width / window.width },
      { scaleY: height / window.height },
    ]);
    await photoLands(media.frontPhoto.posterUrl);
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("holds numbers past a slider's end at its limit", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomBadNumbersOutOfRange} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 40, height: 40 });
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });
});

describe("ProductGalleryWithLiveClip01, the video's caption", () => {
  /** The square's side: the slider lays out at the window's width. */
  const side = () => Dimensions.get("window").width;

  test("by default it sits over the playing video's foot, in white", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ position: "absolute", color: "rgba(255,255,255,0.85)" });
  });

  test("over the video, it takes the PM's colour", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionOwnColor} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "#FAC3E0" });
  });

  test("below: on the page under the square, not over the video, and not in white", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowOnVideo} />);
    const caption = screen.getByText("Featured live");
    expect(caption).not.toHaveStyle({ position: "absolute" });
    expect(caption).not.toHaveStyle({ color: "rgba(255,255,255,0.85)" });
    // The caption is the root's own child, after the square that holds the video.
    expect(caption.parent).toBe(tileRoot());
    expect(tileRoot().children[0]).toHaveStyle({ height: side() });
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 2 });
  });

  test("below, on a photo: its line keeps its place, unseen and unread; Play Videos shows it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowOnPhoto} />);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    expect(screen.getByText("Featured live", { includeHiddenElements: true })).toHaveStyle({ opacity: 0, color: "#63696B" });
    await user.press(screen.getByRole("button", { name: "Play Videos" }));
    expect(screen.getByText("Featured live")).not.toHaveStyle({ opacity: 0 });
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "#63696B" });
  });

  test("below, before the players start: the line is already there, so the page doesn't move when they do", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowNotStartedYet} />);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    expect(screen.getByText("Featured live", { includeHiddenElements: true })).toHaveStyle({ opacity: 0 });
  });

  test("below, with no video the app can play, or the caption hidden: no line at all", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowWithoutVideo} />);
    expect(screen.queryByText("Featured live", { includeHiddenElements: true })).not.toBeOnTheScreen();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowHidden} />);
    expect(screen.queryByText("Featured live", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(player().playing).toBe(true);
  });

  test("a placement the tile doesn't have keeps it over the video", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badCaptionPlacement} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ position: "absolute", color: "rgba(255,255,255,0.85)" });
  });
});

describe("ProductGalleryWithLiveClip01, Play Videos and the zoom button", () => {
  const playVideos = () => screen.getByRole("button", { name: "Play Videos" });

  test("on a photo, Play Videos sits above the zoom button, not on it", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnPhoto} />);
    expect(screen.getByRole("button", { name: "Zoom photo" }).parent).toHaveStyle({ bottom: 12, right: 12 });
    expect(playVideos()).toHaveStyle({ bottom: 70, right: 12 });
  });

  test("without the zoom button, Play Videos keeps the corner", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.zoomButtonHidden} />);
    expect(playVideos()).toHaveStyle({ bottom: 12, right: 12 });
  });
});

describe("ProductGalleryWithLiveClip01, its spacing", () => {
  test("by default the rule sits right under the photos", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} />);
    expect(StyleSheet.flatten(tileRoot().props.style).paddingBottom).toBeUndefined();
    expect(frame()).toHaveStyle({ height: Dimensions.get("window").width });
  });

  test("the PM's room between the photos and the rule, while the photos load too, so nothing moves when they arrive", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.roomUnderPhotos} />);
    expect(tileRoot()).toHaveStyle({ paddingBottom: 30, borderBottomWidth: 2 });
    expect(frame()).toHaveStyle({ height: Dimensions.get("window").width });
    expect(screen.getByRole("button", { name: "Zoom photo" }).parent?.parent).toBe(frame());
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.roomUnderLoadingPhotos} />);
    expect(tileRoot()).toHaveStyle({ paddingBottom: 30, borderBottomWidth: 2 });
    expect(frame()).toHaveStyle({ aspectRatio: 1 });
  });

  test("below the video, the caption's line takes the PM's spacing", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowOnVideo} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ paddingTop: 4, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 });
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowOwnSpacing} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ paddingTop: 0, paddingRight: 16, paddingBottom: 2, paddingLeft: 16 });
  });

  test("a bad publish keeps the tile's spacing on the sides it got wrong, and takes the good ones", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badSpacing} />);
    expect(tileRoot()).toHaveStyle({ paddingTop: 6 });
    expect(tileRoot()).not.toHaveStyle({ marginTop: -4 });
    expect(screen.getByText("Featured live")).toHaveStyle({ paddingTop: 4, paddingLeft: 16 });
    expect(player().playing).toBe(true);
  });
});

/** A style value of a view, its styles flattened. */
const styleOf = (element: HostElement | null | undefined) => StyleSheet.flatten(element?.props.style as StyleProp<ViewStyle>) ?? {};

/** What the dots sit on: the pill, or the plain row (both clip the dots to seven across). */
function dotsBar(): HostElement {
  for (let parent = dots()[0]?.parent; parent; parent = parent.parent) if (styleOf(parent).overflow === "hidden") return parent;
  throw new Error("no dots");
}

describe("ProductGalleryWithLiveClip01, the photos' shape", () => {
  const side = () => Dimensions.get("window").width;

  test("portrait 3:4: the frame and each photo are a third taller than wide", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.portraitPhotos} />);
    expect(frame()).toHaveStyle({ height: (side() * 4) / 3 });
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toHaveStyle({ width: side(), height: (side() * 4) / 3 });
    // The controls keep their corners in the taller frame.
    expect(screen.getByRole("button", { name: "Zoom photo" }).parent).toHaveStyle({ bottom: 12, right: 12 });
  });

  test("while the product's media loads, and with none, the box takes the shape too, so nothing moves", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.portraitWhileLoading} />);
    expect(frame()).toHaveStyle({ aspectRatio: 4 / 5 });
    expect(styleOf(frame().children[0] as HostElement).height).toBeCloseTo((side() * 5) / 4);
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.portraitWithNothingYet} />);
    expect(frame()).toHaveStyle({ aspectRatio: 3 / 4 });
  });

  test("square by default", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} />);
    expect(frame()).toHaveStyle({ height: side() });
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toHaveStyle({ width: side(), height: side() });
  });
});

describe("ProductGalleryWithLiveClip01, plain dots", () => {
  test("no pill behind them, lower, 7 across and 8 for the one on screen, in the PM's colours", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.plainDots} />);
    const [first, second] = dots();
    expect(first).toHaveStyle({ width: 8, height: 8, backgroundColor: THEME.colors.onBackground.light });
    expect(second).toHaveStyle({ width: 7, height: 7, backgroundColor: "#00000066" });
    expect(styleOf(dotsBar()).backgroundColor).toBeUndefined();
    expect(styleOf(dotsBar()).height).toBeUndefined();
    expect(dotsBar().parent).toHaveStyle({ bottom: 16 });
  });

  test("by default they sit on the pill, as before", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} />);
    const [first, second] = dots();
    expect(first).toHaveStyle({ width: 10, backgroundColor: THEME.colors.primary.light });
    expect(second).toHaveStyle({ width: 8, backgroundColor: "#B8B8B8" });
    expect(dotsBar()).toHaveStyle({ height: 32, backgroundColor: "#FFFFFF" });
    expect(dotsBar().parent).toHaveStyle({ bottom: 12 });
  });
});

describe("ProductGalleryWithLiveClip01, share and favourite buttons", () => {
  const share = () => screen.getByRole("button", { name: "Share" });
  const addFavorite = () => screen.getByRole("button", { name: "Add to favorites" });

  test("off by default, even with what they do passed", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
  });

  test("share over favourite at the top right, 20 in and 12 apart, each calling what it does", async () => {
    const onShare = jest.fn();
    const onToggleFavorite = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavorite} onShare={onShare} onToggleFavorite={onToggleFavorite} />);
    const column = share().parent;
    expect(column).toBe(addFavorite().parent);
    expect(column).toHaveStyle({ position: "absolute", top: 20, right: 20, gap: 12 });
    expect(column?.children.indexOf(share())).toBeLessThan(column?.children.indexOf(addFavorite()) ?? 0);
    // In the frame, so they scroll with the page.
    expect(column?.parent).toBe(frame());
    await user.press(share());
    expect(onShare).toHaveBeenCalledTimes(1);
    await user.press(addFavorite());
    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  test("a 44 circle in white at 80%, the icons in the theme's onBackground; the star and its words follow the favourite", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavorite} onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    expect(share()).toHaveStyle({ width: 44, height: 44, backgroundColor: "rgba(255,255,255,0.8)" });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", THEME.colors.onBackground.light);
    expect(addFavorite()).not.toBeSelected();
    expect(addFavorite()).toContainElement(screen.getByTestId("icon:star-outline"));
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavorite} isFavorite onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    const remove = screen.getByRole("button", { name: "Remove from favorites" });
    expect(remove).toBeSelected();
    expect(remove).toContainElement(screen.getByTestId("icon:star"));
  });

  test("each only while the screen passes what it does", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavorite} onShare={jest.fn()} />);
    expect(share()).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Add to favorites" })).not.toBeOnTheScreen();
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavorite} onToggleFavorite={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
    expect(addFavorite().parent).toHaveStyle({ top: 20, right: 20 });
  });

  test("the PM's own circle, icon colour, size, hearts and words", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavoriteOwnLook} onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    const ownShare = screen.getByRole("button", { name: "Share this product" });
    expect(ownShare).toHaveStyle({ width: 40, height: 40, backgroundColor: "#F9F9F9" });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", THEME.colors.accent.light);
    expect(screen.getByRole("button", { name: "Add to wishlist" })).toContainElement(screen.getByTestId("icon:heart-outline"));
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.shareAndFavoriteOwnLook} isFavorite onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Remove from wishlist" })).toContainElement(screen.getByTestId("icon:heart"));
  });

  test("shown while the product's media loads too, so they don't jump in", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badgeAndButtonsWhileLoading} onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    expect(share().parent?.parent).toBe(frame());
    expect(addFavorite()).toBeOnTheScreen();
  });
});

describe("ProductGalleryWithLiveClip01, a badge", () => {
  test("off by default, even on a product the page marks", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.photos} badgeVisible />);
    expect(screen.queryByTestId("icon:star-outline")).not.toBeOnTheScreen();
  });

  test("a pill at the top left, 18 down and 160 wide, with a star and the words, in the theme's colours", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badge} />);
    const words = screen.getByText("Early Access");
    expect(words).toHaveStyle({ color: THEME.colors.onPrimary.light });
    const badge = words.parent;
    expect(badge).toHaveStyle({ position: "absolute", top: 18, left: 0, width: 160, backgroundColor: THEME.colors.primary.light });
    expect(badge).toContainElement(screen.getByTestId("icon:star-outline"));
    expect(badge?.parent).toBe(frame());
  });

  test("on the PM's picture instead of the pill, with their icon and text colour", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badgeOnPicture} />);
    const badge = screen.getByText("Early Access").parent;
    expect(styleOf(badge).backgroundColor).toBeUndefined();
    const picture = badge?.children[0] as HostElement;
    expect(picture).toHaveProp("source", { uri: fixtures.badgeOnPicture.badgeImage });
    expect(picture).toHaveProp("resizeMode", "contain");
    expect(screen.getByTestId("icon:lock-closed-outline")).toHaveProp("color", "#F9F9F9");
    expect(screen.getByText("Early Access")).toHaveStyle({ color: "#F9F9F9" });
  });

  test("only on a product the page marks", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badgeNotForThisProduct} />);
    expect(screen.queryByText("Early Access")).not.toBeOnTheScreen();
  });

  test("shown while the product's media loads too", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badgeAndButtonsWhileLoading} />);
    expect(screen.getByText("Early Access").parent?.parent).toBe(frame());
  });
});

describe("ProductGalleryWithLiveClip01, a bad publish to the new options", () => {
  test("an unknown shape is square and unknown dots are the pill; the buttons, the badge and their words fall back", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badLookOptions} onShare={jest.fn()} onToggleFavorite={jest.fn()} />);
    expect(frame()).toHaveStyle({ height: Dimensions.get("window").width });
    expect(dotsBar()).toHaveStyle({ height: 32 });
    // "yes" isn't on: no share button.
    expect(screen.queryByRole("button", { name: "Share" })).not.toBeOnTheScreen();
    // A word for the size is 44, an emptied label and an icon Ionicons doesn't have are the defaults.
    const favorite = screen.getByRole("button", { name: "Add to favorites" });
    expect(favorite).toHaveStyle({ width: 44 });
    expect(within(favorite).getByTestId("icon:star-outline")).toBeOnTheScreen();
    // The badge: not a picture it can draw, so the pill; its default star; words that aren't words, none.
    const badgeStar = screen.getAllByTestId("icon:star-outline").find((icon) => icon.parent !== favorite);
    expect(badgeStar?.parent).toHaveStyle({ top: 18, backgroundColor: THEME.colors.primary.light });
    expect(screen.queryByText("42")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:sparkle-badge")).not.toBeOnTheScreen();
  });

  test("a button size past the slider's end is held at 56", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.actionButtonTooBig} onToggleFavorite={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Add to favorites" })).toHaveStyle({ width: 56, height: 56 });
  });
});

describe("ProductGalleryWithLiveClip01's colours", () => {
  const { colors } = THEME;
  const zoomButton = () => screen.getByRole("button", { name: "Zoom photo" });
  const share = () => screen.getByRole("button", { name: "Share" });
  const badgeWords = () => screen.getByText("Early Access");

  test("by default, on a photo: soft grey behind it, the rule light grey, white buttons outlined in a lighter grey with onBackground icons, the dots primary and mid grey, Play Videos primary", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnPhoto} showShareButton onShare={jest.fn()} />);
    expect(tileRoot()).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(screen.getByLabelText("Linen Shirt Dress, front").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(zoomButton()).toHaveStyle({ backgroundColor: "#FFFFFF", borderColor: "#ECECEC" });
    expect(screen.getByTestId("icon:expand-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByRole("button", { name: "Play Videos" })).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("Play Videos")).toHaveStyle({ color: colors.primary.light });
    const [videoDot, photoDot] = dots();
    expect(photoDot).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(videoDot).toHaveStyle({ backgroundColor: "#B8B8B8" });
    expect(share()).toHaveStyle({ backgroundColor: "rgba(255,255,255,0.8)" });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", colors.onBackground.light);
  });

  test("by default, on a video: white behind it and its buttons, the caption white at 85% over it and grey below it", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.videoOpeningOnVideo} />);
    expect(screen.getByTestId("product-video")).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByRole("button", { name: "Unmute" })).toHaveStyle({ backgroundColor: "#FFFFFF", borderColor: "#ECECEC" });
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "rgba(255,255,255,0.85)" });
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.captionBelowOnVideo} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "#707070" });
  });

  test("the PM's colours can be the theme's six", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.themeColours} onShare={jest.fn()} />);
    expect(tileRoot()).toHaveStyle({ borderBottomColor: colors.primary.light });
    expect(screen.getByLabelText("Linen Shirt Dress, front").parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(zoomButton()).toHaveStyle({ backgroundColor: colors.primary.light, borderColor: colors.accent.light });
    expect(screen.getByTestId("icon:expand-outline")).toHaveProp("color", colors.onPrimary.light);
    expect(screen.getByText("Play Videos")).toHaveStyle({ color: colors.onPrimary.light });
    const [videoDot, photoDot] = dots();
    expect(photoDot).toHaveStyle({ backgroundColor: colors.onPrimary.light });
    expect(videoDot).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(share()).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", colors.onPrimary.light);
    expect(badgeWords()).toHaveStyle({ color: colors.onBackground.light });
    expect(badgeWords().parent).toHaveStyle({ backgroundColor: colors.background.light });
  });

  test("a bad publish of a colour draws the tile's own: hexes cut short or too long, words, blanks, a number, a name cut short", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badColours} onShare={jest.fn()} />);
    expect(tileRoot()).toHaveStyle({ borderBottomColor: "#E2E2E2" });
    expect(screen.getByLabelText("Linen Shirt Dress, front").parent).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(zoomButton()).toHaveStyle({ backgroundColor: "#FFFFFF", borderColor: "#ECECEC" });
    expect(screen.getByTestId("icon:expand-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByText("Play Videos")).toHaveStyle({ color: colors.primary.light });
    const [videoDot, photoDot] = dots();
    expect(photoDot).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(videoDot).toHaveStyle({ backgroundColor: "#B8B8B8" });
    expect(share()).toHaveStyle({ backgroundColor: "rgba(255,255,255,0.8)" });
    expect(screen.getByTestId("icon:share-outline")).toHaveProp("color", colors.onBackground.light);
    expect(badgeWords()).toHaveStyle({ color: colors.onPrimary.light });
    expect(badgeWords().parent).toHaveStyle({ backgroundColor: colors.primary.light });
    await renderTile(<ProductGalleryWithLiveClip01 {...fixtures.badColours} initialIndex={0} />);
    expect(screen.getByTestId("product-video")).toHaveStyle({ backgroundColor: "#FFFFFF" });
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "rgba(255,255,255,0.85)" });
  });
});


// The merchant's featured live clip leads the gallery and plays only its cut; Shopify's copy of it (the
// clip worker's upload, alt "Apptile product clip <id>") isn't shown twice (decided 2026-10-23, Head of
// Engineering: "Featured clip from gateway", "ProductGalleryWithLiveClip").
describe("ProductGalleryWithLiveClip01, the featured live clip", () => {
  const clip = {
    id: "6ada32291a8d932c87c84848",
    title: "30% OFF SALE",
    posterUrl: "https://live.apptile.io/show-1/thumbnailChunks/6ada32291a8d932c87c84848.jpg",
    productIds: ["gid://shopify/Product/9694153081061"],
    videoUrl: "https://live.apptile.io/show-1/playlist.m3u8",
    startMs: 333240,
    endMs: 380511,
  };
  /** Shopify's copy of the clip, as the clip worker uploads it. */
  const copyOfClip = { ...media.stylingVideo, id: "gid://shopify/Video/77", alt: `Apptile product clip ${clip.id}` };
  const clipPlayer = () =>
    screen.getAllByTestId("video").map((each) => each.props.player as TestVideoPlayer).find((each) => each.source === clip.videoUrl);

  test("withLiveClip: the clip first, Shopify's copy of it left out, every other video kept; no clip, the media as given", () => {
    const given = [copyOfClip, media.stylingVideo, media.frontPhoto];
    const shown = withLiveClip(given, clip);
    expect(shown.map((item) => item.id)).toEqual(["live-clip-6ada32291a8d932c87c84848", media.stylingVideo.id, media.frontPhoto.id]);
    expect(shown[0]).toMatchObject({ kind: "video", videoUrl: clip.videoUrl, posterUrl: clip.posterUrl, alt: "30% OFF SALE" });
    expect(withLiveClip(given, null)).toBe(given);
    expect(withLiveClip(given, { ...clip, videoUrl: "" })).toBe(given);
  });

  test("it leads: a dot for it, none for the copy; the page still opens on its first photo, and Play Videos goes to the clip", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 media={[copyOfClip, media.frontPhoto, media.backPhoto]} initialIndex={1} liveClip={clip} />);
    expect(dots()).toHaveLength(3);
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Play Videos" })).toBeOnTheScreen();
  });

  test("opened on the video (the card's play badge), it opens on the clip, which plays only its cut: from its start, back there at its end", async () => {
    // The page asks for the product's first video, Shopify's copy: the clip stands in for it.
    await renderTile(<ProductGalleryWithLiveClip01 media={[copyOfClip, media.frontPhoto]} initialIndex={0} liveClip={clip} playVideos />);
    const player = clipPlayer();
    expect(player).toBeDefined();
    expect((player as TestVideoPlayer).currentTime).toBe(333.24);
    expect((player as TestVideoPlayer).timeUpdateEventInterval).toBe(0.25);
    await act(async () => (player as TestVideoPlayer).emit("timeUpdate", { currentTime: 360 }));
    expect((player as TestVideoPlayer).currentTime).toBe(333.24);
    (player as TestVideoPlayer).currentTime = 360;
    await act(async () => (player as TestVideoPlayer).emit("timeUpdate", { currentTime: 380.6 }));
    expect((player as TestVideoPlayer).currentTime).toBe(333.24);
  });

  test("a Shopify video of its own plays whole: no cut", async () => {
    await renderTile(<ProductGalleryWithLiveClip01 media={[media.stylingVideo, media.frontPhoto]} initialIndex={0} playVideos />);
    expect(player().currentTime).toBe(0);
    await act(async () => player().emit("timeUpdate", { currentTime: 380.6 }));
    expect(player().currentTime).toBe(0);
  });

  test("a variant picked finds its photo with the clip in front", async () => {
    const { FlatList } = jest.requireActual<typeof import("react-native")>("react-native");
    const scrollToOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
    const width = Dimensions.get("window").width;
    const view = await renderTile(<ProductGalleryWithLiveClip01 media={[media.frontPhoto, media.backPhoto]} liveClip={clip} pickedIndex={1} pickCount={0} />);
    await act(async () => view.rerender(<ProductGalleryWithLiveClip01 media={[media.frontPhoto, media.backPhoto]} liveClip={clip} pickedIndex={1} pickCount={1} />));
    // The back photo is the product's second item and the gallery's third.
    expect(scrollToOffset).toHaveBeenLastCalledWith({ offset: 2 * width, animated: expect.any(Boolean) });
    scrollToOffset.mockRestore();
  });
});

describe("ProductGalleryWithLiveClip01, the full-screen photo's decode size on Android (SUP-1043)", () => {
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
