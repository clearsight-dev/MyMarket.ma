import { AccessibilityInfo, Dimensions, StyleSheet } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { articles, fixtures, fourteenArticles } from "./fixtures";
import BlogSection01 from "./index";

const { colors } = THEME;

afterEach(() => {
  jest.restoreAllMocks();
});

/** A card in the row is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** An article's card (its link), found by its screen-reader name: the title, then the day. */
const cardOf = (name: string) => screen.getByRole("button", { name });

/** The photo of a card: its first child. */
const photoOf = (name: string) => cardOf(name).children[0] as HostElement;

/** What holds a card's date, title and button. */
const wordsOf = (title: string) => screen.getByText(title).parent as HostElement;

/** The article cards on screen (each named by its title and day). */
const articleCards = () => screen.queryAllByRole("button", { name: /, \w+ \d{1,2}, \d{4}$/ });

/** The slideshow's dots, in order. */
function dots(): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.props.testID === "blog-section-dot" || element.props.testID === "blog-section-current-dot") found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}
const markedDot = () => dots().findIndex((dot) => dot.props.testID === "blog-section-current-dot");

const NOURISHING = "Nourishing Your Mind, Body, and Soul: Embrace the Season, June 14, 2026";
const GLOW = "Glow from Within: Nurturing Beauty Rituals, May 2, 2026";

describe("BlogSection01", () => {
  test("the old Blogs Carousel 02 look: the heading at the left, then a sideways row of tall cards, the date and title under a rounded photo", async () => {
    await renderTile(<BlogSection01 {...fixtures.default} />);
    const heading = screen.getByRole("header", { name: "From Our Blog" });
    expect(heading).toHaveStyle({ fontSize: 17.5, fontWeight: "600", color: colors.onBackground.light });
    expect(heading).not.toHaveStyle({ textAlign: "center" });
    expect(articleCards()).toHaveLength(4);
    // 0.7 of the screen, no border, square corners, on the page's colour.
    expect(cardOf(NOURISHING)).toHaveStyle({ width: cardWidthAt(0.7), borderWidth: 0, borderRadius: 0, backgroundColor: "#FFFFFF" });
    expect(cardOf(NOURISHING).parent).toHaveStyle({ paddingRight: 12 });
    // A 4:5 photo, rounded 12, the article's own.
    expect(photoOf(NOURISHING)).toHaveStyle({ width: "100%", aspectRatio: 4 / 5, borderRadius: 12, backgroundColor: "#F1F1F1" });
    expect(photoOf(NOURISHING)).toHaveProp("source", { uri: articles.nourishing.image?.url });
    // The day, grey, over the title, under the photo.
    expect(screen.getByText("June 14, 2026")).toHaveStyle({ color: "#707070", fontSize: 13 });
    expect(screen.getByText(articles.nourishing.title)).toHaveStyle({ color: colors.onBackground.light, fontSize: 16 });
    expect(screen.getByText(articles.nourishing.title)).toHaveProp("numberOfLines", 2);
    expect(wordsOf(articles.nourishing.title)).toHaveStyle({ paddingTop: 10, gap: 6 });
    // No button unless the PM turns it on, and 24 above the section.
    expect(screen.queryByText("Read More")).not.toBeOnTheScreen();
    expect(drawnByTile()[0]).toHaveStyle({ marginTop: 24 });
  });

  test("a tap on a card reports its article, for the screen to open", async () => {
    const onPressArticle = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BlogSection01 {...fixtures.default} onPressArticle={onPressArticle} />);
    await user.press(cardOf(GLOW));
    expect(onPressArticle).toHaveBeenCalledWith(articles.glow);
  });

  test("View All sits at the heading's right only when the screen gives it somewhere to go, and says where it goes", async () => {
    const onPressViewAll = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BlogSection01 {...fixtures.default} />);
    expect(screen.queryByRole("button", { name: /View All/ })).not.toBeOnTheScreen();
    await renderTile(<BlogSection01 {...fixtures.default} onPressViewAll={onPressViewAll} />);
    const viewAll = screen.getByRole("button", { name: "View All: From Our Blog" });
    // Plain words by default: no outline.
    expect(viewAll).toHaveStyle({ borderWidth: 0, borderRadius: 0 });
    await user.press(viewAll);
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
    await renderTile(<BlogSection01 {...fixtures.default} onPressViewAll={onPressViewAll} showViewAll={false} />);
    expect(screen.queryByRole("button", { name: /View All/ })).not.toBeOnTheScreen();
  });

  test("the old Blog Carousel 01 look: bordered cards with the photo at their left, the words beside it, an outlined View All", async () => {
    await renderTile(<BlogSection01 {...fixtures.rowPhotoBeside} onPressViewAll={() => undefined} />);
    expect(screen.getByRole("header", { name: "Trending Reads" })).toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByRole("button", { name: "View All: Trending Reads" })).toHaveStyle({ borderWidth: 1, borderRadius: 8 });
    expect(cardOf(NOURISHING)).toHaveStyle({ width: cardWidthAt(0.8), flexDirection: "row", borderWidth: 1, borderRadius: 12, borderColor: "#E2E2E2" });
    expect(photoOf(NOURISHING)).toHaveStyle({ width: 130, aspectRatio: 3 / 4, borderRadius: 0 });
    // The words take the rest of the card, padded from the photo.
    expect(wordsOf(articles.nourishing.title)).toHaveStyle({ paddingTop: 12, paddingRight: 12, paddingBottom: 12, paddingLeft: 16 });
    expect(wordsOf(articles.nourishing.title).parent).toHaveStyle({ flex: 1 });
  });

  test("the old Blog List 01 look: a card per line, the title and a See More word link on a plate over the photo's foot, under a centred heading and its line", async () => {
    await renderTile(<BlogSection01 {...fixtures.listWordsOverPhoto} />);
    expect(screen.getByRole("header", { name: "From Our Blogs" })).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText("Read what's happening")).toHaveStyle({ textAlign: "center", color: "#707070" });
    // The list fills the section's width, 24 between the lines.
    expect(cardOf(NOURISHING)).not.toHaveStyle({ width: cardWidthAt(0.7) });
    expect(cardOf(NOURISHING).parent).toHaveStyle({ gap: 24, paddingHorizontal: 16 });
    expect(photoOf(NOURISHING)).toHaveStyle({ width: "100%", aspectRatio: 4 / 3, borderRadius: 0 });
    // The plate: in from the photo's sides and up from its foot, on white, the words centred.
    const plate = wordsOf(articles.nourishing.title).parent as HostElement;
    expect(plate).toHaveStyle({ position: "absolute", left: 16, right: 16, bottom: 16, backgroundColor: "#FFFFFF" });
    expect(screen.getByText(articles.nourishing.title)).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText(articles.nourishing.title)).toHaveProp("numberOfLines", 1);
    expect(screen.queryByText("June 14, 2026")).not.toBeOnTheScreen();
    // See More: a word link, part of the card's link, not a control of its own.
    expect(screen.getAllByText("See More")).toHaveLength(2);
    expect(screen.getAllByText("See More")[0]).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getAllByText("See More")[0].parent).toHaveStyle({ backgroundColor: "transparent" });
    expect(screen.queryByRole("button", { name: "See More" })).not.toBeOnTheScreen();
  });

  test("a compact list: a small square photo at the left of each line", async () => {
    await renderTile(<BlogSection01 {...fixtures.listPhotoBeside} />);
    expect(articleCards()).toHaveLength(4);
    expect(cardOf(GLOW)).toHaveStyle({ flexDirection: "row" });
    expect(photoOf(GLOW)).toHaveStyle({ width: 96, aspectRatio: 1, borderRadius: 8 });
  });

  test("the old Blog Showcase look: one article a page over its photo, its title and Explore centred on the photo's foot, a dot each", async () => {
    const onPressArticle = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BlogSection01 {...fixtures.slideshow} onPressArticle={onPressArticle} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    const slides = screen.getByTestId("blog-section-slides");
    expect(slides).toHaveProp("pagingEnabled", true);
    // Over the photo, in the theme's onPrimary; the button the PM's colours.
    expect(screen.getByText(articles.glow.title)).toHaveStyle({ color: colors.onPrimary.light, textAlign: "center", textTransform: "uppercase" });
    expect(wordsOf(articles.glow.title).parent).toHaveStyle({ position: "absolute", bottom: 24 });
    expect(screen.getAllByText("Explore")[0]).toHaveStyle({ color: "#ffffff" });
    expect(screen.getAllByText("Explore")[0].parent).toHaveStyle({ backgroundColor: "#5b3424", alignSelf: "center" });
    expect(dots()).toHaveLength(3);
    expect(markedDot()).toBe(0);
    expect(screen.getByTestId("blog-section-current-dot", { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.onBackground.light });
    await user.press(screen.getByRole("button", { name: GLOW }));
    expect(onPressArticle).toHaveBeenCalledWith(articles.glow);
  });

  test("a swipe that lands on an article marks its dot; each page is the section's width", async () => {
    await renderTile(<BlogSection01 {...fixtures.slideshow} />);
    await fireEvent(drawnByTile()[0] as HostElement, "layout", { nativeEvent: { layout: { width: 358, height: 400 } } });
    const page = screen.getByRole("button", { name: GLOW }).parent as HostElement;
    expect(page).toHaveStyle({ width: 358, paddingHorizontal: 16 });
    await fireEvent(screen.getByTestId("blog-section-slides"), "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 716, y: 0 } } });
    expect(markedDot()).toBe(2);
  });

  // ENG-948 (2026-10-22, Head of Engineering: "up to 10 dots, sliding"): up to 12 articles drew 12 dots.
  test("12 articles give 10 dots, and the window follows the current article, its end dots smaller where more lie past them", async () => {
    await renderTile(<BlogSection01 {...fixtures.slideshow} articles={fourteenArticles} articleCount={12} />);
    await fireEvent(drawnByTile()[0] as HostElement, "layout", { nativeEvent: { layout: { width: 358, height: 400 } } });
    const sizes = () => dots().map((dot) => StyleSheet.flatten(dot.props.style).width);
    expect(dots()).toHaveLength(10);
    expect(markedDot()).toBe(0);
    expect(sizes()).toEqual([7, 7, 7, 7, 7, 7, 7, 7, 7, 4]);
    // The eighth article: the window moves on, the current dot in its middle, both ends smaller.
    await fireEvent(screen.getByTestId("blog-section-slides"), "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 7 * 358, y: 0 } } });
    expect(dots()).toHaveLength(10);
    expect(markedDot()).toBe(5);
    expect(sizes()).toEqual([4, 7, 7, 7, 7, 7, 7, 7, 7, 7]);
    // The last: the last ten, the last marked.
    await fireEvent(screen.getByTestId("blog-section-slides"), "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 11 * 358, y: 0 } } });
    expect(markedDot()).toBe(9);
    expect(sizes()).toEqual([4, 7, 7, 7, 7, 7, 7, 7, 7, 7]);
  });

  test("one article in a slideshow has no dots; the PM can turn them off", async () => {
    await renderTile(<BlogSection01 {...fixtures.slideshow} articles={[articles.glow]} />);
    expect(dots()).toHaveLength(0);
    await renderTile(<BlogSection01 {...fixtures.slideshow} showDots={false} />);
    expect(dots()).toHaveLength(0);
  });

  test("the heading and its line can go; with neither, View All stays", async () => {
    await renderTile(<BlogSection01 {...fixtures.default} showTitle={false} onPressViewAll={() => undefined} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "View All: From Our Blog" })).toBeOnTheScreen();
    await renderTile(<BlogSection01 {...fixtures.default} title="  " />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(articleCards()).toHaveLength(4);
  });

  test("an article without a photo keeps its place on the photo's ground; one without a readable date has no date", async () => {
    await renderTile(<BlogSection01 {...fixtures.missingPhotoAndDate} />);
    const noPhoto = photoOf("New Store Hours, January 8, 2026");
    expect(noPhoto.type).toBe("View");
    expect(noPhoto).toHaveStyle({ aspectRatio: 4 / 5, backgroundColor: "#F1F1F1" });
    expect(screen.getByRole("button", { name: "Behind the Scenes" })).toBeOnTheScreen();
    expect(screen.queryByText(/Invalid/)).not.toBeOnTheScreen();
  });

  test("no control sits inside another: the card is one link, its button only drawn", async () => {
    await renderTile(<BlogSection01 {...fixtures.listWordsOverPhoto} onPressViewAll={() => undefined} />);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
  });
});

describe("BlogSection01's number of articles", () => {
  test("6 of a longer list by default, the PM's number, held to 1–12 (rounded), and 6 for one that isn't a number", async () => {
    await renderTile(<BlogSection01 articles={fourteenArticles} />);
    expect(screen.getAllByRole("button")).toHaveLength(6);
    await renderTile(<BlogSection01 {...fixtures.threeOfFourteen} />);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    await renderTile(<BlogSection01 articles={fourteenArticles} articleCount={40} />);
    expect(screen.getAllByRole("button")).toHaveLength(12);
    await renderTile(<BlogSection01 articles={fourteenArticles} articleCount={0.2} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await renderTile(<BlogSection01 articles={fourteenArticles} articleCount={"lots" as unknown as number} />);
    expect(screen.getAllByRole("button")).toHaveLength(6);
  });
});

describe("BlogSection01 while loading, on an error, and with nothing to show", () => {
  test("the heading and a spinner in the brand colour, named for screen readers", async () => {
    await renderTile(<BlogSection01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "From Our Blog" })).toBeOnTheScreen();
    expect(screen.getByRole("progressbar", { name: "Loading articles" })).toHaveProp("color", colors.primary.light);
    await renderTile(<BlogSection01 {...fixtures.loading} loadingLabel="" />);
    expect(screen.getByRole("progressbar", { name: "Loading articles" })).toBeOnTheScreen();
  });

  test("the heading, a line announced to VoiceOver, and Retry, which asks the screen again", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BlogSection01 {...fixtures.error} onRetry={onRetry} />);
    expect(screen.getByRole("alert", { name: "Couldn't load articles" })).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith("Couldn't load articles");
    await user.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await renderTile(<BlogSection01 {...fixtures.error} errorLabel="Our stories didn't load" retryLabel="Try Again" onRetry={onRetry} />);
    expect(screen.getByRole("alert", { name: "Our stories didn't load" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeOnTheScreen();
  });

  test("a failed refresh keeps the cards already shown, without an error", async () => {
    await renderTile(<BlogSection01 {...fixtures.errorWithArticles} />);
    expect(articleCards()).toHaveLength(4);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("no articles, or hidden by the PM: nothing at all, so no gap", async () => {
    await renderTile(<BlogSection01 {...fixtures.noArticles} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<BlogSection01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<BlogSection01 {...fixtures.error} hide />);
    expect(drawnByTile()).toHaveLength(0);
  });
});

describe("BlogSection01 with a bad publish", () => {
  test("words in number fields, unknown choices and emptied labels draw the defaults", async () => {
    await renderTile(<BlogSection01 {...fixtures.badLiveLayerValues} onPressViewAll={() => undefined} />);
    // The row, 4 of 4 (a count that isn't a number is 6), 0.7 wide, 4:5 photos rounded 12, titles held to 3 lines.
    expect(articleCards()).toHaveLength(4);
    expect(cardOf(NOURISHING)).toHaveStyle({ width: cardWidthAt(0.7) });
    expect(cardOf(NOURISHING)).not.toHaveStyle({ flexDirection: "row" });
    expect(photoOf(NOURISHING)).toHaveStyle({ aspectRatio: 4 / 5, borderRadius: 12 });
    expect(screen.getByText(articles.nourishing.title)).toHaveProp("numberOfLines", 3);
    // A gap under its range is its least.
    expect(cardOf(NOURISHING).parent).toHaveStyle({ paddingRight: 4 });
    expect(screen.getByRole("button", { name: "View All: From Our Blog" })).toBeOnTheScreen();
    expect(screen.getAllByText("Read More")).toHaveLength(4);
    expect(drawnByTile()[0]).toHaveStyle({ marginTop: 24 });
  });
});

describe("BlogSection01's colours", () => {
  const viewAll = () => screen.getByRole("button", { name: "View All: From Our Blog" });
  const button = () => screen.getAllByText("Read More")[0];

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<BlogSection01 {...fixtures.ownColours} onPressViewAll={jest.fn()} />);
    expect(screen.getByRole("header", { name: "From Our Blog" })).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("Read what's happening")).toHaveStyle({ color: "#6C5444" });
    expect(screen.getByText("View All")).toHaveStyle({ color: colors.accent.light });
    expect(viewAll()).toHaveStyle({ borderWidth: 1, borderColor: "rgba(0,0,0,0.3)" });
    expect(cardOf(NOURISHING)).toHaveStyle({ backgroundColor: colors.background.light, borderWidth: 1, borderColor: colors.accent.light });
    expect(photoOf(NOURISHING)).toHaveStyle({ backgroundColor: "#FFF8E1" });
    expect(screen.getByText("June 14, 2026")).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText(articles.nourishing.title)).toHaveStyle({ color: "#37474F" });
    expect(button().parent).toHaveStyle({ backgroundColor: colors.accent.light });
    expect(button()).toHaveStyle({ color: colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short or too long, words, a blank, a number", async () => {
    await renderTile(<BlogSection01 {...fixtures.badColours} onPressViewAll={jest.fn()} />);
    expect(screen.getByRole("header", { name: "From Our Blog" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("Read what's happening")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText("View All")).toHaveStyle({ color: colors.onBackground.light });
    expect(viewAll()).toHaveStyle({ borderWidth: 1, borderColor: colors.onBackground.light });
    expect(cardOf(NOURISHING)).toHaveStyle({ backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E2E2" });
    expect(photoOf(NOURISHING)).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("June 14, 2026")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText(articles.nourishing.title)).toHaveStyle({ color: colors.onBackground.light });
    expect(button().parent).toHaveStyle({ backgroundColor: colors.primary.light });
    expect(button()).toHaveStyle({ color: colors.onPrimary.light });
  });

  test("a bad publish over a photo and on a plate: the theme's onPrimary over the photo, the dots' own, a white plate", async () => {
    await renderTile(<BlogSection01 {...fixtures.badColoursOverPhoto} />);
    expect(screen.getByText("May 2, 2026")).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByText(articles.glow.title)).toHaveStyle({ color: colors.onPrimary.light });
    expect(screen.getByTestId("blog-section-current-dot", { includeHiddenElements: true })).toHaveStyle({ backgroundColor: colors.onBackground.light });
    expect(dots()[1]).toHaveStyle({ backgroundColor: "#E2E2E2" });
    await renderTile(<BlogSection01 {...fixtures.badPlateColour} />);
    expect(wordsOf(articles.nourishing.title).parent).toHaveStyle({ backgroundColor: "#FFFFFF" });
  });
});
