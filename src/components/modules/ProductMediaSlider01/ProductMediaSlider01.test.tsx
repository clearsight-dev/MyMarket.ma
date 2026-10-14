import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, fireEvent, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { Dimensions, Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import type { TestVideoPlayer } from "@/test/stand-ins/expoVideo";
import { cardImageUrl, fixtures, media, pageGalleryBox, thumbnailUrl, zoomUrl } from "./fixtures";
import ProductMediaSlider01 from "./index";

// The gallery's gesture root (its Modal is a window of its own on Android) installs Gesture Handler's
// native module on its first render: Gesture Handler's own stand-in for it, as its jestSetup.js wires
// it (Jest loads the package's CommonJS build).
jest.mock("react-native-gesture-handler/lib/commonjs/RNGestureHandlerModule", () =>
  jest.requireActual("react-native-gesture-handler/lib/commonjs/mocks/mocks"),
);

/** The tile's outermost view: the gallery's square and its rule. */
function tileRoot() {
  const [root] = drawnByTile();
  if (!root || typeof root === "string") throw new Error("The tile drew nothing");
  return root;
}

/** The square the photos fill, inside the tile's root. */
function square() {
  const [box] = tileRoot().children;
  if (!box || typeof box === "string") throw new Error("The tile drew no square");
  return box;
}

/** The video on screen, and the player it was given: whether it plays, is muted, which file. */
const video = () => screen.getByTestId("video");
const player = () => video().props.player as TestVideoPlayer;

const dots = () => screen.queryAllByRole("button", { name: /^Go to media/ });

describe("ProductMediaSlider01, photos", () => {
  test("opens on the first photo, named by its alt text, with a dot per item and the rule under it", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.photos} />);
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toHaveProp("source", { uri: media.frontPhoto.posterUrl });
    expect(dots()).toHaveLength(3);
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 2 });
  });

  test("with photos for the full-screen gallery, the photo and the zoom control are buttons", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.photos} />);
    expect(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Zoom photo" })).toBeOnTheScreen();
  });

  test("a photo without alt text says only that a tap zooms it", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.photosOpeningOnSecond} />);
    expect(screen.getByRole("imagebutton", { name: "Tap to zoom" })).toBeOnTheScreen();
  });

  test("without photos for the full-screen gallery, nothing offers a zoom", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.onlyA3dModel} />);
    expect(screen.queryByRole("imagebutton")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Zoom photo" })).not.toBeOnTheScreen();
  });

  test("the dot of the item on screen is selected, and a dot goes to its item", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.photos} />);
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
    const { rerender } = await renderTile(<ProductMediaSlider01 {...fixtures.photos} pickedIndex={2} pickCount={0} />);
    expect(selected()).toBe(0);
    await act(async () => rerender(<ProductMediaSlider01 {...fixtures.photos} pickedIndex={2} pickCount={1} />));
    expect(selected()).toBe(2);
    await user.press(screen.getByRole("button", { name: "Go to media 1" }));
    expect(selected()).toBe(0);
    // A size of the same colour: the same photo, a new pick.
    await act(async () => rerender(<ProductMediaSlider01 {...fixtures.photos} pickedIndex={2} pickCount={2} />));
    expect(selected()).toBe(2);
    await act(async () => rerender(<ProductMediaSlider01 {...fixtures.photos} pickedIndex={null} pickCount={3} />));
    expect(selected()).toBe(2);
  });

  test("a single photo has no dots", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.onePhoto} />);
    expect(screen.getByLabelText("Linen Shirt Dress, front")).toBeOnTheScreen();
    expect(dots()).toHaveLength(0);
  });

  test("draws the tapped card's image under the opening photo until the photo arrives", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.cardImageUnderOpeningPhoto} />);
    const openingPhoto = screen.getByLabelText("Linen Shirt Dress, front");
    expect(openingPhoto).toHaveProp("placeholder", { memoryCacheKey: cardImageUrl });
  });

  test("before the product's media arrives, draws the tapped card's image", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.cardImageBeforeMedia} />);
    expect(square().children[0]).toHaveProp("source", { uri: cardImageUrl });
    expect(dots()).toHaveLength(0);
  });

  test("with no media and no card image, draws an empty square", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.nothingYet} />);
    expect(square()).toHaveStyle({ aspectRatio: 1 });
    expect(square().children).toHaveLength(0);
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 2 });
  });

  test("the PM can hide the Play Videos button, the zoom control and the dots", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.photoControlsHidden} />);
    expect(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" })).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("uses the PM's own labels for Play Videos and the zoom control", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.ownLabelsOnPhoto} />);
    expect(screen.getByRole("button", { name: "Watch" })).toHaveTextContent("Watch");
    expect(screen.getByRole("button", { name: "Enlarge photo" })).toBeOnTheScreen();
  });

  test("uses the PM's own screen-reader labels for a photo that zooms and for the dots", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.ownZoomAndDotLabels} />);
    expect(screen.getByRole("imagebutton", { name: "Zoom in on Linen Shirt Dress, front" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show item 1" })).toBeSelected();
    expect(screen.queryByRole("button", { name: /^Go to media/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Show item 2" }));
    expect(screen.getByRole("button", { name: "Show item 2" })).toBeSelected();
    // The back photo has no alt text.
    await renderTile(<ProductMediaSlider01 {...fixtures.ownZoomAndDotLabels} initialIndex={1} />);
    expect(screen.getByRole("imagebutton", { name: "Zoom in" })).toBeOnTheScreen();
  });
});

describe("ProductMediaSlider01, videos", () => {
  test("on a photo, Play Videos goes to the first video and shows its caption and controls", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnPhoto} />);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Play Videos" }));
    expect(screen.getByText("Featured live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Zoom photo" })).not.toBeOnTheScreen();
  });

  test("opening on a video plays it, muted and on a loop, with its caption and controls", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnVideo} />);
    expect(player().source).toBe(media.stylingVideo.videoUrl);
    expect(player()).toMatchObject({ playing: true, muted: true, loop: true });
    expect(screen.getByText("Featured live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Unmute" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Fullscreen" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Zoom photo" })).not.toBeOnTheScreen();
  });

  test("Unmute turns the sound on, and Mute turns it off again", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnVideo} />);
    expect(screen.getByTestId("icon:volume-mute-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Unmute" }));
    expect(player().muted).toBe(false);
    expect(screen.getByTestId("icon:volume-high-outline")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Mute" }));
    expect(player().muted).toBe(true);
  });

  test("Pause stops the video, and Play starts it again", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnVideo} />);
    await user.press(screen.getByRole("button", { name: "Pause" }));
    expect(player().playing).toBe(false);
    expect(screen.getByTestId("icon:play")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Play" }));
    expect(player().playing).toBe(true);
  });

  test("only the item on screen plays: a dot to a photo pauses the video, the dot back plays it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnVideo} />);
    await user.press(screen.getByRole("button", { name: "Go to media 2" }));
    expect(player().playing).toBe(false);
    expect(screen.getByRole("button", { name: "Zoom photo" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Play Videos" })).toBeOnTheScreen();
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Go to media 1" }));
    expect(player().playing).toBe(true);
  });

  test("until the page has opened, a video is its poster with no controls; then it plays", async () => {
    const view = await renderTile(<ProductMediaSlider01 {...fixtures.videosNotStartedYet} />);
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
    expect(screen.getByLabelText("Styling the Linen Shirt Dress")).toHaveProp("source", { uri: media.stylingVideo.posterUrl });
    expect(screen.queryByRole("button", { name: /Unmute|Pause|Fullscreen|Play Videos/ })).not.toBeOnTheScreen();
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    await view.rerender(<ProductMediaSlider01 {...fixtures.videosNotStartedYet} playVideos />);
    expect(player().playing).toBe(true);
  });

  test("in fullscreen the player shows its own controls, and hides them on the way out", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnVideo} />);
    expect(video()).toHaveProp("nativeControls", false);
    await fireEvent(video(), "fullscreenEnter");
    expect(video()).toHaveProp("nativeControls", true);
    await fireEvent(video(), "fullscreenExit");
    expect(video()).toHaveProp("nativeControls", false);
  });

  test("the PM can hide the caption, the video controls and the rule; the video still plays", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.videoControlsHidden} />);
    expect(player().playing).toBe(true);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Unmute|Pause|Fullscreen/ })).not.toBeOnTheScreen();
    expect(dots()).toHaveLength(3);
    expect(tileRoot()).toHaveStyle({ borderBottomWidth: 0 });
  });

  test("uses the PM's own caption and video control labels", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.ownLabelsOnVideo} />);
    expect(screen.getByText("As seen on Example Store Live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Full screen" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Sound on" }));
    expect(screen.getByRole("button", { name: "Sound off" })).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Stop video" }));
    expect(screen.getByRole("button", { name: "Start video" })).toBeOnTheScreen();
  });

  test("a YouTube video is drawn as its poster, with no player and no zoom", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.youTubeVideo} />);
    expect(screen.getByLabelText("Linen Shirt Dress on the runway")).toHaveProp("source", { uri: media.youTubeVideo.posterUrl });
    expect(screen.queryByTestId("video")).not.toBeOnTheScreen();
    expect(screen.queryByRole("imagebutton")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /Zoom photo|Pause|Play Videos/ })).not.toBeOnTheScreen();
  });

  test("a product whose only video is on YouTube offers no Play Videos: there is nothing the app can play", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.onlyYouTubeVideoOpeningOnPhoto} />);
    expect(screen.getByRole("button", { name: "Zoom photo" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
  });

  test("Play Videos skips a YouTube video and goes to the first video the app can play", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.youTubeThenVideoOpeningOnPhoto} />);
    await user.press(screen.getByRole("button", { name: "Play Videos" }));
    // On the second item, the video: its caption and controls show, and Play Videos has gone.
    expect(screen.getByRole("button", { name: "Go to media 2" })).toBeSelected();
    expect(screen.getByText("Featured live")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Play Videos" })).not.toBeOnTheScreen();
  });
});

describe("ProductMediaSlider01, a bad publish", () => {
  test("a word for the opening slide opens on the first item", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.badOpeningWord} />);
    expect(player().playing).toBe(true);
    expect(dots()).toHaveLength(3);
  });

  test("an opening slide past the end opens on the last item", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.badOpeningPastTheEnd} />);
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

describe("ProductMediaSlider01, the full-screen photo gallery", () => {
  // React Native's Jest views never answer `measureInWindow`, so a tapped photo would never open. Here
  // every view measures as the page's square gallery at the top of the phone.
  beforeEach(() => {
    const { x, y, width, height } = pageGalleryBox;
    jest.spyOn(View.prototype, "measureInWindow").mockImplementation((callback) => callback(x, y, width, height));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("is not drawn until a photo opens it", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    expect(gallery()).toBeNull();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeOnTheScreen();
  });

  test("a tap on a photo opens it on that photo, measuring the page's photo to grow out of", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(View.prototype.measureInWindow).toHaveBeenCalled();
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 2 of 5")).toBeSelected();
    expect(thumbnail("Photo 1 of 5")).not.toBeSelected();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("the zoom control opens it on the photo on screen", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("button", { name: "Zoom photo" }));
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });

  test("opens nothing before the page has finished opening; a photo tapped then opens once it has", async () => {
    const user = userEvent.setup();
    const view = await renderTile(<ProductMediaSlider01 {...fixtures.zoomNotEnabledYet} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(gallery()).toBeNull();
    await view.rerender(<ProductMediaSlider01 {...fixtures.zoomNotEnabledYet} zoomEnabled />);
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });

  test("fetches the thumbnails once the page has finished opening, so the bar is ready when a photo opens", async () => {
    const prefetch = jest.spyOn(Image, "prefetch");
    const view = await renderTile(<ProductMediaSlider01 {...fixtures.zoomNotEnabledYet} />);
    expect(prefetch).not.toHaveBeenCalled();
    await view.rerender(<ProductMediaSlider01 {...fixtures.zoomNotEnabledYet} zoomEnabled />);
    expect(prefetch.mock.calls.map(([url]) => url)).toEqual(fixtures.zoomNotEnabledYet.media.map(thumbnailUrl));
    expect(gallery()).toBeNull();
  });

  test("is a modal for a screen reader, which reads each photo's alt text, or its number without one", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(gallery()).toHaveProp("accessibilityViewIsModal", true);
    expect(inGallery().getByLabelText("Linen Shirt Dress, front")).toBeOnTheScreen();
    // The photo and its thumbnail.
    expect(inGallery().getAllByLabelText("Photo 2 of 5")).toHaveLength(2);
  });

  test("draws the sharper copy over the page's copy, which is already in memory", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    const front = inGallery().getByLabelText("Linen Shirt Dress, front");
    expect(front).toHaveProp("source", { uri: zoomUrl(media.frontPhoto) });
    expect(front).toHaveProp("placeholder", { memoryCacheKey: media.frontPhoto.posterUrl });
  });

  test("loads a 2048 px copy to zoom into and 240 px thumbnails; a photo without a size in its name by width", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(zoomUrl(media.frontPhoto)).toBe("https://cdn.shopify.com/s/files/1/0640/5373/files/linen-dress-front_2048x.jpg");
    const [thumbnailImage] = thumbnail("Photo 2 of 5").queryAll((element) => element.type === "Image");
    expect(thumbnailImage).toHaveProp("source", { uri: "https://cdn.shopify.com/s/files/1/0640/5373/files/linen-dress-back_240x.jpg" });
    await renderTile(<ProductMediaSlider01 {...fixtures.plainPhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, folded, tap to zoom" }));
    const photo = inGallery().getByLabelText("Linen Shirt Dress, folded");
    expect(photo).toHaveProp("source", { uri: `${media.plainPhoto.posterUrl}&width=2048` });
    expect(photo).toHaveProp("placeholder", { memoryCacheKey: media.plainPhoto.posterUrl });
  });

  test("a still Shopify has no photo for isn't in it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.stillWithoutPhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" }));
    expect(inGallery().getByText("1 / 2")).toBeOnTheScreen();
    expect(thumbnail("Photo 2 of 2")).not.toBeSelected();
    expect(inGallery().getByLabelText("Mother-of-pearl buttons")).toBeOnTheScreen();
  });

  test("takes no taps while the photo flies in; once it lands, Close closes", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(gallery()).toHaveProp("pointerEvents", "box-only");
    await photoLands(media.backPhoto.posterUrl);
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("hides the page's copy only once the flying copy has drawn, and shows it again once the photo has landed back", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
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
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    await photoLands(media.backPhoto.posterUrl);
    await user.press(thumbnail("Photo 4 of 5"));
    expect(inGallery().getByText("4 / 5")).toBeOnTheScreen();
    expect(thumbnail("Photo 4 of 5")).toBeSelected();
    expect(thumbnail("Photo 2 of 5")).not.toBeSelected();
  });

  test("closing on another photo moves the page to it before the photo lands, with that photo's copy blank", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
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
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnPhoto} />);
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
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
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
    await renderTile(<ProductMediaSlider01 {...fixtures.photoMissingFromZoom} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(inGallery().getByText("1 / 2")).toBeOnTheScreen();
    expect(thumbnail("Photo 1 of 2")).toBeSelected();
  });

  test("keeps the counter and Close below the status bar", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(closeButton()).toHaveStyle({ top: 47 + 8 });
    expect(inGallery().getByText("2 / 5").parent).toHaveStyle({ top: 47 + 12 });
  });

  test("a single photo has no counter and no thumbnails, only Close", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.onePhoto} />);
    await user.press(screen.getByRole("imagebutton", { name: "Linen Shirt Dress, front, tap to zoom" }));
    expect(inGallery().queryByText("1 / 1")).not.toBeOnTheScreen();
    expect(inGallery().getAllByRole("button")).toHaveLength(1);
    expect(closeButton()).toBeOnTheScreen();
  });

  test("the PM can hide the counter and the thumbnails", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomCounterAndThumbnailsHidden} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(inGallery().queryByText("2 / 5")).not.toBeOnTheScreen();
    expect(inGallery().queryByRole("button", { name: /^Photo/ })).not.toBeOnTheScreen();
    expect(closeButton()).toBeOnTheScreen();
  });

  test("uses the PM's own labels for Close and for a photo without alt text", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomOwnLabels} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(inGallery().getByRole("button", { name: "Done" })).toBeOnTheScreen();
    expect(thumbnail("Image 2 of 5")).toBeSelected();
    expect(inGallery().getAllByLabelText("Image 2 of 5")).toHaveLength(2);
  });

  test("uses the PM's own wording around a photo's number, for the photo and its thumbnail", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomOwnPhotoNumberLabel} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Foto 2 von 5")).toBeSelected();
    expect(thumbnail("Foto 4 von 5")).not.toBeSelected();
    expect(inGallery().getAllByLabelText("Foto 2 von 5")).toHaveLength(2);
    expect(inGallery().queryByLabelText(/ of /)).not.toBeOnTheScreen();
  });

  test("uses the PM's own colours for the backdrop and the selected thumbnail", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomOwnColors} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#1A1A1A" });
    expect(thumbnail("Photo 2 of 5")).toHaveStyle({ borderColor: "#B5838D" });
  });

  test("draws thumbnails at their own size, and the backdrop black, by default", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.fivePhotosOpeningOnBack} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 56, height: 56 });
    const [backdrop] = gallery()?.children ?? [];
    expect(backdrop).toHaveStyle({ backgroundColor: "#000000" });
  });

  test("still opens and closes, with thumbnails at their own size, when a bad publish sends words for the numbers", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomBadLiveLayerValues} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 56, height: 56 });
    await photoLands(media.backPhoto.posterUrl);
    await user.press(closeButton());
    await waitFor(() => expect(gallery()).toBeNull());
  });

  test("holds numbers past a slider's end at its limit", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomBadNumbersOutOfRange} />);
    await user.press(screen.getByRole("imagebutton", { name: "Tap to zoom" }));
    expect(thumbnail("Photo 1 of 5")).toHaveStyle({ width: 40, height: 40 });
    expect(inGallery().getByText("2 / 5")).toBeOnTheScreen();
  });
});

describe("ProductMediaSlider01, the video's caption", () => {
  /** The square's side: the slider lays out at the window's width. */
  const side = () => Dimensions.get("window").width;

  test("by default it sits over the playing video's foot, in white", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnVideo} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ position: "absolute", color: "rgba(255,255,255,0.85)" });
  });

  test("over the video, it takes the PM's colour", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.captionOwnColor} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "#FAC3E0" });
  });

  test("below: on the page under the square, not over the video, and not in white", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowOnVideo} />);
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
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowOnPhoto} />);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    expect(screen.getByText("Featured live", { includeHiddenElements: true })).toHaveStyle({ opacity: 0, color: "#63696B" });
    await user.press(screen.getByRole("button", { name: "Play Videos" }));
    expect(screen.getByText("Featured live")).not.toHaveStyle({ opacity: 0 });
    expect(screen.getByText("Featured live")).toHaveStyle({ color: "#63696B" });
  });

  test("below, before the players start: the line is already there, so the page doesn't move when they do", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowNotStartedYet} />);
    expect(screen.queryByText("Featured live")).not.toBeOnTheScreen();
    expect(screen.getByText("Featured live", { includeHiddenElements: true })).toHaveStyle({ opacity: 0 });
  });

  test("below, with no video the app can play, or the caption hidden: no line at all", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowWithoutVideo} />);
    expect(screen.queryByText("Featured live", { includeHiddenElements: true })).not.toBeOnTheScreen();
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowHidden} />);
    expect(screen.queryByText("Featured live", { includeHiddenElements: true })).not.toBeOnTheScreen();
    expect(player().playing).toBe(true);
  });

  test("a placement the tile doesn't have keeps it over the video", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.badCaptionPlacement} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ position: "absolute", color: "rgba(255,255,255,0.85)" });
  });
});

describe("ProductMediaSlider01, Play Videos and the zoom button", () => {
  const playVideos = () => screen.getByRole("button", { name: "Play Videos" });

  test("on a photo, Play Videos sits above the zoom button, not on it", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.videoOpeningOnPhoto} />);
    expect(screen.getByRole("button", { name: "Zoom photo" }).parent).toHaveStyle({ bottom: 12, right: 12 });
    expect(playVideos()).toHaveStyle({ bottom: 70, right: 12 });
  });

  test("without the zoom button, Play Videos keeps the corner", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.zoomButtonHidden} />);
    expect(playVideos()).toHaveStyle({ bottom: 12, right: 12 });
  });
});

describe("ProductMediaSlider01, its spacing", () => {
  test("by default the rule sits right under the photos", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.photos} />);
    expect(StyleSheet.flatten(tileRoot().props.style).paddingBottom).toBeUndefined();
    expect(square()).toHaveStyle({ height: Dimensions.get("window").width });
  });

  test("the PM's room between the photos and the rule, while the photos load too, so nothing moves when they arrive", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.roomUnderPhotos} />);
    expect(tileRoot()).toHaveStyle({ paddingBottom: 30, borderBottomWidth: 2 });
    expect(square()).toHaveStyle({ height: Dimensions.get("window").width });
    expect(screen.getByRole("button", { name: "Zoom photo" }).parent?.parent).toBe(square());
    await renderTile(<ProductMediaSlider01 {...fixtures.roomUnderLoadingPhotos} />);
    expect(tileRoot()).toHaveStyle({ paddingBottom: 30, borderBottomWidth: 2 });
    expect(square()).toHaveStyle({ aspectRatio: 1 });
  });

  test("below the video, the caption's line takes the PM's spacing", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowOnVideo} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ paddingTop: 4, paddingRight: 16, paddingBottom: 8, paddingLeft: 16 });
    await renderTile(<ProductMediaSlider01 {...fixtures.captionBelowOwnSpacing} />);
    expect(screen.getByText("Featured live")).toHaveStyle({ paddingTop: 0, paddingRight: 16, paddingBottom: 2, paddingLeft: 16 });
  });

  test("a bad publish keeps the tile's spacing on the sides it got wrong, and takes the good ones", async () => {
    await renderTile(<ProductMediaSlider01 {...fixtures.badSpacing} />);
    expect(tileRoot()).toHaveStyle({ paddingTop: 6 });
    expect(tileRoot()).not.toHaveStyle({ marginTop: -4 });
    expect(screen.getByText("Featured live")).toHaveStyle({ paddingTop: 4, paddingLeft: 16 });
    expect(player().playing).toBe(true);
  });
});
