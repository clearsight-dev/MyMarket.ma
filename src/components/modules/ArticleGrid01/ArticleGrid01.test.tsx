import type { RefreshControlProps } from "react-native";
import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, spinners, waitForFrame, type HostElement } from "@/test/renderTile";
import { articles, fixtures } from "./fixtures";
import ArticleGrid01 from "./index";

const { colors } = THEME;

afterEach(() => {
  jest.restoreAllMocks();
});

/** An article's card (its link), found by its screen-reader name: the title, then the day. */
const cardOf = (name: string) => screen.getByRole("button", { name });
/** The photo of a card: its first child. */
const photoOf = (name: string) => cardOf(name).children[0] as HostElement;
/** The cell a card sits in: its padding makes the grid's edges and gaps. */
const cellOf = (name: string) => cardOf(name).parent as HostElement;
/** The article cards on screen, in order. */
const cardNames = () => screen.queryAllByRole("button").map((card) => card.props.accessibilityLabel);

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
const scroller = () => allOfType("RCTScrollView")[0];
const pullToRefresh = () => scroller().props.refreshControl as ReactElement<RefreshControlProps> | undefined;

/** Scrolls the grid as a shopper's finger does, to `y` points from the top. */
async function scrollTo(y: number) {
  await fireEvent.scroll(scroller(), {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 400, height: 3000 },
      layoutMeasurement: { width: 400, height: 900 },
    },
  });
  await waitForFrame();
}

const FALL_EDIT = "The Fall Edit: Layers, Soft Knits and Boots, October 1, 2026";
const LINEN = "How to Care for Linen, September 12, 2026";
const SUMMER = "Summer Notes, July 3, 2026";
const DENIM = "Denim, Three Ways, June 20, 2026";

describe("ArticleGrid01", () => {
  test("one wide card a line, newest first: a 3:2 photo, the day, the title and the first two lines of its words", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.default} />);
    expect(cardNames()).toEqual([FALL_EDIT, LINEN, SUMMER, DENIM]);
    // 16 from the screen's edges, 24 under each row, 16 above the first.
    expect(cellOf(FALL_EDIT)).toHaveStyle({ paddingLeft: 16, paddingRight: 16, paddingTop: 16, paddingBottom: 24 });
    expect(cellOf(LINEN)).toHaveStyle({ paddingLeft: 16, paddingRight: 16, paddingTop: 0, paddingBottom: 24 });
    expect(cardOf(FALL_EDIT)).toHaveStyle({ borderWidth: 0, borderRadius: 0, backgroundColor: "#FFFFFF" });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ width: "100%", aspectRatio: 3 / 2, borderRadius: 12, backgroundColor: "#F1F1F1" });
    expect(photoOf(FALL_EDIT)).toHaveProp("source", { uri: articles.fallEdit.image?.url });
    expect(screen.getByText("October 1, 2026")).toHaveStyle({ color: "#707070", fontSize: 13 });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ color: colors.onBackground.light, fontSize: 16 });
    expect(screen.getByText(articles.fallEdit.title)).toHaveProp("numberOfLines", 2);
    // The excerpt the merchant wrote, on one line of words however it was typed; else the article's words.
    const excerpt = screen.getByText(articles.fallEdit.excerpt ?? "");
    expect(excerpt).toHaveStyle({ color: "#707070", fontSize: 14 });
    expect(excerpt).toHaveProp("numberOfLines", 2);
    expect(screen.getByText("Wash it cold, dry it flat, and let the creases be.")).toBeOnTheScreen();
    expect(screen.getByText(articles.summer.content)).toBeOnTheScreen();
    expect(excerpt.parent).toHaveStyle({ paddingTop: 10, gap: 6 });
  });

  test("a tap on a card reports its article, for the screen to open", async () => {
    const onPressArticle = jest.fn();
    const user = userEvent.setup();
    await renderTile(<ArticleGrid01 {...fixtures.default} onPressArticle={onPressArticle} />);
    await user.press(cardOf(LINEN));
    expect(onPressArticle).toHaveBeenCalledWith(articles.linen);
    expect(onPressArticle).toHaveBeenCalledTimes(1);
  });

  test("two a row: the same width each, 12 between them; tall photos, centred words, no first words", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.twoPerRow} />);
    expect(cellOf(FALL_EDIT)).toHaveStyle({ paddingLeft: 16, paddingRight: 6, paddingTop: 16 });
    expect(cellOf(LINEN)).toHaveStyle({ paddingLeft: 6, paddingRight: 16, paddingTop: 16 });
    // The second row has no margin above it.
    expect(cellOf(SUMMER)).toHaveStyle({ paddingLeft: 16, paddingRight: 6, paddingTop: 0 });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ aspectRatio: 4 / 5 });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ textAlign: "center" });
    expect(screen.getByText(articles.fallEdit.title)).toHaveProp("numberOfLines", 3);
    expect(screen.queryByText(articles.fallEdit.excerpt ?? "")).not.toBeOnTheScreen();
  });

  test("framed cards: a border, rounded corners, the words inside the frame", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.framedCards} />);
    expect(cardOf(FALL_EDIT)).toHaveStyle({ borderWidth: 1, borderRadius: 16, borderColor: "#E2E2E2" });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ borderRadius: 0 });
    expect(screen.getByText(articles.fallEdit.title).parent).toHaveStyle({ paddingTop: 12, paddingRight: 16, paddingBottom: 16, paddingLeft: 16 });
  });

  test("the next page as the shopper nears the end, with a spinner under the last row while it reads", async () => {
    const onEndReached = jest.fn();
    await renderTile(<ArticleGrid01 {...fixtures.default} onEndReached={onEndReached} />);
    expect(spinners()).toHaveLength(0);
    await scrollTo(1700);
    expect(onEndReached).toHaveBeenCalled();
    await renderTile(<ArticleGrid01 {...fixtures.loadingMore} />);
    expect(screen.getByRole("progressbar", { name: "Loading more articles" })).toHaveStyle({ paddingVertical: 16 });
    expect(cardNames()).toHaveLength(4);
  });

  test("pull to refresh only when the screen can read again, its spinner as the screen says", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.default} />);
    expect(pullToRefresh()).toBeUndefined();
    const onRefresh = jest.fn();
    await renderTile(<ArticleGrid01 {...fixtures.default} onRefresh={onRefresh} refreshing />);
    expect(pullToRefresh()?.props.refreshing).toBe(true);
    pullToRefresh()?.props.onRefresh?.();
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test("hidden while the screen shows its own message: nothing at all; no articles: no cards", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.hidden} />);
    expect(drawnByTile()).toHaveLength(0);
    await renderTile(<ArticleGrid01 {...fixtures.noArticles} />);
    expect(cardNames()).toEqual([]);
  });

  test("an article without a photo keeps the photo's place; one without a readable date or words leaves them out", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.missingPhotoAndDate} />);
    expect(photoOf("New Store Hours, January 8, 2026")).toHaveStyle({ aspectRatio: 3 / 2, backgroundColor: "#F1F1F1" });
    expect(photoOf("New Store Hours, January 8, 2026").type).toBe("View");
    expect(cardOf("Behind the Scenes")).toBeOnTheScreen();
    // Its words: the title alone.
    expect(screen.getByText("Behind the Scenes").parent?.children).toHaveLength(1);
  });

  test("room under the last row for the phone's navigation bar", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.default} bottomInset={34} />);
    expect(scroller().props.contentContainerStyle).toMatchObject({ paddingBottom: 34 });
  });

  test("a bad publish draws the defaults: one a line, 3:2 photos, two lines of words, the spinner's name, at most 200 under the grid", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.badLiveLayerValues} />);
    expect(cellOf(FALL_EDIT)).toHaveStyle({ paddingLeft: 16, paddingRight: 16, paddingTop: 16 });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ aspectRatio: 3 / 2, borderRadius: 12 });
    expect(screen.getByText(articles.fallEdit.excerpt ?? "")).toHaveProp("numberOfLines", 2);
    expect(screen.getByText(articles.fallEdit.title).parent).toHaveStyle({ gap: 0 });
    expect(screen.getByRole("progressbar", { name: "Loading more articles" })).toBeOnTheScreen();
    expect(scroller().props.contentContainerStyle).toMatchObject({ paddingBottom: 200 });
  });
});

describe("ArticleGrid01's colours", () => {
  const excerpt = () => screen.getByText(articles.fallEdit.excerpt ?? "");

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.ownColours} />);
    expect(cardOf(FALL_EDIT)).toHaveStyle({ backgroundColor: colors.primary.light, borderWidth: 1, borderColor: colors.accent.light });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ backgroundColor: "#FFF8E1" });
    expect(screen.getByText("October 1, 2026")).toHaveStyle({ color: "rgba(255,255,255,0.7)" });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ color: colors.onPrimary.light });
    expect(excerpt()).toHaveStyle({ color: "#EEEEEE" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a blank, a number", async () => {
    await renderTile(<ArticleGrid01 {...fixtures.badColours} />);
    expect(cardOf(FALL_EDIT)).toHaveStyle({ backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E2E2" });
    expect(photoOf(FALL_EDIT)).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByText("October 1, 2026")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText(articles.fallEdit.title)).toHaveStyle({ color: colors.onBackground.light });
    expect(excerpt()).toHaveStyle({ color: "#707070" });
  });
});
