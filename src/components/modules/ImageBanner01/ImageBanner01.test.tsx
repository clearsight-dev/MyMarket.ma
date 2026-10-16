import { describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { processColor, StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ImageBanner01 from "./index";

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

/** The shade the tile drew over the picture, if any: the element carrying the gradient's colours. */
function shade(): HostElement | undefined {
  let found: HostElement | undefined;
  const visit = (element: HostElement) => {
    if (!found && Array.isArray(element.props.colors)) found = element;
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

/** The shade's colours as the native view gets them: clear, then black at `strength`. */
const shadeColors = (strength: number) => [processColor("rgba(0,0,0,0)"), processColor(`rgba(0,0,0,${strength})`)];

describe("ImageBanner01, words and shade", () => {
  test("words sit at the foot, bottom left 20 in, bold in the colour on the brand; the link is named by them", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ImageBanner01 {...fixtures.words} onPress={onPress} />);
    const words = screen.getByText("NEW ARRIVALS");
    expect(words).toHaveStyle({ color: "#FFFFFF", fontWeight: "700" });
    expect(words.parent).toHaveStyle({ position: "absolute", left: 20, right: 20, bottom: 20, alignItems: "flex-start" });
    expect(picture()).toHaveStyle({ aspectRatio: 16 / 9 });
    await user.press(screen.getByRole("link", { name: "NEW ARRIVALS" }));
    expect(onPress).toHaveBeenCalledWith("new-arrivals");
  });

  test("the shade fades in over the picture's lower third, to the PM's strength", async () => {
    await renderTile(<ImageBanner01 {...fixtures.words} />);
    expect(shade()).toHaveProp("colors", shadeColors(0.3));
    expect(shade()).toHaveProp("locations", [0.7, 1]);
    await renderTile(<ImageBanner01 {...fixtures.shadeOnly} />);
    expect(shade()).toBeDefined();
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
  });

  test("centred words, at the PM's distance from the edges", async () => {
    await renderTile(<ImageBanner01 {...fixtures.wordsCentred} />);
    expect(screen.getByText("Workshop").parent).toHaveStyle({ left: 12, right: 12, bottom: 12, alignItems: "center" });
    expect(shade()).toBeUndefined();
  });

  test("without words or a shade, the picture stands alone", async () => {
    await renderTile(<ImageBanner01 {...fixtures.picture} />);
    expect(shade()).toBeUndefined();
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
  });

  test("a bad publish: spaces are no words, a shade over 80 is held to 80, an inset out of range to 40", async () => {
    await renderTile(<ImageBanner01 {...fixtures.badWords} />);
    expect(screen.queryByText(/./)).not.toBeOnTheScreen();
    expect(shade()).toHaveProp("colors", shadeColors(0.8));
    expect(screen.getByRole("image", { name: "Banner" })).toBeOnTheScreen();
    await renderTile(<ImageBanner01 {...fixtures.wordsBadInset} />);
    expect(screen.getByText("Workshop").parent).toHaveStyle({ left: 40, bottom: 40 });
  });
});
