import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ListHeader01 from "./index";

const PAST_SHOWS_LINE = "Watch a sale back and shop everything the host held up.";
const { colors } = THEME;

describe("ListHeader01", () => {
  test("shows the title as a heading and the count in its template", async () => {
    await renderTile(<ListHeader01 {...fixtures.withCount} />);
    expect(screen.getByRole("header", { name: "Favorites" })).toBeOnTheScreen();
    expect(screen.getByText("3 saved")).toBeOnTheScreen();
  });

  test("shows a count of zero", async () => {
    await renderTile(<ListHeader01 {...fixtures.countOfZero} />);
    expect(screen.getByText("0 saved")).toBeOnTheScreen();
  });

  test("leaves the count out while it isn't known", async () => {
    await renderTile(<ListHeader01 {...fixtures.countNotKnownYet} />);
    expect(screen.getByRole("header", { name: "Favorites" })).toBeOnTheScreen();
    expect(screen.queryByText(/saved/)).not.toBeOnTheScreen();
  });

  test("leaves the count out when the PM hides it", async () => {
    await renderTile(<ListHeader01 {...fixtures.countHidden} />);
    expect(screen.getByRole("header", { name: "Favorites" })).toBeOnTheScreen();
    expect(screen.queryByText("2 waiting")).not.toBeOnTheScreen();
  });

  test("shows the count alone when there is no title", async () => {
    await renderTile(<ListHeader01 {...fixtures.countOnly} />);
    expect(screen.getByText("5 saved")).toBeOnTheScreen();
  });

  test("renders nothing with neither a title nor a count", async () => {
    await renderTile(<ListHeader01 {...fixtures.nothingToShow} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("keeps its own spacing for sides a bad publish got wrong, and takes the good ones", async () => {
    await renderTile(<ListHeader01 {...fixtures.badSpacing} />);
    const heading = screen.getByRole("header", { name: "Favorites" }).parent?.parent;
    expect(heading).toHaveStyle({ paddingTop: 10.5, paddingLeft: 14, marginBottom: 8 });
  });

  test("shows the line under the title in grey, inside the heading's spacing", async () => {
    await renderTile(<ListHeader01 {...fixtures.withSubtitle} />);
    const title = screen.getByRole("header", { name: "Shop Past lives" });
    const line = screen.getByText(PAST_SHOWS_LINE);
    expect(line).toHaveStyle({ color: "#707070", fontSize: 13 });
    // One heading: the title's row and the line share the spaced box, the line under the row.
    const heading = title.parent?.parent;
    expect(line.parent).toBe(heading);
    expect(heading).toHaveStyle({ paddingTop: 10.5, paddingRight: 14, paddingBottom: 10.5, paddingLeft: 14, gap: 4 });
  });

  test("the PM's space between the title and the line replaces the default; a bad publish keeps it in 0–16", async () => {
    const heading = () => screen.getByRole("header", { name: "Shop Past lives" }).parent?.parent;
    await renderTile(<ListHeader01 {...fixtures.subtitleSpaced} />);
    expect(heading()).toHaveStyle({ gap: 10.5 });
    await renderTile(<ListHeader01 {...fixtures.subtitleGapNotANumber} />);
    expect(heading()).toHaveStyle({ gap: 4 });
    await renderTile(<ListHeader01 {...fixtures.subtitleGapTooLarge} />);
    expect(heading()).toHaveStyle({ gap: 16 });
  });

  test("the PM's colour and font for the line replace the default ones", async () => {
    await renderTile(<ListHeader01 {...fixtures.subtitleRestyled} />);
    expect(screen.getByText(PAST_SHOWS_LINE)).toHaveStyle({ color: "#5D4037", fontSize: 15, fontWeight: "600" });
  });

  test("shows the line alone when there is no title, with no empty heading", async () => {
    await renderTile(<ListHeader01 {...fixtures.subtitleOnly} />);
    expect(screen.getByText(PAST_SHOWS_LINE)).toBeOnTheScreen();
    expect(screen.queryByRole("header")).not.toBeOnTheScreen();
  });

  test("draws no line when the subtitle is cleared, only spaces, or not words", async () => {
    for (const cleared of [fixtures.subtitleCleared, fixtures.subtitleBlank, fixtures.subtitleNotWords]) {
      await renderTile(<ListHeader01 {...cleared} />);
      // The title's row is the only thing in the heading.
      expect(screen.getByRole("header", { name: "Shop Past lives" }).parent?.parent?.children).toHaveLength(1);
    }
  });

  test("by default: the title in the theme's onBackground, the count and the line grey", async () => {
    await renderTile(<ListHeader01 {...fixtures.withCount} subtitle={PAST_SHOWS_LINE} />);
    expect(screen.getByRole("header", { name: "Favorites" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("3 saved")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText(PAST_SHOWS_LINE)).toHaveStyle({ color: "#707070" });
  });

  test("the PM's colours: the six theme colours, or colours written out", async () => {
    await renderTile(<ListHeader01 {...fixtures.ownColours} />);
    expect(screen.getByRole("header", { name: "Favorites" })).toHaveStyle({ color: colors.primary.light });
    expect(screen.getByText("3 saved")).toHaveStyle({ color: colors.accent.light });
    expect(screen.getByText(PAST_SHOWS_LINE)).toHaveStyle({ color: "rgba(0,0,0,0.5)" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, a number", async () => {
    await renderTile(<ListHeader01 {...fixtures.badColours} />);
    expect(screen.getByRole("header", { name: "Favorites" })).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByText("3 saved")).toHaveStyle({ color: "#707070" });
    expect(screen.getByText(PAST_SHOWS_LINE)).toHaveStyle({ color: "#707070" });
  });

  test("renders nothing while the screen hides it, whatever it holds", async () => {
    await renderTile(<ListHeader01 {...fixtures.hiddenByScreen} />);
    expect(drawnByTile()).toHaveLength(0);
  });
});
