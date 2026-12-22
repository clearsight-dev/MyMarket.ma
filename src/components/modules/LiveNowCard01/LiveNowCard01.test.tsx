import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { Platform } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LiveNowCard01 from "./index";

const MINUTE_MS = 60_000;

/** What a screen reader says for the full card: the title, then everything else it shows. */
const FULL_CARD = "Live now: Fall Boutique Haul, 1240 watching, AUCTION, 8 Products, 12 minutes ago";

const card = () => screen.getByRole("button");
/** The pill a word sits in: its fill is the pill's colour. */
const pillOf = (words: string) => screen.getByText(words).parent as HostElement;
/** Every host element of a type on screen. */
function allOfType(type: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}

describe("LiveNowCard01", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("shows the show on air: LIVE, viewers, AUCTION, the title, how long ago it started and the products", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    for (const words of ["LIVE", "1.2k", "AUCTION", "Fall Boutique Haul", "12 minutes ago", "8 Products"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
    for (const icon of ["radio-outline", "people-outline", "gavel", "shopping-outline"]) {
      expect(screen.getByTestId(`icon:${icon}`)).toBeOnTheScreen();
    }
    expect(allOfType("Image")[0]).toHaveProp("source", { uri: "https://cdn.example.com/live/fall-haul.jpg" });
  });

  test("plays the show on the card, muted, over its poster, when the screen says so", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.playing} />);
    const video = screen.getByTestId("live-preview");
    expect(video).toHaveProp("active", true);
    expect(video).toHaveProp("active", true);
    // Over the poster, and it doesn't take the card's tap.
    expect(allOfType("Image")).toHaveLength(1);
    expect(video.parent).toHaveProp("pointerEvents", "none");
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  test("the poster alone when the screen doesn't say so, on a bad value, and on the web", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.badVideoActive} />);
    expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
    const platform = jest.replaceProperty(Platform, "OS", "web");
    try {
      await renderTile(<LiveNowCard01 {...fixtures.playing} />);
      expect(screen.queryByTestId("live-preview")).not.toBeOnTheScreen();
      expect(allOfType("Image")[0]).toHaveProp("source", { uri: "https://cdn.example.com/live/fall-haul.jpg" });
    } finally {
      platform.restore();
    }
  });

  test("is one button, named for everything it shows, that opens the show", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveNowCard01 {...fixtures.everything} onPress={onPress} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await user.press(screen.getByRole("button", { name: FULL_CARD }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("leaves the viewer pill out while the count isn't known, and an ordinary show has no AUCTION pill", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.noViewerCount} />);
    expect(screen.queryByTestId("icon:people-outline")).not.toBeOnTheScreen();
    expect(screen.queryByText("AUCTION")).not.toBeOnTheScreen();
    expect(screen.getByText("1 Product")).toBeOnTheScreen();
    expect(screen.getByText("1 hour ago")).toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Sunday Restock, 1 Product, 1 hour ago");
  });

  test("a show with nothing but its LIVE pill: the fallback title, the plain card, no time and no products", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.bareShow} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.getByText("Live now")).toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
    expect(screen.queryByTestId("icon:shopping-outline")).not.toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Live now");
    expect(card()).toHaveStyle({ backgroundColor: "#F1F1F1" });
  });

  test("a show with no products lined up yet says 0 Products", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.zeroProducts} />);
    expect(screen.getByText("0 Products")).toBeOnTheScreen();
  });

  test("says how long ago it started in minutes, hours, or just now", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.justStarted} />);
    expect(screen.getByText("just now")).toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.oneMinuteIn} />);
    expect(screen.getByText("1 minute ago")).toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.hoursIn} />);
    expect(screen.getByText("3 hours ago")).toBeOnTheScreen();
  });

  test("shortens a big audience", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.bigAudience} />);
    expect(screen.getByText("1.5M")).toBeOnTheScreen();
    expect(card().props.accessibilityLabel).toContain("1500000 watching");
  });

  test("moves its time on every minute, on the card and in its name", async () => {
    // The clock runs as usual and the test moves it a minute on.
    jest.useFakeTimers({ advanceTimers: true });
    await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    expect(screen.getByText("12 minutes ago")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(MINUTE_MS);
    });
    expect(screen.getByText("13 minutes ago")).toBeOnTheScreen();
    expect(card().props.accessibilityLabel).toContain("13 minutes ago");
  });

  test("starts no minute timer when it shows no time, and stops its timer when it leaves the screen", async () => {
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    const clearIntervalSpy = jest.spyOn(globalThis, "clearInterval");
    const minuteTimers = () => setIntervalSpy.mock.calls.flatMap((call, place) => (call[1] === MINUTE_MS ? [place] : []));
    await renderTile(<LiveNowCard01 {...fixtures.extrasHidden} />);
    expect(minuteTimers()).toHaveLength(0);
    const { unmount } = await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    expect(minuteTimers()).toHaveLength(1);
    const timer = setIntervalSpy.mock.results[minuteTimers()[0]].value;
    await unmount();
    expect(clearIntervalSpy).toHaveBeenCalledWith(timer);
  });

  test("renders nothing when nothing is on air", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.nothingLive} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("the PM can hide the viewer count, the time, the products and the AUCTION pill", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.extrasHidden} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.getByText("Fall Boutique Haul")).toBeOnTheScreen();
    for (const gone of ["1.2k", "AUCTION", "8 Products", "12 minutes ago"]) expect(screen.queryByText(gone)).not.toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Fall Boutique Haul");
  });

  test("the PM's words replace the defaults, on the card and in its name", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.relabelled} />);
    for (const words of ["ON AIR", "BIDDING", "8 items", "5 min ago", "1.2K"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Fall Boutique Haul, on air now, 1240 people watching, BIDDING, 8 items, 5 min ago");
  });

  test("every word the PM cleared falls back to its default: the card always says what it is", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.wordsCleared} />);
    for (const words of ["LIVE", "AUCTION", "Live now", "8 Products", "12 minutes ago", "1.2k"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Live now, 1240 watching, AUCTION, 8 Products, 12 minutes ago");
  });

  test("draws in its default look: an ink LIVE pill, washed pills, white words, rounded and inset 16 at the sides", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light, borderRadius: 999 });
    expect(pillOf("1.2k")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(pillOf("AUCTION")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("Fall Boutique Haul")).toHaveStyle({ color: "#FFFFFF", fontSize: 17, fontWeight: "600" });
    expect(card()).toHaveStyle({ borderRadius: 16, aspectRatio: 1.28 });
    expect(card().parent).toHaveStyle({ paddingLeft: 16, paddingRight: 16, paddingBottom: 8 });
  });

  test("the PM's colours and corners replace the defaults", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.restyled} />);
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: "#f0323c" });
    expect(pillOf("1.2k")).toHaveStyle({ backgroundColor: "#00000099" });
    expect(screen.getByText("Fall Boutique Haul")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByTestId("icon:radio-outline")).toHaveProp("color", "#FFF8E1");
    expect(card()).toHaveStyle({ borderRadius: 4 });
  });

  test("a bad publish still renders: corners and spacing fall back side by side, and corners stay in range", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 16 });
    expect(card().parent).toHaveStyle({ paddingLeft: 16, marginBottom: 6 });
    // No default above the card, and the bad value isn't taken.
    expect(card().parent?.props.style).not.toHaveProperty("paddingTop");
    await renderTile(<LiveNowCard01 {...fixtures.radiusOutOfRange} />);
    expect(card()).toHaveStyle({ borderRadius: 24 });
  });

  test("counts that aren't counts are left out, not drawn as NaN", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.badCounts} />);
    expect(screen.queryByTestId("icon:people-outline")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:shopping-outline")).not.toBeOnTheScreen();
    expect(screen.queryByText(/NaN/)).not.toBeOnTheScreen();
  });

  test("the viewer pill appears once the session's count is known, beside the show's own products", async () => {
    const { rerender } = await renderTile(<LiveNowCard01 {...fixtures.noViewerCount} />);
    expect(screen.queryByTestId("icon:people-outline")).not.toBeOnTheScreen();
    await rerender(<LiveNowCard01 {...fixtures.noViewerCount} viewerCount={37} />);
    expect(screen.getByText("37")).toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Sunday Restock, 37 watching, 1 Product, 1 hour ago");
  });

  test("a show whose fields aren't the right shape still draws: the fallback title, no poster, time, AUCTION or viewers", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.badShowFields} />);
    expect(screen.getByText("Live now")).toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
    for (const gone of ["AUCTION", "-5"]) expect(screen.queryByText(gone)).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:people-outline")).not.toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Live now, 8 Products");
  });
});

/** The products' photos at the card's foot (the poster is the card's other picture). */
const productPhotos = () => allOfType("Image").filter((image) => String(image.props.source?.uri).includes("/products/"));

describe("LiveNowCard01, a summary, a button and product photos", () => {
  test("off by default: no summary, button or photos, the LIVE pill's own words and today's shape", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.photographedShowOnly} />);
    expect(screen.queryByText(/from/)).not.toBeOnTheScreen();
    expect(screen.queryByText("Watch Now")).not.toBeOnTheScreen();
    expect(productPhotos()).toHaveLength(0);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(card()).toHaveStyle({ aspectRatio: 1.28 });
    expect(card()).toHaveProp("accessibilityLabel", FULL_CARD);
  });

  test("a summary under the title on an auction show: how many products, the lowest opening bid and the nudge", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.summaryButtonAndPhotos} />);
    const summary = screen.getByText("8 Products  •  bids from $10.00  •  Tap to bid");
    expect(summary).toHaveStyle({ color: "#FFFFFF", fontSize: 13 });
    // Between the title and the time.
    const words = screen.getByText("Fall Boutique Haul").parent as HostElement;
    expect(words.children[1]).toBe(summary);
    expect(words.children[2]).toBe(screen.getByText("12 minutes ago"));
    // In the card's name after what else it shows, its count said once.
    expect(card()).toHaveProp("accessibilityLabel", `${FULL_CARD}, bids from $10.00, Tap to bid`);
  });

  test("an ordinary show's summary starts at its lowest price, in the PM's words, separator and currency", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.restockSummary} />);
    expect(screen.getByText("2 Products | starting at €18.50")).toBeOnTheScreen();
  });

  test("the summary leaves out a price no product has, and a screen reader hears the count once", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.unpricedSummary} />);
    // The products pill and the summary.
    expect(screen.getAllByText("8 Products")).toHaveLength(2);
    expect(card()).toHaveProp("accessibilityLabel", FULL_CARD);
  });

  test("every summary and button word the PM cleared falls back to its default; an empty nudge is none", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.summaryWordsCleared} />);
    expect(screen.getByText("2 Products  •  from $18.50")).toBeOnTheScreen();
    expect(screen.getByText("Watch Now")).toBeOnTheScreen();
  });

  test("a round Watch Now button at the foot opens the show as the card does, and the card stays one button", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveNowCard01 {...fixtures.summaryButtonAndPhotos} onPress={onPress} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    const button = screen.getByText("Watch Now");
    expect(button).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 14, fontWeight: "600" });
    expect(button.parent).toHaveStyle({ height: 36, borderRadius: 999, backgroundColor: THEME.colors.background.light });
    await user.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("the PM's button words and colours replace the defaults", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.buttonRestyled} />);
    const button = screen.getByText("Join the Show");
    expect(button).toHaveStyle({ color: "#FAFAFA" });
    expect(button.parent).toHaveStyle({ backgroundColor: "#111111" });
  });

  test("the first three products' photos in rings beside the button, then +5 for the rest, all hidden from screen readers", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.summaryButtonAndPhotos} />);
    const photos = productPhotos();
    expect(photos.map((photo) => photo.props.source)).toEqual(
      [1, 2, 3].map((place) => ({ uri: `https://cdn.example.com/products/lot-${place}.jpg` })),
    );
    expect(photos[0].parent).toHaveStyle({ width: 36, height: 36, borderRadius: 18, borderColor: THEME.colors.primary.light });
    expect(photos[1].parent).toHaveStyle({ marginLeft: -10 });
    // In the row the button starts.
    expect(photos[0].parent?.parent?.parent).toBe(screen.getByText("Watch Now").parent?.parent);
    expect(screen.queryByText("+5")).not.toBeOnTheScreen();
    const rest = screen.getByText("+5", { includeHiddenElements: true });
    expect(rest.parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light, marginLeft: -10 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.badColours} />);
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(pillOf("1.2k")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
    expect(screen.getByText("Fall Boutique Haul")).toHaveStyle({ color: "#FFFFFF" });
    expect(screen.getByText("Watch Now")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByText("Watch Now").parent).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(productPhotos()[0].parent).toHaveStyle({ borderColor: THEME.colors.primary.light });
    await renderTile(<LiveNowCard01 {...fixtures.badBannerColours} />);
    expect(screen.getByText("Sunday Restock")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(pillOf("LIVE")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    expect(pillOf("Watch Now")).toHaveStyle({ backgroundColor: "rgba(17,17,17,0.45)" });
  });

  test("the PM's photo count and ring, kept to 1–5; without a button the photos sit at the foot alone", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.twoPhotos} />);
    expect(productPhotos()).toHaveLength(2);
    expect(productPhotos()[0].parent).toHaveStyle({ borderColor: "#FFD700" });
    expect(screen.getByText("+6", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByText("Watch Now")).not.toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.photosOutOfRange} />);
    expect(productPhotos()).toHaveLength(5);
    expect(screen.getByText("+3", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  test("no +N when every product's photo fits, and no circles when no product has a photo", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.allPhotosFit} />);
    expect(productPhotos()).toHaveLength(2);
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).not.toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.noProductPhotos} />);
    expect(productPhotos()).toHaveLength(0);
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).not.toBeOnTheScreen();
  });

  test("the LIVE pill says the PM's auction words on an auction show, and LIVE on any other", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.auctionLiveWords} />);
    expect(screen.getByText("LIVE AUCTION")).toBeOnTheScreen();
    expect(pillOf("LIVE AUCTION")).toHaveStyle({ backgroundColor: THEME.colors.onBackground.light });
    await renderTile(<LiveNowCard01 {...fixtures.restockLiveWords} />);
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.queryByText("LIVE AUCTION")).not.toBeOnTheScreen();
  });

  test("the PM's card shape, kept to 0.6–1.6", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.tallCard} />);
    expect(card()).toHaveStyle({ aspectRatio: 0.8 });
    await renderTile(<LiveNowCard01 {...fixtures.cardShapeOutOfRange} />);
    expect(card()).toHaveStyle({ aspectRatio: 1.6 });
  });

  test("a bad publish still renders: today's shape, three photos, and \"yes\" isn't on", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.badFootValues} />);
    expect(card()).toHaveStyle({ aspectRatio: 1.28 });
    expect(productPhotos()).toHaveLength(3);
    expect(screen.queryByText(/bids from/)).not.toBeOnTheScreen();
    expect(screen.queryByText("Watch Now")).not.toBeOnTheScreen();
  });
});

describe("LiveNowCard01, a title template, square pills and the banner", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  /** The banner's poster: the box the show's picture fills. */
  const poster = () => allOfType("Image")[0].parent as HostElement;

  test("off by default: the overlay, the show's title alone, round pills and no watch pill", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    expect(screen.getByText("Fall Boutique Haul")).toBeOnTheScreen();
    expect(pillOf("LIVE")).toHaveStyle({ borderRadius: 999 });
    expect(pillOf("1.2k")).toHaveStyle({ borderRadius: 999 });
    expect(card()).toHaveStyle({ aspectRatio: 1.28 });
    expect(screen.queryByTestId("icon:expand-outline")).not.toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", FULL_CARD);
  });

  test("the overlay draws the PM's title template and square pills; a screen reader hears the show's own title", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.titledSquarePills} />);
    expect(screen.getByText("Now Live: Fall Boutique Haul")).toBeOnTheScreen();
    for (const words of ["LIVE", "1.2k", "AUCTION", "8 Products"]) expect(pillOf(words)).toHaveStyle({ borderRadius: 4 });
    expect(card()).toHaveProp("accessibilityLabel", FULL_CARD);
  });

  test("the banner: the title above a 240 poster, one LIVE tag at its top left, the watch pill in its middle, one button", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<LiveNowCard01 {...fixtures.banner} onPress={onPress} />);
    const title = screen.getByText("Now Live:Sunday Restock");
    expect(title).toHaveStyle({ color: THEME.colors.onBackground.light });
    // The words first, then the poster, in the one button.
    const words = title.parent as HostElement;
    expect(words).toHaveStyle({ marginBottom: 8 });
    expect(words.parent?.children.indexOf(words)).toBe(0);
    expect(words.parent?.children.indexOf(poster())).toBe(1);
    expect(poster()).toHaveStyle({ height: 240, borderRadius: 12, overflow: "hidden" });
    expect(allOfType("Image")[0]).toHaveProp("source", { uri: "https://cdn.example.com/live/restock.jpg" });
    // One tag, and none of the overlay's other pills.
    expect(pillOf("LIVE")).toHaveStyle({ position: "absolute", top: 10, left: 10, borderRadius: 6, backgroundColor: "#fb4f4f" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#FFFFFF", fontSize: 12 });
    expect(pillOf("LIVE").parent).toBe(poster());
    for (const words of ["1.2k", "1 Product", "AUCTION"]) expect(screen.queryByText(words)).not.toBeOnTheScreen();
    const watch = pillOf("Watch Now");
    expect(watch).toHaveStyle({ backgroundColor: "#00000080", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 });
    expect(screen.getByTestId("icon:expand-outline")).toHaveProp("size", 20);
    expect(watch.parent).toHaveStyle({ alignItems: "center", justifyContent: "center" });
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Sunday Restock, 1 hour ago");
    await user.press(screen.getByText("Watch Now"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("the banner's tag on an auction show says the auction words, the PM's own LIVE words first", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.bannerAuction} />);
    expect(screen.getByText("AUCTION")).toBeOnTheScreen();
    expect(screen.queryByText("LIVE")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:gavel")).not.toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Live now: Fall Boutique Haul, AUCTION, 12 minutes ago");
    await renderTile(<LiveNowCard01 {...fixtures.bannerAuctionOwnWords} />);
    expect(screen.getByText("LIVE AUCTION")).toBeOnTheScreen();
    expect(screen.queryByText("BIDDING")).not.toBeOnTheScreen();
  });

  test("the banner keeps the summary and the time above the poster; the button and the product photos are the overlay's", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.bannerWithTheFoot} />);
    const summary = screen.getByText("8 Products  •  bids from $10.00  •  Tap to bid");
    expect(summary.parent).toBe(screen.getByText("Fall Boutique Haul").parent);
    expect(summary).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("12 minutes ago")).toBeOnTheScreen();
    expect(screen.queryByText("Watch Now")).not.toBeOnTheScreen();
    // The poster is the one picture.
    expect(allOfType("Image")).toHaveLength(1);
  });

  test("the banner's height, icon and title colour from the Live Layer; the show plays over its poster; no words, no pill", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.bannerRestyled} />);
    expect(poster()).toHaveStyle({ height: 300 });
    expect(screen.getByTestId("icon:play")).toBeOnTheScreen();
    expect(screen.getByText("Join")).toBeOnTheScreen();
    expect(screen.getByText("Sunday Restock")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByTestId("live-preview")).toHaveProp("active", true);
    await renderTile(<LiveNowCard01 {...fixtures.bannerNoWatchPill} />);
    expect(screen.queryByTestId("icon:expand-outline")).not.toBeOnTheScreen();
  });

  test("a bad publish still renders: an unknown layout is the overlay, corners round or kept to 16, a height of 240 or at most 320", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.badLayoutValues} />);
    expect(card()).toHaveStyle({ aspectRatio: 1.28 });
    expect(pillOf("LIVE")).toHaveStyle({ borderRadius: 999 });
    await renderTile(<LiveNowCard01 {...fixtures.badBannerValues} />);
    expect(poster()).toHaveStyle({ height: 240 });
    expect(pillOf("LIVE")).toHaveStyle({ borderRadius: 16 });
    expect(screen.getByTestId("icon:expand-outline")).toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.bannerTooTall} />);
    expect(poster()).toHaveStyle({ height: 320 });
  });
});

describe("LiveNowCard01, hidden", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the PM can hide it while a show is on air, in either layout, and it keeps no minute timer", async () => {
    const setIntervalSpy = jest.spyOn(globalThis, "setInterval");
    await renderTile(<LiveNowCard01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<LiveNowCard01 {...fixtures.hiddenBanner} />);
    expect(drawnByTile()).toHaveLength(0);
    expect(setIntervalSpy.mock.calls.filter((call) => call[1] === MINUTE_MS)).toHaveLength(0);
  });

  test("off by default, and words for the switch keep it", async () => {
    await renderTile(<LiveNowCard01 {...fixtures.everything} />);
    expect(screen.getByRole("button", { name: FULL_CARD })).toBeOnTheScreen();
    await renderTile(<LiveNowCard01 {...fixtures.badHide} />);
    expect(screen.getByRole("button", { name: FULL_CARD })).toBeOnTheScreen();
  });
});
