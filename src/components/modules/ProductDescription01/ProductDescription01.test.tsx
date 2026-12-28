import { describe, expect, test } from "@jest/globals";
import { screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, insideAnotherControl, renderTile } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import ProductDescription01 from "./index";

const { colors } = THEME;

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
    expect(screen.getByText("Hand-poured soy candle in a reusable glass jar.")).toBeOnTheScreen();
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

describe("ProductDescription01, as an accordion", () => {
  test("starts closed: a Description row with its icon and a chevron, and no description under it", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordion} />);
    const row = screen.getByRole("button", { name: "Description" });
    expect(row).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.getByText("Description")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:document-text-outline")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:chevron-down")).toBeOnTheScreen();
    expect(screen.queryByText("Machine wash cold, line dry.")).not.toBeOnTheScreen();
  });

  test("a tap opens it to the description, and says so; another closes it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductDescription01 {...fixtures.accordion} />);
    await user.press(screen.getByRole("button", { name: "Description" }));
    expect(screen.getByRole("button", { name: "Description" })).toHaveProp("accessibilityState", { expanded: true });
    expect(screen.getByTestId("icon:chevron-up")).toBeOnTheScreen();
    expect(screen.getByText("Our bestselling shirt dress, cut for an easy fit.")).toBeOnTheScreen();
    expect(screen.getByText("Machine wash cold, line dry.")).toBeOnTheScreen();
    expect(screen.getByText("Fit:")).toHaveStyle({ fontWeight: "700" });

    await user.press(screen.getByRole("button", { name: "Description" }));
    expect(screen.getByRole("button", { name: "Description" })).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.queryByText("Machine wash cold, line dry.")).not.toBeOnTheScreen();
  });

  test("the description is beside the row, not inside it, so a screen reader reaches the button and the words apart", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductDescription01 {...fixtures.accordion} />);
    await user.press(screen.getByRole("button", { name: "Description" }));
    expect(insideAnotherControl(screen.getByText("Machine wash cold, line dry."))).toBe(false);
  });

  test("draws a hairline above and below it, in the PM's colour", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordionOwnLook} />);
    const lines = screen.getByRole("button", { name: "Details" }).parent;
    expect(lines).toHaveStyle({ borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: "#E8E8E8" });
  });

  test("its colours by default: the words and icons in the theme's onBackground, the lines light grey", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordion} />);
    expect(screen.getByRole("button", { name: "Description" }).parent).toHaveStyle({ borderColor: "#E2E2E2" });
    expect(screen.getByText("Description")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:document-text-outline")).toHaveProp("color", colors.onBackground.light);
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", colors.onBackground.light);
  });

  test("the PM's colours: one of the six theme colours, or a colour written out", async () => {
    await renderTile(<ProductDescription01 {...fixtures.ownColours} />);
    expect(screen.getByRole("button", { name: "Description" }).parent).toHaveStyle({ borderColor: colors.primary.light });
    expect(screen.getByText("Description")).toHaveStyle({ color: "#5D4037" });
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", "#5D4037");
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words", async () => {
    await renderTile(<ProductDescription01 {...fixtures.badColours} />);
    expect(screen.getByRole("button", { name: "Description" }).parent).toHaveStyle({ borderColor: "#E2E2E2" });
    expect(screen.getByText("Description")).toHaveStyle({ color: colors.onBackground.light });
    expect(screen.getByTestId("icon:chevron-down")).toHaveProp("color", colors.onBackground.light);
  });

  test("takes the PM's title and icon", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordionOwnLook} />);
    expect(screen.getByRole("button", { name: "Details" })).toBeOnTheScreen();
    expect(screen.getByTestId("icon:information-circle-outline")).toBeOnTheScreen();
  });

  test("the PM can hide the icon", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordionNoIcon} />);
    expect(screen.queryByTestId("icon:document-text-outline")).not.toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Description" })).toBeOnTheScreen();
  });

  test("an emptied title keeps the row's name", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordionEmptiedTitle} />);
    expect(screen.getByRole("button", { name: "Description" })).toBeOnTheScreen();
  });

  test("renders nothing for a product without a description", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordionNoDescription} />);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("a bad publish keeps the description open, and an icon the app can't draw is the tile's own", async () => {
    await renderTile(<ProductDescription01 {...fixtures.badLayout} />);
    expect(screen.getByText("Machine wash cold, line dry.")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
    await renderTile(<ProductDescription01 {...fixtures.badAccordionIcon} />);
    expect(screen.getByTestId("icon:document-text-outline")).toBeOnTheScreen();
  });
});

describe("ProductDescription01, an accordion that starts open", () => {
  test("on: the description is shown when the page opens, and the row says so; a tap closes it", async () => {
    const user = userEvent.setup();
    await renderTile(<ProductDescription01 {...fixtures.accordionStartsOpen} />);
    const row = screen.getByRole("button", { name: "Description" });
    expect(row).toHaveProp("accessibilityState", { expanded: true });
    expect(screen.getByTestId("icon:chevron-up")).toBeOnTheScreen();
    expect(screen.getByText("Machine wash cold, line dry.")).toBeOnTheScreen();
    await user.press(row);
    expect(screen.getByRole("button", { name: "Description" })).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.queryByText("Machine wash cold, line dry.")).not.toBeOnTheScreen();
  });

  test("off by default, and words from a bad publish keep it closed", async () => {
    await renderTile(<ProductDescription01 {...fixtures.accordion} />);
    expect(screen.queryByText("Machine wash cold, line dry.")).not.toBeOnTheScreen();
    await renderTile(<ProductDescription01 {...fixtures.badStartsOpen} />);
    expect(screen.getByRole("button", { name: "Description" })).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.queryByText("Machine wash cold, line dry.")).not.toBeOnTheScreen();
  });
});
