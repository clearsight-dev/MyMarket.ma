import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { Image, StyleSheet } from "react-native";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { THEME } from "@/core/providers";
import { fixtures } from "./fixtures";
import TextBlock01 from "./index";

const { colors } = THEME;

/** The block itself: the view around its lines. */
function block(): HostElement {
  const [root] = drawnByTile();
  if (!root || typeof root === "string") throw new Error("The tile drew nothing");
  return root;
}

/** The logo, by what screen readers hear for it. */
const logo = (name = "Store logo") => screen.getByRole("image", { name });

/** Every picture measured at this size: the tile measures the logo it is passed for its shape. */
function measureLogosAs(width: number, height: number) {
  return jest.spyOn(Image, "getSize").mockImplementation((_uri, onSize) => {
    onSize?.(width, height);
    return Promise.resolve({ width, height });
  });
}

// A logo four times wider than tall, unless a test measures it otherwise.
beforeEach(() => {
  measureLogosAs(800, 200);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("TextBlock01", () => {
  test("a heading screen readers know as one, the line under it and the paragraph, left, in the theme's onBackground", async () => {
    await renderTile(<TextBlock01 {...fixtures.words} />);
    const heading = screen.getByRole("header", { name: "Made with care" });
    expect(heading).toHaveStyle({ color: colors.onBackground.light, textAlign: "left", fontSize: 18, fontWeight: "700", lineHeight: 27 });
    expect(screen.getByText("for every day")).toHaveStyle({ color: colors.onBackground.light, textAlign: "left", fontSize: 18, fontWeight: "700", lineHeight: 27 });
    expect(screen.getByText(fixtures.words.body)).toHaveStyle({ color: colors.onBackground.light, textAlign: "left", fontSize: 14, lineHeight: 20 });
    expect(screen.getAllByRole("header")).toHaveLength(1);
    expect(block()).toHaveStyle({ gap: 4, paddingTop: 16, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 });
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
  });

  test("the brand logo the screen passes sits just after the heading, on its line, at its measured shape, named for screen readers", async () => {
    await renderTile(<TextBlock01 {...fixtures.withLogo} />);
    expect(logo()).toHaveProp("source", { uri: fixtures.withLogo.logo });
    expect(logo()).toHaveProp("resizeMode", "contain");
    expect(logo()).toHaveStyle({ width: 100, height: 25 });
    const heading = screen.getByRole("header", { name: "Made with care" });
    expect(logo().parent).toBe(heading.parent);
    expect(heading.parent?.children.indexOf(heading)).toBe(0);
    expect(heading.parent).toHaveStyle({ flexDirection: "row", alignItems: "center" });
  });

  test("a picture inside the app's code draws too", async () => {
    measureLogosAs(340, 100);
    await renderTile(<TextBlock01 {...fixtures.logoInCode} />);
    expect(logo()).toHaveProp("source", { uri: fixtures.logoInCode.logo });
    expect(logo()).toHaveStyle({ width: 100, height: 100 / 3.4 });
  });

  test("the logo is measured, and draws only once its shape is known", async () => {
    jest.spyOn(Image, "getSize").mockImplementation(() => Promise.resolve({ width: 0, height: 0 }));
    await renderTile(<TextBlock01 {...fixtures.withLogo} />);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Made with care" })).toBeOnTheScreen();
  });

  test("a measured logo draws at its shape", async () => {
    const getSize = measureLogosAs(800, 200);
    await renderTile(<TextBlock01 {...fixtures.withLogo} />);
    expect(getSize).toHaveBeenCalledWith(fixtures.withLogo.logo, expect.any(Function), expect.any(Function));
    expect(logo()).toHaveStyle({ width: 100, height: 25 });
  });

  test("no logo while the PM leaves it off, even though the screen passes one", async () => {
    await renderTile(<TextBlock01 {...fixtures.logoOff} />);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Made with care" })).toBeOnTheScreen();
  });

  test("a logo with no words still draws, with no empty heading", async () => {
    await renderTile(<TextBlock01 {...fixtures.logoOnly} />);
    expect(logo()).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("a designed look: letter-spaced lines, the PM's logo name, more room below", async () => {
    await renderTile(<TextBlock01 {...fixtures.designed} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toHaveStyle({ fontSize: 18, fontWeight: "700", letterSpacing: 1 });
    expect(screen.getByText("for every day")).toHaveStyle({ fontSize: 18, fontWeight: "700", letterSpacing: 1 });
    expect(screen.getByText(fixtures.designed.body)).toHaveStyle({ fontSize: 14, lineHeight: 20 });
    expect(logo("Our shop")).toHaveStyle({ width: 100, height: 25 });
    expect(block()).toHaveStyle({ gap: 4, paddingTop: 16, paddingRight: 16, paddingBottom: 50, paddingLeft: 16 });
  });

  test("centred: every line, and the heading's line with its logo", async () => {
    await renderTile(<TextBlock01 {...fixtures.centred} />);
    const heading = screen.getByRole("header", { name: "Made with care" });
    expect(heading).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText(fixtures.centred.body)).toHaveStyle({ textAlign: "center" });
    expect(heading.parent).toHaveStyle({ justifyContent: "center" });
  });

  test("takes the PM's colour, gap and spacing, keeping its own padding where the PM sets none", async () => {
    await renderTile(<TextBlock01 {...fixtures.colouredAndSpaced} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText(fixtures.colouredAndSpaced.body)).toHaveStyle({ color: colors.accent.light });
    expect(block()).toHaveStyle({ gap: 12, marginTop: 8, paddingTop: 16, paddingLeft: 16 });
  });

  test("takes a colour written out", async () => {
    await renderTile(<TextBlock01 {...fixtures.ownColour} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toHaveStyle({ color: "#6C5444" });
    expect(screen.getByText(fixtures.ownColour.body)).toHaveStyle({ color: "#6C5444" });
  });

  test("a bad publish of the colour draws the tile's own, the theme's onBackground: a hex cut short, words, a name cut short", async () => {
    await renderTile(<TextBlock01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("for every day")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText(fixtures.badColours.body)).toHaveStyle({ color: colors.onBackground.light });
    await renderTile(<TextBlock01 {...fixtures.badColourWords} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toHaveStyle({ color: colors.onBackground.light });
    await renderTile(<TextBlock01 {...fixtures.badColourName} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toHaveStyle({ color: colors.onBackground.light });
  });

  test("an empty part is left out", async () => {
    await renderTile(<TextBlock01 {...fixtures.headingOnly} />);
    expect(screen.getByRole("header", { name: "Made with care" })).toBeOnTheScreen();
    expect(screen.getAllByText(/./)).toHaveLength(1);
    await renderTile(<TextBlock01 {...fixtures.bodyOnly} />);
    expect(screen.getByText(fixtures.bodyOnly.body)).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("an emptied logo name falls back to the default", async () => {
    await renderTile(<TextBlock01 {...fixtures.noLogoLabel} />);
    expect(logo("Store logo")).toBeOnTheScreen();
  });

  test("renders nothing when the PM hides it, or with no words and no logo", async () => {
    await renderTile(<TextBlock01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<TextBlock01 {...fixtures.empty} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<TextBlock01 />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("TextBlock01, a bad publish", () => {
  test("words in the numbers, an unknown alignment, an empty colour and a number for words: the defaults, nothing broken", async () => {
    await renderTile(<TextBlock01 {...fixtures.badLiveLayerValues} />);
    const heading = screen.getByRole("header", { name: "Made with care" });
    expect(heading).toHaveStyle({ textAlign: "left", color: colors.onBackground.light });
    expect(screen.queryByText("42")).not.toBeOnTheScreen();
    expect(logo()).toHaveStyle({ width: 200, height: 50 });
    const blockStyle = StyleSheet.flatten(block().props.style);
    expect(blockStyle.gap).toBe(4);
    expect(blockStyle.paddingTop).toBe(16);
    expect(blockStyle.paddingLeft).toBe(16);
    expect(blockStyle.paddingBottom).toBe(30);
  });

  test("a gap and a logo width out of range are held to their bounds", async () => {
    await renderTile(<TextBlock01 {...fixtures.gapOutOfRange} />);
    expect(block()).toHaveStyle({ gap: 24 });
    expect(logo()).toHaveStyle({ width: 40, height: 10 });
  });

  test("a logo that isn't https://, or isn't an address, is no logo; the words stay", async () => {
    await renderTile(<TextBlock01 {...fixtures.logoNotAnAddress} />);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Made with care" })).toBeOnTheScreen();
    await renderTile(<TextBlock01 {...fixtures.insecureLogo} />);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
  });

  test("a logo wider than 10 to 1 is held to that shape", async () => {
    measureLogosAs(8000, 100);
    await renderTile(<TextBlock01 {...fixtures.withLogo} />);
    expect(logo()).toHaveStyle({ width: 100, height: 10 });
  });

  test("a show-logo switch sent as words leaves the logo off", async () => {
    await renderTile(<TextBlock01 {...fixtures.showLogoInWords} />);
    expect(screen.queryByRole("image")).not.toBeOnTheScreen();
  });
});
