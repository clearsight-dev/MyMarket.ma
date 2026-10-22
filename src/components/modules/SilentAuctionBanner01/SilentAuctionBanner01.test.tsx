import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile, type HostElement } from "@/test/renderTile";
import { FIXTURES_MADE_AT, fixtures } from "./fixtures";
import SilentAuctionBanner01 from "./index";

/** What the open round's summary says: its lots, the lowest opening bid and the nudge. */
const OPEN_SUMMARY = "8 lots  •  bids from $10.00  •  tap and make one yours";
/** What a screen reader says for the open round's card: the title, then everything else it shows. */
const OPEN_CARD = "Silent auction: Fall Jewel Auction, LIVE, 8 lots, bids from $10.00, tap and make one yours";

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

/** The card: the one element screen readers read, a button or a picture. */
const card = () => allOfType("View").find((view) => view.props.accessible === true) as HostElement;
/** The box a word sits in: the tag, the pill. */
const boxOf = (words: string) => screen.getByText(words).parent as HostElement;
/** The lots' photos at the card's foot, in the order drawn (the round's picture is the other). */
const lotPhotos = () => allOfType("Image").filter((image) => String(image.props.source?.uri).includes("/lots/"));
const lotPhotoUris = () => lotPhotos().map((photo) => photo.props.source.uri as string);
const lotPhoto = (place: number) => `https://cdn.example.com/lots/lot-${place}.jpg`;

describe("SilentAuctionBanner01, a round with bidding open", () => {
  test("shows the round: LIVE, its title, its summary, its picture and the first three lots' photos, then +5", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.active} />);
    for (const words of ["LIVE", "Fall Jewel Auction", OPEN_SUMMARY]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId("icon:radio-outline")).toBeOnTheScreen();
    // The start notice's picture first.
    expect(allOfType("Image")[0]).toHaveProp("source", { uri: "https://cdn.example.com/rounds/fall-start.jpg" });
    // The first lot drawn last: on top, at the right.
    expect(lotPhotoUris()).toEqual([lotPhoto(3), lotPhoto(2), lotPhoto(1)]);
    expect(screen.queryByText("+5")).not.toBeOnTheScreen();
    expect(screen.getByText("+5", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  test("is one button, named for everything it shows, whose Bid Now pill opens the round's lots", async () => {
    const onPress = jest.fn();
    const user = userEvent.setup();
    await renderTile(<SilentAuctionBanner01 {...fixtures.activeWithPress} onPress={onPress} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: OPEN_CARD })).toBeOnTheScreen();
    await user.press(screen.getByText("Bid Now"));
    await user.press(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  test("with nowhere to go it is a picture screen readers read as one: no button, no pill", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.active} />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    expect(screen.queryByText("Bid Now")).not.toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", OPEN_CARD);
    expect(card()).not.toHaveProp("accessibilityRole");
    // The photos still sit at the foot.
    expect(lotPhotos()).toHaveLength(3);
  });

  test("renders nothing while the rounds are read, with no round running, when hidden, and for a value that isn't a round", async () => {
    for (const props of [fixtures.loading, fixtures.noRound, fixtures.hidden, fixtures.notARound]) {
      await renderTile(<SilentAuctionBanner01 {...props} />);
      expect(drawnByTile()).toHaveLength(0);
    }
  });

  test("the title comes from the round's notice, then its start notice, then its name, then the fallback", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.startNoticeOnly} />);
    expect(screen.getByText("Fall Jewels Start Soon")).toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.nameOnly} />);
    expect(screen.getByText("Fall Jewels")).toBeOnTheScreen();
    // Neither notice has a picture: the card's plain colour.
    expect(allOfType("Image").filter((image) => !lotPhotos().includes(image))).toHaveLength(0);
    await renderTile(<SilentAuctionBanner01 {...fixtures.bareRound} />);
    expect(screen.getByText("Silent Auction")).toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
    expect(card()).toHaveStyle({ backgroundColor: "#F1F1F1" });
    // No lots and no bids: the nudge alone.
    expect(card()).toHaveProp("accessibilityLabel", "Silent auction: Silent Auction, LIVE, tap and make one yours");
  });

  test("one lot says 1 lot; unpriced lots have no bids part; lots without photos have no circles", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.oneLot} />);
    expect(screen.getByText("1 lot  •  bids from $15.00  •  tap and make one yours")).toBeOnTheScreen();
    expect(lotPhotos()).toHaveLength(1);
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).not.toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.unpricedLots} />);
    expect(screen.getByText("3 lots  •  tap and make one yours")).toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.noLotPhotos} />);
    expect(lotPhotos()).toHaveLength(0);
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).not.toBeOnTheScreen();
  });

  test("no +N when every lot's photo fits, and the bids in the currency the screen passes", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.allPhotosFit} />);
    expect(lotPhotoUris()).toEqual([lotPhoto(2), lotPhoto(1)]);
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).not.toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.euros} />);
    expect(screen.getByText("8 lots  •  bids from €10.00  •  tap and make one yours")).toBeOnTheScreen();
  });

  test("draws in its default look: a brand-colour tag, page-colour words and pill, ringed photos, inset 14", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.activeWithPress} />);
    expect(boxOf("LIVE")).toHaveStyle({ backgroundColor: THEME.colors.primary.light, borderRadius: 10, position: "absolute", top: 10, left: 10 });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 11, letterSpacing: 1.5 });
    expect(screen.getByTestId("icon:radio-outline")).toHaveProp("color", THEME.colors.background.light);
    expect(screen.getByText("Fall Jewel Auction")).toHaveStyle({ color: THEME.colors.background.light, fontSize: 23, fontWeight: "700", letterSpacing: 1 });
    expect(screen.getByText(OPEN_SUMMARY)).toHaveStyle({ color: THEME.colors.background.light, fontSize: 12 });
    expect(screen.getByText("Bid Now")).toHaveStyle({ color: THEME.colors.primary.light, fontSize: 15 });
    expect(boxOf("Bid Now")).toHaveStyle({ height: 36, borderRadius: 999, backgroundColor: THEME.colors.background.light });
    expect(card()).toHaveStyle({ borderRadius: 12, aspectRatio: 0.9 });
    expect(card().parent).toHaveStyle({ paddingTop: 14, paddingRight: 14, paddingBottom: 14, paddingLeft: 14 });
    // Each photo in a ring, in a page-colour circle; each after the first overlapping the one before.
    const [first, second] = lotPhotos();
    expect(first.parent).toHaveStyle({ borderColor: THEME.colors.primary.light, borderWidth: 1 });
    expect(first.parent?.parent).toHaveStyle({ width: 36, height: 36, backgroundColor: THEME.colors.background.light });
    expect(second.parent?.parent).toHaveStyle({ marginLeft: -6 });
    expect(screen.getByText("+5", { includeHiddenElements: true }).parent).toHaveStyle({ backgroundColor: THEME.colors.primary.light, marginLeft: -6 });
    // Beside the pill, in its row.
    expect(first.parent?.parent?.parent?.parent).toBe(boxOf("Bid Now").parent);
  });

  test("the PM can turn off the summary, the pill and the photos", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.extrasHidden} />);
    expect(screen.getByText("Fall Jewel Auction")).toBeOnTheScreen();
    expect(screen.queryByText(OPEN_SUMMARY)).not.toBeOnTheScreen();
    expect(screen.queryByText("Bid Now")).not.toBeOnTheScreen();
    expect(lotPhotos()).toHaveLength(0);
    expect(screen.getByRole("button")).toHaveProp("accessibilityLabel", "Silent auction: Fall Jewel Auction, LIVE");
  });

  test("the PM's words replace the defaults, on the card and in its name", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.relabelledOpen} />);
    for (const words of ["OPEN", "Place a Bid", "8 lots  •  bids from $10.00  •  bid before it closes"]) expect(screen.getByText(words)).toBeOnTheScreen();
  });

  test("every word the PM cleared falls back to its default; a cleared nudge is none", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.wordsCleared} />);
    for (const words of ["LIVE", "Bid Now", "Silent Auction", "8 lots  •  bids from $10.00"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByRole("button")).toHaveProp("accessibilityLabel", "Silent auction: Silent Auction, LIVE, 8 lots, bids from $10.00");
  });

  test("the PM's colours, icon, corners and shape replace the defaults", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.restyled} />);
    expect(boxOf("LIVE")).toHaveStyle({ backgroundColor: "#fb4f4f" });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: "#FFF8E1" });
    expect(screen.getByTestId("icon:flash")).toHaveProp("color", "#FFF8E1");
    expect(screen.getByText("Fall Jewel Auction")).toHaveStyle({ color: "#FAFAFA" });
    expect(screen.getByText("Bid Now")).toHaveStyle({ color: "#FAFAFA" });
    expect(boxOf("Bid Now")).toHaveStyle({ backgroundColor: "#111111" });
    expect(lotPhotos()[0].parent).toHaveStyle({ borderColor: "#FFD700" });
    expect(card()).toHaveStyle({ borderRadius: 4, aspectRatio: 1.2 });
  });

  test("the PM's colours can be the theme's: the six names", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.themeColours} />);
    expect(boxOf("LIVE")).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: THEME.colors.onAccent.light });
    expect(screen.getByText("Fall Jewel Auction")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(boxOf("Bid Now")).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("Bid Now")).toHaveStyle({ color: THEME.colors.onPrimary.light });
    expect(lotPhotos()[0].parent).toHaveStyle({ borderColor: THEME.colors.accent.light });
    expect(screen.getByText("+5", { includeHiddenElements: true })).toHaveStyle({ color: THEME.colors.onAccent.light });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.badColours} />);
    expect(boxOf("LIVE")).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByText("LIVE")).toHaveStyle({ color: THEME.colors.background.light });
    expect(screen.getByTestId("icon:radio-outline")).toHaveProp("color", THEME.colors.background.light);
    expect(screen.getByText("Fall Jewel Auction")).toHaveStyle({ color: THEME.colors.background.light });
    expect(boxOf("Bid Now")).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("Bid Now")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(lotPhotos()[0].parent).toHaveStyle({ borderColor: THEME.colors.primary.light });
    expect(screen.getByText("+5", { includeHiddenElements: true })).toHaveStyle({ color: THEME.colors.background.light });
    await renderTile(<SilentAuctionBanner01 {...fixtures.badUpcomingColour} />);
    expect(boxOf("UPCOMING")).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
  });

  test("the \"+N\" takes the PM's colour on its circle; by default the page colour (§6.2 rule 17)", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.activeWithPress} {...fixtures.ownTextColors} />);
    expect(screen.getByText("+5", { includeHiddenElements: true })).toHaveStyle({ color: "#101010" });
    await renderTile(<SilentAuctionBanner01 {...fixtures.activeWithPress} />);
    expect(screen.getByText("+5", { includeHiddenElements: true })).toHaveStyle({ color: THEME.colors.background.light });
  });

  test("the PM's photo count, kept to 1–5", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.twoPhotos} />);
    expect(lotPhotoUris()).toEqual([lotPhoto(2), lotPhoto(1)]);
    expect(screen.getByText("+6", { includeHiddenElements: true })).toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.photosOutOfRange} />);
    expect(lotPhotos()).toHaveLength(5);
    expect(screen.getByText("+3", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  test("a bad publish still renders: corners, shape, photo count, icon and spacing fall back; words aren't switches", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.badLiveLayerValues} />);
    expect(card()).toHaveStyle({ borderRadius: 12, aspectRatio: 0.9 });
    expect(lotPhotos()).toHaveLength(3);
    expect(screen.getByText(OPEN_SUMMARY)).toBeOnTheScreen();
    expect(screen.getByTestId("icon:radio-outline")).toBeOnTheScreen();
    expect(card().parent).toHaveStyle({ paddingTop: 14, paddingLeft: 14, marginBottom: 6 });
    await renderTile(<SilentAuctionBanner01 {...fixtures.outOfRange} />);
    expect(card()).toHaveStyle({ borderRadius: 24, aspectRatio: 1.6 });
  });

  test("a round whose fields aren't the right shape still draws: the fallback title, LIVE, its lots and no NaN", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.badRoundFields} />);
    expect(screen.getByText("Silent Auction")).toBeOnTheScreen();
    expect(screen.getByText("LIVE")).toBeOnTheScreen();
    expect(screen.getByText("2 lots  •  tap and make one yours")).toBeOnTheScreen();
    expect(allOfType("Image")).toHaveLength(0);
    expect(screen.queryByText(/NaN|undefined|object/)).not.toBeOnTheScreen();
  });
});

describe("SilentAuctionBanner01, a scheduled round", () => {
  // The clock at the fixtures' making, so "tomorrow" is the fixtures' tomorrow.
  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true, now: FIXTURES_MADE_AT });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  test("UPCOMING, a Pre Shop pill, and the start in place of the nudge: tomorrow", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.scheduledTomorrow} />);
    for (const words of ["UPCOMING", "Pre Shop", "8 lots  •  bids from $10.00  •  Tomorrow at 7:00 PM"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId("icon:time-outline")).toBeOnTheScreen();
    expect(boxOf("UPCOMING")).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(screen.getByRole("button")).toHaveProp(
      "accessibilityLabel",
      "Silent auction: Fall Jewel Auction, UPCOMING, 8 lots, bids from $10.00, Tomorrow at 7:00 PM",
    );
  });

  test("today the time alone, a morning start in AM, a later start with its date", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.scheduledToday} />);
    expect(screen.getByText("8 lots  •  bids from $10.00  •  7:00 PM")).toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.scheduledTomorrowMorning} />);
    expect(screen.getByText("8 lots  •  bids from $10.00  •  Tomorrow at 9:05 AM")).toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.scheduledLater} />);
    const start = new Date(fixtures.scheduledLater.round.startsAt);
    const weekday = "Sun Mon Tue Wed Thu Fri Sat".split(" ")[start.getDay()];
    const month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[start.getMonth()];
    expect(screen.getByText(`8 lots  •  bids from $10.00  •  Starts ${weekday}, ${month} ${start.getDate()} at 7:30 PM`)).toBeOnTheScreen();
  });

  test("a scheduled round with no start time ends its summary at the bids", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.scheduledNoStart} />);
    expect(screen.getByText("8 lots  •  bids from $10.00")).toBeOnTheScreen();
    expect(screen.getByText("UPCOMING")).toBeOnTheScreen();
  });

  test("the PM's words, times and date names replace the defaults", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.relabelled} />);
    for (const words of ["SOON", "Preview", "8 pieces | from $10.00 | Opens tomorrow, 7:00 pm"]) expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByRole("button")).toHaveProp(
      "accessibilityLabel",
      "Fall Jewel Auction, a silent auction, SOON, 8 pieces, from $10.00, Opens tomorrow, 7:00 pm",
    );
    await renderTile(<SilentAuctionBanner01 {...fixtures.relabelledDates} />);
    const start = new Date(fixtures.relabelledDates.round.startsAt);
    const weekday = "Su Mo Tu We Th Fr Sa".split(" ")[start.getDay()];
    const month = "janv févr mars avr mai juin juil août sept oct nov déc".split(" ")[start.getMonth()];
    expect(screen.getByText(`8 lots  •  bids from $10.00  •  ${weekday} ${start.getDate()} ${month}, 7:30 PM`)).toBeOnTheScreen();
  });

  test("cleared words fall back to their defaults, and too few day or month names to the default names", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.scheduledWordsCleared} />);
    for (const words of ["UPCOMING", "Pre Shop", "8 lots  •  bids from $10.00  •  Tomorrow at 7:00 PM"]) expect(screen.getByText(words)).toBeOnTheScreen();
    await renderTile(<SilentAuctionBanner01 {...fixtures.tooFewNames} />);
    const start = new Date(fixtures.tooFewNames.round.startsAt);
    const weekday = "Sun Mon Tue Wed Thu Fri Sat".split(" ")[start.getDay()];
    const month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[start.getMonth()];
    expect(screen.getByText(new RegExp(`Starts ${weekday}, ${month} ${start.getDate()} at 7:30 PM$`))).toBeOnTheScreen();
  });

  test("the PM's upcoming tag colour and icon", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.restyledUpcoming} />);
    expect(boxOf("UPCOMING")).toHaveStyle({ backgroundColor: "#2A6F97" });
    expect(screen.getByTestId("icon:calendar-outline")).toBeOnTheScreen();
  });

  test("a scheduled round with a bad start and lots that aren't a list: UPCOMING, the title, no summary", async () => {
    await renderTile(<SilentAuctionBanner01 {...fixtures.badScheduledFields} />);
    expect(screen.getByText("UPCOMING")).toBeOnTheScreen();
    expect(card()).toHaveProp("accessibilityLabel", "Silent auction: Fall Jewel Auction, UPCOMING");
    expect(screen.queryByText(/NaN|lots/)).not.toBeOnTheScreen();
  });
});
