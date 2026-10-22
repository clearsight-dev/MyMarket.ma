import { Dimensions, type RefreshControlProps } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { articles, blogs, fixtures } from "./fixtures";
import BlogsList01 from "./index";

const { colors } = THEME;

afterEach(() => {
  jest.restoreAllMocks();
});

/** A card is a share of the window's width. */
const cardWidthAt = (share: number) => Math.round(Dimensions.get("window").width * share);

/** An article's card (its link), found by its screen-reader name: the title, then the day. */
const cardOf = (name: string) => screen.getByRole("button", { name });
/** The photo of a card: its first child. */
const photoOf = (name: string) => cardOf(name).children[0] as HostElement;
/** The article cards on screen (each named by its title and day). */
const articleCards = () => screen.queryAllByRole("button", { name: /, \w+ \d{1,2}, \d{4}$/ });
/** Each blog's name, in order. */
const blogNames = () => screen.queryAllByRole("header").map((heading) => heading.props.children);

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
/** The page's scroller: the first scroll view (each blog's row is another, inside it). */
const scroller = () => allOfType("RCTScrollView")[0];
const pullToRefresh = () => scroller().props.refreshControl as ReactElement<RefreshControlProps> | undefined;

const FALL_EDIT = "The Fall Edit: Layers, Soft Knits and Boots, October 1, 2026";
const DENIM = "Denim, Three Ways, September 20, 2026";

describe("BlogsList01", () => {
  test("each blog's name, then its newest articles in a sideways row of tall cards, the date and title under a rounded photo", async () => {
    await renderTile(<BlogsList01 {...fixtures.default} />);
    expect(blogNames()).toEqual(["Journal", "Lookbook", "Care Guides"]);
    expect(screen.getByRole("header", { name: "Journal" })).toHaveStyle({ fontSize: 17.5, fontWeight: "600", color: colors.onBackground.light });
    expect(articleCards()).toHaveLength(6);
    // 0.7 of the screen, no border, square corners, on white, the gap after each but the last.
    expect(cardOf(FALL_EDIT)).toHaveStyle({ width: cardWidthAt(0.7), borderWidth: 0, borderRadius: 0, backgroundColor: "#FFFFFF" });
    expect(cardOf(FALL_EDIT).parent).toHaveStyle({ paddingRight: 12 });
    expect(cardOf("Summer Notes, July 3, 2026").parent).not.toHaveStyle({ paddingRight: 12 });
    // A 4:5 photo, rounded 12, the article's own.
    expect(photoOf(FALL_EDIT)).toHaveStyle({ width: "100%", aspectRatio: 4 / 5, borderRadius: 12, backgroundColor: "#F1F1F1" });
    expect(photoOf(FALL_EDIT)).toHaveProp("source", { uri: articles.fallEdit.image?.url });
    // The day, grey, over the title; no first words on a row's card.
    expect(screen.getByText("October 1, 2026")).toHaveStyle({ color: "#707070", fontSize: 13 });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ color: colors.onBackground.light, fontSize: 16 });
    expect(screen.getByText(articles.fallEdit.title)).toHaveProp("numberOfLines", 2);
    expect(screen.getByText(articles.fallEdit.title).parent).toHaveStyle({ paddingTop: 10, gap: 6 });
    // 24 above each blog; no See All without somewhere for it to go.
    expect(screen.getByRole("header", { name: "Journal" }).parent?.parent).toHaveStyle({ paddingTop: 24 });
    expect(screen.queryByText("See All")).not.toBeOnTheScreen();
  });

  test("a tap on a card reports its article, for the screen to open", async () => {
    const onPressArticle = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BlogsList01 {...fixtures.default} onPressArticle={onPressArticle} />);
    await user.press(cardOf(DENIM));
    expect(onPressArticle).toHaveBeenCalledWith(articles.denim);
  });

  test("See All at each blog's name's right, named for its blog, reports that blog", async () => {
    const onPressBlog = jest.fn();
    const user = userEvent.setup();
    await renderTile(<BlogsList01 {...fixtures.default} onPressBlog={onPressBlog} />);
    expect(screen.getAllByText("See All")).toHaveLength(3);
    const lookbookSeeAll = screen.getByRole("button", { name: "See All: Lookbook" });
    expect(lookbookSeeAll).toHaveStyle({ marginLeft: "auto", borderWidth: 0, borderRadius: 0 });
    await user.press(lookbookSeeAll);
    expect(onPressBlog).toHaveBeenCalledWith(blogs.lookbook);
  });

  test("See All turned off, or its words emptied: none, or the default words", async () => {
    await renderTile(<BlogsList01 {...fixtures.default} onPressBlog={jest.fn()} showViewAll={false} />);
    expect(screen.queryByText("See All")).not.toBeOnTheScreen();
    await renderTile(<BlogsList01 {...fixtures.default} onPressBlog={jest.fn()} viewAllLabel="All Posts" />);
    expect(screen.getByRole("button", { name: "All Posts: Journal" })).toBeOnTheScreen();
  });

  test("framed square cards, centred words, an outlined rounded See All", async () => {
    await renderTile(<BlogsList01 {...fixtures.framedCards} onPressBlog={jest.fn()} />);
    expect(cardOf(FALL_EDIT)).toHaveStyle({ width: cardWidthAt(0.55), borderWidth: 1, borderRadius: 12, borderColor: "#E2E2E2" });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ aspectRatio: 1, borderRadius: 0 });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ textAlign: "center" });
    expect(screen.getByRole("header", { name: "Journal" })).toHaveStyle({ textTransform: "uppercase", letterSpacing: 1 });
    expect(screen.getByRole("button", { name: "See All: Journal" })).toHaveStyle({ borderWidth: 1, borderRadius: 8, borderColor: colors.onBackground.light });
  });

  test("a blog without a post is left out; with none, nothing is drawn", async () => {
    await renderTile(<BlogsList01 {...fixtures.withAnEmptyBlog} />);
    expect(blogNames()).toEqual(["Journal"]);
    await renderTile(<BlogsList01 {...fixtures.noBlogs} />);
    expect(blogNames()).toEqual([]);
    expect(articleCards()).toHaveLength(0);
  });

  test("hidden while the screen shows its own message: nothing at all", async () => {
    await renderTile(<BlogsList01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("at most the articles asked for a blog", async () => {
    await renderTile(<BlogsList01 {...fixtures.threeOfFourteen} />);
    expect(articleCards()).toHaveLength(3);
    expect(screen.getByText("Journal Entry No. 3")).toBeOnTheScreen();
    expect(screen.queryByText("Journal Entry No. 4")).not.toBeOnTheScreen();
  });

  test("an article without a photo keeps the photo's place; one without a readable date leaves the date out", async () => {
    await renderTile(<BlogsList01 {...fixtures.missingPhotoAndDate} />);
    expect(photoOf("New Store Hours, January 8, 2026")).toHaveStyle({ aspectRatio: 4 / 5, backgroundColor: "#F1F1F1" });
    expect(photoOf("New Store Hours, January 8, 2026").type).toBe("View");
    expect(cardOf("Behind the Scenes")).toBeOnTheScreen();
    expect(screen.queryByText(/not a date|Invalid Date/)).not.toBeOnTheScreen();
  });

  test("pull to refresh only when the screen can read again, its spinner as the screen says", async () => {
    await renderTile(<BlogsList01 {...fixtures.default} />);
    expect(pullToRefresh()).toBeUndefined();
    const onRefresh = jest.fn();
    await renderTile(<BlogsList01 {...fixtures.default} onRefresh={onRefresh} refreshing />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    pullToRefresh()?.props.onRefresh?.();
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test("room under the last blog for the phone's navigation bar", async () => {
    await renderTile(<BlogsList01 {...fixtures.default} bottomInset={34} />);
    expect(scroller().props.contentContainerStyle).toMatchObject({ paddingBottom: 34 });
  });

  test("a bad publish draws the defaults: 0.7 cards, 4:5 photos, See All's words; numbers out of range at their nearest bound", async () => {
    await renderTile(<BlogsList01 {...fixtures.badLiveLayerValues} onPressBlog={jest.fn()} />);
    expect(articleCards()).toHaveLength(5);
    expect(cardOf(FALL_EDIT)).toHaveStyle({ width: cardWidthAt(0.7) });
    expect(cardOf(FALL_EDIT).parent).toHaveStyle({ paddingRight: 4 });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ aspectRatio: 4 / 5, borderRadius: 12 });
    // "7" title lines is the most, 3.
    expect(screen.getByText(articles.fallEdit.title)).toHaveProp("numberOfLines", 3);
    expect(screen.getByText(articles.fallEdit.title).parent).toHaveStyle({ gap: 6 });
    expect(screen.getByRole("header", { name: "Journal" })).not.toHaveStyle({ textAlign: "center" });
    expect(screen.getByRole("button", { name: "See All: Journal" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Journal" }).parent?.parent).toHaveStyle({ paddingTop: 24 });
    expect(scroller().props.contentContainerStyle).toMatchObject({ paddingBottom: 200 });
  });
});

describe("BlogsList01's colours", () => {
  const seeAll = () => screen.getByRole("button", { name: "See All: Journal" });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<BlogsList01 {...fixtures.ownColours} onPressBlog={jest.fn()} />);
    expect(screen.getByRole("header", { name: "Journal" })).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("See All")).toHaveStyle({ color: colors.accent.light });
    expect(seeAll()).toHaveStyle({ borderColor: "#6C5444" });
    expect(cardOf(FALL_EDIT)).toHaveStyle({ backgroundColor: colors.background.light, borderColor: "rgba(0,0,0,0.3)" });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ backgroundColor: "#FFF8E1" });
    expect(screen.getByText("October 1, 2026")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ color: "#37474F" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<BlogsList01 {...fixtures.badColours} onPressBlog={jest.fn()} />);
    expect(screen.getByRole("header", { name: "Journal" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("See All")).toHaveStyle({ color: colors.onBackground.light });
    expect(seeAll()).toHaveStyle({ borderWidth: 1, borderColor: colors.onBackground.light });
    expect(cardOf(FALL_EDIT)).toHaveStyle({ backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E2E2" });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("October 1, 2026")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ color: colors.onBackground.light });
  });
});
