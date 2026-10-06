import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import { drawnByTile, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ProductDescription01 from "./index";

describe("ProductDescription01", () => {
  test("shows each paragraph and bullet of the description", async () => {
    await renderTile(<ProductDescription01 {...fixtures.paragraphsAndBullets} />);
    expect(screen.getByText("Our bestselling shirt dress, cut for an easy fit.")).toBeOnTheScreen();
    expect(screen.getByText("Details: 100% European linen, mother-of-pearl buttons.")).toBeOnTheScreen();
    expect(screen.getByText("Fit: True to size; the model wears a small.")).toBeOnTheScreen();
    expect(screen.getByText("Machine wash cold, line dry.")).toBeOnTheScreen();
  });

  test("draws the bold labels in bold and the rest of the line in the body weight", async () => {
    await renderTile(<ProductDescription01 {...fixtures.paragraphsAndBullets} />);
    expect(screen.getByText("Details:")).toHaveStyle({ fontWeight: "700" });
    expect(screen.getByText("Fit:")).toHaveStyle({ fontWeight: "700" });
    expect(screen.getByText("100% European linen, mother-of-pearl buttons.")).not.toHaveStyle({ fontWeight: "700" });
  });

  test("puts a bullet marker beside each bullet, and none beside a paragraph", async () => {
    await renderTile(<ProductDescription01 {...fixtures.paragraphsAndBullets} />);
    expect(screen.getAllByText("•", { includeHiddenElements: true })).toHaveLength(2);
  });

  test("a screen reader reads a bullet's text, not its marker", async () => {
    await renderTile(<ProductDescription01 {...fixtures.paragraphsAndBullets} />);
    expect(screen.queryByText("•")).not.toBeOnTheScreen();
    expect(screen.getByText("Machine wash cold, line dry.")).toBeOnTheScreen();
  });

  test("shows a description of one plain paragraph", async () => {
    await renderTile(<ProductDescription01 {...fixtures.oneParagraph} />);
    expect(screen.getByText("Hand-poured soy candle in a reusable amber jar.")).toBeOnTheScreen();
    expect(screen.queryByText("•", { includeHiddenElements: true })).not.toBeOnTheScreen();
  });

  test("uses the PM's own bullet marker", async () => {
    await renderTile(<ProductDescription01 {...fixtures.ownBullet} />);
    expect(screen.getAllByText("–", { includeHiddenElements: true })).toHaveLength(2);
    expect(screen.queryByText("–")).not.toBeOnTheScreen();
    expect(screen.queryByText("•", { includeHiddenElements: true })).not.toBeOnTheScreen();
  });

  test("renders nothing for a product without a description", async () => {
    await renderTile(<ProductDescription01 {...fixtures.noDescription} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("keeps its own gap and spacing where a bad publish sent words or negatives, and takes the good ones", async () => {
    await renderTile(<ProductDescription01 {...fixtures.badLiveLayerValues} />);
    expect(screen.getByText("Machine wash cold, line dry.")).toBeOnTheScreen();
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ gap: 10, paddingTop: 16, paddingLeft: 16, marginBottom: 8 });
  });

  test("holds a gap past the slider's end at its widest", async () => {
    await renderTile(<ProductDescription01 {...fixtures.badGapTooWide} />);
    const [tileRoot] = drawnByTile();
    expect(tileRoot).toHaveStyle({ gap: 24 });
  });
});
