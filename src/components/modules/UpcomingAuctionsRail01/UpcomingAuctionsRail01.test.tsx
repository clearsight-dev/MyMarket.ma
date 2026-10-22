import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent } from "@testing-library/react-native";
import { FlatList, StyleSheet, type FlatListProps } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile, type HostElement } from "@/test/renderTile";
import { FIXTURES_MADE_AT, fixtures } from "./fixtures";
import UpcomingAuctionsRail01, { type UpcomingAuctionLot } from "./index";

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

/** A lot's card: the button named for its title and its strip. */
const cardButton = (name: string) => screen.getByRole("button", { name });
/** The card's box: the card button's parent, which also holds the star. */
const cardBox = (name: string) => cardButton(name).parent as HostElement;
const photos = () => allOfType("Image");
/** The props the rail last gave its list. */
function listProps(render: ReturnType<typeof jest.spyOn>): FlatListProps<UpcomingAuctionLot> {
  return (render.mock.contexts.at(-1) as FlatList<UpcomingAuctionLot>).props;
}

describe("UpcomingAuctionsRail01", () => {
  // The clock at the fixtures' making, so "01:02:03" is the fixtures' 1 h 2 min 3 s.
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true, now: FIXTURES_MADE_AT });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });
  const user = () => userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  test("shows the heading and a card per lot: its photo, title and a strip counting down to when bidding opens", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.upcoming} />);
    expect(screen.getByRole("header", { name: "Upcoming Auctions" })).toBeOnTheScreen();
    for (const words of ["Gold Hoop Earrings", "Pearl Drop Necklace", "Emerald Cocktail Ring", "01:02:03", "02:00:00", "26:00:00"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
    expect(screen.getAllByText("Starts in")).toHaveLength(3);
    expect(screen.getAllByTestId("icon:notifications-outline")).toHaveLength(3);
    expect(photos().map((photo) => photo.props.source)).toEqual([1, 2, 3].map((place) => ({ uri: `https://cdn.example.com/lots/lot-${place}.jpg` })));
    expect(cardButton("Gold Hoop Earrings, Starts in 01:02:03")).toBeOnTheScreen();
  });

  test("moves each countdown on every second, on the card and in its name", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.upcoming} />);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByText("01:02:02")).toBeOnTheScreen();
    expect(screen.getByText("01:59:59")).toBeOnTheScreen();
    expect(cardButton("Gold Hoop Earrings, Starts in 01:02:02")).toBeOnTheScreen();
  });

  test("at zero the strip says Auction Started, and the screen hears it once for lots that open together", async () => {
    const onCountdownOver = jest.fn();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.aboutToStart} onCountdownOver={onCountdownOver} />);
    expect(screen.getAllByText("00:00:02")).toHaveLength(2);
    await act(async () => {
      jest.advanceTimersByTime(2100);
    });
    expect(screen.getAllByText("Auction Started")).toHaveLength(2);
    expect(screen.getByText("00:59:58")).toBeOnTheScreen();
    expect(onCountdownOver).toHaveBeenCalledTimes(1);
    expect(onCountdownOver).toHaveBeenCalledWith(fixtures.aboutToStart.lots[0]);
    // A new function on the next draw doesn't call it again.
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(onCountdownOver).toHaveBeenCalledTimes(1);
  });

  test("a lot that opened before the list came says Auction Started and asks for nothing; one with no time, Starting soon", async () => {
    const onCountdownOver = jest.fn();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.alreadyStarted} onCountdownOver={onCountdownOver} />);
    expect(screen.getByText("Auction Started")).toBeOnTheScreen();
    expect(cardButton("Lot 1, Auction Started")).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });
    expect(onCountdownOver).not.toHaveBeenCalled();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.noStartTime} onCountdownOver={onCountdownOver} />);
    expect(cardButton("Lot 1, Starting soon")).toBeOnTheScreen();
    expect(screen.queryByText(/\d\d:\d\d/)).not.toBeOnTheScreen();
  });

  test("each card is a button that opens its lot; the star beside it, never inside, adds or removes a favourite", async () => {
    const onPressLot = jest.fn();
    const onToggleFavorite = jest.fn();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.everything} onPressLot={onPressLot} onToggleFavorite={onToggleFavorite} />);
    const [firstLot, secondLot] = fixtures.everything.lots;
    await user().press(cardButton("Gold Hoop Earrings, Starts in 01:02:03"));
    expect(onPressLot).toHaveBeenCalledWith(firstLot);
    const saved = screen.getByRole("button", { name: "Remove from favorites: Pearl Drop Necklace" });
    expect(saved).toHaveProp("accessibilityState", { selected: true });
    // A star is Favorites, a heart the Waitlist (ENG-682): no heart on a favourite.
    expect(screen.getByTestId("icon:star")).toBeOnTheScreen();
    expect(screen.queryByTestId("icon:heart")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:heart-outline")).not.toBeOnTheScreen();
    const notSaved = screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" });
    expect(notSaved).toHaveProp("accessibilityState", { selected: false });
    expect(insideAnotherControl(notSaved)).toBe(false);
    await user().press(saved);
    expect(onToggleFavorite).toHaveBeenCalledWith(secondLot);
    expect(onPressLot).toHaveBeenCalledTimes(1);
  });

  test("View All beside the heading only with somewhere to go, named for the heading", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.upcoming} />);
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    const onPressViewAll = jest.fn();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.everything} onPressViewAll={onPressViewAll} />);
    const viewAll = screen.getByRole("button", { name: "View All: Upcoming Auctions" });
    expect(viewAll.parent).toBe(screen.getByRole("header").parent);
    await user().press(viewAll);
    expect(onPressViewAll).toHaveBeenCalledTimes(1);
  });

  test("placeholder cards under the heading while the lots are read; lots already read show instead", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.loading} />);
    expect(screen.getByRole("header", { name: "Upcoming Auctions" })).toBeOnTheScreen();
    const placeholders = screen.getByRole("progressbar", { name: "Loading upcoming auctions" });
    expect(placeholders.children).toHaveLength(3);
    expect(placeholders.children[0]).toHaveStyle({ width: 220 });
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.loadingWithLots} />);
    expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
    expect(screen.getByText("Gold Hoop Earrings")).toBeOnTheScreen();
  });

  test("renders nothing with no lots, no data, lots that aren't a list, or when hidden", async () => {
    for (const props of [fixtures.empty, fixtures.noData, fixtures.notAList, fixtures.hidden]) {
      await renderTile(<UpcomingAuctionsRail01 {...props} />);
      expect(drawnByTile()).toHaveLength(0);
    }
  });

  test("a lot with no title or photo: the fallback title on the plain photo", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.bareLot} />);
    expect(screen.getByText("Auction lot")).toBeOnTheScreen();
    expect(photos()).toHaveLength(0);
    const photoBox = cardButton("Auction lot, Starts in 02:00:00").children[0] as HostElement;
    expect(photoBox).toHaveStyle({ backgroundColor: "#F1F1F1", aspectRatio: 1 });
  });

  test("shows at most 15 lots, or the PM's number, kept to 3–15", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.twentyLots} />);
    expect(listProps(render).data).toHaveLength(15);
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.fourOfEight} />);
    expect(listProps(render).data).toHaveLength(4);
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.outOfRange} />);
    expect(listProps(render).data).toHaveLength(3);
  });

  test("draws in its default look: an ink heading and outlined View All, square cards, an accent strip, a plain brand star", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.everything} />);
    const heading = screen.getByRole("header");
    expect(heading).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 18, fontWeight: "700" });
    expect(heading.parent).toHaveStyle({ paddingTop: 26, paddingRight: 16, paddingBottom: 21, paddingLeft: 16 });
    expect(screen.getByText("View All")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14 });
    expect(screen.getByRole("button", { name: "View All: Upcoming Auctions" })).toHaveStyle({
      borderWidth: 1,
      borderColor: THEME.colors.onBackground.light,
      backgroundColor: THEME.colors.background.light,
    });
    const card = cardBox("Gold Hoop Earrings, Starts in 01:02:03");
    expect(card).toHaveStyle({
      width: 220,
      padding: 10,
      borderWidth: 1,
      borderRadius: 0,
      backgroundColor: THEME.colors.background.light,
      borderColor: THEME.colors.background.light,
    });
    expect(photos()[0].parent).toHaveStyle({ aspectRatio: 1 });
    expect(screen.getByText("Gold Hoop Earrings")).toHaveStyle({ color: THEME.colors.onBackground.light, fontSize: 14, textAlign: "center" });
    const strip = screen.getByText("01:02:03").parent as HostElement;
    expect(strip).toHaveStyle({ backgroundColor: THEME.colors.accent.light, padding: 8, marginTop: 10 });
    expect(screen.getByText("01:02:03")).toHaveStyle({ color: "#FFFFFF", fontSize: 12 });
    expect(screen.getAllByTestId("icon:notifications-outline")[0]).toHaveProp("color", "#FFFFFF");
    const star = screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" });
    expect(star).toHaveStyle({ top: 16, right: 16, width: 34, height: 34 });
    // "Plain star" (decided 2026-10-22, Head of Engineering): no circle behind it until a PM gives it a colour.
    expect(StyleSheet.flatten(star.props.style).backgroundColor).toBeUndefined();
    expect(star.parent).toBe(card);
    expect(screen.getAllByTestId("icon:star-outline")[0]).toHaveProp("color", THEME.colors.primary.light);
    // The row: 14 before the first card and after the last, scrolling with them; 14 between; 20 below.
    expect(listProps(render).contentContainerStyle).toEqual({ paddingLeft: 14, paddingRight: 14, gap: 14 });
    expect(allOfType("RCTScrollView")[0].parent).toHaveStyle({ paddingBottom: 20 });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.badColours} />);
    expect(screen.getByRole("header")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("View All")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "View All: Upcoming Auctions" })).toHaveStyle({
      borderColor: THEME.colors.onBackground.light,
      backgroundColor: THEME.colors.background.light,
    });
    expect(cardBox("Gold Hoop Earrings, Starts in 01:02:03")).toHaveStyle({
      backgroundColor: THEME.colors.background.light,
      borderColor: THEME.colors.background.light,
    });
    expect(screen.getByText("Gold Hoop Earrings")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByText("01:02:03").parent).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("01:02:03")).toHaveStyle({ color: "#FFFFFF" });
    expect(StyleSheet.flatten(screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" }).props.style).backgroundColor).toBeUndefined();
    expect(screen.getAllByTestId("icon:star-outline")[0]).toHaveProp("color", THEME.colors.primary.light);
  });

  test("the PM's fill gives the star its 34pt circle again", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.everything} favoriteBackgroundColor="colors.background" />);
    expect(screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" })).toHaveStyle({
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: THEME.colors.background.light,
    });
  });

  test("the PM can hide the heading, the View All, the bell and the stars", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.extrasHidden} />);
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
    expect(screen.queryByText("View All")).not.toBeOnTheScreen();
    expect(screen.queryByTestId("icon:notifications-outline")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /favorites/ })).not.toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  test("the PM's words replace the defaults, on the cards and in their names", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.relabelled} />);
    for (const words of ["Next Drops", "See all", "01 : 02 : 03"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getAllByText("Opens in")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "See all Next Drops" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Unsave: Pearl Drop Necklace" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save: Gold Hoop Earrings" })).toBeOnTheScreen();
    expect(cardButton("Gold Hoop Earrings, Opens in 01 : 02 : 03")).toBeOnTheScreen();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.relabelledStarts} />);
    expect(cardButton("Lot 1, Open now")).toBeOnTheScreen();
    expect(cardButton("A lot, Date to come")).toBeOnTheScreen();
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.relabelledLoading} />);
    expect(screen.getByRole("progressbar", { name: "Reading the lots" })).toBeOnTheScreen();
  });

  test("every word the PM cleared falls back to its default", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.wordsCleared} />);
    for (const words of ["Upcoming Auctions", "View All", "01:02:03", "Auction Started", "Starting soon", "Auction lot"]) {
      expect(screen.getByText(words)).toBeOnTheScreen();
    }
    expect(screen.getByRole("button", { name: "View All: Upcoming Auctions" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to favorites: Gold Hoop Earrings" })).toBeOnTheScreen();
    expect(cardButton("Gold Hoop Earrings, Starts in 01:02:03")).toBeOnTheScreen();
  });

  test("the PM's colours, icons, sizes and spacing replace the defaults", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.restyled} />);
    const heading = screen.getByRole("header");
    expect(heading).toHaveStyle({ color: "#222222" });
    expect(heading.parent).toHaveStyle({ paddingTop: 8, paddingBottom: 8, paddingLeft: 16 });
    expect(screen.getByText("View All")).toHaveStyle({ color: "#333333" });
    expect(screen.getByRole("button", { name: "View All: Upcoming Auctions" })).toHaveStyle({ borderColor: "#444444", backgroundColor: "#EEEEEE" });
    expect(cardBox("Gold Hoop Earrings, Starts in 01:02:03")).toHaveStyle({ width: 180, borderRadius: 8, backgroundColor: "#FAFAFA", borderColor: "#D6D4D4" });
    expect(screen.getByText("Gold Hoop Earrings")).toHaveStyle({ color: "#555555" });
    expect(screen.getByText("01:02:03").parent).toHaveStyle({ backgroundColor: "#A17266" });
    expect(screen.getByText("01:02:03")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getAllByTestId("icon:alarm-outline")[0]).toHaveProp("color", "#FFF8E1");
    expect(screen.getByTestId("icon:bookmark")).toHaveProp("color", "#E91E63");
    expect(screen.getAllByTestId("icon:bookmark-outline")).toHaveLength(2);
    expect(listProps(render).contentContainerStyle).toEqual({ paddingLeft: 20, paddingRight: 14, gap: 8 });
    expect(allOfType("RCTScrollView")[0].parent).toHaveStyle({ paddingBottom: 4 });
  });

  test("a bad publish still renders: sizes, gap and corners kept in range, spacing side by side, icons and switches default", async () => {
    const render = jest.spyOn(FlatList.prototype, "render");
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.badLiveLayerValues} />);
    expect(cardBox("Gold Hoop Earrings, Starts in 01:02:03")).toHaveStyle({ width: 220, borderRadius: 16 });
    expect(listProps(render).data).toHaveLength(3);
    expect(listProps(render).contentContainerStyle).toEqual({ paddingLeft: 14, paddingRight: 14, gap: 4 });
    expect(screen.getAllByTestId("icon:notifications-outline")).toHaveLength(3);
    expect(screen.getAllByTestId("icon:star-outline")).toHaveLength(3);
    expect(screen.getByRole("header").parent).toHaveStyle({ paddingTop: 26, paddingLeft: 16, marginBottom: 6 });
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.outOfRange} />);
    expect(cardBox("Lot 1, Starts in 01:00:00")).toHaveStyle({ width: 280 });
  });

  test("lots that aren't lots are skipped, the same lot once, and a bad lot still draws: the fallback title, no time, no NaN", async () => {
    await renderTile(<UpcomingAuctionsRail01 {...fixtures.badLots} />);
    expect(cardButton("Auction lot, Starting soon")).toBeOnTheScreen();
    expect(screen.queryByText("The same lot again")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add to favorites: Auction lot" })).toHaveProp("accessibilityState", { selected: false });
    expect(photos()).toHaveLength(0);
    expect(screen.queryByText(/NaN|undefined|object/)).not.toBeOnTheScreen();
  });
});
