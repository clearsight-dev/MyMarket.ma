import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, screen, userEvent, within } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { THEME } from "@/core/providers";
import { drawnByTile, hiddenFromScreenReaders, insideAnotherControl, renderTile, sheetBackdrop, type HostElement } from "@/test/renderTile";
import { fixtures } from "./fixtures";
import LivePollButton01, { type LivePollButton01Props } from "./index";

const root = () => drawnByTile()[0] as HostElement;
const chip = (name = "Poll, 20 votes") => screen.getByRole("button", { name });
function allOfType(type: string): HostElement[] {
  const found: HostElement[] = [];
  const visit = (element: HostElement) => {
    if (element.type === type) found.push(element);
    for (const child of element.children) if (typeof child !== "string") visit(child);
  };
  visit(screen.container);
  return found;
}
/** The sheet's own layer: only there while the sheet is open. */
const sheetModal = () => allOfType("Modal")[0];
/** The sheet itself: the panel under the title row. */
const sheetPanel = (title = "Poll") => screen.getByRole("header", { name: title }).parent?.parent as HostElement;

/** The tile with the screen's callbacks, which the test watches. */
async function renderPoll(props: LivePollButton01Props) {
  const onOpenSheet = jest.fn();
  const onCloseSheet = jest.fn();
  const onVote = jest.fn<(optionId: string) => void>();
  await renderTile(<LivePollButton01 onOpenSheet={onOpenSheet} onCloseSheet={onCloseSheet} onVote={onVote} {...props} />);
  return { onOpenSheet, onCloseSheet, onVote };
}

describe("LivePollButton01", () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("a chip with the votes so far, which opens the sheet; nothing opens by itself", async () => {
    const user = userEvent.setup();
    const { onOpenSheet } = await renderPoll(fixtures.busy);
    expect(screen.getByText("Poll")).toBeOnTheScreen();
    expect(screen.getByText("20 Votes")).toBeOnTheScreen();
    expect(screen.getByTestId("icon:stats-chart")).toBeOnTheScreen();
    expect(sheetModal()).toBeUndefined();
    await user.press(chip());
    expect(onOpenSheet).toHaveBeenCalledTimes(1);
  });

  test("one vote reads as one; none as none", async () => {
    await renderPoll(fixtures.oneVote);
    expect(screen.getByText("1 Vote")).toBeOnTheScreen();
    expect(chip("Poll, 1 votes")).toBeOnTheScreen();
    await renderPoll(fixtures.open);
    expect(screen.getByText("0 Votes")).toBeOnTheScreen();
  });

  test("the chip: see-through (ENG-969), 8 corners, on the right under the product card", async () => {
    await renderPoll(fixtures.busy);
    expect(root()).toHaveStyle({ alignSelf: "flex-end", marginTop: 10, marginRight: 12 });
    expect(chip()).toHaveStyle({ backgroundColor: "#00000073", borderRadius: 8, paddingLeft: 10, paddingRight: 16, paddingVertical: 6 });
    expect(screen.getByText("Poll")).toHaveStyle({ color: "#FFFFFF", fontSize: 16, fontWeight: "600" });
    expect(screen.getByText("20 Votes")).toHaveStyle({ color: "#FFFFFF", fontSize: 14 });
    expect(screen.getByTestId("icon:stats-chart")).toHaveProp("color", "#FFFFFF");
  });

  test("the sheet: the question beside the show's poster, a choice per row, the results hidden until a vote", async () => {
    await renderPoll(fixtures.sheetOpen);
    expect(sheetModal()).toHaveProp("visible", true);
    expect(screen.getByRole("header", { name: "Poll" })).toHaveStyle({ fontSize: 20, fontWeight: "700", color: THEME.colors.onBackground.light });
    expect(screen.getByText("How is Poll?")).toHaveStyle({ fontSize: 18, fontWeight: "600", lineHeight: 25 });
    for (const option of ["Good", "Fine", "Bad"]) expect(screen.getByRole("button", { name: `Vote for ${option}` })).toBeEnabled();
    expect(screen.queryByText("60%")).not.toBeOnTheScreen();
    for (const id of ["1", "2", "3"]) expect(screen.getByTestId(`poll-bar-${id}`)).toHaveStyle({ width: 0 });
    expect(screen.getByText("Vote to see results  •  20 votes")).toBeOnTheScreen();
    const poster = allOfType("Image")[0];
    expect(poster).toHaveProp("source", { uri: "https://cdn.apptile.io/live/h2rorgm7po/poster.jpg" });
    expect(poster.parent).toHaveStyle({ width: 50, height: 50, borderRadius: 25, borderWidth: 1 });
    expect(sheetPanel()).toHaveStyle({ borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "70%", backgroundColor: THEME.colors.background.light });
  });

  test("a show with no poster: a chart icon in the ring", async () => {
    await renderPoll(fixtures.sheetOpenNoPoster);
    expect(allOfType("Image")).toHaveLength(0);
    expect(screen.getAllByTestId("icon:stats-chart")).toHaveLength(2);
  });

  test("every choice is a row on its own track before the vote, so it reads as a choice on the white sheet (ENG-969)", async () => {
    await renderPoll(fixtures.sheetOpen);
    expect(screen.getByRole("button", { name: "Vote for Fine" })).toHaveStyle({ backgroundColor: "#F2F0E8", borderRadius: 8 });
    expect(sheetPanel()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
  });

  test("a choice tapped before voting is the vote", async () => {
    const user = userEvent.setup();
    const { onVote } = await renderPoll(fixtures.sheetOpen);
    await user.press(screen.getByRole("button", { name: "Vote for Fine" }));
    expect(onVote).toHaveBeenCalledTimes(1);
    expect(onVote).toHaveBeenCalledWith("2");
  });

  test("once voted: each row fills with its share, the shopper's own in blue and bold, the others grey; the choices are off", async () => {
    const user = userEvent.setup();
    const { onVote } = await renderPoll(fixtures.voted);
    const good = screen.getByRole("button", { name: "Good, 60%" });
    expect(good).toBeDisabled();
    expect(good).toHaveProp("accessibilityState", { disabled: true, selected: true });
    expect(screen.getByRole("button", { name: "Fine, 30%" })).toHaveProp("accessibilityState", { disabled: true, selected: false });
    expect(screen.getByTestId("poll-bar-1")).toHaveStyle({ width: "60%", backgroundColor: "#1060E033" });
    expect(screen.getByTestId("poll-bar-3")).toHaveStyle({ width: "10%", backgroundColor: "#17171738" });
    expect(screen.getByText("Good")).toHaveStyle({ fontWeight: "700", color: "#1060E0" });
    expect(screen.getByText("60%")).toHaveStyle({ color: "#1060E0" });
    expect(screen.getByText("Fine")).toHaveStyle({ fontWeight: "400", color: THEME.colors.onBackground.light });
    expect(screen.getByText("30%")).toHaveStyle({ color: THEME.colors.onBackground.light });
    for (const share of ["60%", "30%", "10%"]) expect(screen.getByText(share)).toBeOnTheScreen();
    expect(screen.getByText("20 votes")).toBeOnTheScreen();
    expect(screen.queryByText(/Vote to see results/)).not.toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "Bad, 10%" }));
    expect(onVote).not.toHaveBeenCalled();
  });

  test("the close button, the backdrop and Android's back close the sheet", async () => {
    const user = userEvent.setup();
    const { onCloseSheet } = await renderPoll(fixtures.sheetOpen);
    await user.press(screen.getByRole("button", { name: "Close poll" }));
    await user.press(sheetBackdrop("poll-sheet-backdrop"));
    await act(async () => {
      sheetModal().props.onRequestClose?.();
    });
    expect(onCloseSheet).toHaveBeenCalledTimes(3);
  });

  test("the sheet's Close is the only Close a screen reader finds: the backdrop is no button to it, and a tap on it still closes the sheet", async () => {
    const user = userEvent.setup();
    const { onCloseSheet } = await renderPoll(fixtures.sheetOpen);
    expect(screen.getAllByRole("button", { name: "Close poll", includeHiddenElements: true })).toHaveLength(1);
    const backdrop = sheetBackdrop("poll-sheet-backdrop");
    expect(hiddenFromScreenReaders(backdrop)).toBe(true);
    await user.press(backdrop);
    expect(onCloseSheet).toHaveBeenCalledTimes(1);
  });

  test("no control sits inside another", async () => {
    await renderPoll(fixtures.sheetOpen);
    for (const button of screen.getAllByRole("button")) expect(insideAnotherControl(button)).toBe(false);
  });

  test("no poll, or hidden by the screen (the show isn't on air): nothing renders", async () => {
    await renderPoll(fixtures.noPoll);
    expect(drawnByTile()).toHaveLength(0);
    await renderPoll(fixtures.hidden);
    expect(drawnByTile()).toHaveLength(0);
  });

  test("with reduce motion on, the sheet appears without sliding", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await renderPoll(fixtures.sheetOpen);
    expect(sheetModal()).toHaveProp("animationType", "none");
  });

  test("takes its words from the Live Layer", async () => {
    await renderPoll(fixtures.relabelled);
    expect(screen.getByText("Quick poll")).toBeOnTheScreen();
    expect(screen.getByText("20 answers")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Quick poll with 20 answers" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Your say" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Choose Good" })).toBeOnTheScreen();
    expect(screen.getByText("Vote first  •  20 answers so far")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Done" })).toBeOnTheScreen();
  });

  test("every cleared word falls back to its default, so every control keeps a name", async () => {
    await renderPoll(fixtures.wordsCleared);
    expect(within(chip()).getByText("Poll")).toBeOnTheScreen();
    expect(within(chip()).getByText("20 Votes")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Poll" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Good, 60%" })).toBeOnTheScreen();
    expect(screen.getByText("20 votes")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close poll" })).toBeOnTheScreen();
  });

  test("takes its look from the Live Layer, theme tokens included", async () => {
    await renderPoll(fixtures.restyled);
    expect(chip()).toHaveStyle({ backgroundColor: THEME.colors.primary.light });
    expect(within(chip()).getByText("Poll")).toHaveStyle({ color: "#FFF8E1" });
    expect(root()).toHaveStyle({ marginTop: 4, marginRight: 20 });
    expect(sheetPanel()).toHaveStyle({ backgroundColor: "#F1F1F1", maxHeight: "50%" });
    expect(screen.getByText("How is Poll?")).toHaveStyle({ color: THEME.colors.primary.light });
    expect(screen.getByRole("button", { name: "Good, 60%" })).toHaveStyle({ backgroundColor: "#F1F1F1" });
    expect(screen.getByTestId("poll-bar-1")).toHaveStyle({ backgroundColor: "#111111" });
    expect(screen.getByTestId("poll-bar-2")).toHaveStyle({ backgroundColor: THEME.colors.accent.light });
    expect(screen.getByText("Good")).toHaveStyle({ color: THEME.colors.primary.light });
  });

  test("a bad publish still renders, with the defaults where the values were bad", async () => {
    await renderPoll(fixtures.badLiveLayerValues);
    expect(within(chip()).getByText("Poll")).toBeOnTheScreen();
    expect(within(chip()).getByText("20 Votes")).toBeOnTheScreen();
    expect(chip()).toHaveStyle({ backgroundColor: "#00000073" });
    expect(root()).toHaveStyle({ marginTop: 10, marginRight: 12 });
    expect(sheetPanel()).toHaveStyle({ maxHeight: "70%" });
    expect(screen.getByText("How is Poll?")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByTestId("poll-bar-1")).toHaveStyle({ backgroundColor: "#1060E033" });
    expect(screen.getByText("Good")).toHaveStyle({ color: "#1060E0" });
  });

  test("a bad publish of a colour draws the tile's own: a hex cut short, words, blanks, a number, a name cut short", async () => {
    await renderPoll(fixtures.badColours);
    expect(chip()).toHaveStyle({ backgroundColor: "#00000073" });
    expect(within(chip()).getByText("Poll")).toHaveStyle({ color: "#FFFFFF" });
    expect(sheetPanel()).toHaveStyle({ backgroundColor: THEME.colors.background.light });
    expect(screen.getByText("How is Poll?")).toHaveStyle({ color: THEME.colors.onBackground.light });
    expect(screen.getByRole("button", { name: "Good, 60%" })).toHaveStyle({ backgroundColor: "#F2F0E8" });
    expect(screen.getByTestId("poll-bar-1")).toHaveStyle({ backgroundColor: "#1060E033" });
    expect(screen.getByTestId("poll-bar-3")).toHaveStyle({ backgroundColor: "#17171738" });
    expect(screen.getByText("Good")).toHaveStyle({ color: "#1060E0" });
    expect(screen.getByText("Fine")).toHaveStyle({ color: THEME.colors.onBackground.light });
  });

  test("a sheet height out of range is held to 90%", async () => {
    await renderPoll(fixtures.tooTall);
    expect(sheetPanel()).toHaveStyle({ maxHeight: "90%" });
  });
});
